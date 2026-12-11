// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// Godot MCP Server - Tool Registry
// ============================================================
// Centralized tool registration system. Each tool file
// exports a `registerTools(registry)` function.

import { ZodTypeAny } from 'zod';
import { ToolResult } from './types.js';

export type ToolHandler = (projectRoot: string, args: any) => ToolResult | Promise<ToolResult>;

export interface ToolRegistration {
  name: string;
  description: string;
  schema: Record<string, ZodTypeAny>;
  handler: ToolHandler;
  readOnly?: boolean; // for future READ_ONLY_MODE support
  /** 分组名，由 registry.setCategory() 在注册时自动打上，供 search_tools / list_tool_categories 使用。 */
  category?: string;
  /**
   * 从 tools/list 中隐藏，但 calls 仍会路由到该 handler。
   * 用于 v1.13.0 合并掉的纯别名工具（editor_set_*_param → editor_set_node_properties、
   * editor_create_* → editor_add_node、set_node_position/rotation/scale → transform_node）：
   * 老客户端按旧名调用依然工作，新客户端不再在工具目录里看到重复条目。
   */
  hidden?: boolean;
}

/**
 * 已知的写/副作用工具名单（read-only 模式下被拒绝）。
 *
 * 判定规则：显式白名单制 —— 只在此名单中的工具会被 read-only 模式拦截，
 * 不在名单中的一律视为只读。这是有意为之：漏列一个写工具 = 安全失效，
 * 因此新增写类工具时**必须**同时加入此名单（有结构性测试兜底，见
 * test/structural.test.ts 的 write-tool 完整性断言）。
 *
 * 分类原则：
 *  - write_/create_/delete_/move_/edit_/add_/remove_/set_/rename_/duplicate_/update_/compile_ 等明显写操作；
 *  - launch_editor / run_project / export_project / stop_project 等进程控制（有副作用）；
 *  - editor_* 中改变编辑器/场景/项目状态的操作；
 *  - capture_screenshot 启动外部进程，一并拦截。
 */
