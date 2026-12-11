// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// 引擎版本号解析 — 用例全部取自真实引擎输出
// ============================================================
// 每个字符串都是在本机跑出来的，不是编的：
//   4.8.0  `godot --version` → 4.8.stable.official.6b1d9928d   ← 没有 patch 段
//   4.7.1  `godot --version` → 4.7.1.stable.official.a13da4feb
//   4.8.0  Engine.get_version_info().string → "4.8-stable (official)"
// 4.8 是第一个稳定版不再写 patch 的发布（下载页也只有 4.8-stable），
// 所以"前三段都是数字"的老写法会把 patch 读成 "stable"。

import { describe, it, expect } from 'vitest';
import {
  parseEngineVersion,
  fromVersionInfo,
  formatEngineVersion,
  versionAtLeast,
  projectFeatureTag,
  describeEngineMismatch,
  VALIDATED_ENGINE,
} from '../src/utils/engine_version.js';

describe('parseEngineVersion', () => {
  it('parses the 4.8 CLI form, which has no patch number', () => {
    const v = parseEngineVersion('4.8.stable.official.6b1d9928d');
    expect(v).not.toBeNull();
    expect(v!.major).toBe(4);
    expect(v!.minor).toBe(8);
    expect(v!.patch).toBeNull();
    expect(v!.status).toBe('stable');
    expect(formatEngineVersion(v!)).toBe('4.8');
  });

  it('parses the pre-4.8 CLI form with a patch number', () => {
    const v = parseEngineVersion('4.7.1.stable.official.a13da4feb');
    expect(formatEngineVersion(v!)).toBe('4.7.1');
    expect(v!.status).toBe('stable');
  });

  it('parses Engine.get_version_info().string for both shapes', () => {
    expect(formatEngineVersion(parseEngineVersion('4.8-stable (official)')!)).toBe('4.8');
    expect(formatEngineVersion(parseEngineVersion('4.7.1-stable (official)')!)).toBe('4.7.1');
    expect(parseEngineVersion('4.9-dev')!.status).toBe('dev');
    expect(parseEngineVersion('4.10.2-rc1')!.patch).toBe(2);
  });

  it('refuses to invent a version', () => {
    expect(parseEngineVersion('')).toBeNull();
    expect(parseEngineVersion(undefined)).toBeNull();
    expect(parseEngineVersion({})).toBeNull();
    expect(parseEngineVersion('godot')).toBeNull();
  });

  it('follows the engine own display name, not the numeric patch field', () => {
    // 字典里 patch=0，但 4.8 引擎对外就叫 "4.8"；跟着 string 走，get_status 与
    // get_godot_version 才不会出现 4.8.0 / 4.8 两个互相矛盾的答案。
    const v = fromVersionInfo({ major: 4, minor: 8, patch: 0, status: 'stable', string: '4.8-stable (official)' });
    expect(formatEngineVersion(v!)).toBe('4.8');
    expect(v!.status).toBe('stable');
    // 没有 string 时才退回数字字段（这时 0 是个真实的补丁号）
    expect(formatEngineVersion(fromVersionInfo({ major: 4, minor: 8, patch: 0 })!)).toBe('4.8.0');
    expect(formatEngineVersion(fromVersionInfo({ major: 4, minor: 7, patch: 1, string: '4.7.1-stable (official)' })!)).toBe('4.7.1');
    expect(fromVersionInfo(null)).toBeNull();
  });
});

describe('versionAtLeast', () => {
  it('compares minor releases, ignoring a missing patch', () => {
    expect(versionAtLeast(parseEngineVersion('4.8.stable.official.x')!, '4.8')).toBe(true);
    expect(versionAtLeast(parseEngineVersion('4.7.1')!, '4.8')).toBe(false);
    expect(versionAtLeast(parseEngineVersion('4.8')!, '4.8.1')).toBe(false);
    expect(versionAtLeast(parseEngineVersion('5.0-dev')!, VALIDATED_ENGINE)).toBe(true);
  });
});

describe('projectFeatureTag', () => {
  it('reads the first token of config/features', () => {
    expect(projectFeatureTag('config/features = PackedStringArray("4.8", "GL Compatibility")')).toBe('4.8');
    expect(projectFeatureTag('config/features=PackedStringArray("4.7")')).toBe('4.7');
    expect(projectFeatureTag('[application]\nconfig/name="x"\n')).toBeNull();
  });
});

describe('describeEngineMismatch', () => {
  it('says nothing when project and engine agree', () => {
    expect(describeEngineMismatch('4.8', parseEngineVersion('4.8.stable.official.x'))).toBeNull();
    expect(describeEngineMismatch(null, parseEngineVersion('4.8'))).toBeNull();
  });

  it('warns hardest when the project is newer than the engine', () => {
    const msg = describeEngineMismatch('4.8', parseEngineVersion('4.7.1'))!;
    expect(msg).toContain('newer engine');
    expect(msg).toContain('4.8');
    expect(msg).toContain('4.7.1');
  });

  it('mentions the upgrade path when the project is older', () => {
    const msg = describeEngineMismatch('4.7', parseEngineVersion('4.8'))!;
    expect(msg).toContain('upgrade');
  });
});
