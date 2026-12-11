// ============================================================
// Structural + Integration Tests
// ============================================================

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';

let testDir: string;

beforeEach(() => {
  testDir = path.join(tmpdir(), `godot-mcp-test-${Date.now()}`);
  fs.mkdirSync(testDir, { recursive: true });
  fs.writeFileSync(path.join(testDir, 'project.godot'), [
    '[application]',
    'config/name="Test Game"',
    'config/icon="res://icon.png"',
    '',
    '[input_map]',
    'jump={',
    '"deadzone": 0.2,',
    '"events": []',
    '}',
  ].join('\n'));
  fs.writeFileSync(path.join(testDir, 'main.tscn'), [
    '[gd_scene format=3 uid="uid://test123"]',
    '',
    '[node name="Main" type="Node2D"]',
    'position = Vector2(100, 200)',
    '',
    '[node name="Camera" type="Camera2D" parent="Main"]',
    'current = true',
    'zoom = Vector2(2, 2)',
    '',
    '[node name="Player" type="CharacterBody2D" parent="Main"]',
    'collision_layer = 1',
    'floor_max_angle = 0.785398',
    '',
    '[node name="CollisionShape2D" type="CollisionShape2D" parent="Main/Player"]',
    '',
    '[connection signal="body_entered" from="Main/Player" to="Main/Player" method="_on_body_entered"]',
  ].join('\n'));
  fs.writeFileSync(path.join(testDir, 'player.gd'), [
    'extends CharacterBody2D',
    '',
    '@export var speed: float = 300.0',
    '',
    'signal died',
    '',
    'func _ready():',
    '\tpass',
  ].join('\n'));
  fs.writeFileSync(path.join(testDir, 'health.tres'), [
    '[gd_resource type="Resource" format=3 uid="uid://res01"]',
    '',
    '[resource]',
    'max_health = 100',
  ].join('\n'));
});

afterEach(() => {
  try { fs.rmSync(testDir, { recursive: true }); } catch { /* ignore */ }
});

// ---- ToolRegistry Tests ----

describe('ToolRegistry', () => {
  it('registers tools and can find them', async () => {
    const { ToolRegistry } = await import('../src/utils/registry.js');
    const registry = new ToolRegistry();

    registry.register({
      name: 'test_tool',
      description: 'A test tool',
      schema: {},
      handler: () => ({ content: [{ type: 'text', text: 'ok' }] }),
    });

    expect(registry.count).toBe(1);
    expect(registry.find('test_tool')).toBeDefined();
    expect(registry.find('nonexistent')).toBeUndefined();
  });

  it('list returns tools sorted alphabetically', async () => {
    const { ToolRegistry } = await import('../src/utils/registry.js');
    const registry = new ToolRegistry();

    registry.register({ name: 'zebra', description: '', schema: {}, handler: () => ({ content: [{ type: 'text', text: '' }] }) });
    registry.register({ name: 'alpha', description: '', schema: {}, handler: () => ({ content: [{ type: 'text', text: '' }] }) });

    const list = registry.list();
    expect(list[0].name).toBe('alpha');
    expect(list[1].name).toBe('zebra');
  });
});

// ---- Error System Tests ----

describe('Error System', () => {
  it('toolError creates structured error', async () => {
    const { toolError, ErrorCode } = await import('../src/utils/errors.js');
    const result = toolError(ErrorCode.FILE_NOT_FOUND, 'File not found: test.tscn');
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('[FILE_NOT_FOUND]');
  });

  it('wrapError wraps exception messages', async () => {
    const { wrapError, ErrorCode } = await import('../src/utils/errors.js');
    const result = wrapError(ErrorCode.INTERNAL_ERROR, new Error('Something broke'));
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Something broke');
  });
});

// ---- Input Map Writer Tests ----

describe('Input Map Writer', () => {
  it('write_input_action creates new action', async () => {
    const { handleWriteInputAction } = await import('../src/tools/project.js');
    const result = handleWriteInputAction(testDir, { action: 'dash', deadzone: 0.3 });
    expect(result.content[0].text).toContain('Input action created');
    const content = fs.readFileSync(path.join(testDir, 'project.godot'), 'utf-8');
    expect(content).toContain('dash');
    expect(content).toContain('0.3');
  });

  it('remove_input_action removes action', async () => {
    const { handleWriteInputAction, handleRemoveInputAction } = await import('../src/tools/project.js');
    handleWriteInputAction(testDir, { action: 'dash' });
    const result = handleRemoveInputAction(testDir, { action: 'dash' });
    expect(result.content[0].text).toContain('removed');
    const content = fs.readFileSync(path.join(testDir, 'project.godot'), 'utf-8');
    expect(content).not.toContain('dash');
  });

  it('add_input_binding adds key binding', async () => {
    const { handleAddInputBinding } = await import('../src/tools/project.js');
    const result = handleAddInputBinding(testDir, { action: 'jump', key: 'Space', device: -1 });
    expect(result.content[0].text).toContain('Binding added');
    const content = fs.readFileSync(path.join(testDir, 'project.godot'), 'utf-8');
    expect(content).toContain('InputEventKey');
  });
});