export const WRITE_TOOLS: ReadonlySet<string> = new Set([
  // ---- Project ----
  'write_project_config', 'delete_file', 'move_file', 'add_autoload', 'remove_autoload',
  'duplicate_scene', 'duplicate_resource', 'create_directory', 'write_input_action',
  'remove_input_action', 'add_input_binding',
  // ---- Scene ----
  'create_scene', 'edit_scene', 'add_node', 'remove_node', 'modify_node', 'clone_node',
  'connect_signal', 'disconnect_signal', 'set_node_position', 'set_node_rotation',
  'set_node_scale', 'transform_node', 'rename_node', 'attach_script', 'set_collision_shape',
  'load_sprite',
  // ---- Script / Shader ----
  'write_script', 'create_script', 'create_shader', 'write_shader', 'compile_shader',
  'create_shader_include', 'add_script_function', 'add_script_signal', 'add_script_export',
  'create_visual_shader',
  // ---- Resource ----
  'create_resource', 'write_resource', 'set_material_param',
  // ---- Godot Engine（进程控制 / 副作用）----
  'launch_editor', 'run_project', 'export_project', 'capture_screenshot', 'stop_project',
  // ---- Editor ----
  'editor_set_selection', 'editor_play', 'editor_stop', 'editor_undo', 'editor_redo',
  'editor_save', 'editor_reload_scene', 'editor_add_node', 'editor_remove_node',
  'editor_set_node_properties', 'editor_rename_node', 'editor_duplicate_node',
  'editor_reparent_node', 'editor_move_node', 'editor_run_specific_scene', 'editor_run_gdscript',
  'editor_create_script', 'editor_attach_script', 'editor_set_breakpoint',
  'editor_remove_breakpoint', 'editor_save_all', 'editor_delete_selected', 'editor_create_scene',
  'editor_instantiate_scene', 'editor_set_main_scene', 'editor_debug_continue',
  'editor_debug_step', 'editor_debug_step_over', 'editor_debug_break',
  'editor_evaluate_expression', 'editor_set_editor_setting', 'editor_set_project_setting',
  'editor_connect_signal', 'editor_disconnect_signal', 'editor_simulate_key',
  'editor_enable_plugin', 'editor_disable_plugin', 'editor_create_folder', 'editor_delete_asset',
  'editor_rename_asset', 'editor_move_asset', 'editor_duplicate_asset', 'editor_set_camera',
  // 下面 5 个不带“写”语义前缀，但都会改编辑器状态或清输出缓冲，漏了就等于
  // 只读模式形同虚设（--read-only 下仍可改工程状态）。
  'editor_open_asset', 'editor_open_script_at_line', 'editor_open_dock', 'editor_focus',
  'monitor_output',
  'editor_add_autoload', 'editor_remove_autoload', 'editor_add_input_action',
  'editor_remove_input_action', 'editor_reimport_asset', 'editor_bake_lightmaps',
  'editor_bake_navigation', 'editor_take_screenshot',
  // ---- Shader Graph ----
  'add_shader_graph_node', 'remove_shader_graph_node', 'connect_shader_graph_nodes',
  'disconnect_shader_graph_nodes', 'set_shader_node_param',
  // ---- Mesh / Physics / Animation / Audio / 其他资源创建与修改 ----
  'create_mesh_primitive', 'create_vehicle_body', 'set_light_2d_param', 'create_spring_arm',
  'create_camera_attributes', 'create_sprite_frames', 'create_grid_map', 'create_animation',
  'set_animation_param', 'add_animation_library', 'add_animation_track', 'set_keyframe',
  'remove_animation_track', 'set_animation_tree_param', 'write_import_config',
  'create_environment', 'set_environment_param', 'create_audio_bus_layout', 'add_audio_bus',
  'remove_audio_bus', 'add_bus_effect', 'set_bus_volume', 'create_physics_material',
  'set_light_param', 'create_nav_mesh', 'create_translation', 'update_project_uids',
  'create_joint', 'set_joint_param', 'create_collision_polygon', 'set_shape_points',
  'set_mesh_surface_material',   'create_curve', 'create_gradient', 'create_noise_texture',
  'create_atlas_texture', 'create_world',
  // ---- 新增资源创建 / 修改工具 (v1.7.0) ----
  'create_image_texture', 'set_texture_import_flags', 'create_multimesh',
  'set_skeleton_bone_pose', 'write_path_curve', 'create_sky',
  'create_world_environment', 'create_gdextension', 'create_theme',
  'add_theme_type', 'set_stylebox', 'create_tileset', 'add_tileset_source',
  'create_nav_link', 'remove_joint', 'write_collision_layers',
  'write_translation', 'add_translation_key',
  // ---- 实时游戏运行时写工具 (v1.8.0) ----
  'runtime_set_node', 'runtime_call_method', 'runtime_emit_signal', 'runtime_input',
  'runtime_freeze', 'runtime_resume', 'runtime_step', 'runtime_screenshot',
  // ---- 新增 Editor / Logs 写工具 (v1.10.0) ----
  'editor_save_scene_as', 'editor_close_scene', 'editor_mark_scene_unsaved',
  'editor_play_current_scene', 'editor_set_distraction_free', 'editor_set_movie_maker',
  'editor_restart', 'editor_select_node',
  'clear_game_logs', 'configure_file_logging',
  // ---- 新增 export-preset 写工具 (v1.11.0) ----
  'create_export_preset', 'update_export_preset', 'remove_export_preset',
  // ---- 新增 localization 写工具 (v1.11.0) ----
  'create_po_translation', 'register_translation', 'unregister_translation',
  // ---- 安全审计补漏 (v1.11.0)：editor 副作用工具 + fix_missing_uids ----
  // 这些工具此前不在白名单，read-only 模式会放行对场景/编辑器状态的修改。
  'editor_clear_errors', 'editor_copy', 'editor_cut', 'editor_paste',
  'editor_pause', 'editor_unpause', 'editor_toggle_grid', 'editor_toggle_snap',
  'editor_create_camera', 'editor_create_csg_box', 'editor_create_csg_cylinder',
  'editor_create_csg_merge', 'editor_create_csg_polygon', 'editor_create_csg_sphere',
  'editor_create_gpu_particles', 'editor_create_mesh_instance',
  'editor_create_multiplayer_spawner', 'editor_create_multiplayer_synchronizer',
  'editor_set_animated_sprite_param', 'editor_set_area_param',
  'editor_set_audio_listener_param', 'editor_set_audio_player_param',
  'editor_set_camera_param', 'editor_set_character_body_param',
  'editor_set_container_param', 'editor_set_decal_param', 'editor_set_marker_param',
  'editor_set_multiplayer_spawner_param', 'editor_set_multiplayer_synchronizer_param',
  'editor_set_occluder_param', 'editor_set_parallax_param', 'editor_set_particles_param',
  'editor_set_rich_text_param', 'editor_set_soft_body_param',
  'editor_set_tab_container_param', 'editor_set_video_player_param',
  'editor_set_viewport_param',
  'fix_missing_uids',
]);

