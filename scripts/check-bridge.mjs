#!/usr/bin/env node
// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// Live editor-bridge gate.
// ============================================================
// Launches a real Godot editor on a throwaway copy of test/test-project, then
// drives every command of addons/godot-mcp/plugin.gd (115) and every command of
// the running-game bridge addons/godot-mcp/runtime_bridge.gd (11), plus negative
// cases. test/addon_bridges.test.ts fails the build when a dispatch key is
// missing from the plan, so "every command" stays true without an extra script.
//
// Why this exists: a missing or renamed engine API inside a bridge handler does
// not fail the TypeScript build, and a graceful `{"error": ...}` reply hides it.
// The engine itself is the only honest judge, so the gate watches the editor log
// while each command runs and fails on any GDScript runtime error
// ("Invalid call. Nonexistent function", "Invalid get index", SCRIPT ERROR, ...)
// attributed to that command. A typed `error` reply is NOT a failure — most
// commands are called with deliberately unmet preconditions to prove they answer
// instead of crashing.
//
// Usage:
//   npm run check:bridge                       # auto-detect Godot
//   GODOT_BIN=/path/to/Godot npm run check:bridge
//   node scripts/check-bridge.mjs --editor-only | --runtime-only | --keep
//
// Env: GODOT_BIN, GODOT_MCP_TEST_PROJECT (defaults to test/test-project)

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = new Set(process.argv.slice(2));
const EDITOR_ONLY = argv.has('--editor-only');
const RUNTIME_ONLY = argv.has('--runtime-only');
const KEEP = argv.has('--keep');

const G = '\x1b[32m', R = '\x1b[31m', Y = '\x1b[33m', C = '\x1b[36m', D = '\x1b[2m', N = '\x1b[0m';

// ---------------------------------------------------------------- Godot lookup

async function locateGodot() {
  if (process.env.GODOT_BIN) return process.env.GODOT_BIN;
  try {
    const { findGodotBinary } = await import(path.join(ROOT, 'dist/utils/godot_cli.js'));
    const found = findGodotBinary();
    if (found) return found;
  } catch {
    /* dist/ not built — fall through */
  }
  const candidates = [
    '/Applications/Godot.app/Contents/MacOS/Godot',
    '/usr/local/bin/godot',
    '/usr/bin/godot',
  ];
  return candidates.find(fs.existsSync) || 'godot';
}

function engineVersion(bin) {
  const r = spawnSync(bin, ['--version'], { encoding: 'utf-8' });
  return (r.stdout || '').trim();
}

// ------------------------------------------------------------------ scratch copy

function makeScratch(project) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'godot-mcp-bridge-'));
  const dest = path.join(dir, 'project');
  fs.cpSync(project, dest, {
    recursive: true,
    filter: (src) => !/[\\/](\.godot|node_modules|\.imported)$/.test(src) && !src.endsWith('.bak'),
  });
  return { root: dir, project: dest };
}

/** Set a project setting in the scratch project.godot before the editor starts. */
function setProjectSetting(projectDir, section, key, value) {
  const file = path.join(projectDir, 'project.godot');
  let text = fs.readFileSync(file, 'utf8');
  const line = `${key}=${value}`;
  const header = `\n[${section}]\n`;
  if (!text.includes(header)) text += header + line + '\n';
  else {
    const start = text.indexOf(header) + header.length;
    const end = text.indexOf('\n[', start);
    const body = text.slice(start, end === -1 ? text.length : end);
    const kept = body.split('\n').filter((l) => !l.startsWith(`${key}=`));
    kept.push(line);
    text = text.slice(0, start) + kept.join('\n') + (end === -1 ? '\n' : text.slice(end));
  }
  fs.writeFileSync(file, text);
}

function enableRuntimeAutoload(projectDir) {
  const file = path.join(projectDir, 'project.godot');
  let text = fs.readFileSync(file, 'utf8');
  const section = '[autoload]';
  const entry = 'godot_mcp_runtime="*res://addons/godot-mcp/runtime_bridge.gd"';
  if (!text.includes(section)) text += `\n${section}\n${entry}\n`;
  else if (!text.includes('godot_mcp_runtime')) text = text.replace(`${section}\n`, `${section}\n${entry}\n`);
  fs.writeFileSync(file, text);
}