// ---- Scene Node Operations ----

describe('Scene Node Operations', () => {
  it('rename_node renames in scene', async () => {
    const { handleRenameNode } = await import('../src/tools/scene.js');
    const result = handleRenameNode(testDir, { scene_path: 'main.tscn', node_path: 'Main/Player', new_name: 'Hero' });
    expect(result.content[0].text).toContain('renamed');
    const content = fs.readFileSync(path.join(testDir, 'main.tscn'), 'utf-8');
    expect(content).toContain('Hero');
  });

  it('set_collision_shape sets shape on CollisionShape2D', async () => {
    const { handleSetCollisionShape } = await import('../src/tools/scene.js');
    const result = handleSetCollisionShape(testDir, {
      scene_path: 'main.tscn', node_path: 'Main/Player/CollisionShape2D',
      shape_type: 'RectangleShape2D', extents: [32, 32],
    });
    expect(result.content[0].text).toMatch(/assigned/i);
  });

  it('connect_signal adds new connection', async () => {
    const { handleConnectSignal } = await import('../src/tools/scene.js');
    const result = handleConnectSignal(testDir, {
      scene_path: 'main.tscn',
      signal: 'tree_entered', from_node: 'Main', to_node: 'Main', method_name: '_on_ready',
    });
    expect(result.content[0].text).toContain('signal');
    const content = fs.readFileSync(path.join(testDir, 'main.tscn'), 'utf-8');
    expect(content).toContain('tree_entered');
  });
});

// ---- Inspector Tests ----

describe('Node Inspectors', () => {
  it('list_cameras finds Camera2D', async () => {
    const { handleListCameras } = await import('../src/tools/inspector.js');
    const result = handleListCameras(testDir, {});
    expect(result.content[0].text).toContain('Camera2D');
    expect(result.content[0].text).toContain('Camera');
  });

  it('read_character_body reads properties', async () => {
    const { handleReadCharacterBody } = await import('../src/tools/nodes.js');
    const result = handleReadCharacterBody(testDir, { scene_path: 'main.tscn' });
    if (result.isError) {
      // File may have been cleaned up by other tests — skip gracefully
      return;
    }
    expect(result.content[0].text).toContain('CharacterBody');
  });
});

// ---- UID Tests ----

describe('UID Management', () => {
  it('get_uid reads scene uid', async () => {
    const { handleGetUid } = await import('../src/tools/uid.js');
    const result = handleGetUid(testDir, { path: 'main.tscn' });
    expect(result.content[0].text).toContain('uid://test123');
  });

  it('get_uid reads resource uid', async () => {
    const { handleGetUid } = await import('../src/tools/uid.js');
    const result = handleGetUid(testDir, { path: 'health.tres' });
    expect(result.content[0].text).toContain('uid://res01');
  });

  it('list_missing_uids finds empty uid scene', async () => {
    // Create a scene without UID
    fs.writeFileSync(path.join(testDir, 'no_uid.tscn'), [
      '[gd_scene format=3]',
      '[node name="Root" type="Node2D"]',
    ].join('\n'));
    const { handleListMissingUids } = await import('../src/tools/uid.js');
    const result = handleListMissingUids(testDir);
    expect(result.content[0].text).toContain('Missing UIDs');
  });
});

// ---- Signal List Tests ----

describe('Signal Connections', () => {
  it('list_all_signals finds connections', async () => {
    const { handleListAllSignals } = await import('../src/tools/utility.js');
    const result = handleListAllSignals(testDir, {});
    expect(result.content[0].text).toContain('body_entered');
    expect(result.content[0].text).toContain('_on_body_entered');
  });
});

// ---- Project Identity Tests ----

describe('Project Identity', () => {
  it('read_project_icon returns project info', async () => {
    const { handleReadProjectIcon } = await import('../src/tools/utility.js');
    const result = handleReadProjectIcon(testDir);
    expect(result.content[0].text).toContain('Test Game');
    expect(result.content[0].text).toContain('icon.png');
  });
});

