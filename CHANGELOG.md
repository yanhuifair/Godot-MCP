# Changelog
## v1.13.7 (2026-12-19)
Two bugs reported against the live-game runtime bridge (#5, #6).

- **`runtime_input` now reaches physical-key bindings — and can press InputMap actions by name (#6).** Injected key events only set `ev.keycode`, but editor-created InputMap bindings are physical-keycode-only (`keycode` 0), so the press matched nothing while the tool still answered `ok`. The event now sets **both** `keycode` and `physical_keycode` (to the same value), a bound event only requires the fields it defines to match so either style works. The reply now reports `matched_actions` — the InputMap actions the event actually reaches — and the server output warns when the list is empty, instead of pretending the press worked. New optional `action_name` parameter drives `Input.action_press()` / `Input.action_release()` directly for actions bound to anything (gamepad, mouse, keyboard); `keycode` and `action_name` are mutually exclusive, an unknown action is a typed error.
- **Headless runs no longer grab port 9877, and a lost port race is a warning (#5).** `--headless` runs (CI boot check, automated tests) used to open the runtime bridge too: if a played game already owned 9877 the listen failed with an `ERROR` line (failing any boot check that treats `ERROR` as fatal), and if the headless run won the race, `runtime_*` tools silently talked to the test process instead of the game. The bridge now stays dormant in headless runs unless `GODOT_MCP_RUNTIME=1` is forced (CI harnesses that really drive the bridge set it), and a failed bind in any mode is a `WARNING` instead of `push_error` — the game keeps playing without a bridge. `GODOT_MCP_RUNTIME=0` opts out everywhere. README (EN/ZH) documents both switches.
- **Tests**: `test/addon_bridges.test.ts` gained source-level guards for physical keycodes, `matched_actions`, action-name mode and the headless/opt-out/collision paths; `scripts/check-bridge.mjs` now exercises all of them against a real 4.8 engine — matched-action assertions, action-name press/release, unknown action error, plain headless run staying silent on 9877, and a forced headless bridge warning (not erroring) when another process owns the port.

## v1.13.6 (2026-12-12)
Documentation only — the transport behaviour was measured and stays as it is.

- **`-t all` now documents what it actually does when stdin closes.** Asked directly ("support stdio and http") and measured on 4.8: all three transports really do run in one process — a `/mcp` call in the middle of a stdio session leaves the stdio session working — but **closing stdin does not stop the process**: `/mcp` and `/sse` keep serving because the HTTP listener holds the event loop open (still running after 10 s; the old internal note claiming "stdio EOF shuts everything down" was wrong). `-t stdio` on its own exits 0 within ~10 ms of EOF. Both behaviours verified with the official SDK client transports, and the README (EN/ZH) now says so next to the `-t all` command instead of leaving users to discover it via a stray process holding port 3000.

## v1.13.5 (2026-12-12)
Two paths every client actually takes were wrong, and no gate looked at either of them.

- **`res://` paths were advertised but not accepted.** Tool descriptions say `"res://scripts/player.gd"` all over the catalog, so that is what clients send — but `resolveProjectPath()` handed the string straight to `path.resolve()`, which collapses `//` into `/`. Every such call silently became `<project>/res:/scripts/player.gd`: reads answered `FILE_NOT_FOUND`, and writes were worse — `create_scene(path="res://scenes/x.tscn")` created a literal `res:/scenes/` directory inside the project **and reported success**. A new `projectRelativePath()` normalises the Godot spellings (`res://`, `res:/`, `RES://`, bare `res://` = project root) at the single sandbox entry, so all 351 tools inherit the fix; `user://` and `uid://` are now rejected with a message naming the tool that understands them, instead of being mangled into a project path. Directory walks also stopped reporting `res:///scenes/a.tscn` when their base was `res://`.
- **The SSE endpoint was unusable by a standard MCP client.** `POST /sse` required an `mcp-session-id` header; the SDK's own `SSEClientTransport` never sends one — it POSTs to the endpoint URL carried by the SSE event, i.e. `/sse?sessionId=…`. Every compliant client got `400 {"error":"Missing Mcp-Session-Id header"}`. Our hand-written probe supplied the header, so the endpoint looked verified. It now accepts either the header or the query parameter, and `test/http_transports.test.ts` connects through the **official** SDK client transports (SSE and streamable HTTP) so this cannot regress quietly again.
- **`editor_health_check` no longer starts the thing it is checking.** It went through `sendEditorCommand`, whose fallback is *spawn a Godot editor* — so with no editor open it answered "Editor is reachable" (the editor it had just launched), and that editor rewrote the project's `project.godot` as a side effect of a read-only-classified tool. It now uses `probeEditor()` (probe only, never spawns), reports `EDITOR_NOT_REACHABLE` with the two ways to fix it, and returns the engine version when the bridge does answer.
- **The code writers no longer report a missing `path` as `INTERNAL_ERROR`.** `write_script` / `create_script` / `write_shader` / `write_shader_include` called `relPath.toLowerCase()` on `undefined`, turning "the call was missing its path" into a TypeError surfaced as an internal error; they now answer `INVALID_ARGUMENT` and name the expected extension.
- **Error codes for bad path spellings**: `user://`, `uid://` and absolute-path rejections refine to `INVALID_ARGUMENT`, and path traversal to `PERMISSION_DENIED`, instead of the generic `INTERNAL_ERROR` fallback.
- **Tests**: `test/path_scheme.test.ts` (14 cases) pins the spellings and the walker output; `test/http_transports.test.ts` (2) drives both HTTP transports with the official clients; `test/test_all.mjs` gained five `res://` cases that assert a write **lands in `scenes/` and leaves no `res:` directory behind**. Suite: 267 passed + 70 skipped, test_all 181/181, smoke 351 tools / 59 resources, engine audit 24/24, bridge gate PASS on 4.8.stable.

## v1.13.4 (2026-12-12)
The engine-level asset audit now runs in CI — and needed one thing CI does not have.

- **`test/smoke_all_tools.mjs` resolves Godot the way the rest of the repo does** (`GODOT_BIN` → `findGodotBinary()` → common install paths) instead of `GODOT_PATH` plus a single macOS path, and returns the existing `{ ok: false }` skip shape when there is no engine. Previously the CI unit jobs — which have no engine at all — crashed in the audit step with `ERR_INVALID_ARG_TYPE` (a `spawn(null)`) *after* all 351 tools had passed, and `main()` read `audit.ok` unconditionally, so the skip path could not have worked either. Both paths verified: engine forced away → skip line, exit 0; engine present → 59/59 loaded.
- **The audit imports resources before loading them.** A fresh checkout has an empty `.godot/imported/`, so anything a tool wrote that references an *imported* asset — `create_atlas_texture` pointing at `res://icon.svg` — fails with `[ext_resource] referenced non-existent resource`. The writer is innocent; the project has simply never been imported, and every real project has been. `godot --headless --path <sandbox> --import` now runs first (older engines that do not know `--import` are ignored, behaviour falls back). Proven by deleting `.godot` from the sandbox copy — the exact CI condition — and watching the audit go 58/59 → 59/59.
- **CI**: the integration job, the one job with a real engine, runs `node test/smoke_all_tools.mjs`, so "every file a tool wrote must load in Godot" now happens in CI instead of only on the author's machine. It earned its keep on the first run.

## v1.13.3 (2026-12-12)
A release-script bug, caught by the gate added two versions ago.

- **`npm run check:lockfile` caught its first bug, and it was ours.** The release ritual replaces the version string file by file, and inside `package-lock.json` that meant replacing *every* `"version": "1.13.1"` — which also matched `@azure/core-util` deep in the dependency tree. Its recorded version became `1.13.2`, a version npm has never published, while `resolved` and `integrity` still pointed at `1.13.1`. The CI `lockfile` job failed on exactly that on the first run after the commit; locally nothing could have shown it, because `node_modules` already holds the real package. Repaired: `@azure/core-util` back to `1.13.1` with the registry's own integrity and dependency map, and the lockfile root `version` fields synced — they had been frozen at 1.12.18 ever since the lockfile stopped being regenerated, so the next text-replace was one wide step away from hitting something else. Bumps now go through JSON, not a string replace.
- **New offline guard** (`test/structural.test.ts`): every lockfile entry's `version` must equal the version in the tarball it resolves to, and the lockfile root must carry the released version. Both fail on the broken file; no network needed, so it also runs where `check:lockfile` cannot.

## v1.13.2 (2026-12-12)
The three things CI started complaining about the moment it could install again.

- **The HTTP token no longer manufactures a project directory.** Given a `projectRoot` that does not exist, `resolveProjectPath` falls back to `path.resolve` (the target may legitimately be a file to be created), so the sandbox check passed — and `writeOrAdoptToken` then `mkdir`'d `<root>/.godot/` to store the token. A typo in `-p` therefore created a directory tree wherever the server was pointed. A missing project root is now skipped before the sandbox step, with the usual `could not persist …` warning, and the token goes to the user-level file.
- **Why the old test was green on macOS and red on Linux:** it asserted the degrade-to-memory path *via* a missing project root, counting on `resolveProjectPath` to reject it. That rejection only happens on macOS because `os.tmpdir()` sits behind the `/var → /private/var` symlink: the unresolved root and the realpath'd target stopped matching and the write was refused **by accident**. On Linux `/tmp` is a real directory, the write succeeded, and `source` was `project-file`. Local green was a false positive; the guarantee is now stated in the code, plus a platform-independent test.
- **`list_shader_node_types` asserted a word the tool never prints.** It expected `Output`, but the visual-shader catalog deliberately has no Output entry — node index 0 is each stage's built-in output, which is exactly what the tool's closing note says. The test now pins that contract instead of a word that happens to be absent.
- **`hurricane.tscn` / `hurricane.gdshader` / `hurricane.tres` are tracked again.** Three integration tests read them, while `.gitignore` still carried `test/test-project/scenes/hurricane.*` from when they were scratch files — so on a clean checkout the integration job answered `[FILE_NOT_FOUND]`. The engine-generated `.uid` sidecar stays ignored.

## v1.13.1 (2026-12-12)
CI could not install this repository. Fixed, and now gated.

- **`package-lock.json` pinned `once@1.6.0` — a version npm has never published** (published: 1.1.1 through 1.4.0, latest 1.4.0), and rewrote the `once` range of `express` and `end-of-stream` from `^1.4.0` to `^1.6.0` so the dependency graph looked self-consistent. Every clean install therefore 404s on `once/-/once-1.6.0.tgz`, and since `npm ci` is the first step of every job, **all CI jobs have failed on every push since v1.6.0** (introduced in `4f362e4`). The bogus entry kept the genuine 1.4.0 sha512 and the `express`/`end-of-stream` tarballs match upstream, so no package contents were substituted: the damage is a permanently red CI and a lockfile that only ever installs from an already-warm cache. Repaired — `once` back to 1.4.0 with the registry's own integrity, both ranges back to `^1.4.0`; verified with `npm ci` from an empty cache in an empty directory (531 tarballs, `node_modules/once` = 1.4.0).
- **Why it stayed invisible:** a development machine already holds the real `once@1.4.0` in `node_modules`, so nothing local ever requests the 404 URL. Green local tests said nothing about CI.
- **New gate: `npm run check:lockfile`** (`scripts/check-lockfile.mjs`, ~1 min, needs network). Three checks: the recorded `version` matches the tarball filename; every `resolved` tarball answers HTTP 200; every entry's `dependencies` agrees with the registry metadata for that exact version, and that version is actually published. Ranges present in only one of the two maps are ignored on purpose — npm prunes platform-specific `optionalDependencies` while writing a lockfile (`@vscode/vsce-sign-*`, `keytar`), so an absent key is normal and a changed one is not. Run against the broken lockfile it reports exactly four findings: the 404, the two rewritten ranges, and "once@1.6.0 is not a published version". Wired in as a CI `lockfile` job that deliberately does **not** run `npm ci` — that is the thing being guarded.
- **CI comment corrected**: the bridge-gate comment said 14 runtime commands; `runtime_bridge.gd` dispatches 11 (`ping`, `get_tree`, `get_node`, `set_node`, `call_method`, `emit_signal`, `input`, `freeze`, `resume`, `step`, `screenshot`).

## v1.13.0 (2026-12-12)
Catalog overhaul plus the Godot 4.8 adaptation — the tool list got 36 entries shorter without losing a single capability, and the bridge was rebuilt against 4.8 with the whole command surface driven by a real engine.

- **32 pure-alias tools hidden from `tools/list`, still callable.** 19 per-node-type `editor_set_*_param` tools were literal clones of `editor_set_node_properties` (same schema, same handler); 10 `editor_create_*` tools were clones of `editor_add_node`; `set_node_position/rotation/scale` were one-line wrappers of `transform_node`. All 32 are now registered `hidden`: clients no longer pay a tool-budget slot and a schema per wrapper, while old prompts and cached client configs keep working byte-for-byte.
- **4 dead tools retired the same way**: `editor_get_errors` / `editor_clear_errors` (their own descriptions admitted the capture buffer is always empty — the editor console is not interceptable) and `editor_get_class_doc` / `editor_search_help` (open a browser tab; `web_fetch` and the class-list tools do it better). Hidden aliases retained, error messages unchanged.
- **New env `GODOT_MCP_TOOLSETS`** shrinks `tools/list` per category (`GODOT_MCP_TOOLSETS="project,scene,script + shader"`; `all`/empty = everything). Names are matched case/spacing-insensitively against `list_tool_categories`; Meta and `Uncategorized` are always kept so the discovery entry point can never be filtered away. Hidden aliases cannot bypass the filter — `canCall()` blocks them with a message that says how to restore the category. The stdio/HTTP startup log and `get_status` report the active filter (`Tools visible: 46/387`).
- **New tool `list_tool_categories`** (Meta / Introspection): category map with visible counts + the toolsets one-liner. `get_status` now also reports the active toolset filter.
- **Registry plumbing**: `ToolRegistration.hidden`, `ToolRegistry.listAll()` / `registeredCount` / `isBlockedByToolset()`, `initToolsetFilter()`. Counts: 387 registered, 36 hidden, 351 visible by default.
- **Docs + gates**: READMEs (EN/zh) retargeted to 387/351, alias footnotes on every merged tool, the Cursor tool-limit section now points at `GODOT_MCP_TOOLSETS`; new structural gates pin the hidden-alias contract (hidden from list ⇒ findable, WRITE_TOOLS classification, filter no-bypass). Suite: 220 passing.

Godot 4.8 adaptation, verified against 4.8.stable (`6b1d9928d`) with 4.7.1.stable as the control engine.

- **4.8 removes nothing this server calls.** The `--dump-extension-api` diff from 4.7.1 to 4.8.0 deletes no class, method, property or enum entry we touch, and shifts no enum value (the only movement is the `*_MAX` sentinels gaining one). Scene/resource serialization is unchanged: resaving the same fixtures with both engines produced identical `.tscn`/`.tres`. What 4.8 *adds* and is now reachable: `EditorInterface.get_dock_by_name()` and `is_exiting()`, `Trail3D`, `VisualShaderNodeGroup*`, `StreamedTexture2D`, the physics query `*Result` classes, `Light3D.PARAM_CONTACT_SHADOW_BLUR`, `Generic6DOFJoint3D` drive limits, `Control.SIZE_MAXIMIZE`, `Image.FORMAT_ASTC_6x6`, `Animation.INTERPOLATION_MAKIMA`.
- **4.8 stable has no patch component**, and that broke the obvious parser: `godot --version` prints `4.8.stable.official.6b1d9928d`, `Engine.get_version_info().string` is `"4.8-stable (official)"` (with `patch: 0` in the same dict), the release asset is `4.8-stable` while `4.8.0-stable` is a 404. Splitting on `.` and assuming three numeric segments reads the patch as `"stable"`. All of it now goes through `src/utils/engine_version.ts` (`parseEngineVersion` / `fromVersionInfo` / `formatEngineVersion` / `versionAtLeast` / `projectFeatureTag` / `describeEngineMismatch`, `VALIDATED_ENGINE = '4.8'`), which trusts the engine's own `string` so `get_status` and `get_godot_version` cannot disagree about the same engine. `get_status` also prints the project's `config/features` tag and warns when the project was saved by a **newer** engine than the one running. 10 unit cases are taken verbatim from both engines' output.
- **New gate: `npm run check:bridge`** (`scripts/check-bridge.mjs`). Copies `test/test-project` to a scratch dir, overwrites the addon with the working-tree `addons/`, injects `godot_mcp/editor_port`, boots a real headless editor, and drives **all 115 editor commands plus all 11 runtime commands** (plus the deliberate failure paths), judging the *engine log* (`SCRIPT ERROR`, `Invalid call. Nonexistent`, `handle_crash`) instead of the reply — a typed `{"error": …}` is a pass, since most commands are deliberately called with unmet preconditions. That distinction is the point: every bug below answered `{"ok": true}` while printing an error in the editor. PASS on 4.8.0 and 4.7.1. `GODOT_BIN` picks the engine; `--editor-only` / `--runtime-only` / `--keep` for debugging. A static test now fails the build when a dispatch key is missing from the plan — the first version of the gate quietly skipped 5 of the 115.
- **CI moved to `GODOT_VERSION: 4.8-stable`** and gained a `bridge-gate` job that runs the whole bridge on a `4.7.1-stable` / `4.8-stable` matrix, so an engine-level regression fails a build instead of arriving as a user report.
- **Seven pre-existing bridge bugs, all reproducible on both engines**, found by that gate rather than by reading code:
  - **JSON parameters were coerced the way JSON does not allow.** `bool(params.get("save"))` raises `Invalid call. Nonexistent 'bool' constructor` for a string, and a bare `params.get("line") <= 0` raises `Invalid operands 'String' and 'int'`. GDScript prints one SCRIPT ERROR and keeps running with `null` — so `save`, `with_preview`, `recursive`, `grab_focus`, `line`/`column`, `enabled` and `confirm` all answered `{"ok": true}` having done nothing. Added `_param_bool()` / `_param_int()` (accepting `true`, `"true"`, `1`, `"1"`, `"false"`, `"0"` …) and routed every numeric/boolean parameter through them.
  - **`run_gdscript` could not run statements.** It only evaluated an expression, so any loop, `var` declaration or `print` failed. It now wraps the snippet in a temporary `@tool extends RefCounted` script, compiles and runs it (returning `return` values, with `await` reported as pending) and reports compile errors as typed errors instead of console noise.
  - **The five debugger tools invented success.** `debug_break` called `stop_playing_scene()` — it stopped the game and reported a breakpoint hit — and `get_stack_trace` / `get_debug_variables` returned empty objects that read like “no locals”. They now return an explanation pointing at what does work: breakpoints (`editor_set_breakpoint`) are stored by the script editor and the running game stops on them, and `runtime_freeze` / `runtime_step` control the running game. Stated precisely, stepping is **unimplemented**, not impossible: `EditorInterface` has no debugger method on any 4.x (nothing debug-related in the 4.0–4.7 docs or the 4.8 extension-API dump) and `ScriptEditor` has no `debug_step()`; the remaining public route is an `EditorDebuggerPlugin` registered through `EditorPlugin.add_debugger_plugin()` driving `EditorDebuggerSession.send_message()`, i.e. the internal debug-message protocol of the editor, which no release documents as API. Fine to build later; not fine to fake.
  - **`reload_addon` could take the editor down with it.** Reloading `plugin.gd` from inside `plugin.gd` produced `SCRIPT ERROR: Internal script error! Opcode: 4`, and the tempting alternative (`set_plugin_enabled(false)` → `true`) memdeletes the plugin instance that is *running the TCP bridge* — on 4.8 that is `Bad address index. at: _send_error` followed by `signal 11`, i.e. the editor vanishes. Moved to `addons/godot-mcp/addon_reloader.gd`: a separate `@tool` script (non-`@tool` scripts cannot be instantiated in an editor build) that swaps the scripts in place with `CACHE_MODE_REPLACE` + `reload(true)`, after compiling the new source on a throwaway `GDScript` so a broken file cannot brick a working plugin.
  - **`open_dock output` opened the script editor and said ok.** It now uses 4.8's `get_dock_by_name()` and opens any dock by title (`FileSystem`, `Inspector`, `Import`, `Output`, `Debugger`, `Audio`, `Animation`, `TileSet`, `3D`, `2D`, `GridMap`, `TileMap`, verified live; `Node` / `SceneTree` / `Navigation` / `Shader` only exist while their main screen is active), with alias handling for what users actually type. On 4.7 and older it says the one honest thing: only the main screens can be switched.
  - **Engine calls newer than the loading engine killed the whole plugin.** GDScript resolves `EditorInterface.get_dock_by_name()` at *load* time, so on 4.7 it is a parse-period error that no `has_method()` can guard, and the entire command table disappears. Added `_ei_has()` / `_ei_bool()` / `_ei_float()` / `_ei_string()` (via `Object.call()`, which skips static resolution) and moved the post-4.4 calls behind them: `get_editor_language` (4.6), `is_node_3d_snap_enabled` and the three `get_node_3d_*_snap` getters (4.6). `editor_get_3d_snap` returns a note on an engine that cannot answer, rather than a plausible zero.
  - **Two error messages told users to upgrade for the wrong reason**: `close_scene` claimed 4.6+ (it exists since 4.5) and `get_unsaved_scenes` claimed 4.4+ (it is 4.7). Both version claims now come from where each stable release's `class_editorinterface.rst` first documents the method, and are pinned by the gate below.
- **New static guard `test/addon_bridges.test.ts`** carries that version table and fails the build if any method newer than 4.5 reappears as a static `EditorInterface.<method>()` call — string literals and comments are stripped first, and a self-test proves the detector still detects. A sibling test asserts `test/test-project/addons/godot-mcp` is byte-identical to `addons/godot-mcp`, because a stale build-time copy means the engine under test is running yesterday's plugin.
- **`project.godot` bridge settings are documented as they are stored**: keys are section-relative, so the file says `editor_port` under `[godot_mcp]` while the code reads `godot_mcp/editor_port`. Also fixed the test project's own illegal value (`rendering_method.mobile = "gl_compatible"` → `gl_compatibility`) and moved its feature tag and csproj SDK to 4.8.
- **READMEs (EN/zh)** gained an Engine Versions table (which capability needs 4.5 / 4.6 / 4.7 / 4.8), the `[godot_mcp]` snippet, the honest debugger story in the hero/features/recipes/limitations/FAQ (the “step through the debugger” pitch replaced with what actually runs), and `npm run check:bridge` in Development. Auditing the rest of the docs against the code corrected three numbers that had drifted: the Node.js requirement still said **18** while `package.json` has demanded `>=20` since 1.12.x; the FAQ counted **123** live editor tools where the registry registers **140**; and the plugin-free count went from a vague “over 220” to the actual **236** (387 − 140 editor − 11 runtime). Suite: 248 passing, 70 engine-gated.

## v1.12.18 (2026-10-24)
- **`-p .` now resolves to an absolute path.** Codex, Claude Desktop and friends launch the server with "cwd = your project" and the documented config is `-p .`; that literal `.` was stored as-is, so `get_status` reported `Project root : .` — the one line you read when something is broken, carrying no information at all. `resolveProjectRootArg()` now calls `path.resolve()` (and is exported, so the behaviour is unit-tested for `.`, `./`, `..` and absolute paths).

## v1.12.17 (2026-10-22)
Documentation pass — no behaviour change.

- **The README stopped carrying a changelog in its own body.** "Upgrading to the latest version" had accumulated one ~4,000-character paragraph restating every release since 1.12.3. It is now a five-row "What's new" table plus links to `CHANGELOG.md` and the releases page, so the version history lives in exactly one place.
- **Stale numbers corrected**: read-only mode blocks 223 tools (said 218), the test suite is 276 tests / 206 runnable (said 224 / 154), and the pinned-version examples and VSIX artifact name no longer hardcode `1.12.3` (the VSIX is now `godot-mcp-<version>.vsix`).
- **Removed a duplicated CLI table**: the Development section had an abridged copy of the flags that could drift from the full table. It now links to the one in the installation section.
- **Client count is honest**: 21 named client setups, not 22.
- **`Editor Commands (140 tools)` → `Editor Tools (140 tools)`** with a note that the plugin implements 115 bridge commands, since the two numbers are different things.
- **Header shows the logo** (`godot.png`, already in the repo) and the table of contents now covers Limitations / FAQ / License.
- **New gate `test/readme_links.test.ts`**: verifies every `](#anchor)` in both languages resolves against the real headings (GitHub's slug rules), that the two versions link to each other, and that no local absolute path or hardcoded VSIX version leaks into the docs.

## v1.12.16 (2026-10-22)
First round of validation against a **real, pre-existing project** (`/Users/Fair/godot_mcp_test`, Godot 4.7.2). It immediately surfaced two gaps the synthetic fixtures could not.

- **`create_scene` can now create any root class** via the new optional `root_type` (`CharacterBody3D`, `Area2D`, `Node`, …). The old fixed enum (`Node2D|Control|Node3D`) made it impossible to create, say, a player scene — and there was no way to fix it afterwards, because…
- **`modify_node` no longer writes structural keys as properties.** `modify_node({properties: {type: "CharacterBody3D"}})` used to emit `type = CharacterBody3D` as a property line: the node type did not change, the file gained an invalid property, and the tool answered "modified". `type` / `name` / `parent` / `instance` / `owner` / `index` / `groups` are now rejected (dropped if mixed with real properties, with an error when they are all that was asked for), and the message points at `add_node` / `remove_node` / `rename_node`.
- **Repaired a real project scene that earlier versions had corrupted.** Its `player.tscn` contained `id="1_player_script"`, `shape = SubResource("res://shapes/root_shape.tres")`, `script = ExtResource("res://player.gd")`, child nodes without `parent="."`, and a truncated tail — the accumulated scars of several fixed bugs (id double-quoting, a `res://` path smuggled into `SubResource()`, a path used where an id belongs). Rebuilt with the current tools (`create_scene` + `add_node` + `attach_script` + `set_collision_shape`) and verified by instantiating it in Godot: `CharacterBody3D` root, `Head/Camera3D` resolves, script attached, capsule shape present. The project-wide engine audit went from 18/19 to **19/19 loadable**.
- Test count: `test/tool_correctness.test.ts` now 22 cases (root_type, template still working, rejection paths, and the structural-key guard).

## v1.12.15 (2026-10-22)
Tool-by-tool correctness audit, with the engine as the judge: smoke now loads every file the tools wrote in real Godot and fails the build when one of them is unparsable. That check found most of the bugs below.

- **New gate: engine-level asset verification.** `test/smoke_all_tools.mjs` seeds the input fixtures the tools expect (`scenes/_smoke.tscn` with a `CollisionShape2D`, `_smoke.gd`, shaders, `default_bus_layout.tres`) so write tools run against real content instead of "File not found", routes arguments through the same normalisation the server uses (`resolveToolArguments`), and finally runs headless Godot over every `.tscn/.tres/.gd/.gdshader` produced. Unparsable output now fails the run. (The audit loads its own script only in a child process — loading the running script deadlocks Godot.)
- **`create_gradient` wrote files Godot cannot parse**: `PackedColorArray` stores **flat floats**, not `Color(...)` constructors → `Parse Error: Expected float in constructor`. Colors are now flattened, and `Color(...)`/`#hex` inputs are converted.
- **`create_noise_texture` ordered blocks illegally**: it referenced a `SubResource` before declaring it (`Condition "!int_resources.has(id)"`). The `[sub_resource]` block now precedes `[resource]`, and the summary no longer prints `undefinedxundefined`.
- **`create_atlas_texture` emitted a dangling reference and ignored its main argument**: it referenced `ExtResource("1_atlas")` without declaring it, never used `atlas_texture`, and happily produced an unloadable file. It now declares the real path, refuses to write when the texture does not exist, and requires `atlas_texture`.
- **`create_world` could emit `res://res://…`** when called with a `res://` environment path, and carried a dead double-assignment branch.
- **`set_collision_shape` mislabelled external resources**: the `ext_resource type` was taken from `shape_type` instead of the file, so pointing it at a PhysicsMaterial wrote `type="BoxShape3D" path="…material.tres"` — an unloadable scene. It now reads the real type from the file header, rejects non-shape resources, refuses missing files, and accepts bare node names (it previously required `Main/Col`, while every other tool accepts `Col`).
- **Non-numeric transforms corrupted scenes**: `set_node_rotation(node_path: ".", value: "smoke")` wrote `rotation = smoke` verbatim. `position`/`rotation`/`scale` values are now validated token by token, and nothing is written when they are invalid.
- **`"."` is the scene root everywhere.** `findNodeByName` / `findNodeByPath` now accept `.`, `./` and `""` as the root (new `isRootPath` / `sceneRoot` helpers), `transform_node` lost its private inline finder, and `attach_script`, `load_sprite`, `set_node_position/rotation/scale`, `set_shape_points`, `set_collision_shape` all agree on node-path semantics.
- **`write_script` / `write_shader` / `create_script` / `create_shader` refuse mismatched extensions.** They used to write shader or GDScript source into whatever path they were given — including over a `.tscn`, which destroyed the scene while answering "written".
- **Error codes are refined instead of always `INTERNAL_ERROR`.** 200+ handlers wrap failures as `INTERNAL_ERROR`; `refineErrorCode()` now upgrades filesystem hints (`ENOENT` → `FILE_NOT_FOUND`, `EACCES` → `PERMISSION_DENIED`), type mismatches (`File is not a TileSet`, `Node "." is Node2D, not Sprite2D` → `INVALID_ARGUMENT`) and missing prerequisites (`No AnimationPlayer node found` → `NOT_FOUND`). Smoke went from 28 blanket `INTERNAL_ERROR`s to 6 genuine ones.
- **Synonym aliases grew the small exact groups** used in practice: `signal`/`signal_name`, `param`/`param_name`, `property`/`property_name`, `func_name`/`function_name`, `var_name`/`variable_name`, `var_type`/`variable_type`, `source`/`source_path`, `destination`/`dest_path`/`target_path`. When a tool takes exactly one path, any specific path spelling now maps to it (`write_script(script_path=…)` works); the reverse (specific → specific) is still never guessed.
- Tests: new `test/tool_correctness.test.ts` (18 cases) pins the root-path semantics, ref-flattening, sub-resource ordering, extension guards, numeric validation, ext_resource typing, the "no dangling `ExtResource`/`SubResource` and nothing declared after use" invariant, and the error-code refinements.

## v1.12.14 (2026-10-22)
Naming pass: the parameter names grew organically (`path` in 116 tools, `scene_path` in 79), so the same concept was spelled differently depending on which tool you called. Renaming the keys would break every existing client, so instead the server now accepts the synonyms — both spellings work, and nothing that worked before stops working.

- **Synonym aliases** (`src/utils/naming.ts`): when a tool takes exactly one file path, `path` / `scene_path` / `file_path` / `output_path` are interchangeable in both directions (`add_node(path=…)` and `create_scene(scene_path=…)` both work). The same applies to the small exact groups `name`/`new_name`/`node_name`/`root_name`, `type`/`node_type`, `parent_path`/`parent_node_path`, `value`/`property_value`, `method`/`method_name`. The canonical key advertised by `tools/list` is unchanged.
- **It refuses to guess when guessing could be wrong.** A tool with two different paths (`attach_script` = scene + script, `load_sprite` = scene + texture) gets no generic alias at all — `path` stays a validation error there rather than being silently bound to one of them.
- **Conflicting spellings are rejected, not silently resolved**: sending `scene_path="a.tscn"` together with `path="b.tscn"` returns `Ambiguous arguments for "add_node" …`, while the same value under both keys is de-duplicated.
- Aliasing runs after the camelCase→snake_case normalisation, so `{scenePath, nodeType}` and `{path, node_type}` are handled by the same step and cannot fight each other.
- `test/tool_metadata.test.ts` covers both directions, the ambiguous case, the conflict, and the de-duplication; verified again over a real stdio round-trip (alias call succeeds, canonical call still succeeds, conflict is reported).

## v1.12.13 (2026-10-21)
Editing-experience pass: the tools now describe themselves accurately to a client, and a wrong argument tells you how to fix it instead of leaving you guessing.

- **Every tool now carries MCP `annotations`** (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) plus a human-readable `title`. They are *computed* from the tool name and `WRITE_TOOLS`, so they cannot drift from the read-only whitelist — a test asserts `readOnlyHint === !isWriteTool(name)` for all 386 tools. Before this, clients had to treat every tool as potentially destructive and prompt on every call.
- **Self-healing validation errors.** Zod silently drops unknown keys, so `add_node({path: ...})` used to produce only `scene_path: Required` — with no hint that `path` had been ignored. The error now lists the missing required parameters, the full accepted signature (required vs optional), and names each dropped key with a suggestion when it is recognisably a rename (`path` → `scene_path`, `node_type` → `type`). Verified over a real stdio round-trip.
- **`search_tools` prints the call signature**: `add_node(scene_path, name, type, …) — … [Scene]`. Previously only the name and a one-liner, which left the model guessing parameter names (and burning a round-trip per guess). The tip line also points at `get_status` for editor/runtime availability.
- **`get_status` now reports the resolved project root, the read-only state, and the category count.** `INTERNAL_ERROR`'s suggested fix said "get_status reports the resolved project root" — it did not. It does now.
- **`editor_get_errors` / `editor_clear_errors` no longer pretend to work.** The plugin has never captured the editor console (Godot exposes no public hook for it), so "Errors (0)" was a lie that could make an agent ship broken code. The response and the tool descriptions now say the console is not intercepted and point at `validate_script` / `validate_shader` / `read_game_log` / `monitor_output`.
- **Editor copy/paste was broken twice over**: `paste` called `parent.add_child(node)` and *also* registered the same call as the undo action's `do_method`, so `commit_action()` added the node twice ("already has a parent"); and `copy` stored only type/name, so the property-restore loop always received an empty dictionary — a pasted node was a blank copy of its own type. Copies now carry serialized properties, paste lets the undo system do the tree insertion, and non-restorable object properties (`<GDScript#…>`) are skipped instead of spamming the console.

## v1.12.12 (2026-10-21)
A correctness / "stop reporting false success" pass, from a full audit of the transports, the tool layer, and both GDScript bridges.

- **Fixed: `attach_script` wrote scenes Godot cannot parse, and reported success.** It set `script = ExtResource("<id>")` without ever registering an `[ext_resource]` entry, so the scene failed to load ("Unexpected end of file") — while the tool answered `Script "..." attached`. It now registers (or reuses) the `ext_resource` and references it by id, the same way `load_sprite` already did. Verified with a real Godot load: the scene instantiates and `Enemy.get_script()` resolves.
- **Fixed: `editor_pause_project` could kill the bridge.** The plugin runs inside the editor's own `SceneTree`, so pausing it stopped the plugin's `_process` — the TCP/stdin polling died and only an editor restart recovered, while the game (a separate process) was never paused anyway. The command now returns an explicit error pointing at `runtime_freeze` / `runtime_unfreeze`, and the plugin sets `process_mode = PROCESS_MODE_ALWAYS` so nobody else can switch it off either.
- **Fixed: the editor bridge ignored the documented project settings.** `plugin.gd` reads `godot_mcp/auth_token` and `godot_mcp/editor_port` from `project.godot`; the server only read `GODOT_MCP_TOKEN` and hard-coded port 9876. Configuring the token the documented way therefore produced "Unauthorized" on every command. The server now reads both settings (env still wins) before opening any connection.
- **Read-only mode was leaky (218 → 223 blocked tools).** `editor_open_asset`, `editor_open_script_at_line`, `editor_open_dock`, `editor_focus` and `monitor_output` change editor state or clear the output buffer but were not in `WRITE_TOOLS`. Docs/help text updated, and every `editor_*` tool must now be classified explicitly (write or read-only) by a structural test — a new editor tool that is not classified fails the build.
- **Fixed: addon sync ignored `--read-only` and skipped the path sandbox.** It wrote into the project even in read-only mode and resolved the target with a bare `path.join`. It now refuses in read-only mode and goes through `resolveProjectPath`. It also deletes stale files (newer versions no longer ship them), which previously made the "out of date" verdict permanent and reloaded the plugin on every editor start.
- **Fixed: `simplify_polygon` claimed to write the result back.** It only returns the reduced point list; the description said "and write it back".
- **Fixed: several tools reported success when every operation failed.** `clear_game_logs` returned "Deleted 0 log file(s)" when every `unlink` failed, and `fix_missing_uids` returned "UID Fix Complete: 0" when every file failed. Both now report failure. `configure_file_logging` also rejects absolute/`..` `log_path` values (Godot resolves them as real filesystem paths — that is how `read_game_log` could read outside the project).
- **Fixed: SSE disconnects recursed.** `transport.onclose` called `server.close()`, but the SDK's `SSEServerTransport.close()` unconditionally calls `onclose` again — client disconnect therefore recursed until `RangeError: Maximum call stack size exceeded`. The handler now only cleans up the registry, and it is guarded against running twice.
- **Hardened the HTTP transport:** `server.connect()` is inside the try/catch (a throw there used to escape as an uncaught exception), idle Streamable HTTP sessions are reaped after an hour (previously a client that vanished without closing leaked a `Server` forever), `/health` decides whether to echo `projectRoot` from the peer address rather than the bind address, shutdown now waits for the listener to close, and the token value is printed only when it is first generated instead of on every start.
- **CLI:** `--port` validates its argument (previously `--port abc` produced `ERR_SOCKET_BAD_PORT` deep inside `listen()`), `--enable-plugin` rewrites `project.godot` with a section-scoped edit instead of string concatenation that could emit a malformed `editor_plugins]` header, and the `--help` HTTP examples now show the `Authorization` header they require.
- **GDScript:** `emit_signal` with 2+ arguments no longer passes the whole `Array` as one argument (Godot 4 has no `emit_signalv`, so the arguments are expanded explicitly); runtime-bridge error responses now carry the request `id` so the server does not wait the full timeout; the runtime receive buffer is capped at 1 MB; a second concurrent TCP client to the editor bridge is rejected with an explanation instead of hanging; `health_check` reports the real command count (115, it claimed 117); `get_editor_camera` and the `output` dock no longer invent data or fake success.

## v1.12.11 (2026-10-18)
- **The HTTP auth token is now persistent instead of per-start.** v1.12.10 made `/mcp` and `/sse` always require a bearer token, but generated a fresh `randomUUID()` on every start — so a local HTTP client already configured with the previous token got `401` after each restart, and the only way to recover was to scrape the new token out of stderr. Now: if `GODOT_MCP_TOKEN` is unset, the token is generated once, written to `<project>/.godot/mcp_http_token` with mode `0600`, and reused on every later start (`.godot/` is already git-ignored by Godot). When no project root is known it falls back to `~/.godot-mcp/http_token`.
  - Resolution order: `GODOT_MCP_TOKEN` → project file → user-level file → new token. A non-loopback bind still requires the env var to be set explicitly.
  - The write stays inside the sandbox: the project path goes through `resolveProjectPath`, so a `.godot` symlinked outside the project is rejected (the token then falls back to the user-level file rather than being written wherever the symlink points).
  - Concurrency-safe creation (`wx`); a token file whose content is not valid hex is treated as absent and rewritten instead of being used as-is. Persisting never becomes fatal: an unwritable location degrades to an in-memory token with a warning on stderr, and auth is never silently disabled.
  - `test/http_token.test.ts` covers env precedence, create-then-reuse, corrupt-file repair, the user-level fallback, the symlink escape, and the unwritable-location degradation.

## v1.12.10 (2026-10-18)
- **Fix: `get_status` reported a running game as "not running / not enabled".** The `probe_runtime` option is documented as probing the live-game bridge on port 9877, but it never probed: it first called `isGameReachable()`, a flag written only on a successful socket connect and valid for 5000 ms. Whenever no `runtime_*` command had been issued in the last five seconds, the gate returned `false` and the real `ping` behind it was skipped, so a game that was demonstrably alive (`runtime_get_tree` answered) got reported as down — a health check that lied. The cache is gone: `isGameReachable()` was replaced by `probeGameRuntime()`, which always opens the socket and sends a real `ping` with its own 2 s timeout (a refused loopback connect returns immediately, so `get_status` stays fast). The result is now three-state and reported honestly: `not running / not enabled` (port closed), `reachable (... accepts connections but ping failed: ...)` (port open, no reply — stuck autoload or another process on 9877), or `connected (game running)`.
- Also hardened the runtime socket: the connect-phase `error` handler is now removed once connected and replaced by a persistent one. Previously only the *first* post-connect socket error had a listener, so a second one (e.g. `ECONNRESET` after the game quits) would surface as an uncaught `'error'` event and kill the whole MCP server.
- Regression tests (`test/runtime_probe.test.ts`) drive the real TCP path against a fake bridge on 9877: not-reachable, the 5.5 s wait that used to flip the answer, "port open but ping unanswered", and `probe_runtime: false`.
- **Security (from PR #3, merged upstream):** the HTTP transports no longer run unauthenticated by default. `/mcp` and `/sse` always require a bearer token; when `GODOT_MCP_TOKEN` is unset the server generates a one-time random token at startup and prints it to stderr. Note this changes local usage: an HTTP client configured without a token now gets `401`, and because the generated token is fresh on every start you should set `GODOT_MCP_TOKEN` yourself for anything non-interactive. README (EN/ZH) updated to match.

## v1.12.9 (2026-10-03)
- **Fix: SSE transport crashed the whole server on the first connection.** `GET /sse` called `transport.start()` right after `server.connect(transport)`, but the SDK's `connect()` already starts the transport — the duplicate `start()` threw `SSEServerTransport already started!`. Because the exception was unhandled inside an async Express handler, it took down the whole process, which also killed the stdio and streamable-HTTP transports in `--transport all`. Removed the duplicate `start()`, wrapped the handler in try/catch, and dropped a `res.setHeader('Mcp-Session-Id')` that ran after the response headers had already been sent (`ERR_HTTP_HEADERS_SENT`). Verified end-to-end: GET /sse → session id → POST /sse → initialize response over the stream, server stays up.

## v1.12.8 (2026-10-03)
- Removed the outdated `test/test_editor.mjs`. It predated the method-name change and called the editor bridge with a stale `editor_` prefix (45 call sites), so three of its own assertions always failed against a live editor. Its coverage was fully absorbed into `test_editor2.mjs` in v1.12.7, which is the authoritative editor-bridge suite (66/0 against a live editor).

## v1.12.7 (2026-10-03)
- `test_editor2.mjs` (the authoritative editor-bridge suite): backfilled 18 editor methods that only the outdated `test_editor.mjs` exercised (`get_info`, `get_rect`, `get_project_directory`, `read_current_scene`, `save`, `get_method_list`, `get_class_list`, `list_node_signals`, `create_folder`, `get_dependencies`, `get_input_map`, `get_autoloads`, `get_class_properties`, `get_class_signals`, `get_recent_scenes`, `get_errors`, `get_camera`, `set_camera`, `toggle_snap`). Editor-bridge coverage is now 66/0 against a live editor, and v2 fully supersedes v1.

## v1.12.6 (2026-10-03)
- **Fix: `test_runner.mjs` false failures + fixture pollution.** Two `async` handlers (`get_godot_version`, `is_editor_running`) were called without `await`, so the harness read `.content[0]` off a Promise and reported `Cannot read properties of undefined` — the handlers themselves were fine. `add_audio_bus` wrote `TestBus` directly into the tracked `default_bus_layout.tres` fixture and never removed it, so every run after the first failed; it now operates on a throwaway copy. `test_runner` is now 70/0 and idempotent across repeated runs, with the fixture staying clean.

## v1.12.5 (2026-10-03)
- **Fix: MCP stdio connection closed (-32000) on startup.** The addon self-update feature added in v1.12.4 logged status messages with `console.log`, which writes to **stdout**. In stdio transport, stdout is the exclusive JSON-RPC protocol channel, so those log lines corrupted the stream and MCP clients (VS Code / Claude Desktop / Cursor) closed the connection immediately. All self-update status logs now go to `console.error` (stderr), keeping stdout clean. No behavior change — only where the logs are written.

## v1.12.4 (2026-10-02)

Added — addon self-update on project open

- The editor plugin now detects a stale addon automatically. When a Godot project
  opens (the plugin loads / the bridge connects), `plugin.gd` reports its own
  `PLUGIN_VERSION` and `Engine.get_version_info()` to the MCP server.
- The server compares its bundled addon with the one in the project **by content**
  (SHA-1, not version string) via `src/utils/addon_sync.ts`, and, if they differ,
  overwrites the project's `addons/godot-mcp` with the server's copy — the same
  logic `scripts/sync-addons.js` uses. It also syncs once at startup
  (`initEditorBridge`), so even an addon that currently fails to parse gets fixed on
  disk before the next editor launch.
- After a sync that changed files, the server sends a `reload_addon` command; the
  plugin best-effort reloads itself (disable → re-enable via
  `EditorInterface.call("set_plugin_enabled", ...)`) and shows a toast. This means
  you can no longer get stuck on a broken older addon: opening the project pulls the
  matching, fixed addon from the running server.

## v1.12.3 (2026-09-28)

Fixed — addon failed to load on some Godot versions

- `addons/godot-mcp/plugin.gd` called `EditorInterface.get_unsaved_scenes()` and
  `EditorInterface.close_scene()` directly. Those methods are not present in every
  Godot 4.x build, and GDScript resolves a missing method on a singleton class as a
  *static* lookup — so the script failed to **parse** with
  `Static function "get_unsaved_scenes()" not found in base "GDScriptNativeClass"`
  and the whole addon refused to load. The `has_method(...)` guard could not help
  because the error is raised at parse time, before any code runs.
- Both calls now go through `EditorInterface.call("...")`, which is a universal
  `Object` method and parses on every Godot 4.x. The existing `has_method` guard
  still skips the call at runtime when the method is absent, so the feature degrades
  gracefully (returns an error dict / omits the field) instead of crashing the load.

## v1.12.2 (2026-09-21)

Internal cleanup release: dev tooling plus a de-duplication pass. No tool was added or removed and no
tool signature changed — the only behavioural changes are the bug fixes listed at the end.

### Added — ESLint
- `eslint.config.js` (flat config, ESLint 10 + typescript-eslint 8), with `npm run lint`,
  `npm run lint:fix` and `npm run lint:errors`. CI gained a lint step.
- The rules are chosen for real defects rather than style: `no-empty` (no silent `catch {}` — this
  codebase has been bitten by it twice), `no-unused-vars`, `no-fallthrough`, `no-unreachable`,
  `no-dupe-keys`, `no-constant-condition`, `prefer-const`.
- `@typescript-eslint/no-explicit-any` is a **warning**, not an error: there are ~470 existing `any`
  uses and turning those into errors would bury the findings that matter. It is a tracked cleanup
  item, not a passing grade.
- Turning the rules on found and fixed 38 real issues in `src/`: dead imports, unused locals, a
  write-only variable, `catch {}` around socket teardown, and a swallowed `cause` on a thrown error.
  Two notable ones: `src/tools/inspector.ts` carried a 29-line `LIGHT_PARAM_LABELS` table that nothing
  referenced, and `src/tools/editor.ts` declared a timer after registering the callbacks that clear it.

### Changed — vitest 2 → 5
- Upgraded to `vitest@5` (with the matching `vite@8` peer). This clears the remaining dev-chain
  advisories: `npm audit` now reports **0 vulnerabilities** for the whole tree (production was
  already clean). The suite runs slightly faster as well (2.4s → 1.8s).

### Changed — de-duplication
- **New `src/utils/scene_walk.ts`** replaces 18 hand-rolled scene-tree traversals. The node-type
  filter version existed 5 times (3 byte-identical) and the "visitor" version 12 times; the three
  `findNode` variants are now `findNodeByName` / `findNodeByPath`. The new traversal also carries a
  cycle guard — a malformed tree used to be able to blow the stack and take the whole server down.
- **New `src/utils/scene_files.ts`** with `forEachScene` / `forEachResource`, replacing 21 copies of
  "list `.tscn` → `resolveProjectPath` → `readTextFile` → `parseScene`". Every tool now goes through
  one place, so a new tool cannot forget the path sandbox, and error handling is decided once.
- **`src/tools/export_presets.ts`** split out of `project.ts` (1257 → 793 lines): parsing,
  serialisation, platform constants and the three export-preset writers are self-contained.
- **`src/tools/editor_bridge.ts`** split out of `editor.ts` (1471 → 1119 lines): the TCP/spawn
  transport, health probe and teardown. The ~110 `editor_*` tools only ever needed
  `sendEditorCommand()`, so they no longer sit next to socket handling.
- `cfgValue()` moved to `config_parser.ts` (it is used by both project config and export presets)
  and now shares `cfgQuote()` for the string case.

### Fixed — two latent bugs found while refactoring
- **`generate_cohesion_report` counted wrong on multi-root scenes.** `doc.nodes.flatMap(n => …)`
  ignored its callback argument and counted the *entire* tree once per root, so a scene with two
  roots reported double. Godot scenes normally have a single root, which is why nobody noticed.
- **The same function parsed every scene file twice.** Node-type counting was written against an
  empty-array filter that could never match anything, so a second full pass had been added to
  "re-count node types properly". The first pass is fixed and the second pass is gone — one less
  read+parse of every scene in the project.
- **`set_shape_points` could miss a node.** Its local `findNode` returned as soon as it found a
  name match whose subtree did not contain the rest of the path, so a same-named sibling later in
  the list was never tried. `findNodeByPath` checks each candidate properly.

### Docs
- `README` / `README-zh`: added `npm run lint` to the Development commands.

## v1.12.1 (2026-09-21)

### Fixed — a documented command that did not exist
- **`--version` / `-v` was never implemented.** Both READMEs tell you to run `npx @yanhuifair/godot-mcp --version` to check your version, but the flag was silently ignored as an unknown argument — so the process went on to start the stdio server and just sat there waiting on stdin, which reads as "the command hung". It now prints the version and exits. The version is read from `package.json` at runtime rather than duplicated as a second constant, and a regression test runs the built CLI to assert it prints the right version **and terminates**.
- The doc-drift test suite now also guards this: any flag the README advertises has to exist.

### Docs
- `README-zh.md`: fixed `拒绝218` → `拒绝 218` (4 places) and the matching `--help` typo.

### Fixed — one more silent drop
- The runtime bridge had the same `catch {}` around `JSON.parse` of incoming frames that the editor bridge had, so a malformed frame was dropped in silence and the pending call waited out its timeout. It now logs, like the editor bridge.

## v1.12.0 (2026-09-21)

### Security — full audit, three sandbox escapes fixed (all proven by PoC)

Every item below was reproduced with a runnable proof-of-concept before the fix and re-run after it.

- **Arbitrary file read via `log_path` (high).** `read_game_log` resolved `debug/file_logging/log_path` from `project.godot` and, for an **absolute** path, read it verbatim — with no sandbox check at all. A cloned, untrusted project could set `log_path="/etc/hosts"` and the tool returned the file (`isError: false`). It also bypassed the `.godot/export_credentials.cfg` guard, and because `read_game_log` is *not* a write tool, `--read-only` (the mode the README recommends for unfamiliar projects) did not stop it. All four path forms are now sandboxed: `user://` inside the Godot user-data dir, `res://` and relative paths inside the project root, and absolute paths only if they land inside one of those two — re-checked through the standard sandbox so the credentials guard still applies.
- **Config injection → code execution (high).** `write_project_config` passed `section` / `key` / `value` straight into `project.godot` line by line. A newline in `value` injected a whole new section — e.g. `[autoload] Evil="*res://evil.gd"`, and autoloads execute on editor/game start. Line breaks are now rejected for all three fields, section/key names are validated against structural characters, and the export-preset / autoload / log-path writers escape their values (`cfgQuote`). `cfgValue` no longer passes a multi-line quoted or `Object(...)` literal through untouched.
- **Symlink write escape (medium).** `resolveProjectPath` only called `realpathSync` when the target already existed, so a symlinked directory inside the project passed the prefix check and writes followed the link outside the root. The parent chain is now realpath-resolved even for not-yet-existing targets. Case-insensitive prefix comparison is also limited to Windows/macOS, so a sibling `/a/PROJ` can no longer impersonate `/a/proj` on Linux.

### Security — hardening
- `GET /health` no longer discloses the absolute `projectRoot` unless the request is loopback or carries a valid `GODOT_MCP_TOKEN` (it is intentionally unauthenticated for probes, but must not leak paths on a LAN/remote deployment).
- `list_projects` accepted any `directory` and enumerated up to 4 levels deep, echoing absolute paths. It is now confined to the project root and the server working directory; `GODOT_MCP_SCAN_ROOT=<dir>` widens it deliberately.

### Fixed — silent failures that produced false success
- `edit_scene` skipped operations whose `node_path` did not resolve and reported success regardless: removing a nonexistent node printed `- removed "X"` while the file was untouched. `editScene` now returns a report, every caller surfaces "Not applied", and a batch where **nothing** applied returns an error instead of a success message. Unknown actions are reported too.
- `list_missing_uids --check-only` could print `All N files have UIDs.` while some files had failed to read. Unreadable files are now counted and listed as `status UNKNOWN`.
- Unreadable directories/files during `list_project_files`, `search_in_project` and `findFilesByExtension` are no longer treated as "empty"; they are logged to stderr.
- `read_export_presets` reported a permission/IO error as "No export_presets.cfg found in this project" (i.e. "your export config is gone"). Only a genuine `ENOENT` says that now.
- Malformed JSON frames from the editor plugin are logged instead of dropped silently (which left the caller waiting for the 30 s TCP timeout).

### Fixed — `project.godot` round-trip damage
- `serializeConfig` moved **all** comments to the top of the file, losing which section each belonged to, and dropped blank lines — so writing a single key reshuffled the whole file. Comments are now anchored to the key they follow and emitted in place; section spacing matches Godot's own writer. Round-trips are byte-stable.
- Writing a plain unquoted value (e.g. `My Game`) produced invalid `project.godot` syntax; such values are now written as proper string literals.

### Fixed — error reporting
- `INTERNAL_ERROR` (the busiest code by far — 236 call sites) had **no** entry in `SOLUTION_MAP`, so the most common errors returned zero repair hints. Added, along with `BINARY_UNSUPPORTED` and `PROCESS_ERROR`.
- `read_resource` reported a binary `.res` as `INTERNAL_ERROR` ("server broke") instead of `BINARY_UNSUPPORTED` ("unsupported format").
- Process failures in `launch_editor` / `run_project` / `stop_project` now use `PROCESS_ERROR`, and CLI failures use `GODOT_CLI_ERROR`, instead of everything being `INTERNAL_ERROR`.

### Tests
- New `test/sandbox.test.ts` (20 tests): path traversal, symlink escape (read **and** write), credentials-file access, `log_path` boundary cases, config-injection attempts, comment placement and round-trip stability, and the `edit_scene` false-success cases. Previously **nothing** in `test/` covered the path sandbox — which is why the symlink escape went unnoticed.
- New doc-drift gates in `test/structural.test.ts`: the shields badge, hero heading, stated total, the per-category table sum (and its row count) in both READMEs, and `package.json`'s `description` must all equal the real registry count. This immediately caught `package.json` still advertising "358 tools" on npm. Also asserts every `src/**/*.ts` keeps its licence header.
- `test/smoke_all_tools.mjs` printed `PASSED` but never exited (the stub servers kept the event loop alive) — it now exits explicitly, so it can run in CI.
- `test/test_all.mjs` ran **directly against the tracked fixture** `test/test-project`, so every run dirtied `project.godot` and inherited state left over from the previous run. It now copies the project to a temp directory first (as the smoke suite already did) and cleans up on exit.
- Suite total: **223 tests (153 runnable + 70 integration)** at the time of v1.12.0; **224** after the v1.12.1 `--version` regression test.

### CI
- Node matrix 18/20 → **20/22** (18 is EOL; 22 is the local dev version), added `tsc --noEmit`, `test_all.mjs` and `smoke_all_tools.mjs` — none of which CI ran before.
- Integration job now installs **Godot 4.7.2** (matching local verification) instead of 4.4.1, and also runs the real-engine `check:godot` load gate.

### Docs & housekeeping
- `package.json`: `description` said "358 tools" (this is the subtitle shown on npm) → 386; `engines.node` `>=18` → `>=20`.
- README / README-zh: stale test counts (197/127) → 223/153; `get_status` said "345+ file-path tools" → 235.
- Removed dead code: `sendEditorCommandRaw`, `isEditorHealthy` (+ its write-only health cache), `killProcess`, `shutdownGameBridge`. `PROCESS_ERROR` and `BINARY_UNSUPPORTED` are no longer unused enum members.
- `reasonix.toml`: restored the `[[plugins]]` godot-mcp entry, which had been stripped by a CLI rewrite of the file.

## v1.11.2 (2026-08-13)

### Docs & config
- README / README-zh: new AI-client configs for **Hermes**, **OpenClaw**, **Reasonix** and **WorkBuddy / CodeBuddy**; "Pick Your Client" tables and the client count (18 → 22) updated.
- `reasonix.toml`: godot-mcp plugin now uses the portable `npx -y @yanhuifair/godot-mcp -p .` form (was a machine-specific `node` path).

## v1.11.1 (2026-08-13)

### Fix — `.import` files written by `write_import_config` were rejected by Godot 4.7
`serializeImportConfig` emitted string values **unquoted** (`importer=texture`), which Godot 4.7's
ConfigFile parser rejects with `Unexpected identifier 'texture'` — so the tool corrupted every
`.import` file it touched. Values are now quoted (`importer="texture"`), numbers/booleans/arrays/dicts
stay bare, and multi-line dict values (`metadata={...}`) are preserved on round-trip. `test/test-project/icon.svg.import` was re-normalized to the Godot-native format, and `test/parsers.test.ts` gained two regression tests.

### Docs
- README / README-zh: new "Upgrading to the latest version" section (npx upgrade one-liner, plugin-refresh steps, v1.9.0 `runtime_bridge.gd` note) plus an explicit "installs latest by default" note in Quick Start.
- Fixed stale write-tool counts (164 → 218) in `src/index.ts` `--help` and `README-zh.md`.

## v1.11.0 (2026-08-13)

### New tools — expanded EditorInterface coverage (17 tools)
The editor tier now reaches deeper into `EditorInterface` (Godot 4.6+). All are live-editor bridge tools.

- `editor_save_scene_as` — save the current scene under a new `res://` path (with optional preview).
- `editor_close_scene` — close the currently open scene (uses the real `EditorInterface.close_scene()` added in Godot 4.6; falls back gracefully on older builds).
- `editor_get_open_scenes` / `editor_get_unsaved_scenes` — list open / dirty scenes.
- `editor_mark_scene_unsaved` — flag the current scene as dirty.
- `editor_play_current_scene` / `editor_get_playing_scene` — play the edited scene and report which scene is running.
- `editor_get_filesystem_selection` — return the filesystem dock selection (directory, current path, selected paths).
- `editor_open_script_at_line` — open a script and jump to a line/column.
- `editor_show_toast` — push an info/warning/error toast to the editor toaster.
- `editor_set_distraction_free` / `editor_set_movie_maker` — toggle distraction-free and movie-maker modes.
- `editor_get_3d_snap` — report 3D editor snap settings.
- `editor_get_paths` — report editor data/config/cache/project-settings directory paths.
- `editor_restart` — restart the editor (requires `confirm=true`; optional save). Destructive.
- `editor_is_playing` — quick "is the editor playing?" probe.
- `editor_select_node` — select a node in the edited scene (optionally set a property on it).

### New tools — game-run log reading (Logs category, 5 tools)
Godot only writes `user://logs/godot.log` for **game runs** (the editor never logs), so these read the on-disk game log, not the editor console.

- `read_game_log` — tail the current `godot.log`, filter by level (error/warning/script/shader) or pattern, list rotated backups.
- `list_game_logs` — list the active log plus rotated `godot<timestamp>.log` files (newest first).
- `clear_game_logs` — delete rotated logs (optionally the active one too) — a write tool.
- `get_user_data_dir` — resolve the OS-specific `user://` data directory for the project.
- `configure_file_logging` — toggle file logging, set the log path, and cap rotated-file count in `project.godot` — a write tool.

### New tools — export preset writing (Project category, 3 tools)
Previously `export_presets.cfg` was read-only. These write it, matching Godot's own `editor_export.cpp` `_save()` layout so the editor re-saves with no spurious diff.

- `create_export_preset` — create a preset for Windows Desktop / Linux / macOS / Android / iOS / Web, with the mandatory `export_filter`, default `build/<name>.<ext>` path, and the runnable mapping (platform-name key is quoted, e.g. `"Windows Desktop"`, because Godot strips spaces from unquoted config keys).
- `update_export_preset` — update typed fields (`export_path`, `export_filter`, `include_filter`, `exclude_filter`, `custom_features`, `dedicated_server`, `runnable`) plus raw `fields` / `options` escape hatches; manages the one-runnable-per-platform slot.
- `remove_export_preset` — delete a preset and renumber the rest (Godot's `load_config` stops at the first missing `preset.N` index, so renumbering is required or later presets silently vanish).

### New tools — localization writing (Translation category, 3 tools)
Previously only CSV/PO *reading* and CSV *writing* existed. These close the localization authoring gap.

- `create_po_translation` — write a Gettext `.po` file (header `Language`/`Content-Type` + `msgid`/`msgstr` pairs, with proper escaping). Optionally registers it.
- `register_translation` — add a file to `internationalization/locale/translations` in `project.godot` so Godot actually loads it at runtime.
- `unregister_translation` — remove a file from that list (drops the key entirely when empty).

### Security audit fixes
A full pass over the read-only whitelist, path resolution, and process management surfaced and closed the following gaps:

- **Read-only mode bypass closed (high)** — 38 tools that mutate files or editor state were missing from the `WRITE_TOOLS` whitelist and were callable in `--read-only` mode: `fix_missing_uids` (writes `.tscn`/`.tres`/`.uid` files), 19 `editor_set_*_param` property setters, 10 `editor_create_*` scene-node creators, `editor_cut`/`editor_paste`/`editor_copy`, `editor_pause`/`editor_unpause`, `editor_toggle_grid`/`editor_toggle_snap`, `editor_clear_errors`. All are now blocked in read-only mode. `test/structural.test.ts` gained `fix_` in its write-prefix check plus the full new `editorWriteTools` list so future gaps fail CI.
- **`export_project` arbitrary-file-write closed (high)** — `output_path` was passed verbatim to Godot, which writes the build to any absolute path on disk. It is now resolved inside the project root (sandbox), as are `launch_editor`/`run_project` `project_path` overrides, so Godot can no longer be pointed at arbitrary project directories to execute scripts.
- **`monitor_output(clear=true)` no longer breaks `stop_project` (high)** — it cleared the entire spawned-process map while Godot was still running, so `stop_project`/`cleanupProcesses` lost the handles and could not kill anything. It now only clears the output buffers.
- **Export signing secrets protected (medium)** — `resolveProjectPath` now refuses `.godot/export_credentials.cfg`, which `read_script`/`write_script` (extension-agnostic) could previously read or overwrite.
- **`is_editor_running` false-positive fixed (medium)** — process detection matched any command line containing "godot" (`/godot/i`), which the server's own process always satisfies when run from a `Godot-MCP`-named path, so it always reported an editor running. It now matches on the executable name instead.
- **Spawn bookkeeping hardened (medium)** — `run_project`/`export_project` spawned processes never registered the 60-second exit cleanup timer, so the process map grew without bound; they now reuse the same `trackProcess()` path as `launch_editor`.
- Docs: `--read-only` help text and README counts updated to the current 218 write/side-effect tools.

### Cleanup
- Removed two dead `plugin.gd` dispatch keys: a duplicate `read_current_scene` (identical to `get_current_scene_tree`) and `export_project` (project export is driven from the MCP side via the Godot CLI, not the bridge).
- Extended the `WRITE_TOOLS` read-only-mode whitelist to cover every new write tool, so `--read-only` now correctly blocks `editor_save_scene_as`, `editor_close_scene`, `editor_mark_scene_unsaved`, `editor_play_current_scene`, `editor_set_distraction_free`, `editor_set_movie_maker`, `editor_restart`, `editor_select_node`, `clear_game_logs`, and `configure_file_logging`.

### Tooling
- Hardened `test/smoke_all_tools.mjs`: bridge-tool detection now uses the `editor_`/`runtime_` name prefix (robust against handler placement and runtime method selection), and the method-reconciliation parser now captures runtime ternary method names. The full 386-tool smoke now passes with 0 timeouts and 0 crashes, and flags 0 unexposed plugin commands.

## v1.10.0 (2026-08-05)

### Critical — three tools wrote `ext_resource` references that Godot cannot load
A second end-to-end audit (round-trip through the built handlers, then `load()` in a headless Godot 4.7.1) found a whole class of bugs where a tool "succeeded", the file looked plausible, and the scene was **dead on arrival**.

- **`load_sprite` produced an unparseable scene.** It built the resource id *with the quotes baked in* — `id=""1_sprite_texture""` — because the id string was assembled as `'"' + n + '_sprite_texture"'` and the serializer then wrapped it in quotes again. Godot's parser aborts on the doubled quote with `Unexpected end of file`, so **the scene could not be opened at all**. It also wrote `path="icon.svg"` verbatim. Now uses `uniqueResourceId()` (bare id, quoted once by the serializer), normalises the path through `toResPath()`, reuses an existing `[ext_resource]` for the same texture instead of appending a duplicate, and recomputes `load_steps`. Reproduced FAIL → verified PASS against the engine.
- **`set_mesh_surface_material` and `set_collision_shape` wrote non-`res://` paths.** A path without the `res://` prefix is resolved by Godot **relative to the referring file's directory**, not the project root — so `path="resources/mat.tres"` inside `scenes/main.tscn` silently pointed at `res://scenes/resources/mat.tres`. The scene still loaded; the material/shape was just **null forever**, with no error at edit time. Both now normalise through the new `toResPath()` helper. `set_mesh_surface_material` additionally stopped deriving ids from `extResources.length + 1`, which collided whenever a resource had been removed earlier; it now scans for the first free `material_<n>`.

### Critical — every file we created carried an invalid `uid=""`, and `validate_project` flagged it
`handleValidateProject` reported an empty `uid=""` as a defect, while 34 template sites in our own code emitted exactly that — so **the toolchain failed its own validator on files it had just written**. Rather than silence the check, UIDs are now real.
- New `src/utils/uid.ts` implements Godot's actual UID encoding: **base-34 over `a`–`y` (0–24) and `0`–`9` (25–33)**. Note `z` is *not* in the alphabet — a UID containing `z` or `_` is rejected by `ResourceUID.text_to_id()`. Verified bit-for-bit against Godot 4.7.1 with known vectors (`1n → uid://b`, `34n → uid://ba`, `1234567890n → uid://2f30kk`, `8070450532247928832n → uid://dm8ne2gdikjbk`).
- `stampUid()` is wired into `writeTextFile()` — the **single write path** — so any `[gd_scene]` / `[gd_resource]` header containing `uid=""` gets a freshly minted UID on first write. It is header-scoped and idempotent: an existing UID is never touched, so re-saving a file causes no churn.
- **23 committed test fixtures held UIDs that Godot rejects** (`uid://bus_layout`, `uid://player_scene`, `uid://test_3d_scene`, …) and `scenes/test_3d.tscn` referenced `resources/sample_material.tres` without `res://`. All repaired and confirmed byte-stable across repeated integration runs.

### Critical — the headless-Godot gate was reporting false passes
`test/test-project/load_check.gd` judged a file solely by `ResourceLoader.load() != null`. **Godot returns a `PackedScene` even when its `[ext_resource]` targets are missing** — it prints an error to stderr and hands back the object anyway. The gate therefore printed `BAD=0` while the engine was simultaneously logging `Parse Error` and `Failed loading resource`. It now additionally verifies that (a) every `[ext_resource] path=` is `res://` or `uid://` **and** actually exists, (b) the header `uid=` conforms to the base-34 alphabet, and (c) every `SubResource("id")` reference has a matching `[sub_resource]` block. Re-run on the unfixed tree it correctly reported `BAD=24`; after the repairs, `TOTAL=24 OK=24 BAD=0`. Confirmed to exit non-zero on a deliberately broken scene.

### Internal — one serializer instead of two
`rebuildBusLayout` in `audio.ts` had its own hand-rolled `.tres` writer, which is how it managed to drop `[ext_resource]` / `[sub_resource]` sections. `serializeResource()` now takes an optional `sortResourceKeys` hook, so the bus layout keeps its numeric ordering while going through the same serializer as everything else.

### Critical — `edit_scene` silently corrupted every scene it touched
Four independent bugs in the `.tscn` parser/serializer combined to destroy scenes. All were found by an end-to-end audit that round-tripped real Godot-authored files through the built handlers and then asked a headless Godot 4.7.1 to load the result.

- **Resource ids gained a layer of quotes on every single edit.** `[ext_resource]` / `[sub_resource]` blocks were parsed with `id: props.id` instead of `unquote(props.id)`, so `id="1"` became `id=""1""`, then `id="""1"""`, … After a handful of edits the id no longer matched the `ExtResource("1")` reference and **Godot refused to open the scene entirely** (reproduced: `RESULT: LOAD FAILED`). Fixed with a new `unquoteId()` helper applied at all four parse sites in `scene_parser.ts` / `resource_parser.ts`. It is also *self-healing*: loading an already-corrupted file strips the accumulated quotes and the next save writes a clean id.
- **The node tree was flattened into a pile of roots.** `buildNodeHierarchy()` treated `parent="."` as "this node is a root", and `serializeScene()` then dropped the `parent="."` attribute on write. So a scene with a root and three children came back as **four roots** — which Godot cannot instantiate. The correct rule (now implemented) is: the root is the node with *no* `parent` attribute at all, direct children carry `parent="."`, and deeper nodes carry a root-relative path (`Child/Grandchild`, *not* `Root/Child/Grandchild`). The parser now also accepts the root-prefixed form and normalises it, so hand-written and third-party scenes are healed rather than mangled. Round-trips are byte-for-byte idempotent against Godot's own writer.
- **`set_collision_shape` emitted an invalid reference.** It wrote `shape = SubResource("res://shapes/foo_shape.tres")` — a `SubResource` can only point at an inline `[sub_resource]` id, never at a file path, so the shape was always null at runtime. It now either registers an `[ext_resource]` and references `ExtResource("id")` (when `shape_resource_path` is given) or creates a real inline `[sub_resource]` with sensible per-type defaults and references `SubResource("id")`. `load_steps` is recomputed, ids are de-duplicated, a non-shape class is rejected with `INVALID_ARGUMENT`, and a missing target node returns `NOT_FOUND` **listing the nodes that do exist** instead of silently "succeeding".
- **Node addressing in `edit_scene` was inconsistent.** `add_node`, `modify_node`, `remove_node` and `clone_node` each resolved paths differently and could not see nodes created earlier in the same batch. All four now share `resolveNode()`, which accepts `Player/Collision`, a bare `Collision`, `.`/`""` for the root, and `/root/Player/Collision`; newly added nodes are indexed immediately so a multi-step batch works.

### Critical — audio bus edits created phantom buses
`AudioBusLayout` sizes its bus array from the *highest* `bus/<n>/` index present, so any gap makes Godot fabricate default buses.
- **`remove_audio_bus` left a hole** (removing bus 1 of 3 left `bus/0` and `bus/2`), so the layout silently regrew a nameless ghost bus at index 1. Remaining buses are now renumbered to a contiguous `0..N-1`.
- **`add_audio_bus` appended at `max+1`** instead of the first free slot, could create duplicate bus names (Godot resolves `send` by name), and wrote plain strings where Godot writes StringNames. It now rejects duplicates with `ALREADY_EXISTS`, fills contiguously, and emits `&"Name"` / `&""` notation matching Godot byte-for-byte.
- **`set_bus_volume` on a non-existent index used to conjure a half-built bus**; it now returns `NOT_FOUND`.
- Bus keys were sorted lexicographically, which put `bus/10/...` between `bus/1/...` and `bus/2/...`; sorting is now numeric by index, then by property. The `create_audio_bus_layout` template also dropped a bogus `uid=""` (Godot never writes one for this type).

### Critical — the test suite was not in the repository
`.gitignore` contained a blanket `test/` rule, so **every test file was invisible to git** — the committed tree had no runnable suite, and the two `test-project` fixtures that *had* been force-added were themselves corrupt in `HEAD` (13 accumulated layers of quotes, lost `parent="."`, an invalid `SubResource("res://…")`). Replaced with targeted ignores (`.godot/`, `*.uid`, `*.import`, synced `addons/`, scratch files) and rewrote `player.tscn` and `default_bus_layout.tres` in Godot's exact on-disk format. `npm pack --dry-run` confirms tests are still excluded from the published tarball via `.npmignore`.

### Critical — the live-game runtime tier never actually worked
- **`runtime_bridge.gd` failed to parse, so the autoload never instantiated and all 11 `runtime_*` tools were dead on arrival.** Godot reported `Failed to instantiate an autoload, script does not inherit from 'Node'`, and port 9877 was never opened. Two root causes:
  - The command handler for `runtime_input` was named **`_input`**, which collides with Godot's built-in virtual `Node._input(InputEvent) -> void`. The mismatched signature is a hard parse error. Renamed to `_cmd_input`.
  - `_resolve()` had no declared return type, so the four `var node := _resolve(...)` call sites could not infer a type — four more parse errors. `_resolve()` now declares `-> Node`.
  - Verified live: the game-side bridge now opens :9877 and answers `ping`, `get_tree`, `get_node`, `set_node`, `call_method`, `input`, `freeze`, `step` and `resume` against a running headless game (12/12 checks).

### Critical — the editor bridge accepted only one client per Godot session
- **`StreamPeerTCP.get_status()` is only refreshed by `poll()`, which neither bridge called.** After the first client disconnected, the peer was still reported as `STATUS_CONNECTED` forever, `_peer` was never cleared, and *no further client could ever connect* — the bridge stayed silently dead until Godot was restarted. In practice this meant **restarting your AI client (or the MCP server) killed the editor connection**, with the plugin still appearing enabled and the port still listening. Both `plugin.gd` and `runtime_bridge.gd` now `poll()` the peer before trusting its status and drop it as soon as it disconnects. Verified with 4 consecutive independent client sessions against one editor.

### Security — the runtime bridge no longer ships as a backdoor
- **`runtime_bridge.gd` now refuses to open its port in an exported build.** The bridge can call arbitrary methods on any node, write any property and inject input, so an autoload left in place at export time would have handed local remote-control of the released game to any process on the machine. It now listens only when `OS.has_feature("editor")` is true, with a `GODOT_MCP_RUNTIME=1` escape hatch for automated playtests of exported builds. (Previously moot only because the script never loaded at all — with the parse errors fixed, the guard became mandatory.)

### Undo/Redo — every AI scene edit is now reversible
- **All 12 scene-mutating editor commands are committed through Godot's native `EditorUndoRedoManager`**, so a single **Ctrl+Z** in the editor (or `editor_undo`) reverts what the AI just did: `add_node`, `remove_node`, `set_node_properties`, `rename_node`, `move_node`, `move_node_3d`, `reparent_node`, `duplicate_node`, `delete_selected`, `instantiate_scene`. Each action gets a readable name (`MCP: Add Sprite2D`, `MCP: Reparent Player`, …) so it is identifiable in the editor's history panel.
- `health_check` now reports `undo_support: true`.

### Fixes — latent bugs found by live end-to-end testing against Godot 4.7.1
- **`editor_undo` / `editor_redo` were silent no-ops.** They called `EditorUndoRedoManager.undo()` / `.redo()`, which **do not exist** on that class in Godot 4 — the calls failed silently and nothing was ever undone. Fixed with a new `_scene_history()` helper that resolves the manager to the real `UndoRedo` history object (`get_object_history_id(root)` → `get_history_undo_redo(hid)`). Both tools now also report *which* action was undone/redone, or "Nothing to undo/redo".
- **`editor_get_scene_changes` threw a runtime error** (`Nonexistent function 'get_current_action_name' in base 'EditorUndoRedoManager'`). Fixed via the same helper; it now returns `modified`, `last_action`, `can_undo` and `can_redo`.
- **`editor_remove_node` left the node in the saved `.tscn`.** It used `queue_free()`, which defers deletion until the end of the frame — the scene was saved *before* the node actually went away. Now removed immediately inside the undo action, with owner data recorded for restoration.
- **`editor_duplicate_node` silently dropped all children on save**, because the duplicate's descendants had no `owner` set. Fixed with a recursive owner assignment.
- **`editor_set_node_properties` reported success for properties that don't exist.** Each key is now validated against the node; the response lists `applied` and `failed_properties`, and the tool returns `isError: true` if *every* property failed.
- **`editor_reparent_node` could crash the editor** by reparenting a node into its own descendant. Now guarded, along with root-reparenting and self-reparenting; a no-op reparent is reported instead of being re-executed.
- **`editor_instantiate_scene` could crash on a non-`PackedScene` resource** or a missing path. Both are now rejected with a clear message.
- **`editor_rename_node` silently accepted invalid node names.** Names are sanitized with `validate_node_name()`, and the response reports the final name plus a note when the engine adjusted it.
- **`editor_delete_selected` double-deleted nested selections.** Ancestor-covered nodes and the scene root are now filtered out.
- **Color parsing**: `Color(r, g, b)` (3-arg, alpha defaults to 1.0) and hex strings (`#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`) are now accepted wherever a color value is parsed.

### Error surfacing
- **Engine-side failures are no longer reported as success.** `sendEditorCommand` previously ignored an `{ error: "..." }` payload returned inside the JSON-RPC `result` field, so a rejected command (e.g. deleting a node that doesn't exist) came back as "OK". A central `assertEditorOk` guard now throws on any engine-reported error.
- **New `EDITOR_COMMAND_FAILED` error code** (17 codes total) with its own repair hints, so a genuine command rejection is no longer mislabelled `EDITOR_NOT_REACHABLE` ("check your plugin and port") when the plugin is in fact perfectly reachable. Handlers that legitimately read `result.error` (`evaluate_expression`, `get_editor_setting`, …) use a new `sendEditorCommandRaw` bypass.

### Build tooling
- **`scripts/sync-addons.js` never propagated same-version addon fixes.** It compared only the `version` field in `plugin.cfg`, so editing `plugin.gd` and rebuilding left the target project running the *old* plugin — silently, with a reassuring "Versions match — skipping sync" message. (This bit during this very release: the addon fixes above did not reach `test/test-project` until it was fixed.) It now compares actual file contents (SHA-1 per file, plus added/removed file detection), ignores Godot-generated `.uid` / `.import` artifacts in the target, and reports *why* it is syncing. Verified idempotent across repeated runs.

### Tests
- New `test/editor_error_surface.test.ts` (8 tests) covering the error-tagging/rewrite logic plus grep-based addon invariants (every mutating command must contain `create_action` + `commit_action`; no `queue_free` in deletion paths; no unbound `EditorUndoRedoManager` methods).
- New `test/addon_bridges.test.ts` (11 tests) locking down the bridge bugs: no command handler may reuse a reserved `Node` virtual name, `_resolve` must declare a return type, and both bridges must `poll()` before reading peer status. Confirmed to fail against the v1.9.1 sources.
- New `test/scene_format.test.ts` (23 tests) pinning the `.tscn`/`.tres` on-disk contract: byte-for-byte idempotent round-trip against a Godot-authored scene, no quote accumulation over five consecutive edits, self-healing of already-over-quoted ids, exactly one root with `parent="."` preserved on direct children, deep nesting preserved, the root-prefixed parent form accepted, every `edit_scene` addressing style resolved, collision shapes as both inline `sub_resource` and external `ext_resource`, and the audio-bus contiguity / numeric-ordering / StringName rules.
- New `test/uid.test.ts` (11 tests) pinning the UID encoder against Godot's own vectors, asserting 200 generated UIDs match `^uid://[a-y0-9]+$` (no `z`), rejecting malformed input, and covering `stampUid`'s placeholder-fill / leave-existing / header-scoped / body-preserving behaviour.
- New `load_sprite` regression in `test/test_all.mjs` asserting the emitted `[ext_resource]` has a singly-quoted id and a `res://` path; the `set_mesh_surface_material` case was strengthened to reject any non-`res://` path it produces (that test had previously been *causing* the fixture corruption it should have caught).
- Fixed the legacy `test/test_all.mjs` harness, which called `fn(m)` without awaiting — an async handler (`get_godot_version`) was asserted before it resolved and always failed. Now **176/176**.
- Suite is now **197 tests (127 runnable + 70 integration)**.
- `npm run check:godot` now runs through `scripts/check-godot.js`, which locates the engine via `GODOT_BIN` → `findGodotBinary()` → platform candidates, so the gate works on macOS where Godot ships as an `.app` bundle rather than a binary on `PATH`.
- Verified against a live headless Godot 4.7.1 editor: 39/39 addon-level checks over TCP, 19/19 full-stack checks through MCP stdio → server → editor, and 12/12 against a running game. A regression harness run against the previous release reproduced the bugs listed above.

## v1.9.1 (2026-08-05)

### Fixes
- **Corrected the read-only tool count** in docs and the CLI help text: `--read-only` actually rejects **164** write/side-effect tools (the `WRITE_TOOLS` set), not "~140". Updated README (en/zh) and `src/index.ts` accordingly.
- **Fixed the vitest test-count claim**: the suite is **144 tests** (74 runnable + 70 integration requiring a live Godot project), not "140". Legacy `test/test_all.mjs` "167 checks" claim verified accurate and kept.
- **Robust camelCase→snake_case parameter mapping.** `normalizeParameterNames` now converts *any* camelCase argument key to snake_case (generic `toSnakeCase` fallback) instead of only the 30 hand-listed `PARAMETER_MAP` entries. This closes a gap where 111 multi-word tool parameters would fail Zod validation if an LLM client emitted camelCase. Snake_case keys still pass through unchanged; `test/server_normalization.test.ts` updated to match.

## v1.9.0 (2026-08-05)

### License
- **Switched from MIT to AGPL-3.0-or-later.** `LICENSE.md` now carries the full GNU AGPL v3.0 text; all source/addon SPDX headers, `package.json`, and `package-lock.json` updated accordingly. (AGPL strengthens the network-use copyleft clause — anyone offering godot-mcp as a network service must share their corresponding source.)

### Docs
- **Rewrote "AI Client Configuration"** into a step-by-step guide covering **18 clients** (Claude Code, Cursor, VS Code / GitHub Copilot, Codex, Gemini, Windsurf, Cline, Roo Code, Trae, Zed, JetBrains, OpenCode, Claude Desktop, Continue, Cherry Studio, Goose, Aider, and a generic catch-all) — each with config snippet, verify step, and a starter prompt. Includes a universal `mcpServers` snippet, client-specific gotchas (OpenCode 30s timeout, Goose `cmd`, Trae two-step attach, etc.), an `AGENTS.md` rules-file template, and a troubleshooting table.
- **Corrected documentation counts** that had drifted from the registry: **358 tools across 29 categories** (was "26 categories") and **123 editor tools** (was "89"). The Feature Overview table was rebuilt to match `src/tools/register.ts` exactly (29 rows summing to 358).

## v1.8.0 (2026-08-04)

### New Tools (+13, total 358 across 29 categories)
- **Meta / Discovery (2)** — `search_tools` (keyword search across the full tool catalog so an agent never has to guess among 350+ tools) and `get_status` (system diagnostics: editor-bridge health, live-game runtime-bridge health, tool count + subsystem list).
- **Live-game Runtime tier (11)** — control the *running* game via a new `runtime_bridge.gd` autoload (enable it as an autoload named `godot_mcp_runtime`): `runtime_ping`, `runtime_get_tree`, `runtime_get_node`, `runtime_set_node`, `runtime_call_method`, `runtime_emit_signal`, `runtime_input`, `runtime_freeze`, `runtime_resume`, `runtime_step` (deterministic frame-stepping), `runtime_screenshot`. Enables deterministic playtesting instead of the flaky "wait + screenshot" loop.

### DX / Reliability
- Global registry singleton so meta/discovery tools can search the catalog.
- New `RUNTIME_NOT_REACHABLE` error code with setup hints.
- Added `addons/godot-mcp/runtime_bridge.gd` (game-side autoload, loopback TCP :9877).

## v1.7.0 (2026-08-04)

### New Tools (+63, total 345 across 26 categories)
- **Editor bridge (34)** — clipboard & playback (`editor_cut`/`editor_copy`/`editor_paste`/`editor_pause`/`editor_unpause`) wrapping existing plugin commands; 19 node-property setters (`editor_set_*_param`) reusing `set_node_properties`; 10 typed node creators (`editor_create_*`) reusing `add_node`.
- **File-path tools (29)** — physics (`write_collision_layers`); translation (`write_translation`/`add_translation_key`); texture (`list_textures`/`create_image_texture`/`set_texture_import_flags`); diff (`diff_script`/`diff_project_config`/`diff_animation`); geometry (`read_collision_polygon`/`simplify_polygon`); navigation (`read_nav_agent`/`create_nav_link`/`read_nav_obstacle`); joints (`read_joint`/`remove_joint`); environment (`create_sky`/`create_world_environment`); extension (`create_gdextension`/`read_csproj`); uid (`fix_missing_uids`); domain (`create_multimesh`/`set_skeleton_bone_pose`/`write_path_curve`); tileset (`create_tileset`/`add_tileset_source`); utility (`create_theme`/`add_theme_type`/`set_stylebox`).

## v1.6.0 (2026-08-04)

### Refactor
- **Error codes everywhere** — ~240 `plainError` calls upgraded to `toolError(ErrorCode.*)` (FILE_NOT_FOUND / ALREADY_EXISTS / GODOT_NOT_FOUND / PARSE_ERROR / INVALID_ARGUMENT / INTERNAL_ERROR); only raw editor-bridge passthroughs stay uncoded.
- **Error suggestions** — `toolError` now appends "Possible solutions" mapped per `ErrorCode` (e.g. READ_ONLY → how to disable, EDITOR_NOT_REACHABLE → `--enable-plugin` install hint), mirroring Coding-Solo's `possibleSolutions`.

### Testing & CI
- **New GitHub Actions CI** (`.github/workflows/ci.yml`): unit job (Node 18/20) + integration job that installs Godot 4.4 Linux headless and runs the 70 integration tests against `test/test-project`.
- **Fixed `handleGetGodotVersion` / `handleIsEditorRunning` await** in integration tests (async migration leftover) — full suite now **144/144 green with real Godot**.
- **Structural asserts**: package.json/plugin.cfg/plugin.gd version consistency, and register.ts category-count comments vs actual registrations.

### Documentation
- README badges now point to the live GitHub Actions CI badge.

## v1.5.0 (2026-08-04)

### Security & Hardening
- **`--read-only` actually works now** — the flag previously only set `GODOT_MCP_READ_ONLY` with no enforcement anywhere. Added a maintained `WRITE_TOOLS` whitelist (~140 write/side-effect tools): in read-only mode they are hidden from `tools/list` and direct calls are rejected with a `READ_ONLY` error. Structural tests assert whitelist completeness (`editor_take_screenshot` included).
- **Plugin TCP bridge bound to loopback only** — `_tcp_server.listen(port, "127.0.0.1")` (was `0.0.0.0` = LAN-wide unauthenticated RCE: arbitrary GDScript execution, file writes, `OS.execute`). Optional `auth` handshake via `GODOT_MCP_TOKEN` or project setting `godot_mcp/auth_token`; MCP server client (`editor.ts`) sends the handshake automatically.
- **HTTP: non-loopback binds now require `GODOT_MCP_TOKEN`** — server refuses to start on `0.0.0.0`/LAN addresses without a token. Loopback-check fails closed.
- **`captureScreenshot` window matching** — removed the always-true `id.length > 0` dead condition that selected the first window unconditionally.
- **`server.on('error')` startup failure** — HTTP listen errors now reject the startup promise (was an un-rejectable `throw` inside an EventEmitter callback), so `all` transport mode exits controlled.

### Bug Fixes
- **`--install-addons` was a dead flag** — `parseArgs` never handled it (help text and `main()` did); it silently fell through to serving mode. Now works.
- **Plugin JSON double-escaping** — `_value_to_json_string` hand-built quoted strings that were escaped a second time by `JSON.stringify`, producing `\"` and, for control chars, invalid JSON that could break the `__MCP__:` line protocol. Replaced with `_value_to_jsonable` (native values pass through, `JSON.stringify` does the escaping; depth-limited to 20 against self-referential structures).
- **Editor exit hang in stdio mode** — `wait_to_finish()` on the stdin reader thread blocked forever (thread parked on `OS.read_string_from_stdin()`). `_exit_tree` now waits with a 1.5s deadline, then detaches.
- **TCP framing** — plugin read raw chunks and parsed whole blocks (stuck/partial frames failed). Now buffers and splits on `\n` with a 1 MB cap; disconnected peers are removed from `_tcp_connections`.
- **`_parse_value` out-of-bounds** — `Vector2(1)`-style input indexed missing elements, spamming errors; all branches now check element counts.
- **Plugin misc** — JSON-RPC `id` now preserves string ids (was `id: int`); `params: null` handled; `health_check` version `3.0`→`1.5.0` (was hardcoded); `_cmd_add_autoload` dropped the invalid `set_plugin_enabled("reload_current_project")` call; `_cmd_close_scene` no longer calls `reload_scene_from_path("")`; `pause_project`/`get_running_scene_tree` now clearly report they operate on the *editor* tree, not the running game.
- **Blocking event loop** — `getGodotVersion` (`spawnSync` 5s), `detectRunningGodot` (`execSync` 3s) and `captureScreenshot` (`spawnSync` up to 15s) are now async; `spawnedProcesses` entries are auto-removed 60s after exit.

### Refactor
- **244 hand-rolled error objects** unified into `plainError()` (`errors.ts`); fixed `read_audio_bus_layout` returning file-not-found as a *success*.
- **`.import` parsing** merged into shared `src/utils/import_parser.ts` (import.ts / texture.ts each had a near-identical copy).
- **Plugin `_key_name_to_code`** — 85-line if-chain replaced with a `const` dictionary; dead output-capture code and `_build_runtime_tree` removed.
- **`src/index.ts` header** — version comment synchronized (was v1.2.0).

### Documentation
- READMEs corrected to match reality: read-only semantics, structured-error scope, tests badge 140→72 passed, plugin command count 97→102, and added the previously undocumented `GODOT_MCP_TOKEN` / `GODOT_MCP_READ_ONLY` / `MCP_STDIO` / `GODOT_PROJECT` env vars plus a security note.

## v1.4.0 (2026-07-23)

### Security & Hardening
- **script.ts** — GDScript identifier validation for `add_script_function` / `add_script_signal` / `add_script_export`. `func_name`, `signal_name`, `var_name` must now be valid GDScript identifiers, and `params` / `return_type` / `var_type` / `export_hint` are rejected if they contain control chars, statement separators, or comment markers — preventing crafted input from smuggling code into generated `.gd` files.
- **godot.ts** — `capture_screenshot` output path is now constrained to the project root via `resolveProjectPath` (was `path.resolve`, which allowed writing the screenshot anywhere on disk, bypassing the project sandbox every other write tool respects).
- **cleanup** — Removed dead code: `src/utils/cache.ts` (`FileCache` / `sceneCache` / `resourceCache` / `configCache`) and the unused `withFileLock` helper in `src/utils/file_utils.ts`.

## v1.3.9 (2026-07-16)

### Bug Fixes
- **server.ts** — Fix `PARAMETER_MAP` inversion (was normalizing `snake_case` → `camelCase`, which broke every tool's zod schema); now correctly maps `camelCase` → `snake_case` for client compatibility. Exported `normalizeParameterNames`.
- **editor.ts** — Fix JSON-RPC response collision: replaced `Date.now()`/`Date.now()+Math.random()` request IDs with a monotonic `_requestIdCounter` (both TCP and spawn bridges), preventing mismatched responses under concurrent calls.
- **utility.ts** — Harden `handleReadProjectIcon` regexes to tolerate whitespace around `=` (`config/name="..."`).
- **http-server.ts** — Per-session Streamable HTTP transport: `/mcp` now creates a dedicated `StreamableHTTPServerTransport` per `Mcp-Session-Id` (was a single shared instance). Added optional `GODOT_MCP_TOKEN` Bearer/query auth (401 when set and missing/wrong; `/health` stays open).
- **register.ts** — Removed dead inline `read_multimesh` schema (now uses shared `readMultiMeshSchema`); corrected category-count comments; total 282 tools.

### Documentation
- Renamed 9 tool names in READMEs + legacy tests for registry consistency (`editor_get_autoload_list`→`editor_get_autoloads`, `editor_get_class_property_list`→`editor_get_class_properties`, `editor_get_class_signal_list`→`editor_get_class_signals`, `editor_get_dependency_list`→`editor_get_dependencies`, `editor_get_editor_camera`→`editor_get_camera`, `editor_get_error_list`→`editor_get_errors`, `editor_get_performance_monitors`→`editor_get_performance`, `editor_set_editor_camera`→`editor_set_camera`, `read_multi_mesh`→`read_multimesh`).
- Corrected README category counts (Project 22→21, Other 8→4) and normalization description; added missing `editor_get_scene_changes` to Chinese README; test-count claims updated (vitest 142 + legacy 167).

## v1.3.8 (2026-06-28)

### Refactor
- Rename addons directory from `godot_mcp` to `godot-mcp` (hyphenated)
- sync-addons now checks version before copying (skip if versions match)

## v1.3.7 (2026-06-28)

### Path & Security Fixes
- **resolveProjectPath** — reject absolute paths to prevent path traversal bypass; add try/catch for `fs.realpathSync` EACCES errors; improve error message with resolved path details
- **resolveProjectPath** — add `.toLowerCase()` for case-insensitive `startsWith` check on Windows
- **findProjectRoot** — resolve symlinks via `fs.realpathSync` for consistency with `resolveProjectPath`
- **sync-addons.js** — fix auto-detection candidate paths; add log messages when target not found (no longer silent)
- **test cleanup** — use `rmSync({ recursive: true })` instead of manual file list to clean all `.bak` files
- **integration test** — use `path.join` instead of string concatenation for cross-platform consistency
- **.mcp.json** — fix path typo (`GodotMCP` → `Godot-MCP`)

## v1.3.4 (2026-06-28)

### Documentation
- **README.md** — Professional rewrite: removed emojis, added ASCII architecture diagram, Implementation Principles section, Quick Demo, structured Usage Examples with tool mapping tables
- **README-zh.md** — Full Chinese translation synced with English README (12 client configs, 34 usage examples, 14 collapsible tool categories)
- Language switcher moved to top of both READMEs
- Added 12 AI client configuration guides: VS Code/Copilot (3 methods), Cursor, Claude Desktop, Claude CLI, Windsurf, Codex CLI, Cline, Roo Code, Continue, Aider, Cody, Goose — each with platform-specific paths, setup steps, and verification commands

### Godot API Fixes
- Replaced 84 deprecated `get_editor_interface()` calls with `EditorInterface` singleton throughout plugin.gd
- Fixed `_cmd_bake_lightmaps()` to use `LightmapGI.bake()` instead of `OS.execute("godot"...)`
- Fixed `_cmd_get_performance_monitors()` to use Godot 4.x `Performance.Monitor` enum values directly
- Added Godot 3.x detection warning in `get_godot_version` tool

### Version Support
- All references updated from specific version numbers to unified "Godot 4.x"
- Godot 3 explicitly marked as not supported in all documentation
## v1.3.4 (2026-06-27)

### Bug Fixes
- **plugin.gd**: Fixed `_cmd_close_scene()` to properly save then clear scene (was calling invalid `reload_scene_from_path("")`)
- **plugin.gd**: Fixed `_cmd_pause_project()` using `get_tree().paused` toggle (was incorrectly calling `play_main_scene()`)
- **plugin.gd**: Fixed `_cmd_unpause_project()` to actually unpause via `get_tree().paused = false`
- **plugin.gd**: Fixed `_cmd_cut_selected()` to use `undo_redo` system (was using `queue_free()` directly, breaking undo)
- **plugin.gd**: Fixed `_cmd_paste()` to restore serialized node properties via new `_serialize_node_properties()` helper
- **plugin.gd**: Added `_serialize_node_properties()` method for clipboard-aware cut/copy/paste
- **plugin.gd**: Added missing `_parse_value` types: Vector3i, Vector4i, Quaternion, Plane, Transform3D, AABB; also fixed Transform2D to parse matrix values
- **register.ts**: Registered `transform_node` tool (schema/handler existed but was never registered)
- **resource_parser.ts**: Fixed `isBinaryResource()` crash on empty/small files (< 4 bytes)
- **Tests**: Fixed coverage tools imports from `coverage.js` → `scene_inspectors.js`

### Performance
- **editor.ts**: Reduced TCP timeout from 3000ms to 800ms — first-call delay reduced from 15s+ to ~5s
- **editor.ts**: Added auto-restart on unexpected editor process exit (up to 3 attempts)
- **editor.ts**: Extended health check cache from 30s to 60s

### Architecture — coverage.ts split
- **New**: `src/tools/mesh.ts` — Mesh Primitives (create_mesh_primitive, 11 mesh types)
- **New**: `src/tools/scene_inspectors.ts` — All scene node inspectors (24 handlers: 2D Lights, VehicleBody, SpringArm, Decals, Occluders, Markers, AudioStream, CameraAttributes, SpriteFrames, SoftBody, GridMap, AudioListener)
- **Deleted**: `src/tools/coverage.ts` (444 lines → 2 clean files)

### Features
- **New**: `--enable-plugin` CLI flag — installs `addons/` and auto-enables plugin in `project.godot` (no manual Godot step required)
- **New**: `--read-only` CLI flag — global read-only mode, rejects all write/delete operations
- **New**: Automatic `snake_case` → `camelCase` parameter normalization in `server.ts` (maps `project_path` → `projectPath`, etc. for 30+ common parameters)

### Documentation
- Fixed README/README-zh tool count inconsistencies (Editor 78→89, Scene 21→22, Shader Graph 7→8, Total 281→282)
- Updated MEMORY.md with current state and v1.3.4 fixes

## v1.3.0 (2026-06-24)

### Multi-Transport Support
- **New**: Stdio transport (`-t stdio`, default) — stdin/stdout for Claude Desktop / VS Code
- **New**: SSE transport (`-t sse --port 3000`) — HTTP Server-Sent Events for legacy MCP clients
- **New**: Streamable HTTP transport (`-t streamable-http --port 3000`) — MCP 2025 spec, supports session resumption
- **New**: `-t all` mode — run Stdio + SSE + Streamable HTTP simultaneously
- **New**: `--port` / `--host` / `--no-sse` / `--no-streamable-http` CLI flags
- **New**: `/health` endpoint — health check with version + active endpoints
- **Refactored**: `server.ts` → factory pattern (`createMcpServer`, `initSharedResources`)
- **Refactored**: Transport layer extracted to `src/transports/` (stdio.ts, http-server.ts)
- **Deps**: Added `express` dependency for HTTP server

## v1.2.0 (2026-06-23)

### Dual-Mode Editor Bridge
- **New**: stdio mode — editor plugin reads commands from stdin when spawned by MCP
- **New**: TCP mode — editor plugin listens on port 9876 for direct Godot launches
- **New**: `--install-addons` CLI flag to install editor plugin to project

## v1.1.2 (2026-06-22)

### Fixes
- Fixed plugin loading guard for stdio mode

## v1.0.2 (2026-06-21)

### Features
- `--install-addons` CLI flag for editor plugin installation
- Shader tools and screenshot usage docs

## v1.0.0 (2026-06-16)

### Structural
- **New**: `ToolRegistry` pattern — centralized registration in `src/tools/register.ts`
- **New**: `ErrorCode` enum — structured errors with `[CODE] message` format
- **New**: `FileCache` — TTL-based in-memory cache for parsed files
- **Rewritten**: `server.ts` — from ~1700 lines to ~110 lines
- **Fixed**: package.json metadata (was 57→now 179 tools, v0.1→v1.0)

### Tools Added (83→179, +96 tools)
- Animation: list_animations, read_animation, create_animation, set_animation_param, add_animation_library, add_animation_track, set_keyframe, remove_animation_track, read_animation_tree, set_animation_tree_param
- Import: read_import_config, list_import_files, write_import_config
- Environment: read_environment, list_environments, create_environment, set_environment_param
- Audio: read_audio_bus_layout, list_audio_files, create_audio_bus_layout, add_audio_bus, remove_audio_bus, add_bus_effect, set_bus_volume
- Physics: list_physics_materials, read_physics_material, create_physics_material, read_collision_layers
- Input Map: write_input_action, remove_input_action, add_input_binding
- GDScript Writer: add_script_function, add_script_signal, add_script_export
- Inspector: list_cameras, read_camera, list_lights, set_light_param, read_particles
- TileMap: list_tilesets, read_tileset, read_tilemap
- Navigation: list_nav_regions, read_nav_region, create_nav_mesh
- Translation: list_translations, read_translation, create_translation
- Diff: diff_scene, diff_resource
- Texture: read_texture_info
- Extension: read_gdextension, list_csproj, create_world
- UID: get_uid, update_project_uids, list_missing_uids
- Joints: create_joint, set_joint_param, list_joints
- Geometry: create_collision_polygon, set_shape_points
- Rendering: read_mesh_instance, set_mesh_surface_material, read_viewport, read_area, read_raycast
- Domain: read_curve, create_curve, read_gradient, create_gradient, list_paths, read_path, list_skeletons, read_skeleton, read_reflection_probe, read_multimesh, create_noise_texture
- Nodes: read_character_body, read_animated_sprite, read_audio_player, read_video_player, read_parallax, read_rich_text, read_container, read_tab_container
- Utility: list_all_signals, read_project_icon, read_stylebox, create_atlas_texture, list_popups, generate_cohesion_report
- Project: create_directory, list_projects
- Scene: edit_scene (registered in TOOLS)
- Scene fine-grained: rename_node, attach_script, set_collision_shape, load_sprite, set_node_position, set_node_rotation, set_node_scale, add_node, remove_node, modify_node, clone_node, connect_signal, disconnect_signal

### Architecture
- 25 handler files in `src/tools/`, 4 parsers, 5 utility modules
- File-based (no editor required) + optional TCP editor plugin
- All write operations create `.bak` backups
- 44 integration tests, 8 parser tests

## v0.1.0 (initial)
- 67 tools across 7 categories
- File-based pure MCP server
- Scene parser, resource parser, config parser
- Godot CLI integration