// -------------------------------------------------------------------- log watcher

const ENGINE_ERRORS = [
  /SCRIPT ERROR/,
  /Invalid call\. Nonexistent/,
  /Invalid get index/,
  /Invalid set index/,
  /Invalid call\. Nonexistent function/,
  /Cannot call method .* on a null/,
  /Attempt to call function .* in base .* on a previous freed instance/,
  /There's no property named/,
  /Cannot find member/,
  /handle_crash: Program crashed/,
];
const BENIGN = [
  /Failed to open .*user:\/\/logs/,
  /rotate_file/,
  /Failed to open log file/,
];

class LogWatcher {
  constructor(file) {
    this.file = file;
    this.pos = 0;
  }
  /** Text appended since the last call, with benign noise removed. */
  drain() {
    // stat 失败（文件还没建出来）就是"没有新内容"，不需要一个假的 0 起点。
    let size;
    try {
      size = fs.statSync(this.file).size;
    } catch {
      return '';
    }
    if (size <= this.pos) {
      if (size < this.pos) this.pos = size; // truncated
      return '';
    }
    const fd = fs.openSync(this.file, 'r');
    const buf = Buffer.alloc(size - this.pos);
    fs.readSync(fd, buf, 0, buf.length, this.pos);
    fs.closeSync(fd);
    this.pos = size;
    return buf
      .toString('utf8')
      .split('\n')
      .filter((l) => !BENIGN.some((re) => re.test(l)))
      .join('\n');
  }
  static faults(text) {
    const hits = [];
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      if (ENGINE_ERRORS.some((re) => re.test(line))) hits.push(line);
    }
    return hits;
  }
}

// --------------------------------------------------------------------- rpc client

function connectTcp(port, timeoutMs, host = '127.0.0.1') {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const sock = net.createConnection({ host, port });
      const fail = () => {
        sock.destroy();
        if (Date.now() > deadline) reject(new Error(`no listener on ${host}:${port}`));
        else setTimeout(attempt, 250);
      };
      sock.setTimeout(0);
      sock.once('connect', () => resolve(sock));
      sock.once('error', fail);
      sock.once('timeout', fail);
    };
    attempt();
  });
}