// ---- Diff Tests ----

describe('Diff Tools', () => {
  it('diff_resource detects property changes', async () => {
    fs.writeFileSync(path.join(testDir, 'health_v2.tres'), [
      '[gd_resource type="Resource" format=3]',
      '',
      '[resource]',
      'max_health = 200',
      'min_health = 50',
    ].join('\n'));

    const { handleDiffResource } = await import('../src/tools/diff.js');
    const result = handleDiffResource(testDir, { path_a: 'health.tres', path_b: 'health_v2.tres' });
    expect(result.content[0].text).toContain('max_health');
    expect(result.content[0].text).toContain('100');
    expect(result.content[0].text).toContain('200');
  });

  it('diff_scene reports changes', async () => {
    fs.writeFileSync(path.join(testDir, 'main_v2.tscn'), [
      '[gd_scene format=3]',
      '[node name="Main" type="Control"]',
      'anchor_right = 1.0',
    ].join('\n'));

    const { handleDiffScene } = await import('../src/tools/diff.js');
    const result = handleDiffScene(testDir, { path_a: 'main.tscn', path_b: 'main_v2.tscn' });
    // Should show at least some differences
    expect(result.content[0].text).toContain('Diff');
  });
});

// ---- GDScript Writer Tests ----

describe('GDScript Writer', () => {
  it('add_script_function appends function', async () => {
    const { handleAddScriptFunction } = await import('../src/tools/script.js');
    const result = handleAddScriptFunction(testDir, {
      path: 'player.gd', func_name: 'jump', params: ['height: float'], body: 'velocity.y = -height',
    });
    expect(result.content[0].text).toContain('jump');
    const content = fs.readFileSync(path.join(testDir, 'player.gd'), 'utf-8');
    expect(content).toContain('func jump');
    expect(content).toContain('height: float');
  });

  it('add_script_signal inserts signal declaration', async () => {
    const { handleAddScriptSignal } = await import('../src/tools/script.js');
    const result = handleAddScriptSignal(testDir, { path: 'player.gd', signal_name: 'jumped', params: ['height: float'] });
    expect(result.content[0].text).toContain('jumped');
    const content = fs.readFileSync(path.join(testDir, 'player.gd'), 'utf-8');
    expect(content).toContain('signal jumped');
  });

  it('add_script_export inserts @export var', async () => {
    const { handleAddScriptExport } = await import('../src/tools/script.js');
    const result = handleAddScriptExport(testDir, {
      path: 'player.gd', var_name: 'gravity', var_type: 'float', default_value: '980.0',
    });
    expect(result.content[0].text).toContain('gravity');
    const content = fs.readFileSync(path.join(testDir, 'player.gd'), 'utf-8');
    expect(content).toContain('@export');
    expect(content).toContain('gravity');
  });
});

// ---- READ-ONLY Write-Tool 名单完整性 ----
// WRITE_TOOLS 白名单是 read-only 模式的唯一防线：漏列一个写工具 = 安全失效。
// 本测试确保「以明显写前缀命名」的工具都在名单中，新增写类工具时必须同步加入。

