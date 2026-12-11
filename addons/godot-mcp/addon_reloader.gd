@tool
# Copyright (c) 2026 FairYan
# SPDX-License-Identifier: AGPL-3.0-or-later
# ============================================================
# Godot MCP — addon self-reloader
# ============================================================
# 为什么单独一个文件，而不是 plugin.gd 里的一个函数：
# 重载 plugin.gd 必须发生在 **plugin.gd 自己的栈帧之外**。从 plugin.gd 内部调用
# GDScript.reload(true)，等于在执行过程中把脚下这条指令所在的脚本抽掉 ——
# Godot 4.8 实测报 "SCRIPT ERROR: Internal script error! Opcode: 4 (please report)"
# （4.7.1 同样不干净）。所以 plugin.gd 只负责把活儿 call_deferred 给这里的实例，
# 真正执行重载的栈帧属于另一个脚本。
#
# 也不要走 "set_plugin_enabled(false) 再 true" 那条路：关闭插件 = EditorNode 直接
# memdelete 插件实例，而这座 TCP 桥正跑在这个实例上（_process_tcp 每帧都在轮询、
# 延迟调用还排在队列里、StreamPeerTCP 也由它持有）。实测 4.8 先报
# "SCRIPT ERROR: Bad address index. at: _send_error"，紧接着 signal 11 把整个编辑器
# 带下去 —— 客户端看到的是连接被拒 + 编辑器消失。
#
# 必须 @tool：编辑器构建里**非 @tool 脚本不能实例化**（GDScript.can_instantiate()
# 就是这么判的），少了它 plugin.gd 那边 .new() 会拿到 null。
extends RefCounted

const ADDON_SCRIPTS: PackedStringArray = [
	"res://addons/godot-mcp/plugin.gd",
	"res://addons/godot-mcp/runtime_bridge.gd",
]

## 原地重载 addon 脚本，返回真正被换掉的脚本路径。
## 先在一个不碰缓存的 GDScript 上试编译：新代码语法不过就保持原样，
## 别把正在运行的插件换成一份加载不出来的砖。
func reload_addon() -> PackedStringArray:
	var reloaded: PackedStringArray = []
	for path in ADDON_SCRIPTS:
		var source := _read(path)
		if source.is_empty():
			continue
		var probe := GDScript.new()
		probe.source_code = source
		if probe.reload(false) != OK:
			printerr("[Godot MCP] Skipped reload of %s: the new file does not compile" % path)
			continue
		var fresh = ResourceLoader.load(path, "", ResourceLoader.CACHE_MODE_REPLACE)
		if fresh is GDScript and (fresh as GDScript).reload(true) == OK:
			reloaded.append(path)
	print("[Godot MCP] addon reloaded in place: %s" % (", ".join(reloaded) if not reloaded.is_empty() else "nothing"))
	return reloaded


func _read(path: String) -> String:
	if not ResourceLoader.exists(path):
		return ""
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		return ""
	var text := f.get_as_text()
	f.close()
	return text
