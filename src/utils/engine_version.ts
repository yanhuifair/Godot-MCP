// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// Godot MCP Server — 引擎版本号的唯一解析处
// ============================================================
// 版本号有三个来源，形状各不相同，历史上每一处都自己 split('.')：
//
//   `godot --version`        4.7.1 → "4.7.1.stable.official.a13da4feb"
//                            4.8.0 → "4.8.stable.official.6b1d9928d"   ← 没有 patch！
//   Engine.get_version_info() 4.7.1 → { major:4, minor:7, patch:1, string:"4.7.1-stable (official)" }
//                            4.8.0 → { major:4, minor:8, patch:0, string:"4.8-stable (official)" }
//   project.godot             config/features = PackedStringArray("4.8", "GL Compatibility")
//
// 4.8 是第一个**稳定版不再补零 patch** 的发布（Godot 从 4.8 起把 4.8.0 直接叫 4.8），
// 所以任何假设"前三段都是数字"的解析都会把 patch 读成 "stable"。这里统一兜住。

export interface EngineVersion {
  major: number;
  minor: number;
  /** null 当引擎自己没说补丁号（4.8 stable 就是这样）。 */
  patch: number | null;
  /** 'stable' / 'rc1' / 'dev' …，拿不到时为空串。 */
  status: string;
  /** 解析用的原文，报错时原样回显。 */
  text: string;
}

/**
 * 本 server 实际验证过的引擎版本（见 README 的 Compatibility 一节与
 * scripts/check-bridge.mjs 的门禁）。比它新的版本照样工作，但工具会如实说明
 * "未在该版本上验证过"，而不是假装 Everything Is Fine。
 */
export const VALIDATED_ENGINE = '4.8';

const NUMBERS = /(\d+)\.(\d+)(?:\.(\d+))?/;
const STATUS = /^\.?-?([A-Za-z][A-Za-z0-9]*)/;

/** 从任意版本号文本里抠出 major/minor/patch/status；认不出来返回 null。 */
export function parseEngineVersion(raw: unknown): EngineVersion | null {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return null;
  const m = text.match(NUMBERS);
  if (!m) return null;
  // status = 版本号后面第一个字母词："4.8.stable.official.6b1d…" → stable，
  // "4.8-rc1" → rc1。拿不到就留空，不猜。
  const after = text.slice((m.index ?? 0) + m[0].length);
  const status = after.match(STATUS)?.[1] ?? '';
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: m[3] === undefined ? null : Number(m[3]),
    status,
    text,
  };
}

/**
 * `Engine.get_version_info()`（桥返回的字典）→ EngineVersion。
 *
 * 以引擎自己的 `string` 为准：4.8 的字典里 patch 是 **0**，而引擎对外叫 "4.8"
 * （string 是 "4.8-stable (official)"）。照字典拼会得出 "4.8.0"，于是同一台机器上
 * get_status 说 4.8.0、get_godot_version 说 4.8 —— 两行诊断互相矛盾。
 * string 缺失或认不出来时才退回数字字段。
 */
export function fromVersionInfo(info: unknown): EngineVersion | null {
  const i = (info ?? {}) as Record<string, unknown>;
  if (typeof i.string === 'string' && i.string.trim()) {
    const fromString = parseEngineVersion(i.string);
    if (fromString) return fromString;
  }
  const major = Number(i.major);
  if (!Number.isFinite(major)) return null;
  const minor = Number(i.minor);
  const patch = i.patch === undefined || i.patch === null ? null : Number(i.patch);
  const status = typeof i.status === 'string' ? i.status : '';
  const text = typeof i.string === 'string' && i.string ? i.string : `${major}.${minor}`;
  return {
    major,
    minor: Number.isFinite(minor) ? minor : 0,
    patch: patch !== null && Number.isFinite(patch) ? patch : null,
    status,
    text,
  };
}

/** 展示用：`4.8`（没说 patch）/ `4.7.1`（说了）。 */
export function formatEngineVersion(v: EngineVersion): string {
  return v.patch === null ? `${v.major}.${v.minor}` : `${v.major}.${v.minor}.${v.patch}`;
}

/** `want` 形如 "4.8" 或 "4.8.1"；patch 缺省按 0 处理。 */
export function versionAtLeast(v: EngineVersion, want: string): boolean {
  const w = parseEngineVersion(want);
  if (!w) return false;
  if (v.major !== w.major) return v.major > w.major;
  if (v.minor !== w.minor) return v.minor > w.minor;
  return (v.patch ?? 0) >= (w.patch ?? 0);
}

/**
 * 工程自己的版本标记：project.godot 的 `config/features`。
 * 引擎用它判断"这个工程是哪一版存的"，也是我们在**没有开着的编辑器**时
 * 唯一能拿到的版本信息。
 */
export function projectFeatureTag(projectGodotText: string): string | null {
  const m = projectGodotText.match(/config\/features\s*=\s*PackedStringArray\(([^)\n]*)\)/);
  if (!m) return null;
  const first = m[1].match(/"([^"]+)"/);
  return first ? first[1] : null;
}

/**
 * 工程标记与引擎版本不一致时给一句人话；一致（或信息不全）时返回 null。
 * 方向是有意义的：工程比引擎**新**是真的危险（新格式/新属性读不出来），
 * 比引擎**旧**只是编辑器会提议升级。
 */
export function describeEngineMismatch(featureTag: string | null, engine: EngineVersion | null): string | null {
  if (!featureTag || !engine) return null;
  const tag = parseEngineVersion(featureTag);
  if (!tag) return null;
  const project = formatEngineVersion(tag);
  const running = formatEngineVersion(engine);
  if (project === running) return null;
  if (versionAtLeast(tag, running)) {
    return `project was saved by Godot ${project} but the engine is ${running} — files written by a newer engine may fail to load or lose properties`;
  }
  return `project feature tag is ${project} while the engine is ${running} — the editor will offer to upgrade; until it does, new content is written in the ${project} format`;
}