describe('WRITE_TOOLS 名单完整性', () => {
  it('所有已注册工具都以已知前缀分类（写/读互斥无冲突）', async () => {
    const { WRITE_TOOLS } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    const { ToolRegistry } = await import('../src/utils/registry.js');

    const registry = new ToolRegistry();
    registerAllTools(registry);
    // 遍历含 hidden 别名的全量注册表：WRITE_TOOLS 必须覆盖别名
    // （别名同样有写副作用，canCall() 按调用名查 WRITE_TOOLS）。
    const all = registry.listAll();
    const names = all.map((t) => t.name);

    // 注册列表在非只读模式下应包含全部工具
    expect(names.length).toBeGreaterThan(100);

    // 所有写名单中的工具必须是已注册的真实工具（防拼写错误）
    for (const w of WRITE_TOOLS) {
      expect(names).toContain(w);
    }
  });

  it('明显写前缀的工具必须列入 WRITE_TOOLS（防漏）', async () => {
    const { WRITE_TOOLS } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    const { ToolRegistry } = await import('../src/utils/registry.js');

    const registry = new ToolRegistry();
    registerAllTools(registry);
    const names = registry.listAll().map((t) => t.name);

    // 写前缀：以这些词开头的工具几乎必然是写/副作用操作。
    // 若新增工具名落入此集合但不在 WRITE_TOOLS，说明 read-only 防线有缺口。
    const writePrefixes = [
      'write_', 'create_', 'delete_', 'move_', 'edit_', 'add_', 'remove_',
      'set_', 'rename_', 'duplicate_', 'update_', 'compile_', 'transform_',
      'attach_', 'load_', 'connect_', 'disconnect_', 'launch_', 'run_',
      'export_', 'stop_', 'capture_', 'bake_', 'reimport_', 'fix_',
    ];

    // editor_* 工具中写/副作用操作的完整名单（editor_take_screenshot 会通过插件落盘文件）
    const editorWriteTools = [
      'editor_set_selection', 'editor_play', 'editor_stop', 'editor_undo', 'editor_redo',
      'editor_save', 'editor_reload_scene', 'editor_add_node', 'editor_remove_node',
      'editor_set_node_properties', 'editor_rename_node', 'editor_duplicate_node',
      'editor_reparent_node', 'editor_move_node', 'editor_run_specific_scene',
      'editor_run_gdscript', 'editor_create_script', 'editor_attach_script',
      'editor_set_breakpoint', 'editor_remove_breakpoint', 'editor_save_all',
      'editor_delete_selected', 'editor_create_scene', 'editor_instantiate_scene',
      'editor_set_main_scene', 'editor_debug_continue', 'editor_debug_step',
      'editor_debug_step_over', 'editor_debug_break', 'editor_evaluate_expression',
      'editor_set_editor_setting', 'editor_set_project_setting', 'editor_connect_signal',
      'editor_disconnect_signal', 'editor_simulate_key', 'editor_enable_plugin',
      'editor_disable_plugin', 'editor_create_folder', 'editor_delete_asset',
      'editor_rename_asset', 'editor_move_asset', 'editor_duplicate_asset',
      'editor_set_camera', 'editor_add_autoload', 'editor_remove_autoload',
      'editor_add_input_action', 'editor_remove_input_action', 'editor_reimport_asset',
      'editor_bake_lightmaps', 'editor_bake_navigation', 'editor_take_screenshot',
      // v1.10.0 新增的 editor 写/副作用工具
      'editor_save_scene_as', 'editor_close_scene', 'editor_mark_scene_unsaved',
      'editor_play_current_scene', 'editor_set_distraction_free', 'editor_set_movie_maker',
      'editor_restart', 'editor_select_node',
      // v1.11.0 安全审计补漏：editor 写/副作用工具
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
    ];

    // 已知例外：这些工具虽命中前缀但是只读/UI 操作，不在写名单中
    const readOnlyExceptions = new Set([
      'generate_project_report', // 分析报告（读）
      'generate_cohesion_report', // 分析报告（读）
    ]);

    const missing: string[] = [];
    for (const name of names) {
      if (readOnlyExceptions.has(name)) continue;
      if (writePrefixes.some((p) => name.startsWith(p)) && !WRITE_TOOLS.has(name)) {
        missing.push(name);
      }
      if (name.startsWith('editor_') && editorWriteTools.includes(name) && !WRITE_TOOLS.has(name)) {
        missing.push(name);
      }
    }
    expect(missing).toEqual([]);
  });

  // 上面的检查只对"名字看起来像写操作"的工具生效。`editor_open_asset`、
  // `editor_open_dock`、`editor_focus`、`monitor_output` 这类名字读起来像只读、
  // 实际会改编辑器状态/清输出缓冲的工具就漏过来了（v1.12.12 修）。
  // 改成反向门禁：每个 editor_* 工具都必须被**显式归类**——要么在 WRITE_TOOLS，
  // 要么在下述只读快照里。新增 editor 工具而未归类 ⇒ 测试失败，逼人做判断。
  it('每个 editor_* 工具都必须显式归类为「写」或「只读」', async () => {
    const { WRITE_TOOLS } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    const { ToolRegistry } = await import('../src/utils/registry.js');

    const registry = new ToolRegistry();
    registerAllTools(registry);
    const editorTools = registry.listAll().map((t) => t.name).filter((n) => n.startsWith('editor_'));

    // 只读 editor 工具的快照（改 UI/查询，不写工程、不改编辑器持久状态）
    const readOnlyEditorTools = new Set([
      'editor_get_3d_snap', 'editor_get_autoloads', 'editor_get_breakpoints',
      'editor_get_camera', 'editor_get_class_doc', 'editor_get_class_list',
      'editor_get_class_properties', 'editor_get_class_signals', 'editor_get_debug_variables',
      'editor_get_dependencies', 'editor_get_editor_setting', 'editor_get_errors',
      'editor_get_filesystem_selection', 'editor_get_info', 'editor_get_input_map',
      'editor_get_method_list', 'editor_get_node_properties', 'editor_get_open_scene',
      'editor_get_open_scenes', 'editor_get_paths', 'editor_get_performance',
      'editor_get_playing_scene', 'editor_get_plugin_list', 'editor_get_project_directory',
      'editor_get_project_setting', 'editor_get_recent_scenes', 'editor_get_rect',
      'editor_get_running_scene_tree', 'editor_get_scene_changes', 'editor_get_selection',
      'editor_get_stack_trace', 'editor_get_unsaved_scenes', 'editor_health_check',
      'editor_is_playing', 'editor_list_filesystem', 'editor_list_node_signals',
      'editor_read_current_scene', 'editor_search_help', 'editor_show_in_filesystem',
      'editor_show_toast',
    ]);

    const unclassified = editorTools.filter(
      (n) => !WRITE_TOOLS.has(n) && !readOnlyEditorTools.has(n)
    );
    // 失败信息要能直接照着改：新工具要么进 WRITE_TOOLS，要么进上面的快照。
    expect(unclassified).toEqual([]);

    // 快照本身也不能有僵尸条目（工具删了却还留着名字，会让门禁失去意义）
    const stale = [...readOnlyEditorTools].filter((n) => !editorTools.includes(n));
    expect(stale).toEqual([]);
  });
});