/** 该工具是否为写/副作用操作（read-only 模式下应被拒绝）。 */
export function isWriteTool(name: string): boolean {
  return WRITE_TOOLS.has(name);
}

/**
 * GODOT_MCP_TOOLSETS 解析出的启用分类集合；null = 不过滤（全部启用）。
 *
 * 386 个工具全量广播到 tools/list 会撑爆弱客户端的 tool budget，也拉低模型
 * 选对工具的概率。按分类白名单裁剪让用户自己决定暴露哪些子系统：
 * 值来自注册表 category 名，大小写不敏感、下划线/空格通用，
 * `all` / `*` 恢复全量。别名与未分类工具（Meta）始终保留，否则按旧名调用
 * 的兼容路径和发现入口本身会被裁掉。
 *
 * 在 registerAllTools 注册**之前**解析一次：此时还没有分类名可供匹配，
 * 非法值只能打印警告（而不是静默裁掉一切）。
 */
let _enabledCategories: Set<string> | null = null;
let _toolsetsWarned = false;

/** 归一化分类名：小写、连续空白折叠为单个下划线。 */
function normalizeCategory(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '_');
}

/** 解析 GODOT_MCP_TOOLSETS；注册前调用，非法条目打印警告并忽略。 */
export function initToolsetFilter(env?: NodeJS.ProcessEnv): void {
  const raw = (env ?? process.env).GODOT_MCP_TOOLSETS;
  if (!raw || !raw.trim()) {
    _enabledCategories = null;
    return;
  }
  const names = raw.split(',').map((s) => normalizeCategory(s)).filter(Boolean);
  const set = new Set<string>();
  for (const n of names) {
    if (n === 'all' || n === '*') {
      _enabledCategories = null;
      return;
    }
    if (!/^[a-z0-9#/().+_-]+$/.test(n)) {
      if (!_toolsetsWarned) {
        console.error(`[Godot MCP] GODOT_MCP_TOOLSETS: ignoring invalid entry "${n}" (expected toolset/category names from list_tool_categories, or "all").`);
        _toolsetsWarned = true;
      }
      continue;
    }
    set.add(n);
  }
  _enabledCategories = set.size ? set : null;
}

/** 该分类是否被 GODOT_MCP_TOOLSETS 允许。null 过滤器 = 全部允许。 */
export function isCategoryEnabled(category?: string): boolean {
  if (!_enabledCategories) return true;
  // Meta / 未分类永远保留：裁掉 search_tools / list_tool_categories / get_status
  // 等于让用户失去发现剩余工具的入口。
  if (!category || category === 'Uncategorized' || category === 'Meta / Introspection') return true;
  return _enabledCategories.has(normalizeCategory(category));
}

/** 当前裁剪配置的说明（get_status 报告用）；未启用裁剪时为 null。 */
export function toolsetFilterSummary(): string[] | null {
  return _enabledCategories ? [..._enabledCategories] : null;
}

// ---- Global registry singleton ----
// Set once at startup by registerAllTools so meta/discovery tools can search
// the full tool catalog without threading the registry instance through every
// handler. Returns null before registration completes.
let _activeRegistry: ToolRegistry | null = null;
/** 解析出来的工程根目录（meta 工具的诊断信息要用，见 get_status）。 */
let _activeProjectRoot: string | null = null;

export function setActiveRegistry(registry: ToolRegistry): void {
  _activeRegistry = registry;
}

export function getActiveRegistry(): ToolRegistry | null {
  return _activeRegistry;
}

/**
 * 记录当前工程的根目录。放在这里而不是让 meta.ts 去 import server.ts：
 * server → register → meta 已经是一条依赖链，反向 import 会成环。
 */
export function setActiveProjectRoot(root: string | null): void {
  _activeProjectRoot = root;
}

export function getActiveProjectRoot(): string | null {
  return _activeProjectRoot;
}

export class ToolRegistry {
  private tools = new Map<string, ToolRegistration>();
  private readOnly: boolean;
  private currentCategory = 'Uncategorized';

  constructor(opts?: { readOnly?: boolean }) {
    this.readOnly = opts?.readOnly ?? false;
  }

  /**
   * 设置后续 register() 调用的分组名。
   * 分类以前只以 register.ts 里的注释形式存在，导致每个工具的 category 都是
   * undefined —— search_tools 无法按类聚合，README 宣称的"30 个分类"也无从校验。
   */
  setCategory(name: string): void {
    this.currentCategory = name;
  }

  /** 所有分类及其工具数（只读模式下已过滤写工具）。 */
  categories(): { name: string; count: number }[] {
    const counts = new Map<string, number>();
    for (const t of this.list()) {
      const c = t.category ?? 'Uncategorized';
      counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /** 当前是否处于只读模式 */
  get isReadOnly(): boolean {
    return this.readOnly;
  }

  /** Register a single tool */
  register(tool: ToolRegistration): void {
    if (this.tools.has(tool.name)) {
      console.error(`[ToolRegistry] Duplicate tool: ${tool.name}`);
      return;
    }
    this.tools.set(tool.name, { category: this.currentCategory, ...tool });
  }

  /** Get all tool definitions (for list_tools). 只读模式下已过滤写工具，
   *  别名（hidden）与 GODOT_MCP_TOOLSETS 未启用的分类从目录中隐藏。 */
  list(): ToolRegistration[] {
    return [...this.tools.values()]
      .filter(t => !t.hidden)
      .filter(t => !this.readOnly || !isWriteTool(t.name))
      .filter(t => isCategoryEnabled(t.category))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** 含 hidden 别名的全量注册数（文档一致性测试用）。 */
  get registeredCount(): number {
    return this.tools.size;
  }

  /** 全量注册工具（含 hidden 别名），不做 read-only / toolset 过滤。测试与诊断用。 */
  listAll(): ToolRegistration[] {
    return [...this.tools.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Find a tool by name. hidden 别名同样可调用（兼容路径）。
   *  注意：这里不做 toolset 过滤——被裁分类的调用由 server 的
   *  canCall() 统一拒绝，否则 hidden 别名会绕过过滤器复活。 */
  find(name: string): ToolRegistration | undefined {
    return this.tools.get(name);
  }

  /** 工具是否注册过（含 hidden 别名与被裁分类），用于给出更精确的错误提示。 */
  isRegistered(name: string): boolean {
    return this.tools.has(name);
  }

  /** 该调用名是否被 GODOT_MCP_TOOLSETS 过滤器拒绝（含 hidden 别名，防绕过）。 */
  isBlockedByToolset(name: string): boolean {
    const t = this.tools.get(name);
    return !!t && !isCategoryEnabled(t.category);
  }

  /** 是否允许调用：read-only 拒写工具；toolset 裁剪拒被隐藏分类（含别名）。 */
  canCall(name: string): boolean {
    if (this.readOnly && isWriteTool(name)) return false;
    if (this.isBlockedByToolset(name)) return false;
    return true;
  }

  /** Is the registry empty? */
  get isEmpty(): boolean {
    return this.tools.size === 0;
  }

  get count(): number {
    return this.tools.size;
  }
}
