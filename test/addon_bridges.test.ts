// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// Regression tests for the two GDScript TCP bridges:
//   addons/godot-mcp/plugin.gd          (editor bridge, :9876)
//   addons/godot-mcp/runtime_bridge.gd  (running-game bridge, :9877)
//
// These guard against three bugs that shipped in <= v1.9.1:
//   1. runtime_bridge.gd declared `func _input(Dictionary) -> Dictionary`,
//      which collides with the built-in virtual Node._input(InputEvent) -> void.
//      The whole script failed to parse, so the autoload never instantiated
//      and all 11 runtime_* tools were dead on arrival.
//   2. `var node := _resolve(...)` could not infer a type because _resolve()
//      had no declared return type -> 4 more parse errors in the same file.
//   3. Both bridges checked StreamPeerTCP.get_status() without calling poll()
//      first. get_status() is only refreshed by poll(), so a departed client
//      stayed "CONNECTED" forever, _peer was never cleared, and no second
//      client could ever connect until Godot was restarted.
// ============================================================

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PLUGIN = 'addons/godot-mcp/plugin.gd';
const RUNTIME = 'addons/godot-mcp/runtime_bridge.gd';

/** Strip comment-only lines so prose in comments never satisfies/breaks a check. */
function code(path: string): string {
  return fs
    .readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => !l.trim().startsWith('#'))
    .join('\n');
}