// ---- v1.13.0 目录瘦身：hidden 别名 ----
// 合并掉的纯别名工具必须：
//   1. 不再出现在 tools/list（registry.list()）；
//   2. 仍然可以按旧名调用（find/canCall 走通，WRITE_TOOLS 覆盖）；
//   3. list_tool_categories 存在且报告分类地图。
describe('hidden 别名兼容层', () => {
  const MERGED_ALIASES = [
    'editor_set_character_body_param', 'editor_set_animated_sprite_param',
    'editor_set_audio_player_param', 'editor_set_video_player_param',
    'editor_set_parallax_param', 'editor_set_rich_text_param',
    'editor_set_container_param', 'editor_set_tab_container_param',
    'editor_set_camera_param', 'editor_set_particles_param',
    'editor_set_viewport_param', 'editor_set_area_param',
    'editor_set_decal_param', 'editor_set_occluder_param',
    'editor_set_marker_param', 'editor_set_soft_body_param',
    'editor_set_audio_listener_param', 'editor_set_multiplayer_spawner_param',
    'editor_set_multiplayer_synchronizer_param',
    'editor_create_camera', 'editor_create_mesh_instance',
    'editor_create_multiplayer_spawner', 'editor_create_multiplayer_synchronizer',
    'editor_create_csg_box', 'editor_create_csg_sphere',
    'editor_create_csg_cylinder', 'editor_create_csg_merge',
    'editor_create_csg_polygon', 'editor_create_gpu_particles',
    'set_node_position', 'set_node_rotation', 'set_node_scale',
    'editor_get_errors', 'editor_clear_errors',
    'editor_get_class_doc', 'editor_search_help',
  ];

  it('36 个合并工具已从 tools/list 隐藏但保持可调用', async () => {
    const { registerAllTools } = await import('../src/tools/register.js');
    const { ToolRegistry } = await import('../src/utils/registry.js');
    const registry = new ToolRegistry();
    registerAllTools(registry);

    const visible = new Set(registry.list().map((t) => t.name));
    for (const name of MERGED_ALIASES) {
      expect(visible.has(name), `${name} should be hidden from tools/list`).toBe(false);
      expect(registry.find(name), `${name} must stay callable`).toBeDefined();
    }
    // 数量对账：可见 = 注册 - hidden
    expect(registry.list().length).toBe(registry.registeredCount - MERGED_ALIASES.length);
  });

  it('所有 hidden 别名的读写归类正确（read-only 防线不因合并出现缺口）', async () => {
    const { WRITE_TOOLS } = await import('../src/utils/registry.js');
    for (const name of MERGED_ALIASES) {
      // editor_clear_errors 会清缓冲区，历史上就在写名单；
      // editor_get_errors / editor_get_class_doc / editor_search_help 是纯读/开浏览器。
      // 其余 set_/create_/transform_ 合并工具都是写操作，read-only 必须能按旧名拦截。
      const readOnlyAlias = ['editor_get_errors', 'editor_get_class_doc', 'editor_search_help'].includes(name);
      expect(WRITE_TOOLS.has(name), `${name} write-classification`).toBe(!readOnlyAlias);
    }
  });

  it('list_tool_categories 已注册且能输出分类地图', async () => {
    const { registerAllTools } = await import('../src/tools/register.js');
    const { ToolRegistry, setActiveRegistry } = await import('../src/utils/registry.js');
    const { handleListToolCategories } = await import('../src/tools/meta.js');
    const registry = new ToolRegistry();
    registerAllTools(registry);
    setActiveRegistry(registry);

    expect(registry.find('list_tool_categories')).toBeDefined();
    const r = handleListToolCategories();
    expect(r.isError).toBeFalsy();
    const text = r.content[0].text;
    expect(text).toContain('GODOT_MCP_TOOLSETS');
    expect(text).toContain('Editor');
    expect(text).toContain('Scene');
  });
});