function makeRpc(sock) {
  let raw = '';
  let id = 0;
  const pending = new Map();
  sock.on('data', (chunk) => {
    raw += chunk.toString();
    const lines = raw.split('\n');
    raw = lines.pop();
    for (const line of lines) {
      const t = line.trim();
      if (!t) continue;
      let msg;
      try {
        msg = JSON.parse(t);
      } catch {
        continue;
      }
      const p = msg.id === undefined ? undefined : pending.get(msg.id);
      if (p) {
        pending.delete(msg.id);
        p(msg);
      }
    }
  });
  return (method, params = {}, timeoutMs = 6000) =>
    new Promise((resolve, reject) => {
      const rid = ++id;
      const timer = setTimeout(() => {
        pending.delete(rid);
        reject(new Error(`timeout after ${timeoutMs}ms`));
      }, timeoutMs);
      pending.set(rid, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      sock.write(JSON.stringify({ jsonrpc: '2.0', id: rid, method, params }) + '\n');
    });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------- the plan
// `m` method, `p` params, `t` timeout, `skip` reason, `expect` reply predicate.

function editorPlan(env) {
  const P = [
    ['health_check'],
    ['get_editor_version', {}, 6000, (r) => r?.version?.string?.includes(env.short) || String(r?.version?.minor) === env.minor],
    ['get_editor_info'],
    ['get_open_scenes'],
    ['get_open_scene'],
    ['get_editor_paths'],
    ['get_project_directory'],
    ['get_editor_rect'],
    ['get_recent_scenes'],
    ['get_scene_changes'],
    ['get_editor_output'],
    ['get_error_list'],
    ['clear_errors'],
    ['get_plugin_list'],
    ['get_autoload_list'],
    ['get_input_map'],
    ['get_class_list', { extends: 'Node2D' }, 15000],
    ['get_method_list', { class: 'Node3D' }],
    ['get_property_list', { class: 'Sprite2D' }],
    ['get_signal_list', { class: 'Area2D' }],
    ['list_filesystem', { path: 'res://scenes', recursive: 'true' }, 15000],
    ['get_filesystem_selection'],
    ['get_performance_monitors'],
    ['is_playing'],
    ['get_playing_scene'],
    ['get_unsaved_scenes'],
    ['get_dependency_list', { path: 'res://scenes/main.tscn' }],
    ['get_selection'],
    ['get_current_scene_tree'],

    // ---- scene authoring (undoable mutations) ----
    ['create_scene', { path: 'res://_bridge.tscn', root_type: 'Node3D', root_name: 'Bridge' }],
    ['get_current_scene_tree'],
    ['add_node', { type: 'MeshInstance3D', name: 'Mesh', parent: '.' }],
    ['add_node', { type: 'DirectionalLight3D', name: 'Sun', parent: '.', properties: { 'transform:rotation_degrees': 'Vector3(-45, 30, 0)' } }],
    ['add_node', { type: 'Camera3D', name: 'Cam', parent: '.' }],
    ['get_node_properties', { path: 'Mesh' }],
    ['set_node_properties', { path: 'Mesh', properties: { visible: 'false', 'extrapolation_mode': '1' } }],
    ['select_node', { node_path: 'Mesh' }],
    ['get_selection'],
    ['set_selection', { node_path: 'Cam' }],
    ['rename_node', { path: 'Mesh', name: 'MeshRenamed' }],
    ['duplicate_node', { path: 'MeshRenamed', name: 'MeshCopy' }],
    ['move_node_3d', { node_path: 'MeshCopy', position: 'Vector3(1, 2, 3)' }],
    ['move_node', { node_path: 'MeshCopy', position: 'Vector3(2, 0, 0)' }],
    ['create_folder', { path: 'res://_bridge_dir' }],
    ['save_scene'],
    ['save_scene_as', { path: 'res://_bridge_saved.tscn' }],
    ['save_all_scenes'],
    ['get_scene_changes'],
    ['instantiate_scene', { scene: 'res://_bridge.tscn', parent: '.', name: 'BridgeCopy' }],
    ['remove_node', { path: 'BridgeCopy' }],
    ['reparent_node', { path: 'MeshCopy', new_parent: 'Cam' }],
    ['duplicate_node', { path: 'MeshRenamed', name: 'MeshDel' }],
    ['select_node', { node_path: 'MeshDel' }],
    ['delete_selected'],
    ['undo'],
    ['undo'],
    ['redo'],
    ['copy_selected'],
    ['cut_selected'],
    ['paste'],

    // ---- scripts ----
    ['create_script', { path: 'res://_bridge.gd', extends: 'Node3D', template: 'default' }],
    ['attach_script', { path: 'Bridge', script: 'res://_bridge.gd' }],
    ['open_script_at_line', { path: 'res://_bridge.gd', line: '1' }],
    ['run_gdscript', { code: 'var total = 0\nfor i in range(1, 4):\n\ttotal += i\nprint("bridge-total=", total)\nreturn total' }, 8000, (r) => String(r?.result) === '6'],
    // Deliberately broken code: must answer with a typed compile error. Compiling a
    // bad script always prints a parse error to the console, hence `soft`.
    { m: 'run_gdscript', p: { code: 'func broken(' }, t: 8000, soft: true },
    ['evaluate_expression', { expression: 'Engine.get_version_info().string' }],
    ['set_breakpoint', { script: 'res://_bridge.gd', line: '3' }],
    ['get_breakpoints'],
    ['remove_breakpoint', { script: 'res://_bridge.gd', line: '3' }],

    // ---- assets ----
    ['open_asset', { path: 'res://_bridge.gd' }],
    ['show_in_filesystem', { path: 'res://_bridge.gd' }],
    ['duplicate_asset', { from: 'res://_bridge.gd', to: 'res://_bridge_copy.gd' }],
    ['rename_asset', { from: 'res://_bridge_copy.gd', to: 'res://_bridge_copy2.gd' }],
    ['move_asset', { from: 'res://_bridge_copy2.gd', to: 'res://_bridge_dir/_bridge_copy2.gd' }],
    ['reimport_asset', { path: 'res://icon.svg' }, 20000],
    ['delete_asset', { path: 'res://_bridge_dir/_bridge_copy2.gd' }],

    // ---- settings ----
    ['get_project_setting', { key: 'application/config/name' }],
    ['set_project_setting', { key: 'application/config/description', value: '"bridge gate"' }],
    ['get_editor_setting', { key: 'interface/editor/single_window_mode' }],
    ['set_editor_setting', { key: 'interface/editor/single_window_mode', value: 'false' }],
    ['set_main_scene', { scene: 'res://_bridge.tscn' }],
    ['add_input_action', { name: 'bridge_action', deadzone: '0.5' }],
    ['get_input_map'],
    ['remove_input_action', { name: 'bridge_action' }],
    ['add_autoload', { name: 'BridgeAuto', path: 'res://_bridge.gd' }],
    ['get_autoload_list'],
    ['remove_autoload', { name: 'BridgeAuto' }],

    // ---- editor UI ----
    ['show_toast', { message: 'from the bridge gate', severity: 'info' }],
    ['focus_editor'],
    ['open_dock', { dock: 'FileSystem' }],
    // 4.8 resolves any dock by title; 4.7 answers with a typed error. Both are fine
    // for the gate, but on 4.8 a *failure* is a regression, so pin it by version.
    ['open_dock', { dock: 'output' }, 6000, (r) => (Number(env.minor) >= 8 ? !r?.error : true)],
    ['open_dock', { dock: 'debugger' }],
    ['open_dock', { dock: 'no-such-dock' }],
    ['set_distraction_free', { enabled: 'false' }],
    ['set_movie_maker', { enabled: 'false' }],
    ['get_3d_snap'],
    ['get_editor_camera'],
    ['set_editor_camera', { position: 'Vector3(4, 4, 4)' }],
    ['toggle_grid'],
    ['toggle_snap'],
    ['simulate_key_press', { key: 'F1' }],
    ['take_screenshot', { path: 'res://_bridge_shot.png' }, 15000],

    // ---- signals / runtime probes ----
    ['list_node_signals', { node: 'MeshRenamed' }],
    ['connect_editor_signal', { node: 'MeshRenamed', signal: 'tree_entered', target: 'Cam', method: 'set_visible' }],
    ['disconnect_editor_signal', { node: 'MeshRenamed', signal: 'tree_entered', target: 'Cam', method: 'set_visible' }],
    ['get_running_scene_tree'],
    ['bake_navigation'],
    ['bake_lightmaps', {}, 30000],

    // ---- playback ----
    ['set_main_scene', { scene: 'res://scenes/main.tscn' }],
    ['play_project', {}, 15000],
    ['is_playing'],
    ['get_playing_scene'],
    ['stop_project', {}, 15000],
    // play_current_scene refuses an unsaved scene; the save above covers that.
    ['play_current_scene', {}, 15000],
    ['stop_project', {}, 15000],
    ['run_specific_scene', { scene: 'res://scenes/main.tscn' }, 15000],
    ['stop_project', {}, 15000],
    ['debug_break', {}, 8000],
    ['get_stack_trace'],
    ['get_debug_variables'],
    ['debug_continue'],
    ['debug_step'],
    ['debug_step_over'],
    ['pause_project'],
    ['unpause_project'],
    ['stop_project', {}, 15000],

    // ---- guarded / error-path calls: must answer, must not crash ----
    ['enable_plugin', { plugin: 'res://addons/nope/plugin.cfg' }],
    ['disable_plugin', { plugin: 'res://addons/nope/plugin.cfg' }],
    // get_class_doc / search_help call OS.shell_open() on success, which would pop a
    // browser tab on every run: only their argument guards are exercised here.
    ['get_class_doc', {}],
    ['search_help', {}],
    ['close_scene'],
    ['reload_scene'],
    ['mark_scene_unsaved'],
    // Self-update path: reload_addon swaps the addon scripts in place. Disabling the
    // plugin instead frees the object this very bridge is running on, which took the
    // whole editor down with a signal 11 (Godot 4.8) — so the assertion here is that
    // the *same* connection still answers afterwards.
    { m: 'reload_addon', p: { to: '9.9.9' }, t: 8000 },
    ['health_check', {}, 15000],
    ['get_plugin_list', {}, 15000, (r) => JSON.stringify(r).includes('godot-mcp')],
    ['get_current_scene_tree', {}, 15000],
    // Destructive guard: confirm=false must refuse, and must not tear down the editor.
    ['restart_editor', { confirm: 'false' }, 8000, (r) => !!r?.error],
  ];
  // Entries are either [method, params, timeout, expect] or a full object.
  return P.map((e) => (Array.isArray(e) ? { m: e[0], p: e[1] || {}, t: e[2] || 6000, expect: e[3] } : { p: {}, t: 6000, ...e }));
}

function runtimePlan() {
  return [
    { m: 'ping', p: {} },
    { m: 'get_tree', p: {} },
    { m: 'get_node', p: { path: '/root' } },
    { m: 'call_method', p: { path: '/root', method: 'get_path' } },
    { m: 'call_method', p: { path: '/root', method: 'definitely_not_a_method' } },
    { m: 'set_node', p: { path: '/root', properties: { visible: 'false' } } },
    { m: 'emit_signal', p: { path: '/root', signal: 'tree_entered' } },
    { m: 'emit_signal', p: { path: '/root', signal: 'nope_not_a_signal' } },
    { m: 'input', p: { keycode: '65', action: 'press' }, expect: (r) => Array.isArray(r.matched_actions) && r.matched_actions.includes('move_left') },
    { m: 'input', p: { keycode: '65', action: 'release' } },
    { m: 'input', p: { action_name: 'move_left', action: 'press' }, expect: (r) => r.ok === true && r.action_name === 'move_left' },
    { m: 'input', p: { action_name: 'move_left', action: 'release' } },
    { m: 'input', p: { action_name: 'definitely_not_an_action' }, expect: (r) => !!r.error },
    { m: 'input', p: {}, expect: (r) => !!r.error },
    { m: 'freeze', p: {} },
    { m: 'step', p: { frames: '2' }, t: 12000 },
    { m: 'screenshot', p: { path: 'user://_bridge_runtime.png' }, t: 15000, soft: true },
    { m: 'resume', p: {} },
    { m: 'bogus_method', p: {} },
  ].map((e) => ({ ...e, p: e.p || {} }));
}

// ------------------------------------------------------------------------ runner

let editorProc = null;
let gameProc = null;

async function shutdown() {
  if (KEEP) return;
  for (const p of [gameProc, editorProc]) {
    if (p && !p.killed) {
      p.kill('SIGTERM');
      await sleep(600);
      if (!p.killed) p.kill('SIGKILL');
    }
  }
}

// Run the game headless for a few seconds without any bridge client, then kill
// it and return its combined output. Used for the "must stay dormant" checks.
async function runHeadlessBriefly(bin, project, logPath, env, waitMs = 3500) {
  fs.writeFileSync(logPath, '');
  const logFd = fs.openSync(logPath, 'a+');
  const proc = spawn(bin, ['--headless', '--path', project], {
    cwd: project,
    env: { ...process.env, ...env },
    stdio: ['ignore', logFd, logFd],
  });
  await sleep(waitMs);
  proc.kill('SIGTERM');
  await sleep(500);
  try {
    fs.closeSync(logFd);
  } catch {
    /* already closed */
  }
  return fs.readFileSync(logPath, 'utf8');
}

async function runPhase({ label, bin, args, port, plan, cwd, env, logPath, readyLine, expectLog }) {
  fs.writeFileSync(logPath, '');
  const logFd = fs.openSync(logPath, 'a+');
  const proc = spawn(bin, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', logFd, logFd] });
  if (label === 'editor') editorProc = proc;
  else gameProc = proc;

  const watch = new LogWatcher(logPath);
  console.log(`\n${C}━━━ ${label} bridge ━━━${N} ${D}port ${port}${N}`);
  let sock;
  try {
    sock = await connectTcp(port, 90000);
  } catch (err) {
    await sleep(1500);
    const log = fs.readFileSync(logPath, 'utf8');
    console.error(`${R}✗ ${label}: bridge never listened on ${port}${N}`);
    console.error(log.split('\n').filter((l) => /ERROR|SCRIPT|Parse/.test(l)).slice(0, 25).join('\n'));
    proc.kill('SIGKILL');
    return { ok: false, results: [], fatal: String(err.message) };
  }
  // The plugin announces the port it bound; asserting on it proves the bridge really
  // honours the project setting instead of its compiled-in default.
  if (expectLog) {
    let seen = '';
    for (let i = 0; i < 12; i++) {
      seen = fs.readFileSync(logPath, 'utf8');
      if (expectLog.test(seen)) break;
      await sleep(250);
    }
    if (!expectLog.test(seen)) {
      console.error(`${R}✗ ${label}: "${expectLog}" never appeared in the engine log${N}`);
      proc.kill('SIGKILL');
      return { ok: false, results: [], fatal: 'log assertion failed' };
    }
  }
  const rpc = makeRpc(sock);
  if (readyLine) await sleep(300);

  const results = [];
  let bad = 0;
  for (const step of plan) {
    const before = watch.drain(); // discard startup noise
    let reply = null;
    let errText = '';
    try {
      reply = (await rpc(step.m, step.p, step.t)).result ?? null;
    } catch (err) {
      errText = err.message || String(err);
    }
    await sleep(80);
    const faults = LogWatcher.faults(watch.drain());
    const soft = !!step.soft;
    const typedError = reply && typeof reply === 'object' && 'error' in reply;
    const mismatch = step.expect && !errText ? !step.expect(reply) : false;

    let status = 'ok';
    if (errText) status = 'timeout';
    else if (faults.length) status = soft ? 'engine-error(soft)' : 'engine-error';
    else if (mismatch) status = 'wrong-reply';
    if (status !== 'ok' && !soft) bad++;

    const tag =
      status === 'ok' ? `${G}✓${N}` : status.startsWith('engine-error') ? (soft ? `${Y}!${N}` : `${R}✗${N}`) : `${R}✗${N}`;
    const detail = errText
      ? errText
      : faults.length
        ? faults[0].slice(0, 160)
        : mismatch
          ? `reply: ${JSON.stringify(reply).slice(0, 140)}`
          : typedError
            ? `${D}${String(reply.error).slice(0, 90)}${N}`
            : '';
    console.log(`  ${tag} ${step.m.padEnd(26)} ${status === 'ok' ? '' : `${status} `}${detail}`);
    results.push({ method: step.m, status, faults, detail });
    void before;
  }
  sock.destroy();
  return { ok: bad === 0, results, bad };
}

async function main() {
  const bin = await locateGodot();
  if (bin !== 'godot' && !fs.existsSync(bin)) {
    console.error(`${R}Godot binary not found: ${bin} (set GODOT_BIN)${N}`);
    process.exit(1);
  }
  const version = engineVersion(bin);
  if (!version) {
    console.error(`${R}Godot at ${bin} did not answer --version${N}`);
    process.exit(1);
  }
  const [major, minor] = version.split('.');
  const env = { short: `${major}.${minor}`, minor };
  console.log(`${C}Godot MCP bridge gate${N}`);
  console.log(`  binary : ${bin}`);
  console.log(`  engine : ${version}`);

  const src = path.resolve(process.env.GODOT_MCP_TEST_PROJECT || path.join(ROOT, 'test/test-project'));
  const scratch = makeScratch(src);
  // test/test-project/addons is a build-time copy (npm run build → sync-addons); the
  // gate must exercise the addon as it is right now, so overwrite it from addons/.
  const addonSrc = path.join(ROOT, 'addons/godot-mcp');
  const addonDest = path.join(scratch.project, 'addons/godot-mcp');
  fs.mkdirSync(addonDest, { recursive: true });
  for (const f of fs.readdirSync(addonSrc)) fs.copyFileSync(path.join(addonSrc, f), path.join(addonDest, f));
  const editorPort = Number(process.env.GODOT_MCP_BRIDGE_PORT || 9876);
  // runtime_bridge.gd listens on a fixed 9877 (the port is a const in the autoload).
  const runtimePort = 9877;
  // In project.godot a key is relative to its [section], so the file holds
  // `editor_port` under [godot_mcp] while code addresses it as
  // `ProjectSettings.get_setting("godot_mcp/editor_port")`.
  setProjectSetting(scratch.project, 'godot_mcp', 'editor_port', editorPort);
  enableRuntimeAutoload(scratch.project);
  console.log(`  project: ${scratch.project}`);

  const logPath = path.join(scratch.root, 'editor.log');
  let ok = true;

  if (!RUNTIME_ONLY) {
    const r = await runPhase({
      label: 'editor',
      bin,
      args: ['--headless', '--editor', '--path', scratch.project],
      port: editorPort,
      cwd: scratch.project,
      env: { HOME: path.join(scratch.root, 'home') },
      logPath,
      expectLog: /TCP server listening on 127\.0\.0\.1:/,
      plan: editorPlan(env),
    });
    ok = ok && r.ok;
    if (r.fatal) {
      await shutdown();
      process.exit(1);
    }
    // The editor owns 9876 and may still be running the game it launched; stop
    // it before the runtime phase so nothing else is holding the runtime port.
    if (editorProc && !editorProc.killed) {
      editorProc.kill('SIGTERM');
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        const free = await new Promise((res) => {
          const probe = net.createConnection({ host: '127.0.0.1', port: editorPort });
          probe.once('connect', () => { probe.destroy(); res(false); });
          probe.once('error', () => res(true));
        });
        if (free) break;
        await sleep(500);
      }
      editorProc = null;
    }
  }

  if (!EDITOR_ONLY) {
    // ---- Issue #5: headless runs must leave 9877 alone -------------------
    // A plain `--headless --path` (CI boot check / test) used to open the
    // runtime bridge too: ERROR line whenever a real game already owned 9877,
    // or — race won — runtime_* tools silently talking to the test process.
    const skipLog = path.join(scratch.root, 'headless-skip.log');
    const skipText = await runHeadlessBriefly(bin, scratch.project, skipLog, {
      HOME: path.join(scratch.root, 'home'),
      GODOT_MCP_RUNTIME: '',
    });
    const booted = skipText.includes('已启动');
    const touched = skipText.includes('[godot-mcp-runtime]');
    const errLine = /^ERROR:/m.test(skipText);
    if (booted && !touched && !errLine) {
      console.log(`  ${G}✓${N} headless-skip      plain headless run left 9877 alone (no bridge line, no ERROR)`);
    } else {
      ok = false;
      console.log(`  ${R}✗${N} headless-skip      booted=${booted} bridge=${touched} error=${errLine}`);
    }

    // With the port already owned by someone else, a forced bridge
    // (GODOT_MCP_RUNTIME=1) must warn — not print ERROR — and keep playing.
    const blocker = net.createServer();
    const gotPort = await new Promise((res) => {
      blocker.once('error', () => res(false));
      blocker.listen(9877, '127.0.0.1', () => res(true));
    });
    if (gotPort) {
      const collideLog = path.join(scratch.root, 'headless-collide.log');
      const collideText = await runHeadlessBriefly(bin, scratch.project, collideLog, {
        HOME: path.join(scratch.root, 'home'),
        GODOT_MCP_RUNTIME: '1',
      });
      blocker.close();
      const warned = collideText.includes('WARNING: [godot-mcp-runtime]');
      const errored = /^ERROR:/m.test(collideText);
      if (warned && !errored) {
        console.log(`  ${G}✓${N} port-collision    forced headless bridge warned instead of ERROR when 9877 was taken`);
      } else {
        ok = false;
        console.log(`  ${R}✗${N} port-collision    warned=${warned} error=${errored}`);
      }
    } else {
      console.log(`  ${Y}!${N} port-collision    skipped (9877 already owned by another process)`);
    }
  }

  if (!EDITOR_ONLY) {
    const gameLog = path.join(scratch.root, 'game.log');
    const r = await runPhase({
      label: 'runtime',
      bin,
      args: ['--headless', '--path', scratch.project],
      port: runtimePort,
      cwd: scratch.project,
      env: { HOME: path.join(scratch.root, 'home'), GODOT_MCP_RUNTIME: '1' },
      logPath: gameLog,
      plan: runtimePlan(),
    });
    ok = ok && r.ok;
  }

  await shutdown();
  if (KEEP) console.log(`\n${D}scratch kept: ${scratch.root}${N}`);
  else fs.rmSync(scratch.root, { recursive: true, force: true });

  console.log(`\n${ok ? G + 'PASS' : R + 'FAIL'}${N} — bridge gate (${version})`);
  process.exit(ok ? 0 : 1);
}

process.on('SIGINT', async () => {
  await shutdown();
  process.exit(130);
});

await main();
