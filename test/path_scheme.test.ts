// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// Godot path spellings — `res://x` must mean the same file as `x`
// ============================================================
// Regression for v1.13.4 and earlier: tool schemas advertise paths like
// `"res://scripts/player.gd"`, but path.resolve(root, 'res://scenes/a.tscn')
// collapses the double slash, so every such call resolved to
// `<project>/res:/scenes/a.tscn`. Reads reported FILE_NOT_FOUND and writes
// happily created a `res:` directory inside the project — while reporting
// success. Nothing caught it because the fixtures only ever used bare
// relative paths.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  resolveProjectPath,
  projectRelativePath,
  findFilesByExtension,
} from '../src/utils/file_utils.js';

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'godot-mcp-respath-'));
  mkdirSync(join(root, 'scenes'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'project.godot'), 'config_version=5\n');
  writeFileSync(join(root, 'scenes', 'main.tscn'), '[gd_scene format=3]\n');
  writeFileSync(join(root, 'scripts', 'main.gd'), 'extends Node\n');
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('projectRelativePath', () => {
  it('strips the res:// scheme', () => {
    expect(projectRelativePath('res://scenes/main.tscn')).toBe('scenes/main.tscn');
  });

  it('treats a bare res:// as the project root', () => {
    expect(projectRelativePath('res://')).toBe('.');
    expect(projectRelativePath('res:///')).toBe('.');
  });

  it('tolerates a single slash after the scheme', () => {
    expect(projectRelativePath('res:/scenes/main.tscn')).toBe('scenes/main.tscn');
  });

  it('is case-insensitive about the scheme', () => {
    expect(projectRelativePath('RES://scenes/main.tscn')).toBe('scenes/main.tscn');
  });

  it('leaves plain relative paths alone', () => {
    expect(projectRelativePath('scenes/main.tscn')).toBe('scenes/main.tscn');
    expect(projectRelativePath('./scenes/main.tscn')).toBe('./scenes/main.tscn');
  });

  it('rejects user:// with an explanation instead of mangling it', () => {
    expect(() => projectRelativePath('user://logs/godot.log')).toThrow(/user-data directory/);
  });

  it('rejects uid:// with an explanation instead of mangling it', () => {
    expect(() => projectRelativePath('uid://c8v1x2')).toThrow(/resource id, not a file path/);
  });
});

describe('resolveProjectPath accepts Godot path spellings', () => {
  it('resolves res:// to the same absolute path as the bare relative form', () => {
    expect(resolveProjectPath(root, 'res://scenes/main.tscn'))
      .toBe(resolveProjectPath(root, 'scenes/main.tscn'));
  });

  it('never produces a "res:" directory inside the project', () => {
    const abs = resolveProjectPath(root, 'res://scenes/main.tscn');
    // macOS reports /var through /private/var, so compare against the resolved root.
    expect(abs).toBe(join(resolveProjectPath(root, '.'), 'scenes', 'main.tscn'));
    expect(abs).not.toContain('res:');
  });

  it('still rejects traversal through a res:// path', () => {
    expect(() => resolveProjectPath(root, 'res://../escape.tscn')).toThrow(/Path traversal/);
  });

  it('still rejects absolute paths', () => {
    expect(() => resolveProjectPath(root, '/etc/hosts')).toThrow(/Absolute path/);
  });

  it('rejects user:// and uid:// even though res:// is fine', () => {
    expect(() => resolveProjectPath(root, 'user://logs/godot.log')).toThrow(/user-data directory/);
    expect(() => resolveProjectPath(root, 'uid://c8v1x2')).toThrow(/resource id/);
  });
});

describe('directory walks keep the reported paths usable', () => {
  it('does not emit res:/// triple-slash paths when the base is res://', () => {
    const found = findFilesByExtension(root, ['.tscn'], 'res://');
    expect(found).toContain('scenes/main.tscn');
    expect(found.some((p) => p.startsWith('res:') || p.includes('//'))).toBe(false);
  });

  it('scopes the walk to a res:// subdirectory', () => {
    const found = findFilesByExtension(root, ['.gd'], 'res://scripts');
    expect(found).toEqual(['scripts/main.gd']);
  });
});