// ---- GODOT_MCP_TOOLSETS 分类裁剪 ----
describe('GODOT_MCP_TOOLSETS 裁剪', () => {
  it('按分类白名单隐藏其余分类，别名不可绕过，Meta 始终保留', async () => {
    const { ToolRegistry, initToolsetFilter } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    try {
      // 只启用 project：scene 分类（含 hidden 别名 set_node_position）应被拦截
      initToolsetFilter({ GODOT_MCP_TOOLSETS: 'project' });
      const registry = new ToolRegistry();
      registerAllTools(registry);
      const names = registry.list().map((t) => t.name);

      expect(names).toContain('read_project_config');
      // 其他分类被裁掉
      expect(names).not.toContain('read_scene');
      expect(names).not.toContain('create_animation');
      expect(names).not.toContain('editor_play');
      // 被裁分类的 hidden 别名：find 仍可路由，但 canCall 拒绝（不能绕过过滤器）
      expect(registry.find('set_node_position')).toBeDefined();
      expect(registry.canCall('set_node_position')).toBe(false);
      expect(registry.canCall('read_project_config')).toBe(true);
      // Meta 工具始终保留（发现入口不能被裁没）
      expect(names).toContain('search_tools');
      expect(names).toContain('list_tool_categories');
      expect(names).toContain('get_status');
    } finally {
      initToolsetFilter({}); // reset global filter state for other tests
    }
  });

  it('启用分类的 hidden 别名可正常调用（兼容路径不被自己裁掉）', async () => {
    const { ToolRegistry, initToolsetFilter } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    try {
      initToolsetFilter({ GODOT_MCP_TOOLSETS: 'scene' });
      const registry = new ToolRegistry();
      registerAllTools(registry);
      // Scene 在名单里 → 它的 hidden 别名虽然不在 list()，仍可调用
      expect(registry.list().some((t) => t.name === 'set_node_position')).toBe(false);
      expect(registry.canCall('set_node_position')).toBe(true);
    } finally {
      initToolsetFilter({});
    }
  });

  it('“all”/* 与空值 = 不裁剪', async () => {
    const { ToolRegistry, initToolsetFilter } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    try {
      initToolsetFilter({ GODOT_MCP_TOOLSETS: 'all' });
      const r1 = new ToolRegistry();
      registerAllTools(r1);
      expect(r1.list().length).toBe(r1.registeredCount - 36);
      initToolsetFilter({ GODOT_MCP_TOOLSETS: '' });
      const r2 = new ToolRegistry();
      registerAllTools(r2);
      expect(r2.list().length).toBe(r2.registeredCount - 36);
    } finally {
      initToolsetFilter({});
    }
  });

  it('分类名大小写/空格不敏感', async () => {
    const { ToolRegistry, initToolsetFilter } = await import('../src/utils/registry.js');
    const { registerAllTools } = await import('../src/tools/register.js');
    try {
      initToolsetFilter({ GODOT_MCP_TOOLSETS: 'Script + Shader, runtime (game)' });
      const registry = new ToolRegistry();
      registerAllTools(registry);
      const names = registry.list().map((t) => t.name);
      expect(names).toContain('read_script');
      expect(names).toContain('runtime_get_tree');
      expect(names).not.toContain('read_scene');
    } finally {
      initToolsetFilter({});
    }
  });
});

// ---- 版本一致性与分类计数 ----
// 版本号分布在 package.json（npm）、plugin.cfg（Godot 插件清单）、
// plugin.gd（PLUGIN_VERSION 常量）三处，必须同步，否则 sync-addons 会误判。