describe('runtime_bridge.gd does not shadow Godot virtual methods', () => {
  // Node virtuals that take an engine-supplied argument. Redefining any of
  // these with a different signature is a hard parse error, which silently
  // kills the entire autoload.
  const RESERVED = [
    '_input',
    '_process',
    '_physics_process',
    '_unhandled_input',
    '_unhandled_key_input',
    '_shortcut_input',
    '_notification',
    '_draw',
  ];

  it('never declares a command handler using a reserved virtual name', () => {
    const src = code(RUNTIME);
    for (const name of RESERVED) {
      // A command handler is recognisable by taking a Dictionary and
      // returning a Dictionary — the virtuals never look like that.
      const bad = new RegExp(`func\\s+${name}\\s*\\([^)]*Dictionary[^)]*\\)\\s*->\\s*Dictionary`);
      expect(src, `${name}() must not be reused as a command handler`).not.toMatch(bad);
    }
  });

  it('routes the "input" command to a non-virtual handler', () => {
    const src = code(RUNTIME);
    expect(src).toMatch(/func\s+_cmd_input\s*\(/);
    expect(src).toMatch(/"input":\s*\n\s*return\s+_cmd_input\(/);
  });

  it('_resolve declares a return type so `var node := _resolve(...)` infers', () => {
    const src = code(RUNTIME);
    expect(src).toMatch(/func\s+_resolve\s*\([^)]*\)\s*->\s*Node:/);
  });
});

describe('health_check reports the real command count', () => {
  // plugin.gd 的 health_check 里 commands 是个写死的数字，以前写 117 而分发表
  // 只有 115 个键 —— 编辑器桥的"有多少命令"一直是假的。这里从源码数出真实分支数。
  function countDispatchKeys(src: string): number {
    const dispatch = src.slice(
      src.indexOf('func _execute_command'),
      src.indexOf('func ', src.indexOf('func _execute_command') + 10)
    );
    const keys = new Set<string>();
    for (const line of dispatch.split('\n')) {
      const m = line.match(/^\s*"([a-z_0-9]+)"(?:\s*,\s*"([a-z_0-9]+)")*\s*:\s*return/);
      if (!m) continue;
      for (const k of m.slice(1)) if (k) keys.add(k);
    }
    return keys.size;
  }

  it('matches the number of command branches in _execute_command', () => {
    const src = fs.readFileSync(PLUGIN, 'utf8');
    const actual = countDispatchKeys(src);
    expect(actual).toBeGreaterThan(100); // 解析失败（0/个别数）应该炸掉这条
    const declared = Number(/commands":\s*(\d+)/.exec(src)?.[1]);
    expect(declared, 'plugin.gd health_check 的 commands 与实际分支数不符').toBe(actual);
  });
});

describe('TCP peer state is polled before it is trusted', () => {
  // StreamPeerTCP.get_status() only updates on poll(). Reading it without
  // polling means a disconnected client is never detected.
  for (const [label, path] of [
    ['editor bridge', PLUGIN],
    ['runtime bridge', RUNTIME],
  ] as const) {
    it(`${label} calls poll() before checking peer status`, () => {
      const src = code(path);
      expect(src, `${path} must poll the peer`).toMatch(/_peer\.poll\(\)/);

      // Every get_status() read must be preceded by a poll() somewhere above it.
      const firstPoll = src.indexOf('_peer.poll()');
      const firstStatus = src.indexOf('_peer.get_status()');
      expect(firstStatus, `${path} should read peer status`).toBeGreaterThan(-1);
      expect(
        firstPoll,
        `${path}: poll() must appear before the first get_status() read`
      ).toBeLessThan(firstStatus);
    });

    it(`${label} clears the peer when it is no longer connected`, () => {
      const src = code(path);
      expect(src).toMatch(/_peer\s*=\s*null/);
      expect(src).toMatch(/STATUS_CONNECTED/);
    });
  }
});

describe('runtime bridge refuses to run in a shipped game', () => {
  // The bridge grants full remote control of the process. If a developer
  // forgets to strip the autoload before exporting, it must stay dormant
  // instead of opening a control port in the released game.
  it('guards listen() behind an editor-only check', () => {
    const src = code(RUNTIME);
    expect(src).toContain('OS.has_feature("editor")');

    const ready = src.slice(src.indexOf('func _ready()'), src.indexOf('func _process('));
    expect(ready, '_ready must bail out before listening').toMatch(
      /if not OS\.has_feature\("editor"\)[\s\S]*?return/
    );
    // The bail-out has to happen before the socket is opened.
    expect(ready.indexOf('return')).toBeLessThan(ready.indexOf('_server.listen('));
  });

  it('offers a documented escape hatch for automated playtests', () => {
    const src = code(RUNTIME);
    expect(src).toContain('GODOT_MCP_RUNTIME');
  });
});

describe('runtime_input matches physical-key bindings and supports action names', () => {
  // Issue #6: editor-created InputMap bindings are physical_keycode-only
  // (keycode 0). Setting only ev.keycode matched nothing, yet the tool said ok.
  const inputFn = () => {
    const src = code(RUNTIME);
    return src.slice(src.indexOf('func _cmd_input'), src.indexOf('func _screenshot'));
  };

  it('sets both keycode and physical_keycode on injected key events', () => {
    const fn = inputFn();
    expect(fn).toMatch(/ev\.keycode\s*=\s*keycode/);
    expect(fn).toMatch(/ev\.physical_keycode\s*=\s*keycode/);
  });

  it('reports which InputMap actions an injected key event matched', () => {
    const fn = inputFn();
    expect(fn).toContain('InputMap.event_is_action');
    expect(fn).toContain('matched_actions');
  });

  it('presses/releases InputMap actions directly when given action_name', () => {
    const fn = inputFn();
    expect(fn).toContain('Input.action_press');
    expect(fn).toContain('Input.action_release');
    expect(fn).toContain('InputMap.has_action');
    // Unknown action must be a typed error, not a silent ok.
    expect(fn).toMatch(/no such input action/);
  });

  it('rejects an empty request instead of sending keycode 0', () => {
    const fn = inputFn();
    expect(fn).toMatch(/keycode\s*==\s*0[\s\S]*?return\s+\{\s*"error"/);
  });
});

describe('runtime bridge stays out of the way of headless runs and port collisions', () => {
  // Issue #5: headless test/boot runs listened on 9877 too, printing an ERROR
  // when a real game already owned the port — and silently answering runtime_*
  // calls when the test run won the race.
  const readyFn = () => {
    const src = code(RUNTIME);
    return src.slice(src.indexOf('func _ready()'), src.indexOf('func _process('));
  };

  it('skips listening in headless runs unless GODOT_MCP_RUNTIME=1', () => {
    const ready = readyFn();
    expect(ready).toMatch(/DisplayServer\.get_name\(\)\s*==\s*"headless"/);
    expect(ready.indexOf('"headless"')).toBeLessThan(ready.indexOf('_server.listen('));
  });

  it('warns instead of push_error when the port is already taken', () => {
    const ready = readyFn();
    expect(ready).not.toContain('push_error');
    expect(ready).toContain('push_warning');
  });

  it('lets GODOT_MCP_RUNTIME=0 opt out everywhere', () => {
    const ready = readyFn();
    expect(ready).toMatch(/force\s*==\s*"0"[\s\S]*?return/);
  });
});

describe('bridge scripts stay syntactically plausible', () => {
  it('runtime_bridge.gd extends Node and self-registers a listener', () => {
    const src = code(RUNTIME);
    expect(src).toMatch(/^extends\s+Node/m);
    expect(src).toContain('9877');
  });

  it('plugin.gd advertises undo support in health_check', () => {
    const src = code(PLUGIN);
    expect(src).toContain('"undo_support": true');
  });
});

// ============================================================
// Cross-version engine API guard
// ============================================================
// GDScript resolves a static call like `EditorInterface.close_scene()` when the
// script is *loaded*. On an engine where the method does not exist that is a
// parse-period error ("Static function ... not found in base ..."), which no
// has_method() check can protect against: the whole plugin.gd fails to load and
// every command disappears with it. Observed on 4.7 with the 4.8-only
// EditorInterface.get_dock_by_name().
//
// So any EditorInterface method newer than the oldest engine we run on has to be
// reached through Object.call() (no static resolution) behind a has_method()
// test. This table is the version evidence, so the rule below is checkable
// without reinstalling five engines:
//
//   * which stable release first documents a method = the `method_<name>` anchor
//     in classes/class_editorinterface.rst on that release's docs branch
//     (4.2 / 4.3 / 4.4 / 4.5 / 4.6 / 4.7 fetched from godot-docs);
//   * 4.8-only methods = present in `--dump-extension-api` of 4.8.0 and absent
//     from 4.7.1, with no docs anchor in any pre-4.8 branch.
describe('plugin.gd reaches newer EditorInterface APIs through a runtime guard', () => {
  /** minor version of Godot 4.x where the method first exists. */
  const SINCE_MINOR: Record<string, number> = {
    is_multi_window_enabled: 3, // docs 4.3+
    get_editor_undo_redo: 4, // docs 4.4+
    get_editor_toaster: 4, // docs 4.4+
    close_scene: 5, // docs 4.5+
    get_editor_language: 6, // docs 4.6+
    is_node_3d_snap_enabled: 6, // docs 4.6+
    get_node_3d_translate_snap: 6, // docs 4.6+
    get_node_3d_rotate_snap: 6, // docs 4.6+
    get_node_3d_scale_snap: 6, // docs 4.6+
    get_unsaved_scenes: 7, // docs 4.7+
    get_dock_by_name: 8, // 4.8 dump only
    is_exiting: 8, // 4.8 dump only
  };

  // The plugin's own floor is 4.4: get_editor_undo_redo/get_editor_toaster (4.4)
  // are called directly, so anything newer than that has to stay guarded or 4.4–4.7
  // editors fail to load plugin.gd at all. Raising the floor further (or lowering
  // this threshold) means guarding the 4.3/4.4 calls above as well.
  const MUST_GUARD = Object.entries(SINCE_MINOR).filter(([, minor]) => minor >= 5);

  /** Strip string literals: an error message that mentions
   *  `EditorInterface.close_scene()` is prose, not a static call. */
  function stripStrings(src: string): string {
    return src.replace(/"(?:[^"\\\n]|\\.)*"/g, '""');
  }

  function directCalls(src: string, name: string): number {
    const re = new RegExp(`EditorInterface\\.${name}\\s*\\(`, 'g');
    return (stripStrings(src).match(re) ?? []).length;
  }

  // code() drops comment lines first: prose that mentions a method must not
  // trip the check, and a commented-out call is genuinely not compiled.
  const src = code(PLUGIN);

  it('detects an unguarded call (the detector itself works)', () => {
    // A guard that silently stops matching is worse than no guard at all.
    expect(directCalls('var x = EditorInterface.close_scene()\n', 'close_scene')).toBe(1);
    expect(directCalls('if not EditorInterface.has_method("close_scene"): pass\n', 'close_scene')).toBe(0);
    expect(
      directCalls('return {"error": "EditorInterface.close_scene() needs 4.5"}\n', 'close_scene')
    ).toBe(0);
    for (const [name] of MUST_GUARD) {
      expect(directCalls(`EditorInterface.${name}()\n`, name), name).toBe(1);
    }
  });

  it.each(MUST_GUARD)('never statically calls EditorInterface.%s()', (name) => {
    const n = directCalls(src, name);
    expect(n, `EditorInterface.${name}() is newer than 4.5 — call it as EditorInterface.call("${name}") behind has_method()`).toBe(0);
  });

  it('keeps the 4.8 dock lookup on the guarded path', () => {
    expect(src).toMatch(/EditorInterface\.has_method\("get_dock_by_name"\)/);
    expect(src).toMatch(/EditorInterface\.call\("get_dock_by_name"/);
  });

  it('states the real minimum version in its own error text', () => {
    // Stale "requires Godot 4.x" strings send users off to upgrade for an API
    // that already existed, or leave them on a version that cannot work.
    expect(src).toContain('close_scene() requires Godot 4.5+');
    expect(src).toContain('get_unsaved_scenes() requires Godot 4.7+');
    expect(src).not.toContain('get_unsaved_scenes() requires Godot 4.4+');
  });
});

describe('test-project runs the addon from addons/', () => {
  // test/test-project/addons/godot-mcp is a build-time copy (npm run build →
  // sync-addons.js). A stale copy means the engine you test against is running
  // yesterday's plugin.gd, which is how a fixed bug looks verified while it is
  // still shipped.
  const SRC = 'addons/godot-mcp';
  const COPY = 'test/test-project/addons/godot-mcp';

  it.each(['plugin.gd', 'runtime_bridge.gd', 'addon_reloader.gd', 'plugin.cfg'])(
    '%s matches the source addon',
    (file) => {
      expect(fs.existsSync(path.join(COPY, file)), `${file}: run \`npm run build\` to sync addons`).toBe(
        true
      );
      const a = fs.readFileSync(path.join(SRC, file));
      const b = fs.readFileSync(path.join(COPY, file));
      expect(a.equals(b), `${file}: test-project copy is stale — run \`npm run build\``).toBe(true);
    }
  );
});

describe('the live gate drives every bridge command', () => {
  // README/CHANGELOG advertise "all 115 editor commands + all runtime commands".
  // That is only true while the plan in scripts/check-bridge.mjs keeps up with the
  // dispatch tables, so it is checked here instead of trusted.
  const GATE = 'scripts/check-bridge.mjs';

  function editorCommands(): Set<string> {
    const src = fs.readFileSync(PLUGIN, 'utf8');
    const start = src.indexOf('func _execute_command');
    const dispatch = src.slice(start, src.indexOf('\nfunc ', start + 10));
    const keys = new Set<string>();
    for (const line of dispatch.split('\n')) {
      const m = line.match(/^\s*"([a-z_0-9]+)"((?:\s*,\s*"[a-z_0-9]+")*)\s*:\s*return/);
      if (!m) continue;
      keys.add(m[1]);
      for (const k of m[2].match(/"([a-z_0-9]+)"/g) ?? []) keys.add(k.replace(/"/g, ''));
    }
    return keys;
  }

  function runtimeCommands(): Set<string> {
    const src = fs.readFileSync(RUNTIME, 'utf8');
    const start = src.indexOf('match method:');
    const block = src.slice(start, src.indexOf('\n\tfunc ', start));
    return new Set([...block.matchAll(/^\s*"([a-z_0-9]+)"\s*:\s*$/gm)].map((m) => m[1]));
  }

  /** Method names the gate plan actually sends. */
  function planned(): Set<string> {
    const src = fs.readFileSync(GATE, 'utf8');
    const found = new Set<string>();
    for (const m of src.matchAll(/\[\s*'([a-z_0-9]+)'/g)) found.add(m[1]);
    for (const m of src.matchAll(/\{\s*m:\s*'([a-z_0-9]+)'/g)) found.add(m[1]);
    return found;
  }

  it('covers all 115 editor commands', () => {
    const commands = editorCommands();
    expect(commands.size).toBe(115);
    const missing = [...commands].filter((c) => !planned().has(c));
    expect(missing, `commands the gate never runs: ${missing.join(', ')}`).toEqual([]);
  });

  it('covers every runtime command', () => {
    const commands = runtimeCommands();
    expect(commands.size).toBeGreaterThanOrEqual(10);
    const missing = [...commands].filter((c) => !planned().has(c));
    expect(missing, `runtime commands the gate never runs: ${missing.join(', ')}`).toEqual([]);
  });
});