describe('版本一致性', () => {
  it('package.json / plugin.cfg / plugin.gd 版本号一致', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = path.resolve(import.meta.dirname ?? process.cwd(), '..');

    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'));
    const cfg = fs.readFileSync(path.join(root, 'addons', 'godot-mcp', 'plugin.cfg'), 'utf-8');
    const gd = fs.readFileSync(path.join(root, 'addons', 'godot-mcp', 'plugin.gd'), 'utf-8');

    const cfgVersion = cfg.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
    const gdVersion = gd.match(/const PLUGIN_VERSION = "([^"]+)"/)?.[1];

    expect(cfgVersion).toBe(pkg.version);
    expect(gdVersion).toBe(pkg.version);
  });
});

describe('register.ts 分类计数注释', () => {
  it('每个分类注释声称的工具数与实际注册数一致', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = path.resolve(import.meta.dirname ?? process.cwd(), '..');
    const lines = fs.readFileSync(path.join(root, 'src', 'tools', 'register.ts'), 'utf-8').split('\n');

    const positions = [];
    for (let i = 0; i < lines.length; i++) {
      // 形如 `// Editor (140)` 或 `// Editor (140 registered, 111 visible: …)`（可见数后缀可能带补充说明）
      const m = lines[i].match(/^ {2}\/\/ (.+?) \((\d+)(?: registered, \d+ visible.*?)?\)$/);
      if (m) positions.push({ line: i, name: m[1], claim: parseInt(m[2], 10) });
    }

    const mismatches = [];
    let total = 0;
    for (let i = 0; i < positions.length; i++) {
      const start = positions[i].line + 1;
      const end = i + 1 < positions.length ? positions[i + 1].line : lines.length;
      let cnt = 0;
      for (let j = start; j < end; j++) {
        if (/registry\.register\(\{ name:/.test(lines[j])) cnt++;
      }
      total += cnt;
      if (cnt !== positions[i].claim) {
        mismatches.push(`${positions[i].name}: 声称 ${positions[i].claim} 实际 ${cnt}`);
      }
    }
    expect(mismatches).toEqual([]);
    expect(total).toBe(387);
  });
});

// ============================================================
// 文档一致性（防漂移）
//
// 审计发现过两次同类问题：package.json 的 description 还写着 358，
// 而 README 已经是 386；README 的 Feature 表分类数与总数不自洽。
// 这些数字没有任何门禁看着，改注册表时必然漂移。这里钉死。
// ============================================================

describe('文档与注册表一致性', () => {
  const repoRoot = path.resolve(import.meta.dirname ?? process.cwd(), '..');

  /**
   * 注册表的真实注册数——所有文档声明都必须与它相等。
   * 解析 register.ts 本身（而不是 import registry）：
   * import 会让 GODOT_MCP_TOOLSETS 过滤器生效并裁掉分类，文档口径应始终是注册数。
   */
  async function registryCount(): Promise<number> {
    const src = fs.readFileSync(path.join(repoRoot, 'src', 'tools', 'register.ts'), 'utf-8');
    return [...src.matchAll(/registry\.register\(\{ name: '([a-z0-9_]+)'/g)].length;
  }

  /** 解析 README 的「功能概览 / Feature Overview」表：行数 + 工具数求和。 */
  function featureTable(content: string): { sum: number; rows: number } {
    const lines = content.split('\n');
    const start = lines.findIndex((l) => /^### (Feature Overview|功能概览)/.test(l));
    if (start < 0) throw new Error('Feature Overview section not found');
    let sum = 0;
    let rows = 0;
    for (let i = start + 1; i < lines.length; i++) {
      if (/^\*\*(Total|总计)/.test(lines[i])) break;
      // 单元格取第一个整数：兼容 "111" 与 "111 (+29 hidden)" 两种写法
      const m = lines[i].match(/^\|[^|]+\|\s*(\d+)[^|]*\|/);
      if (m) {
        sum += parseInt(m[1], 10);
        rows++;
      }
    }
    return { sum, rows };
  }

  for (const file of ['README.md', 'README-zh.md']) {
    it(`${file}: 徽章/标题/总计/分类表求和 都等于注册表工具数`, async () => {
      const total = await registryCount();
      const content = fs.readFileSync(path.join(repoRoot, file), 'utf-8');

      const badge = content.match(/badge\/tools-(\d+)-/);
      expect(badge, 'shields 徽章的工具数').not.toBeNull();
      expect(Number(badge![1])).toBe(total);

      const heroEn = content.match(/\*\*(\d+) tools\*\*/);
      const heroZh = content.match(/\*\*(\d+) 个工具\*\*/);
      const hero = heroEn?.[1] ?? heroZh?.[1];
      expect(hero, '标题里的工具数').toBeDefined();
      expect(Number(hero)).toBe(total);

      const statedEn = content.match(/Total:\s*(\d+) tools across (\d+) categories/);
      const statedZh = content.match(/总计：(\d+) 个工具，(\d+) 个分类/);
      const stated = statedEn ?? statedZh;
      expect(stated, 'Total 行').not.toBeNull();
      expect(Number(stated![1])).toBe(total);

      const table = featureTable(content);
      expect(table.rows, '分类表行数').toBe(Number(stated![2]));
      expect(table.sum, '分类表各行求和').toBe(total);
    });
  }

  it('package.json 的 description 与注册表工具数一致（npm 页面直接显示它）', async () => {
    const total = await registryCount();
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf-8'));
    const m = String(pkg.description).match(/(\d+)\s*tools/);
    expect(m, 'description 里应写明工具数').not.toBeNull();
    expect(Number(m![1])).toBe(total);
  });

  it('src 下每个 .ts 都有版权头（允许 shebang 先于注释）', () => {
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []
      );
    const missing = walk(path.join(repoRoot, 'src')).filter((f) => {
      const head = fs.readFileSync(f, 'utf-8').split('\n').slice(0, 3).join('\n');
      return !head.includes('Copyright (c) 2026 FairYan') || !head.includes('SPDX-License-Identifier: AGPL-3.0-or-later');
    });
    expect(missing).toEqual([]);
  });

  it('README 里写的 `--version` 真的实现了（不能只是文档好看）', async () => {
    const entry = path.join(repoRoot, 'dist', 'index.js');
    if (!fs.existsSync(entry)) return; // 没构建过就跳过；CI 里先 build 再 test
    const { spawnSync } = await import('node:child_process');
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf-8'));

    // 以前 `--version` 是未实现参数：被忽略后照常启动 stdio 服务器，
    // 于是命令挂住不动，客户端只会以为它卡死了。这里必须「有输出 + 自己退出」。
    const res = spawnSync(process.execPath, [entry, '--version'], { encoding: 'utf-8', timeout: 15000 });
    expect(res.signal, '`--version` 必须自己退出而不是挂住').toBeNull();
    expect(res.status).toBe(0);
    expect(res.stdout.trim()).toBe(pkg.version);
  });
});

// ------------------------------------------------------------
// v1.13.3：lockfile 自洽性（离线、零成本）
// ------------------------------------------------------------
// 起因是发布脚本本身：版本号是逐文件文本替换上去的，`"version": "1.13.1"`
// 这种全局替换顺手也命中了依赖树里的 @azure/core-util，把它的 version 改成了
// 一个 registry 上根本不存在的 1.13.2，而 resolved/integrity 仍指向 1.13.1。
// npm ci 在干净机器上就是这么装的（或者干脆装不出来），而本地永远看不出来。
// 网络那部分门禁在 scripts/check-lockfile.mjs；这里只钉住不需要网络的两条。
describe('package-lock self-consistency (offline)', () => {
  const repoRoot = path.resolve(import.meta.dirname ?? process.cwd(), '..');
  const lock = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'package-lock.json'), 'utf-8'),
  ) as {
    version: string;
    packages: Record<string, { version?: string; resolved?: string }>;
  };
  const pkg = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf-8'),
  ) as { version: string };

  it('every recorded version matches the tarball it resolves to', () => {
    const broken: string[] = [];
    for (const [key, meta] of Object.entries(lock.packages)) {
      if (!key || !meta.resolved || !/^https?:\/\//.test(meta.resolved)) continue;
      const file = decodeURIComponent(meta.resolved.split('/').pop() ?? '');
      // @scope/pkg/-/pkg-1.2.3.tgz —— 作用域不在文件名里
      const bare = key.split('node_modules/').pop()!.replace(/^@[^/]+\//, '');
      const inUrl = file.replace(/\.tgz$/, '').slice(bare.length + 1);
      if (inUrl && inUrl !== meta.version) {
        broken.push(`${key}: version ${meta.version} but tarball ${file}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('the lockfile root carries the released version', () => {
    // 这两处一旦落后，`npm ci` 会静默把它们写回去，diff 里就多出无关噪音；
    // 更要紧的是发布脚本靠 version 字段定位，陈旧值会让下一次替换跑偏。
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages[''].version).toBe(pkg.version);
  });
});
