// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// Godot MCP Server - Centralized Tool Registration
// ============================================================
// Every tool in one place. Add new tools here.
// Each category is a self-contained block.

import { ToolRegistry, setActiveRegistry } from '../utils/registry.js';

// Project tools
import {
  handleReadExportPresets,
  handleCreateExportPreset, handleUpdateExportPreset, handleRemoveExportPreset,
  readExportPresetsSchema,
  createExportPresetSchema, updateExportPresetSchema, removeExportPresetSchema,
} from './export_presets.js';
import {
  handleListProjectFiles, handleReadProjectConfig, handleSearchInProject,
  handleReadInputMap, handleDeleteFile, handleMoveFile, handleWriteProjectConfig,
handleGenerateProjectReport, handleListAutoloads,
  handleAddAutoload, handleRemoveAutoload, handleFindUnusedAssets,
  handleValidateProject, handleListGroups, handleDuplicateScene,
  handleDuplicateResource, handleCreateDirectory,
  handleWriteInputAction, handleRemoveInputAction, handleAddInputBinding,
  listProjectFilesSchema, readProjectConfigSchema, searchInProjectSchema,
  readInputMapSchema, deleteFileSchema, moveFileSchema, writeProjectConfigSchema,
generateProjectReportSchema, listAutoloadsSchema,
  addAutoloadSchema, removeAutoloadSchema, findUnusedAssetsSchema,
  validateProjectSchema, listGroupsSchema, duplicateSceneSchema,
  duplicateResourceSchema, createDirectorySchema,
  writeInputActionSchema, removeInputActionSchema, addInputBindingSchema,
} from './project.js';

// Scene tools
import {
  handleReadScene, handleCreateScene, handleEditScene, handleListScenes,
  handleSceneDependencyGraph, handleFindNodesInScenes, handleSearchSceneContent,
  handleListUiNodes, handleRenameNode, handleAttachScript, handleSetCollisionShape,
  handleLoadSprite, handleAddNode, handleRemoveNode, handleModifyNode,
  handleCloneNode, handleConnectSignal, handleDisconnectSignal,
  handleSetNodePosition, handleSetNodeRotation, handleSetNodeScale,
  handleTransformNode,
  readSceneSchema, createSceneSchema, editSceneSchema, listScenesSchema,
  sceneDependencyGraphSchema, findNodesInScenesSchema, searchSceneContentSchema,
  listUiNodesSchema, renameNodeSchema, attachScriptSchema, setCollisionShapeSchema,
  loadSpriteSchema, addNodeSchema, removeNodeSchema, modifyNodeSchema,
  cloneNodeSchema, connectSignalSchema, disconnectSignalSchema,
  setNodePositionSchema, setNodeRotationSchema, setNodeScaleSchema,
  transformNodeSchema,
} from './scene.js';

// Script + Shader tools
import {
  handleReadScript, handleWriteScript, handleCreateScript, handleListScripts,
  handleReadShader, handleCreateShader, handleListShaders, handleWriteShader,
  handleValidateScript, handleReadScriptStructure, handleSearchInScripts,
  handleListVisualShaders, handleReadVisualShader, handleReadShaderInclude,
  handleCreateShaderInclude, handleListShaderIncludes,
  handleAddScriptFunction, handleAddScriptSignal, handleAddScriptExport,
  handleValidateShader, handleCompileShader,
  readScriptSchema, writeScriptSchema, createScriptSchema, listScriptsSchema,
  readShaderSchema, createShaderSchema, listShadersSchema, writeShaderSchema,
  validateScriptSchema, readScriptStructureSchema, searchInScriptsSchema,
  listVisualShadersSchema, readVisualShaderSchema, readShaderIncludeSchema,
  createShaderIncludeSchema, listShaderIncludesSchema,
  addScriptFunctionSchema, addScriptSignalSchema, addScriptExportSchema,
  validateShaderSchema, compileShaderSchema,
} from './script.js';

// Resource tools
import {
  handleReadResource, handleListResources, handleCreateResource,
  handleWriteResource, handleListMaterials, handleReadMaterial,
  handleSetMaterialParam, handleReadTheme,
  readResourceSchema, listResourcesSchema, createResourceSchema,
  writeResourceSchema, listMaterialsSchema, readMaterialSchema,
  setMaterialParamSchema, readThemeSchema,
} from './resource.js';

// Godot Engine tools
import {
  handleGetGodotVersion, handleLaunchEditor, handleRunProject,
  handleMonitorOutput, handleExportProject, handleCaptureScreenshot,
  handleStopProject, handleIsEditorRunning, handleListProjects,
  getGodotVersionSchema, launchEditorSchema, runProjectSchema,
  monitorOutputSchema, exportProjectSchema, captureScreenshotSchema,
  stopProjectSchema, isEditorRunningSchema, listProjectsSchema,
} from './godot.js';

// Editor plugin tools
import {
  handleEditorGetSelection, handleEditorSetSelection, handleEditorPlay,
  handleEditorStop, handleEditorUndo, handleEditorRedo, handleEditorSave,
  handleEditorGetOpenScene, handleEditorOpenAsset, handleEditorGetInfo,
  handleEditorReadCurrentScene, handleEditorReloadScene,
  handleEditorAddNode, handleEditorRemoveNode, handleEditorGetNodeProperties,
  handleEditorSetNodeProperties, handleEditorRenameNode, handleEditorDuplicateNode,
  handleEditorReparentNode, handleEditorMoveNode, handleEditorRunSpecificScene,
  handleEditorRunGdscript, handleEditorCreateScript, handleEditorAttachScript,
  handleEditorSetBreakpoint, handleEditorRemoveBreakpoint, handleEditorGetBreakpoints,
  handleEditorSaveAll, handleEditorFocus, handleEditorOpenDock,
  handleEditorListFilesystem, handleEditorHealthCheck, handleEditorDeleteSelected,
  handleEditorGetRect, handleEditorShowInFilesystem,
  handleEditorCreateScene, handleEditorInstantiateScene, handleEditorSetMainScene,
  handleEditorDebugContinue, handleEditorDebugStep, handleEditorDebugStepOver,
  handleEditorDebugBreak, handleEditorGetStackTrace, handleEditorGetDebugVariables,
  handleEditorEvaluateExpression, handleEditorGetEditorSetting, handleEditorSetEditorSetting,
  handleEditorGetProjectSetting, handleEditorSetProjectSetting, handleEditorConnectSignal,
  handleEditorDisconnectSignal, handleEditorListNodeSignals,
  handleEditorGetSceneChanges, handleEditorGetRecentScenes, handleEditorGetProjectDirectory,
  handleEditorSimulateKey, handleEditorGetPluginList, handleEditorEnablePlugin,
  handleEditorDisablePlugin, handleEditorTakeScreenshot,
  handleEditorGetClassList, handleEditorGetMethodList, handleEditorGetClassPropertyList,
  handleEditorGetClassSignalList, handleEditorGetClassDoc, handleEditorSearchHelp,
  handleEditorCreateFolder, handleEditorDeleteAsset, handleEditorRenameAsset,
  handleEditorMoveAsset, handleEditorDuplicateAsset,
  handleEditorGetEditorCamera, handleEditorSetEditorCamera, handleEditorToggleGrid,
  handleEditorToggleSnap, handleEditorGetAutoloadList, handleEditorAddAutoload,
  handleEditorRemoveAutoload, handleEditorGetInputMap, handleEditorAddInputAction,
  handleEditorRemoveInputAction, handleEditorGetErrorList, handleEditorClearErrors,
  handleEditorReimportAsset, handleEditorBakeLightmaps, handleEditorBakeNavigation,
  handleEditorGetRunningSceneTree, handleEditorGetPerformanceMonitors,
  handleEditorGetDependencyList,
  editorGetSelectionSchema, editorSetSelectionSchema, editorPlaySchema,
  editorStopSchema, editorUndoSchema, editorRedoSchema, editorSaveSchema,
  editorGetOpenSceneSchema, editorOpenAssetSchema, editorGetInfoSchema,
  editorReadCurrentSceneSchema, editorReloadSceneSchema,
  editorAddNodeSchema, editorRemoveNodeSchema, editorGetNodePropertiesSchema,
  editorSetNodePropertiesSchema, editorRenameNodeSchema, editorDuplicateNodeSchema,
  editorReparentNodeSchema, editorMoveNodeSchema, editorRunSpecificSceneSchema,
  editorRunGdscriptSchema, editorCreateScriptSchema, editorAttachScriptSchema,
  editorSetBreakpointSchema, editorRemoveBreakpointSchema, editorGetBreakpointsSchema,
  editorSaveAllSchema, editorFocusSchema, editorOpenDockSchema,
  editorListFilesystemSchema, editorHealthCheckSchema, editorDeleteSelectedSchema,
  editorGetRectSchema, editorShowInFilesystemSchema,
  editorCreateSceneSchema, editorInstantiateSceneSchema, editorSetMainSceneSchema,
  editorDebugContinueSchema, editorDebugStepSchema, editorDebugStepOverSchema,
  editorDebugBreakSchema, editorGetStackTraceSchema, editorGetDebugVariablesSchema,
  editorEvaluateExpressionSchema, editorGetEditorSettingSchema, editorSetEditorSettingSchema,
  editorGetProjectSettingSchema, editorSetProjectSettingSchema, editorConnectSignalSchema,
  editorDisconnectSignalSchema, editorListNodeSignalsSchema,
  editorGetSceneChangesSchema, editorGetRecentScenesSchema, editorGetProjectDirectorySchema,
  editorSimulateKeySchema, editorGetPluginListSchema, editorEnablePluginSchema,
  editorDisablePluginSchema, editorTakeScreenshotSchema,
  editorGetClassListSchema, editorGetMethodListSchema, editorGetClassPropertyListSchema,
  editorGetClassSignalListSchema, editorGetClassDocSchema, editorSearchHelpSchema,
  editorCreateFolderSchema, editorDeleteAssetSchema, editorRenameAssetSchema,
  editorMoveAssetSchema, editorDuplicateAssetSchema,
  editorGetEditorCameraSchema, editorSetEditorCameraSchema, editorToggleGridSchema,
  editorToggleSnapSchema, editorGetAutoloadListSchema, editorAddAutoloadSchema,
  editorRemoveAutoloadSchema, editorGetInputMapSchema, editorAddInputActionSchema,
  editorRemoveInputActionSchema, editorGetErrorListSchema, editorClearErrorsSchema,
  editorReimportAssetSchema, editorBakeLightmapsSchema, editorBakeNavigationSchema,
  editorGetRunningSceneTreeSchema, editorGetPerformanceMonitorsSchema,
  editorGetDependencyListSchema,
  editorCutSchema, editorCopySchema, editorPasteSchema, editorPauseSchema, editorUnpauseSchema,
  editorSetCharacterBodyParamSchema, editorSetAnimatedSpriteParamSchema, editorSetAudioPlayerParamSchema,
  editorSetVideoPlayerParamSchema, editorSetParallaxParamSchema, editorSetRichTextParamSchema,
  editorSetContainerParamSchema, editorSetTabContainerParamSchema, editorSetCameraParamSchema,
  editorSetParticlesParamSchema, editorSetViewportParamSchema, editorSetAreaParamSchema,
  editorSetDecalParamSchema, editorSetOccluderParamSchema, editorSetMarkerParamSchema,
  editorSetSoftBodyParamSchema, editorSetAudioListenerParamSchema,
  editorSetMultiplayerSpawnerParamSchema, editorSetMultiplayerSynchronizerParamSchema,
  editorCreateCameraSchema, editorCreateMeshInstanceSchema, editorCreateMultiplayerSpawnerSchema,
  editorCreateMultiplayerSynchronizerSchema, editorCreateCsgBoxSchema, editorCreateCsgSphereSchema,
  editorCreateCsgCylinderSchema, editorCreateCsgMergeSchema, editorCreateCsgPolygonSchema,
  editorCreateGpuParticlesSchema,
  handleEditorCut, handleEditorCopy, handleEditorPaste, handleEditorPause, handleEditorUnpause,
  handleEditorSetCharacterBodyParam, handleEditorSetAnimatedSpriteParam, handleEditorSetAudioPlayerParam,
  handleEditorSetVideoPlayerParam, handleEditorSetParallaxParam, handleEditorSetRichTextParam,
  handleEditorSetContainerParam, handleEditorSetTabContainerParam, handleEditorSetCameraParam,
  handleEditorSetParticlesParam, handleEditorSetViewportParam, handleEditorSetAreaParam,
  handleEditorSetDecalParam, handleEditorSetOccluderParam, handleEditorSetMarkerParam,
  handleEditorSetSoftBodyParam, handleEditorSetAudioListenerParam,
  handleEditorSetMultiplayerSpawnerParam, handleEditorSetMultiplayerSynchronizerParam,
  handleEditorCreateCamera, handleEditorCreateMeshInstance, handleEditorCreateMultiplayerSpawner,
  handleEditorCreateMultiplayerSynchronizer, handleEditorCreateCsgBox, handleEditorCreateCsgSphere,
  handleEditorCreateCsgCylinder, handleEditorCreateCsgMerge, handleEditorCreateCsgPolygon,
  handleEditorCreateGpuParticles,
  // EditorInterface coverage additions
  handleEditorSaveSceneAs, handleEditorCloseScene, handleEditorGetOpenScenes,
  handleEditorGetUnsavedScenes, handleEditorMarkSceneUnsaved,
  handleEditorPlayCurrentScene, handleEditorGetPlayingScene,
  handleEditorGetFilesystemSelection, handleEditorOpenScriptAtLine,
  handleEditorShowToast, handleEditorSetDistractionFree, handleEditorSetMovieMaker,
  handleEditorGet3dSnap, handleEditorGetPaths, handleEditorRestart,
  handleEditorIsPlaying, handleEditorSelectNode,
  editorSaveSceneAsSchema, editorCloseSceneSchema, editorGetOpenScenesSchema,
  editorGetUnsavedScenesSchema, editorMarkSceneUnsavedSchema,
  editorPlayCurrentSceneSchema, editorGetPlayingSceneSchema,
  editorGetFilesystemSelectionSchema, editorOpenScriptAtLineSchema,
  editorShowToastSchema, editorSetDistractionFreeSchema, editorSetMovieMakerSchema,
  editorGet3dSnapSchema, editorGetPathsSchema, editorRestartSchema,
  editorIsPlayingSchema, editorSelectNodeSchema,
} from './editor.js';

// Meta / Discovery / Diagnostics tools
import {
  handleSearchTools, handleGetStatus, handleListToolCategories,
  searchToolsSchema, getStatusSchema, listToolCategoriesSchema,
} from './meta.js';

// Live Game Runtime tools (control the running game via the runtime_bridge autoload)
import {
  handleRuntimePing, handleRuntimeGetTree, handleRuntimeGetNode, handleRuntimeSetNode,
  handleRuntimeCallMethod, handleRuntimeEmitSignal, handleRuntimeInput,
  handleRuntimeFreeze, handleRuntimeResume, handleRuntimeStep, handleRuntimeScreenshot,
  runtimePingSchema, runtimeGetTreeSchema, runtimeGetNodeSchema, runtimeSetNodeSchema,
  runtimeCallMethodSchema, runtimeEmitSignalSchema, runtimeInputSchema,
  runtimeFreezeSchema, runtimeResumeSchema, runtimeStepSchema, runtimeScreenshotSchema,
} from './runtime.js';

// Engine log tools (read user://logs/godot.log written by game runs)
import {
  handleReadGameLog, handleListGameLogs, handleClearGameLogs,
  handleGetUserDataDir, handleConfigureFileLogging,
  readGameLogSchema, listGameLogsSchema, clearGameLogsSchema,
  getUserDataDirSchema, configureFileLoggingSchema,
} from './logs.js';

// Animation tools
import {
  handleListAnimations, handleReadAnimation, handleCreateAnimation,
  handleSetAnimationParam, handleAddAnimationLibrary,
  handleAddAnimationTrack, handleSetKeyframe, handleRemoveAnimationTrack,
  handleReadAnimationTree, handleSetAnimationTreeParam,
  listAnimationsSchema, readAnimationSchema, createAnimationSchema,
  setAnimationParamSchema, addAnimationLibrarySchema,
  addAnimationTrackSchema, setKeyframeSchema, removeAnimationTrackSchema,
  readAnimationTreeSchema, setAnimationTreeParamSchema,
} from './animation.js';

// Import, Environment, Audio, Physics
import {
  handleReadImportConfig, handleListImportFiles, handleWriteImportConfig,
  readImportConfigSchema, listImportFilesSchema, writeImportConfigSchema,
} from './import.js';
import {
  handleReadEnvironment, handleListEnvironments, handleCreateEnvironment,
  handleSetEnvironmentParam, handleCreateSky, handleCreateWorldEnvironment,
  readEnvironmentSchema, listEnvironmentsSchema, createEnvironmentSchema,
  setEnvironmentParamSchema, createSkySchema, createWorldEnvironmentSchema,
} from './environment.js';
import {
  handleReadAudioBusLayout, handleListAudioFiles, handleCreateAudioBusLayout,
  handleAddAudioBus, handleRemoveAudioBus, handleAddBusEffect, handleSetBusVolume,
  readAudioBusLayoutSchema, listAudioFilesSchema, createAudioBusLayoutSchema,
  addAudioBusSchema, removeAudioBusSchema, addBusEffectSchema, setBusVolumeSchema,
} from './audio.js';
import {
  handleListPhysicsMaterials, handleReadPhysicsMaterial,
  handleCreatePhysicsMaterial, handleReadCollisionLayers, handleWriteCollisionLayers,
  listPhysicsMaterialsSchema, readPhysicsMaterialSchema,
  createPhysicsMaterialSchema, readCollisionLayersSchema, writeCollisionLayersSchema,
} from './physics.js';

// Inspector, Diff, Texture, Navigation, Extension
import {
  handleListCameras, handleReadCamera, handleListLights,
  handleSetLightParam, handleReadParticles,
  listCamerasSchema, readCameraSchema, listLightsSchema,
  setLightParamSchema, readParticlesSchema,
} from './inspector.js';
import {
  handleDiffScene, handleDiffResource, handleDiffScript,
  handleDiffProjectConfig, handleDiffAnimation,
  diffSceneSchema, diffResourceSchema, diffScriptSchema,
  diffProjectConfigSchema, diffAnimationSchema,
} from './diff.js';
import {
  handleReadTextureInfo, handleListTextures,
  handleCreateImageTexture, handleSetTextureImportFlags,
  readTextureInfoSchema, listTexturesSchema,
  createImageTextureSchema, setTextureImportFlagsSchema,
} from './texture.js';
import {
  handleListNavRegions, handleReadNavRegion, handleCreateNavMesh,
  handleReadNavAgent, handleCreateNavLink, handleReadNavObstacle,
  listNavRegionsSchema, readNavRegionSchema, createNavMeshSchema,
  readNavAgentSchema, createNavLinkSchema, readNavObstacleSchema,
} from './navigation.js';
import {
  handleReadGdextension, handleListCsproj, handleCreateWorld,
  handleCreateGdextension, handleReadCsproj,
  readGdextensionSchema, listCsprojSchema, createWorldSchema,
  createGdextensionSchema, readCsprojSchema,
} from './extension.js';

// TileSet, Translation
import {
  handleListTilesets, handleReadTileset, handleReadTilemap,
  handleCreateTileset, handleAddTilesetSource,
  listTilesetsSchema, readTilesetSchema, readTilemapSchema,
  createTilesetSchema, addTilesetSourceSchema,
} from './tileset.js';
import {
  handleListTranslations, handleReadTranslation, handleCreateTranslation,
  handleWriteTranslation, handleAddTranslationKey,
  handleRegisterTranslation, handleUnregisterTranslation, handleCreatePoTranslation,
  listTranslationsSchema, readTranslationSchema, createTranslationSchema,
  writeTranslationSchema, addTranslationKeySchema,
  registerTranslationSchema, unregisterTranslationSchema, createPoTranslationSchema,
} from './translation.js';

// UID, Joint, Geometry
import {
  handleGetUid, handleUpdateProjectUids, handleListMissingUids,
  handleFixMissingUids,
  getUidSchema, updateProjectUidsSchema, listMissingUidsSchema,
  fixMissingUidsSchema,
} from './uid.js';
import {
  handleCreateJoint, handleSetJointParam, handleListJoints,
  handleReadJoint, handleRemoveJoint,
  createJointSchema, setJointParamSchema, listJointsSchema,
  readJointSchema, removeJointSchema,
} from './joint.js';
import {
  handleCreateCollisionPolygon, handleSetShapePoints,
  handleReadCollisionPolygon, handleSimplifyPolygon,
  createCollisionPolygonSchema, setShapePointsSchema,
  readCollisionPolygonSchema, simplifyPolygonSchema,
} from './geometry.js';

// Rendering, Domain
import {
  handleReadMeshInstance, handleSetMeshSurfaceMaterial,
  handleReadViewport, handleReadArea, handleReadRaycast,
  readMeshInstanceSchema, setMeshSurfaceMaterialSchema,
  readViewportSchema, readAreaSchema, readRaycastSchema,
} from './rendering.js';
import {
  handleReadCurve, handleCreateCurve, handleReadGradient,
  handleCreateGradient, handleListPaths, handleReadPath,
  handleListSkeletons, handleReadSkeleton,
  handleReadReflectionProbe, handleReadMultiMesh, handleCreateNoiseTexture,
  handleCreateMultimesh, handleSetSkeletonBonePose, handleWritePathCurve,
  readCurveSchema, createCurveSchema, readGradientSchema,
  createGradientSchema, listPathsSchema, readPathSchema,
  listSkeletonsSchema, readSkeletonSchema,
  readReflectionProbeSchema, readMultiMeshSchema, createNoiseTextureSchema,
  createMultimeshSchema, setSkeletonBonePoseSchema, writePathCurveSchema,
} from './domain.js';

// Nodes, Utility
import {
  handleReadCharacterBody, handleReadAnimatedSprite,
  handleReadAudioPlayer, handleReadVideoPlayer,
  handleReadParallax, handleReadRichText,
  handleReadContainer, handleReadTabContainer,
  readCharacterBodySchema, readAnimatedSpriteSchema,
  readAudioPlayerSchema, readVideoPlayerSchema,
  readParallaxSchema, readRichTextSchema,
  readContainerSchema, readTabContainerSchema,
} from './nodes.js';
import {
  handleListAllSignals, handleReadProjectIcon,
  handleReadStylebox, handleCreateAtlasTexture,
  handleListPopups, handleGenerateCohesionReport,
  handleCreateTheme, handleAddThemeType, handleSetStylebox,
  listAllSignalsSchema, readProjectIconSchema,
  readStyleboxSchema, createAtlasTextureSchema,
  listPopupsSchema, generateCohesionReportSchema,
  createThemeSchema, addThemeTypeSchema, setStyleboxSchema,
} from './utility.js';
import {
  handleCreateVisualShader, handleAddShaderGraphNode, handleRemoveShaderGraphNode,
  handleConnectShaderGraphNodes, handleDisconnectShaderGraphNodes,
  handleSetShaderNodeParam, handleListShaderNodeTypes, handleGetShaderNodeDefaults,
  createVisualShaderSchema, addShaderGraphNodeSchema, removeShaderGraphNodeSchema,
  connectShaderGraphNodesSchema, disconnectShaderGraphNodesSchema,
  setShaderNodeParamSchema, listShaderNodeTypesSchema, getShaderNodeDefaultsSchema,
} from './shader_graph.js';
// Mesh Primitives & Scene Inspectors (was coverage.ts)
import {
  handleCreateMeshPrimitive,
  createMeshPrimitiveSchema,
} from './mesh.js';
import {
  handleReadLight2d, handleSetLight2dParam,
  handleCreateVehicleBody, handleReadVehicleBody,
  handleCreateSpringArm, handleReadSpringArm,
  handleReadDecal, handleReadOccluder, handleReadMarker,
  handleReadAudioStream, handleCreateCameraAttributes,
  handleCreateSpriteFrames, handleReadSpriteFrames,
  handleReadSoftBody, handleReadGridMap, handleCreateGridMap,
  handleReadAudioListener,
  readLight2dSchema, setLight2dParamSchema,
  createVehicleBodySchema, readVehicleBodySchema,
  createSpringArmSchema, readSpringArmSchema,
  readDecalSchema, readOccluderSchema, readMarkerSchema,
  readAudioStreamSchema, createCameraAttributesSchema,
  createSpriteFramesSchema, readSpriteFramesSchema,
  readSoftBodySchema, readGridMapSchema, createGridMapSchema,
  readAudioListenerSchema,
} from './scene_inspectors.js';

// ---- Registration ----

export function registerAllTools(registry: ToolRegistry): void {
  // Project (24)
  registry.setCategory('Project');
  registry.register({ name: 'list_project_files', description: 'List files and directories in the Godot project.', schema: listProjectFilesSchema, handler: handleListProjectFiles });
  registry.register({ name: 'read_project_config', description: 'Read and parse project.godot.', schema: readProjectConfigSchema, handler: handleReadProjectConfig });
  registry.register({ name: 'search_in_project', description: 'Search for text across project files.', schema: searchInProjectSchema, handler: handleSearchInProject });
  registry.register({ name: 'read_input_map', description: 'Read input map with key bindings.', schema: readInputMapSchema, handler: (root) => handleReadInputMap(root) });
  registry.register({ name: 'write_project_config', description: 'Write a config value to project.godot.', schema: writeProjectConfigSchema, handler: handleWriteProjectConfig });
  registry.register({ name: 'read_export_presets', description: 'Read export presets from export_presets.cfg.', schema: readExportPresetsSchema, handler: (root) => handleReadExportPresets(root) });
  registry.register({ name: 'create_export_preset', description: 'Create an export preset in export_presets.cfg (Windows Desktop/Linux/macOS/Android/iOS/Web).', schema: createExportPresetSchema, handler: handleCreateExportPreset });
  registry.register({ name: 'update_export_preset', description: 'Update fields/options of an existing export preset (by name or index).', schema: updateExportPresetSchema, handler: handleUpdateExportPreset });
  registry.register({ name: 'remove_export_preset', description: 'Remove an export preset and renumber the remaining ones.', schema: removeExportPresetSchema, handler: handleRemoveExportPreset });
  registry.register({ name: 'delete_file', description: 'Delete a file with .bak backup.', schema: deleteFileSchema, handler: handleDeleteFile });
  registry.register({ name: 'move_file', description: 'Move/rename a file within project.', schema: moveFileSchema, handler: handleMoveFile });
  registry.register({ name: 'generate_project_report', description: 'Generate comprehensive project overview.', schema: generateProjectReportSchema, handler: (root) => handleGenerateProjectReport(root) });
  registry.register({ name: 'list_autoloads', description: 'List all autoload singletons.', schema: listAutoloadsSchema, handler: (root) => handleListAutoloads(root) });
  registry.register({ name: 'add_autoload', description: 'Add an autoload entry.', schema: addAutoloadSchema, handler: handleAddAutoload });
  registry.register({ name: 'remove_autoload', description: 'Remove an autoload entry.', schema: removeAutoloadSchema, handler: handleRemoveAutoload });
  registry.register({ name: 'find_unused_assets', description: 'Find orphaned project files.', schema: findUnusedAssetsSchema, handler: (root) => handleFindUnusedAssets(root) });
  registry.register({ name: 'validate_project', description: 'Validate project for broken refs, empty UIDs.', schema: validateProjectSchema, handler: (root) => handleValidateProject(root) });
  registry.register({ name: 'list_groups', description: 'List all node groups across scenes.', schema: listGroupsSchema, handler: (root) => handleListGroups(root) });
  registry.register({ name: 'duplicate_scene', description: 'Duplicate a scene file.', schema: duplicateSceneSchema, handler: handleDuplicateScene });
  registry.register({ name: 'duplicate_resource', description: 'Duplicate a .tres resource.', schema: duplicateResourceSchema, handler: handleDuplicateResource });
  registry.register({ name: 'create_directory', description: 'Create a directory in project.', schema: createDirectorySchema, handler: handleCreateDirectory });
  registry.register({ name: 'write_input_action', description: 'Create a new input action.', schema: writeInputActionSchema, handler: handleWriteInputAction });
  registry.register({ name: 'remove_input_action', description: 'Remove an input action.', schema: removeInputActionSchema, handler: handleRemoveInputAction });
  registry.register({ name: 'add_input_binding', description: 'Add key/mouse/joypad binding to action.', schema: addInputBindingSchema, handler: handleAddInputBinding });

  // Scene (22 registered, 19 visible)
  registry.setCategory('Scene');
  registry.register({ name: 'read_scene', description: 'Read a .tscn scene file.', schema: readSceneSchema, handler: handleReadScene });
  registry.register({ name: 'create_scene', description: 'Create a new scene from template.', schema: createSceneSchema, handler: handleCreateScene });
  registry.register({ name: 'edit_scene', description: 'Apply batch operations to a scene.', schema: editSceneSchema, handler: handleEditScene });
  registry.register({ name: 'add_node', description: 'Add a node to a scene.', schema: addNodeSchema, handler: handleAddNode });
  registry.register({ name: 'remove_node', description: 'Remove a node from a scene.', schema: removeNodeSchema, handler: handleRemoveNode });
  registry.register({ name: 'modify_node', description: 'Modify node properties or rename.', schema: modifyNodeSchema, handler: handleModifyNode });
  registry.register({ name: 'clone_node', description: 'Deep-clone a node in a scene.', schema: cloneNodeSchema, handler: handleCloneNode });
  registry.register({ name: 'connect_signal', description: 'Connect a signal between nodes.', schema: connectSignalSchema, handler: handleConnectSignal });
  registry.register({ name: 'disconnect_signal', description: 'Disconnect a signal.', schema: disconnectSignalSchema, handler: handleDisconnectSignal });
  registry.register({ name: 'set_node_position', description: 'Set node position (2D/3D auto-detect).', schema: setNodePositionSchema, handler: handleSetNodePosition, hidden: true });
  registry.register({ name: 'set_node_rotation', description: 'Set node rotation (2D/3D).', schema: setNodeRotationSchema, handler: handleSetNodeRotation, hidden: true });
  registry.register({ name: 'set_node_scale', description: 'Set node scale (2D/3D).', schema: setNodeScaleSchema, handler: handleSetNodeScale, hidden: true });
  registry.register({ name: 'transform_node', description: "Set a node's position, rotation and/or scale in a scene (2D/3D auto-detect; replaces set_node_position/rotation/scale).", schema: transformNodeSchema, handler: handleTransformNode });
  registry.register({ name: 'list_scenes', description: 'List all .tscn scene files.', schema: listScenesSchema, handler: handleListScenes });
  registry.register({ name: 'scene_dependency_graph', description: 'Analyze inter-scene dependencies.', schema: sceneDependencyGraphSchema, handler: (root) => handleSceneDependencyGraph(root) });
  registry.register({ name: 'find_nodes_in_scenes', description: 'Search nodes across scenes by type/property.', schema: findNodesInScenesSchema, handler: handleFindNodesInScenes });
  registry.register({ name: 'search_scene_content', description: 'Full-text search in .tscn content.', schema: searchSceneContentSchema, handler: handleSearchSceneContent });
  registry.register({ name: 'list_ui_nodes', description: 'List Control-derived UI nodes.', schema: listUiNodesSchema, handler: handleListUiNodes });
  registry.register({ name: 'rename_node', description: 'Rename a node in a scene.', schema: renameNodeSchema, handler: handleRenameNode });
  registry.register({ name: 'attach_script', description: 'Attach a script to a node.', schema: attachScriptSchema, handler: handleAttachScript });
  registry.register({ name: 'set_collision_shape', description: 'Set collision shape for CollisionShape node.', schema: setCollisionShapeSchema, handler: handleSetCollisionShape });
  registry.register({ name: 'load_sprite', description: 'Load a texture onto a Sprite2D node.', schema: loadSpriteSchema, handler: handleLoadSprite });

  // Script + Shader (21)
  registry.setCategory('Script + Shader');
  registry.register({ name: 'read_script', description: 'Read a script file with line numbers.', schema: readScriptSchema, handler: handleReadScript });
  registry.register({ name: 'write_script', description: 'Write content to a script file.', schema: writeScriptSchema, handler: handleWriteScript });
  registry.register({ name: 'create_script', description: 'Create a new script from template.', schema: createScriptSchema, handler: handleCreateScript });
  registry.register({ name: 'list_scripts', description: 'List all script files grouped by type.', schema: listScriptsSchema, handler: handleListScripts });
  registry.register({ name: 'read_shader', description: 'Read a .gdshader file.', schema: readShaderSchema, handler: handleReadShader });
  registry.register({ name: 'create_shader', description: 'Create a new .gdshader from template.', schema: createShaderSchema, handler: handleCreateShader });
  registry.register({ name: 'list_shaders', description: 'List all .gdshader files.', schema: listShadersSchema, handler: handleListShaders });
  registry.register({ name: 'write_shader', description: 'Write content to a .gdshader.', schema: writeShaderSchema, handler: handleWriteShader });
  registry.register({ name: 'validate_script', description: 'Validate GDScript for common issues.', schema: validateScriptSchema, handler: handleValidateScript });
  registry.register({ name: 'validate_shader', description: 'Validate .gdshader for syntax issues (shader_type, braces, declarations).', schema: validateShaderSchema, handler: handleValidateShader });
  registry.register({ name: 'compile_shader', description: 'Compile (reimport) a .gdshader via Godot editor or local validation.', schema: compileShaderSchema, handler: handleCompileShader });
  registry.register({ name: 'read_script_structure', description: 'Analyze GDScript structure.', schema: readScriptStructureSchema, handler: handleReadScriptStructure });
  registry.register({ name: 'search_in_scripts', description: 'Search in scripts with function context.', schema: searchInScriptsSchema, handler: handleSearchInScripts });
  registry.register({ name: 'list_visual_shaders', description: 'List VisualShader graph files.', schema: listVisualShadersSchema, handler: handleListVisualShaders });
  registry.register({ name: 'read_visual_shader', description: 'Read a VisualShader graph.', schema: readVisualShaderSchema, handler: handleReadVisualShader });
  registry.register({ name: 'read_shader_include', description: 'Read a .gdshaderinc file.', schema: readShaderIncludeSchema, handler: handleReadShaderInclude });
  registry.register({ name: 'create_shader_include', description: 'Create a .gdshaderinc file.', schema: createShaderIncludeSchema, handler: handleCreateShaderInclude });
  registry.register({ name: 'list_shader_includes', description: 'List all .gdshaderinc files.', schema: listShaderIncludesSchema, handler: handleListShaderIncludes });
  registry.register({ name: 'add_script_function', description: 'Append a function to GDScript.', schema: addScriptFunctionSchema, handler: handleAddScriptFunction });
  registry.register({ name: 'add_script_signal', description: 'Add a signal declaration to GDScript.', schema: addScriptSignalSchema, handler: handleAddScriptSignal });
  registry.register({ name: 'add_script_export', description: 'Add @export variable to GDScript.', schema: addScriptExportSchema, handler: handleAddScriptExport });

  // Resource (8)
  registry.setCategory('Resource');
  registry.register({ name: 'read_resource', description: 'Read a .tres resource file.', schema: readResourceSchema, handler: handleReadResource });
  registry.register({ name: 'list_resources', description: 'List all resource files.', schema: listResourcesSchema, handler: handleListResources });
  registry.register({ name: 'create_resource', description: 'Create a resource from template.', schema: createResourceSchema, handler: handleCreateResource });
  registry.register({ name: 'write_resource', description: 'Write properties to a resource.', schema: writeResourceSchema, handler: handleWriteResource });
  registry.register({ name: 'list_materials', description: 'List materials grouped by type.', schema: listMaterialsSchema, handler: handleListMaterials });
  registry.register({ name: 'read_material', description: 'Read material with PBR formatting.', schema: readMaterialSchema, handler: handleReadMaterial });
  registry.register({ name: 'set_material_param', description: 'Set a single material parameter.', schema: setMaterialParamSchema, handler: handleSetMaterialParam });
  registry.register({ name: 'read_theme', description: 'Read Theme resource with type-aware grouping.', schema: readThemeSchema, handler: handleReadTheme });

  // Godot Engine (9)
  registry.setCategory('Godot Engine');
  registry.register({ name: 'get_godot_version', description: 'Detect installed Godot version.', schema: getGodotVersionSchema, handler: () => handleGetGodotVersion() });
  registry.register({ name: 'launch_editor', description: 'Launch Godot editor with project.', schema: launchEditorSchema, handler: handleLaunchEditor });
  registry.register({ name: 'run_project', description: 'Run the Godot project.', schema: runProjectSchema, handler: handleRunProject });
  registry.register({ name: 'monitor_output', description: 'Read Godot process output.', schema: monitorOutputSchema, handler: (_, args) => handleMonitorOutput(args) });
  registry.register({ name: 'export_project', description: 'Export project via Godot CLI preset.', schema: exportProjectSchema, handler: handleExportProject });
  registry.register({ name: 'capture_screenshot', description: 'Capture screenshot of running game.', schema: captureScreenshotSchema, handler: handleCaptureScreenshot });
  registry.register({ name: 'stop_project', description: 'Stop all running Godot processes.', schema: stopProjectSchema, handler: () => handleStopProject() });
  registry.register({ name: 'is_editor_running', description: 'Check if Godot editor is running.', schema: isEditorRunningSchema, handler: () => handleIsEditorRunning() });
  registry.register({ name: 'list_projects', description: 'Scan directory for Godot projects.', schema: listProjectsSchema, handler: handleListProjects });

  // Editor (140 registered, 107 visible: 29 merged into set_node_properties/add_node, 4 retired — all callable as hidden aliases)
  registry.setCategory('Editor');
  registry.register({ name: 'editor_get_selection', description: 'Get selected nodes in editor.', schema: editorGetSelectionSchema, handler: () => handleEditorGetSelection() });
  registry.register({ name: 'editor_set_selection', description: 'Select node in editor.', schema: editorSetSelectionSchema, handler: (_, args) => handleEditorSetSelection(args) });
  registry.register({ name: 'editor_play', description: 'Play project from editor.', schema: editorPlaySchema, handler: () => handleEditorPlay() });
  registry.register({ name: 'editor_stop', description: 'Stop playing in editor.', schema: editorStopSchema, handler: () => handleEditorStop() });
  registry.register({ name: 'editor_undo', description: 'Undo last editor action.', schema: editorUndoSchema, handler: () => handleEditorUndo() });
  registry.register({ name: 'editor_redo', description: 'Redo last undone action.', schema: editorRedoSchema, handler: () => handleEditorRedo() });
  registry.register({ name: 'editor_save', description: 'Save current scene in editor.', schema: editorSaveSchema, handler: () => handleEditorSave() });
  registry.register({ name: 'editor_get_open_scene', description: 'Get currently open scene path.', schema: editorGetOpenSceneSchema, handler: () => handleEditorGetOpenScene() });
  registry.register({ name: 'editor_open_asset', description: 'Open an asset in editor.', schema: editorOpenAssetSchema, handler: (_, args) => handleEditorOpenAsset(args) });
  registry.register({ name: 'editor_get_info', description: 'Get editor status info.', schema: editorGetInfoSchema, handler: () => handleEditorGetInfo() });
  registry.register({ name: 'editor_read_current_scene', description: 'Read live editor scene tree.', schema: editorReadCurrentSceneSchema, handler: () => handleEditorReadCurrentScene() });
  registry.register({ name: 'editor_reload_scene', description: 'Save and reload current scene.', schema: editorReloadSceneSchema, handler: () => handleEditorReloadScene() });
  registry.register({ name: 'editor_add_node', description: 'Add a node to the currently open scene in editor.', schema: editorAddNodeSchema, handler: (_, args) => handleEditorAddNode(args) });
  registry.register({ name: 'editor_remove_node', description: 'Remove a node from the currently open scene.', schema: editorRemoveNodeSchema, handler: (_, args) => handleEditorRemoveNode(args) });
  registry.register({ name: 'editor_get_node_properties', description: 'Read all editor-visible properties of a node.', schema: editorGetNodePropertiesSchema, handler: (_, args) => handleEditorGetNodeProperties(args) });
  registry.register({ name: 'editor_set_node_properties', description: 'Set multiple properties on a node at once.', schema: editorSetNodePropertiesSchema, handler: (_, args) => handleEditorSetNodeProperties(args) });
  registry.register({ name: 'editor_rename_node', description: 'Rename a node in the editor.', schema: editorRenameNodeSchema, handler: (_, args) => handleEditorRenameNode(args) });
  registry.register({ name: 'editor_duplicate_node', description: 'Duplicate a node with children, scripts, and signals.', schema: editorDuplicateNodeSchema, handler: (_, args) => handleEditorDuplicateNode(args) });
  registry.register({ name: 'editor_reparent_node', description: 'Move a node to a new parent.', schema: editorReparentNodeSchema, handler: (_, args) => handleEditorReparentNode(args) });
  registry.register({ name: 'editor_move_node', description: 'Move a 2D/3D node to a new position.', schema: editorMoveNodeSchema, handler: (_, args) => handleEditorMoveNode(args) });
  registry.register({ name: 'editor_run_specific_scene', description: 'Run a specific scene (not just main).', schema: editorRunSpecificSceneSchema, handler: (_, args) => handleEditorRunSpecificScene(args) });
  registry.register({ name: 'editor_run_gdscript', description: 'Execute arbitrary GDScript code in editor context.', schema: editorRunGdscriptSchema, handler: (_, args) => handleEditorRunGdscript(args) });
  registry.register({ name: 'editor_create_script', description: 'Create and open a new GDScript in the editor.', schema: editorCreateScriptSchema, handler: (_, args) => handleEditorCreateScript(args) });
  registry.register({ name: 'editor_attach_script', description: 'Attach a script to a node in the editor.', schema: editorAttachScriptSchema, handler: (_, args) => handleEditorAttachScript(args) });
  registry.register({ name: 'editor_set_breakpoint', description: 'Set a breakpoint in a script.', schema: editorSetBreakpointSchema, handler: (_, args) => handleEditorSetBreakpoint(args) });
  registry.register({ name: 'editor_remove_breakpoint', description: 'Remove a breakpoint from a script.', schema: editorRemoveBreakpointSchema, handler: (_, args) => handleEditorRemoveBreakpoint(args) });
  registry.register({ name: 'editor_get_breakpoints', description: 'List all breakpoints.', schema: editorGetBreakpointsSchema, handler: () => handleEditorGetBreakpoints() });
  registry.register({ name: 'editor_save_all', description: 'Save all open scenes.', schema: editorSaveAllSchema, handler: () => handleEditorSaveAll() });
  registry.register({ name: 'editor_focus', description: 'Bring the Godot editor window to the foreground.', schema: editorFocusSchema, handler: () => handleEditorFocus() });
  registry.register({ name: 'editor_open_dock', description: 'Open an editor dock. Godot 4.8+ opens any dock by title (FileSystem, Inspector, Import, Output, Debugger, Audio, Animation, TileSet, 3D, 2D, GridMap, TileMap); 4.7 and older can only switch the main screens (filesystem, inspector, scene).', schema: editorOpenDockSchema, handler: (_, args) => handleEditorOpenDock(args) });
  registry.register({ name: 'editor_list_filesystem', description: 'List files and directories in the editor filesystem.', schema: editorListFilesystemSchema, handler: (_, args) => handleEditorListFilesystem(args) });
  registry.register({ name: 'editor_health_check', description: 'Check if the Godot editor plugin is reachable.', schema: editorHealthCheckSchema, handler: () => handleEditorHealthCheck() });
  registry.register({ name: 'editor_delete_selected', description: 'Delete currently selected nodes.', schema: editorDeleteSelectedSchema, handler: () => handleEditorDeleteSelected() });
  registry.register({ name: 'editor_get_rect', description: 'Get editor window dimensions.', schema: editorGetRectSchema, handler: () => handleEditorGetRect() });
  registry.register({ name: 'editor_show_in_filesystem', description: 'Reveal a file in the FileSystem dock.', schema: editorShowInFilesystemSchema, handler: (_, args) => handleEditorShowInFilesystem(args) });
  registry.register({ name: 'editor_create_scene', description: 'Create and open a new scene in the editor.', schema: editorCreateSceneSchema, handler: (_, args) => handleEditorCreateScene(args) });
  registry.register({ name: 'editor_instantiate_scene', description: 'Instantiate a PackedScene into the current scene.', schema: editorInstantiateSceneSchema, handler: (_, args) => handleEditorInstantiateScene(args) });
  registry.register({ name: 'editor_set_main_scene', description: 'Set the project main scene.', schema: editorSetMainSceneSchema, handler: (_, args) => handleEditorSetMainScene(args) });
  // 这 5 条不是"暂时没实现"，是 Godot 4 根本不开放：调试会话由编辑器内部的
  // EditorDebugger 驱动，EditorInterface 只有 play/stop，ScriptEditor 从 4.0 到 4.8
  // 都没有 debug_step()/get_debugger()（两个版本的 extension_api 完全一致）。插件现在
  // 如实返回错误而不是回 ok:true，描述也得照实写 —— 否则客户端照着描述调用，
  // 只会拿到一次假成功。断点（editor_set_breakpoint）是真能用的；
  // 跑起来的游戏用 runtime_freeze / runtime_step 控制。
  registry.register({ name: 'editor_debug_continue', description: 'Not implemented: EditorInterface has no debugger API in Godot 4.0-4.8, so a plugin cannot resume a debug session. Breakpoints do work; use runtime_freeze/runtime_step to control the running game.', schema: editorDebugContinueSchema, handler: () => handleEditorDebugContinue() });
  registry.register({ name: 'editor_debug_step', description: 'Not implemented: EditorInterface exposes no step-into in Godot 4.0-4.8. Stepping needs an EditorDebuggerPlugin driven over the internal debug protocol of the editor. Use runtime_step to advance the running game one frame.', schema: editorDebugStepSchema, handler: () => handleEditorDebugStep() });
  registry.register({ name: 'editor_debug_step_over', description: 'Not implemented: EditorInterface exposes no step-over in Godot 4.0-4.8. Stepping needs an EditorDebuggerPlugin driven over the internal debug protocol of the editor. Use runtime_step to advance the running game one frame.', schema: editorDebugStepOverSchema, handler: () => handleEditorDebugStepOver() });
  registry.register({ name: 'editor_debug_break', description: 'Not implemented: the running game is a separate process that EditorInterface cannot pause. Use runtime_freeze to freeze it, or editor_stop_project to stop playing.', schema: editorDebugBreakSchema, handler: () => handleEditorDebugBreak() });
  registry.register({ name: 'editor_get_stack_trace', description: 'Not implemented: the debugger call stack is not reachable through EditorInterface in Godot 4.0-4.8. Use editor_get_editor_output to read what the running game printed.', schema: editorGetStackTraceSchema, handler: () => handleEditorGetStackTrace() });
  registry.register({ name: 'editor_get_debug_variables', description: 'Not implemented: debugger locals are not reachable through EditorInterface in Godot 4.0-4.8. Use runtime_get_node to read live game properties instead.', schema: editorGetDebugVariablesSchema, handler: () => handleEditorGetDebugVariables() });
  registry.register({ name: 'editor_evaluate_expression', description: 'Evaluate a GDScript expression in debugger/editor context.', schema: editorEvaluateExpressionSchema, handler: (_, args) => handleEditorEvaluateExpression(args) });
  registry.register({ name: 'editor_get_editor_setting', description: 'Read an editor preference value.', schema: editorGetEditorSettingSchema, handler: (_, args) => handleEditorGetEditorSetting(args) });
  registry.register({ name: 'editor_set_editor_setting', description: 'Set an editor preference.', schema: editorSetEditorSettingSchema, handler: (_, args) => handleEditorSetEditorSetting(args) });
  registry.register({ name: 'editor_get_project_setting', description: 'Read a project setting via editor API.', schema: editorGetProjectSettingSchema, handler: (_, args) => handleEditorGetProjectSetting(args) });
  registry.register({ name: 'editor_set_project_setting', description: 'Set a project setting via editor API (auto-saves).', schema: editorSetProjectSettingSchema, handler: (_, args) => handleEditorSetProjectSetting(args) });
  registry.register({ name: 'editor_connect_signal', description: 'Connect a signal between nodes in the editor.', schema: editorConnectSignalSchema, handler: (_, args) => handleEditorConnectSignal(args) });
  registry.register({ name: 'editor_disconnect_signal', description: 'Disconnect a signal between nodes.', schema: editorDisconnectSignalSchema, handler: (_, args) => handleEditorDisconnectSignal(args) });
  registry.register({ name: 'editor_list_node_signals', description: 'List signals and their connections on a node.', schema: editorListNodeSignalsSchema, handler: (_, args) => handleEditorListNodeSignals(args) });
  registry.register({ name: 'editor_get_scene_changes', description: 'Check if current scene has unsaved changes.', schema: editorGetSceneChangesSchema, handler: () => handleEditorGetSceneChanges() });
  registry.register({ name: 'editor_get_recent_scenes', description: 'List recently opened scene paths.', schema: editorGetRecentScenesSchema, handler: () => handleEditorGetRecentScenes() });
  registry.register({ name: 'editor_get_project_directory', description: 'Get project res:// and user:// paths.', schema: editorGetProjectDirectorySchema, handler: () => handleEditorGetProjectDirectory() });
  registry.register({ name: 'editor_simulate_key', description: 'Simulate a key press in the editor (e.g. "F5" to run, "Ctrl+S" to save).', schema: editorSimulateKeySchema, handler: (_, args) => handleEditorSimulateKey(args) });
  registry.register({ name: 'editor_get_plugin_list', description: 'List all installed editor plugins with enabled state.', schema: editorGetPluginListSchema, handler: () => handleEditorGetPluginList() });
  registry.register({ name: 'editor_enable_plugin', description: 'Enable a named editor plugin.', schema: editorEnablePluginSchema, handler: (_, args) => handleEditorEnablePlugin(args) });
  registry.register({ name: 'editor_disable_plugin', description: 'Disable a named editor plugin.', schema: editorDisablePluginSchema, handler: (_, args) => handleEditorDisablePlugin(args) });
  registry.register({ name: 'editor_take_screenshot', description: 'Capture the editor viewport as a PNG.', schema: editorTakeScreenshotSchema, handler: (_, args) => handleEditorTakeScreenshot(args) });
  registry.register({ name: 'editor_get_class_list', description: 'List all Godot classes, optionally filtered.', schema: editorGetClassListSchema, handler: (_, args) => handleEditorGetClassList(args) });
  registry.register({ name: 'editor_get_method_list', description: 'List all methods of a Godot class.', schema: editorGetMethodListSchema, handler: (_, args) => handleEditorGetMethodList(args) });
  registry.register({ name: 'editor_get_class_properties', description: 'List all editor-visible properties of a class.', schema: editorGetClassPropertyListSchema, handler: (_, args) => handleEditorGetClassPropertyList(args) });
  registry.register({ name: 'editor_get_class_signals', description: 'List all signals of a Godot class.', schema: editorGetClassSignalListSchema, handler: (_, args) => handleEditorGetClassSignalList(args) });
  registry.register({ name: 'editor_get_class_doc', description: 'Open Godot documentation for a class in browser.', schema: editorGetClassDocSchema, handler: (_, args) => handleEditorGetClassDoc(args) , hidden: true });
  registry.register({ name: 'editor_search_help', description: 'Search Godot documentation in browser.', schema: editorSearchHelpSchema, handler: (_, args) => handleEditorSearchHelp(args) , hidden: true });
  registry.register({ name: 'editor_create_folder', description: 'Create a directory in the project via editor filesystem.', schema: editorCreateFolderSchema, handler: (_, args) => handleEditorCreateFolder(args) });
  registry.register({ name: 'editor_delete_asset', description: 'Delete a file or folder via editor.', schema: editorDeleteAssetSchema, handler: (_, args) => handleEditorDeleteAsset(args) });
  registry.register({ name: 'editor_rename_asset', description: 'Rename a file via editor filesystem.', schema: editorRenameAssetSchema, handler: (_, args) => handleEditorRenameAsset(args) });
  registry.register({ name: 'editor_move_asset', description: 'Move a file to a new location via editor.', schema: editorMoveAssetSchema, handler: (_, args) => handleEditorMoveAsset(args) });
  registry.register({ name: 'editor_duplicate_asset', description: 'Duplicate a file via editor filesystem.', schema: editorDuplicateAssetSchema, handler: (_, args) => handleEditorDuplicateAsset(args) });
  registry.register({ name: 'editor_get_camera', description: 'Get the 3D editor viewport camera position.', schema: editorGetEditorCameraSchema, handler: () => handleEditorGetEditorCamera() });
  registry.register({ name: 'editor_set_camera', description: 'Set the 3D editor viewport camera position.', schema: editorSetEditorCameraSchema, handler: (_, args) => handleEditorSetEditorCamera(args) });
  registry.register({ name: 'editor_toggle_grid', description: 'Toggle 3D grid visibility.', schema: editorToggleGridSchema, handler: () => handleEditorToggleGrid() });
  registry.register({ name: 'editor_toggle_snap', description: 'Toggle 3D snap mode.', schema: editorToggleSnapSchema, handler: () => handleEditorToggleSnap() });
  registry.register({ name: 'editor_get_autoloads', description: 'List autoload singletons via editor API.', schema: editorGetAutoloadListSchema, handler: () => handleEditorGetAutoloadList() });
  registry.register({ name: 'editor_add_autoload', description: 'Add an autoload singleton via editor API.', schema: editorAddAutoloadSchema, handler: (_, args) => handleEditorAddAutoload(args) });
  registry.register({ name: 'editor_remove_autoload', description: 'Remove an autoload singleton via editor API.', schema: editorRemoveAutoloadSchema, handler: (_, args) => handleEditorRemoveAutoload(args) });
  registry.register({ name: 'editor_get_input_map', description: 'Read the Input Map via editor API.', schema: editorGetInputMapSchema, handler: () => handleEditorGetInputMap() });
  registry.register({ name: 'editor_add_input_action', description: 'Add an input action via editor API.', schema: editorAddInputActionSchema, handler: (_, args) => handleEditorAddInputAction(args) });
  registry.register({ name: 'editor_remove_input_action', description: 'Remove an input action via editor API.', schema: editorRemoveInputActionSchema, handler: (_, args) => handleEditorRemoveInputAction(args) });
  registry.register({ name: 'editor_get_errors', description: "Read the bridge error-capture buffer. NOTE: the editor console is NOT intercepted, so an empty result does not mean 'no errors' — use validate_script / read_game_log / monitor_output instead.", schema: editorGetErrorListSchema, handler: () => handleEditorGetErrorList() , hidden: true });
  registry.register({ name: 'editor_clear_errors', description: "Clear the bridge error-capture buffer (always empty). Does not clear the editor console, which the plugin cannot read.", schema: editorClearErrorsSchema, handler: () => handleEditorClearErrors() , hidden: true });
  registry.register({ name: 'editor_reimport_asset', description: 'Force reimport of an asset.', schema: editorReimportAssetSchema, handler: (_, args) => handleEditorReimportAsset(args) });
  registry.register({ name: 'editor_bake_lightmaps', description: 'Trigger lightmap baking.', schema: editorBakeLightmapsSchema, handler: () => handleEditorBakeLightmaps() });
  registry.register({ name: 'editor_bake_navigation', description: 'Bake navigation meshes for all NavigationRegion nodes in current scene.', schema: editorBakeNavigationSchema, handler: () => handleEditorBakeNavigation() });
  registry.register({ name: 'editor_get_running_scene_tree', description: 'Get the live scene tree while the game is running.', schema: editorGetRunningSceneTreeSchema, handler: () => handleEditorGetRunningSceneTree() });
  registry.register({ name: 'editor_get_performance', description: 'Get FPS, draw calls, memory usage while game is running.', schema: editorGetPerformanceMonitorsSchema, handler: () => handleEditorGetPerformanceMonitors() });
  registry.register({ name: 'editor_get_dependencies', description: 'Get all resource dependencies for a file.', schema: editorGetDependencyListSchema, handler: (_, args) => handleEditorGetDependencyList(args) });

  // Editor — Clipboard & Playback (Tier0)
  registry.register({ name: 'editor_cut', description: 'Cut selected nodes to the editor clipboard (with undo).', schema: editorCutSchema, handler: () => handleEditorCut() });
  registry.register({ name: 'editor_copy', description: 'Copy selected nodes to the editor clipboard.', schema: editorCopySchema, handler: () => handleEditorCopy() });
  registry.register({ name: 'editor_paste', description: 'Paste clipboard nodes into the scene (at selected node or root).', schema: editorPasteSchema, handler: (_, args) => handleEditorPaste(args) });
  registry.register({ name: 'editor_pause', description: 'Pause the editor scene tree (note: only affects the editor tree, not a separately running game).', schema: editorPauseSchema, handler: () => handleEditorPause() });
  registry.register({ name: 'editor_unpause', description: 'Resume the editor scene tree from pause.', schema: editorUnpauseSchema, handler: () => handleEditorUnpause() });

  // Editor — Node property setters (v1.13.0: folded into editor_set_node_properties; hidden aliases, still callable)
  registry.register({ name: 'editor_set_character_body_param', description: 'Set a property on a CharacterBody node in the open scene.', schema: editorSetCharacterBodyParamSchema, handler: (_, args) => handleEditorSetCharacterBodyParam(args), hidden: true });
  registry.register({ name: 'editor_set_animated_sprite_param', description: 'Set a property on an AnimatedSprite node in the open scene.', schema: editorSetAnimatedSpriteParamSchema, handler: (_, args) => handleEditorSetAnimatedSpriteParam(args), hidden: true });
  registry.register({ name: 'editor_set_audio_player_param', description: 'Set a property on an AudioStreamPlayer node in the open scene.', schema: editorSetAudioPlayerParamSchema, handler: (_, args) => handleEditorSetAudioPlayerParam(args), hidden: true });
  registry.register({ name: 'editor_set_video_player_param', description: 'Set a property on a VideoStreamPlayer node in the open scene.', schema: editorSetVideoPlayerParamSchema, handler: (_, args) => handleEditorSetVideoPlayerParam(args), hidden: true });
  registry.register({ name: 'editor_set_parallax_param', description: 'Set a property on a ParallaxBackground node in the open scene.', schema: editorSetParallaxParamSchema, handler: (_, args) => handleEditorSetParallaxParam(args), hidden: true });
  registry.register({ name: 'editor_set_rich_text_param', description: 'Set a property on a RichTextLabel node in the open scene.', schema: editorSetRichTextParamSchema, handler: (_, args) => handleEditorSetRichTextParam(args), hidden: true });
  registry.register({ name: 'editor_set_container_param', description: 'Set a property on a Container node in the open scene.', schema: editorSetContainerParamSchema, handler: (_, args) => handleEditorSetContainerParam(args), hidden: true });
  registry.register({ name: 'editor_set_tab_container_param', description: 'Set a property on a TabContainer/TabBar node in the open scene.', schema: editorSetTabContainerParamSchema, handler: (_, args) => handleEditorSetTabContainerParam(args), hidden: true });
  registry.register({ name: 'editor_set_camera_param', description: 'Set a property on a Camera node in the open scene.', schema: editorSetCameraParamSchema, handler: (_, args) => handleEditorSetCameraParam(args), hidden: true });
  registry.register({ name: 'editor_set_particles_param', description: 'Set a property on a particle system node in the open scene.', schema: editorSetParticlesParamSchema, handler: (_, args) => handleEditorSetParticlesParam(args), hidden: true });
  registry.register({ name: 'editor_set_viewport_param', description: 'Set a property on a Viewport node in the open scene.', schema: editorSetViewportParamSchema, handler: (_, args) => handleEditorSetViewportParam(args), hidden: true });
  registry.register({ name: 'editor_set_area_param', description: 'Set a property on an Area2D/3D node in the open scene.', schema: editorSetAreaParamSchema, handler: (_, args) => handleEditorSetAreaParam(args), hidden: true });
  registry.register({ name: 'editor_set_decal_param', description: 'Set a property on a Decal node in the open scene.', schema: editorSetDecalParamSchema, handler: (_, args) => handleEditorSetDecalParam(args), hidden: true });
  registry.register({ name: 'editor_set_occluder_param', description: 'Set a property on an Occluder node in the open scene.', schema: editorSetOccluderParamSchema, handler: (_, args) => handleEditorSetOccluderParam(args), hidden: true });
  registry.register({ name: 'editor_set_marker_param', description: 'Set a property on a Marker node in the open scene.', schema: editorSetMarkerParamSchema, handler: (_, args) => handleEditorSetMarkerParam(args), hidden: true });
  registry.register({ name: 'editor_set_soft_body_param', description: 'Set a property on a SoftBody3D node in the open scene.', schema: editorSetSoftBodyParamSchema, handler: (_, args) => handleEditorSetSoftBodyParam(args), hidden: true });
  registry.register({ name: 'editor_set_audio_listener_param', description: 'Set a property on an AudioListener node in the open scene.', schema: editorSetAudioListenerParamSchema, handler: (_, args) => handleEditorSetAudioListenerParam(args), hidden: true });
  registry.register({ name: 'editor_set_multiplayer_spawner_param', description: 'Set a property on a MultiplayerSpawner3D node in the open scene.', schema: editorSetMultiplayerSpawnerParamSchema, handler: (_, args) => handleEditorSetMultiplayerSpawnerParam(args), hidden: true });
  registry.register({ name: 'editor_set_multiplayer_synchronizer_param', description: 'Set a property on a MultiplayerSynchronizer3D node in the open scene.', schema: editorSetMultiplayerSynchronizerParamSchema, handler: (_, args) => handleEditorSetMultiplayerSynchronizerParam(args), hidden: true });

  // Editor — Typed node creators (v1.13.0: folded into editor_add_node; hidden aliases)
  registry.register({ name: 'editor_create_camera', description: 'Create a Camera3D node in the open scene.', schema: editorCreateCameraSchema, handler: (_, args) => handleEditorCreateCamera(args), hidden: true });
  registry.register({ name: 'editor_create_mesh_instance', description: 'Create a MeshInstance3D node in the open scene.', schema: editorCreateMeshInstanceSchema, handler: (_, args) => handleEditorCreateMeshInstance(args), hidden: true });
  registry.register({ name: 'editor_create_multiplayer_spawner', description: 'Create a MultiplayerSpawner3D node in the open scene.', schema: editorCreateMultiplayerSpawnerSchema, handler: (_, args) => handleEditorCreateMultiplayerSpawner(args), hidden: true });
  registry.register({ name: 'editor_create_multiplayer_synchronizer', description: 'Create a MultiplayerSynchronizer3D node in the open scene.', schema: editorCreateMultiplayerSynchronizerSchema, handler: (_, args) => handleEditorCreateMultiplayerSynchronizer(args), hidden: true });
  registry.register({ name: 'editor_create_csg_box', description: 'Create a CSGBox3D node in the open scene.', schema: editorCreateCsgBoxSchema, handler: (_, args) => handleEditorCreateCsgBox(args), hidden: true });
  registry.register({ name: 'editor_create_csg_sphere', description: 'Create a CSGSphere3D node in the open scene.', schema: editorCreateCsgSphereSchema, handler: (_, args) => handleEditorCreateCsgSphere(args), hidden: true });
  registry.register({ name: 'editor_create_csg_cylinder', description: 'Create a CSGCylinder3D node in the open scene.', schema: editorCreateCsgCylinderSchema, handler: (_, args) => handleEditorCreateCsgCylinder(args), hidden: true });
  registry.register({ name: 'editor_create_csg_merge', description: 'Create a CSGCombiner3D node in the open scene.', schema: editorCreateCsgMergeSchema, handler: (_, args) => handleEditorCreateCsgMerge(args), hidden: true });
  registry.register({ name: 'editor_create_csg_polygon', description: 'Create a CSGPolygon3D node in the open scene.', schema: editorCreateCsgPolygonSchema, handler: (_, args) => handleEditorCreateCsgPolygon(args), hidden: true });
  registry.register({ name: 'editor_create_gpu_particles', description: 'Create a GPUParticles3D node in the open scene.', schema: editorCreateGpuParticlesSchema, handler: (_, args) => handleEditorCreateGpuParticles(args), hidden: true });
  registry.register({ name: 'editor_save_scene_as', description: 'Save the current scene under a new res:// path (optionally with preview).', schema: editorSaveSceneAsSchema, handler: (_, args) => handleEditorSaveSceneAs(args) });
  registry.register({ name: 'editor_close_scene', description: 'Close the currently open scene in the editor (Godot 4.5+; older engines save the scene and leave it open).', schema: editorCloseSceneSchema, handler: () => handleEditorCloseScene() });
  registry.register({ name: 'editor_get_open_scenes', description: 'List all scenes currently open in the editor.', schema: editorGetOpenScenesSchema, handler: () => handleEditorGetOpenScenes() });
  registry.register({ name: 'editor_get_unsaved_scenes', description: 'List scenes that have unsaved changes.', schema: editorGetUnsavedScenesSchema, handler: () => handleEditorGetUnsavedScenes() });
  registry.register({ name: 'editor_mark_scene_unsaved', description: 'Mark the current scene as having unsaved changes.', schema: editorMarkSceneUnsavedSchema, handler: () => handleEditorMarkSceneUnsaved() });
  registry.register({ name: 'editor_play_current_scene', description: 'Play the currently edited scene from the editor.', schema: editorPlayCurrentSceneSchema, handler: () => handleEditorPlayCurrentScene() });
  registry.register({ name: 'editor_get_playing_scene', description: 'Return the path of the scene currently being played, if any.', schema: editorGetPlayingSceneSchema, handler: () => handleEditorGetPlayingScene() });
  registry.register({ name: 'editor_get_filesystem_selection', description: 'Return the editor filesystem dock selection (directory, current path, selected paths).', schema: editorGetFilesystemSelectionSchema, handler: () => handleEditorGetFilesystemSelection() });
  registry.register({ name: 'editor_open_script_at_line', description: 'Open a script in the editor and jump to a given line/column.', schema: editorOpenScriptAtLineSchema, handler: (_, args) => handleEditorOpenScriptAtLine(args) });
  registry.register({ name: 'editor_show_toast', description: 'Push a toast notification to the editor toaster (info/warning/error).', schema: editorShowToastSchema, handler: (_, args) => handleEditorShowToast(args) });
  registry.register({ name: 'editor_set_distraction_free', description: 'Enable or disable distraction-free mode (pass enabled to set, omit to read).', schema: editorSetDistractionFreeSchema, handler: (_, args) => handleEditorSetDistractionFree(args) });
  registry.register({ name: 'editor_set_movie_maker', description: 'Enable or disable the movie maker mode (pass enabled to set, omit to read).', schema: editorSetMovieMakerSchema, handler: (_, args) => handleEditorSetMovieMaker(args) });
  registry.register({ name: 'editor_get_3d_snap', description: 'Return 3D editor snap settings (grid step, rotation step, snap enabled).', schema: editorGet3dSnapSchema, handler: () => handleEditorGet3dSnap() });
  registry.register({ name: 'editor_get_paths', description: 'Return editor data/config/cache/project-settings directory paths.', schema: editorGetPathsSchema, handler: () => handleEditorGetPaths() });
  registry.register({ name: 'editor_restart', description: 'Restart the editor (requires confirm=true; optional save). Destructive.', schema: editorRestartSchema, handler: (_, args) => handleEditorRestart(args) });
  registry.register({ name: 'editor_is_playing', description: 'Return whether the editor is currently playing a scene and which scene.', schema: editorIsPlayingSchema, handler: () => handleEditorIsPlaying() });
  registry.register({ name: 'editor_select_node', description: 'Select a node in the edited scene (optionally set a property on it).', schema: editorSelectNodeSchema, handler: (_, args) => handleEditorSelectNode(args) });

  // Shader Graph (8)
  registry.setCategory('Shader Graph');
  registry.register({ name: 'create_visual_shader', description: 'Create a new VisualShader .tres graph file.', schema: createVisualShaderSchema, handler: handleCreateVisualShader });
  registry.register({ name: 'add_shader_graph_node', description: 'Add a node to a VisualShader graph. 40+ node types available (constants, math, textures, effects).', schema: addShaderGraphNodeSchema, handler: handleAddShaderGraphNode });
  registry.register({ name: 'remove_shader_graph_node', description: 'Remove a node from a VisualShader graph by index.', schema: removeShaderGraphNodeSchema, handler: handleRemoveShaderGraphNode });
  registry.register({ name: 'connect_shader_graph_nodes', description: 'Connect two node ports in a VisualShader graph.', schema: connectShaderGraphNodesSchema, handler: handleConnectShaderGraphNodes });
  registry.register({ name: 'disconnect_shader_graph_nodes', description: 'Disconnect two node ports in a VisualShader graph.', schema: disconnectShaderGraphNodesSchema, handler: handleDisconnectShaderGraphNodes });
  registry.register({ name: 'set_shader_node_param', description: 'Set a parameter on a VisualShader node (constant, expression, operator, etc.).', schema: setShaderNodeParamSchema, handler: handleSetShaderNodeParam });
  registry.register({ name: 'list_shader_node_types', description: 'List all VisualShader node types organized by category with input/output counts.', schema: listShaderNodeTypesSchema, handler: (_, args) => handleListShaderNodeTypes(args) });
  registry.register({ name: 'get_shader_node_defaults', description: 'Get default ports and parameters for a specific VisualShader node type.', schema: getShaderNodeDefaultsSchema, handler: (root, args) => handleGetShaderNodeDefaults(root, args) });

  // Coverage (18)
  registry.setCategory('Coverage');
  registry.register({ name: 'create_mesh_primitive', description: 'Create 3D mesh resource: Box, Capsule, Cylinder, Plane, Sphere, Torus, etc. (11 types).', schema: createMeshPrimitiveSchema, handler: handleCreateMeshPrimitive });
  registry.register({ name: 'create_vehicle_body', description: 'Create a VehicleBody3D with VehicleWheel nodes for car physics.', schema: createVehicleBodySchema, handler: handleCreateVehicleBody });
  registry.register({ name: 'read_vehicle_body', description: 'List VehicleBody3D nodes with wheel counts.', schema: readVehicleBodySchema, handler: handleReadVehicleBody });
  registry.register({ name: 'read_soft_body', description: 'List SoftBody3D nodes with mass and stiffness.', schema: readSoftBodySchema, handler: handleReadSoftBody });

  // 2D Lights
  registry.register({ name: 'read_light_2d', description: 'List PointLight2D/DirectionalLight2D nodes with energy and shadow settings.', schema: readLight2dSchema, handler: handleReadLight2d });
  registry.register({ name: 'set_light_2d_param', description: 'Set a parameter on a 2D light node.', schema: setLight2dParamSchema, handler: handleSetLight2dParam });

  // Camera & Scene Mechanics
  registry.register({ name: 'create_spring_arm', description: 'Create a SpringArm3D for smooth camera follow.', schema: createSpringArmSchema, handler: handleCreateSpringArm });
  registry.register({ name: 'read_spring_arm', description: 'List SpringArm3D nodes with spring length and collision settings.', schema: readSpringArmSchema, handler: handleReadSpringArm });
  registry.register({ name: 'create_camera_attributes', description: 'Create CameraAttributes (Practical or Physical) for 3D camera DOF and auto-exposure.', schema: createCameraAttributesSchema, handler: handleCreateCameraAttributes });

  // Decals & Occluders
  registry.register({ name: 'read_decal', description: 'List Decal nodes with size and texture info.', schema: readDecalSchema, handler: handleReadDecal });
  registry.register({ name: 'read_occluder', description: 'List OccluderInstance3D and OcclusionPolygon2D nodes.', schema: readOccluderSchema, handler: handleReadOccluder });
  registry.register({ name: 'read_marker', description: 'List Marker2D/Marker3D position markers across scenes.', schema: readMarkerSchema, handler: handleReadMarker });

  // Audio
  registry.register({ name: 'read_audio_stream', description: 'Read audio file info: format, size, loop, bitrate from .import config.', schema: readAudioStreamSchema, handler: handleReadAudioStream });
  registry.register({ name: 'read_audio_listener', description: 'List AudioListener2D/3D nodes for spatial audio positioning.', schema: readAudioListenerSchema, handler: handleReadAudioListener });

  // SpriteFrames
  registry.register({ name: 'create_sprite_frames', description: 'Create a SpriteFrames .tres resource with named animations.', schema: createSpriteFramesSchema, handler: handleCreateSpriteFrames });
  registry.register({ name: 'read_sprite_frames', description: 'List AnimatedSprite nodes and their SpriteFrames resources.', schema: readSpriteFramesSchema, handler: handleReadSpriteFrames });

  // GridMap
  registry.register({ name: 'read_grid_map', description: 'List GridMap nodes with cell size and mesh library references.', schema: readGridMapSchema, handler: handleReadGridMap });
  registry.register({ name: 'create_grid_map', description: 'Create a GridMap node for 3D tile-based level design.', schema: createGridMapSchema, handler: handleCreateGridMap });

  // Animation (10)
  registry.setCategory('Animation');
  registry.register({ name: 'list_animations', description: 'List AnimationPlayers and animations.', schema: listAnimationsSchema, handler: handleListAnimations });
  registry.register({ name: 'read_animation', description: 'Read animation tracks and keyframes.', schema: readAnimationSchema, handler: handleReadAnimation });
  registry.register({ name: 'create_animation', description: 'Create Animation .tres resource.', schema: createAnimationSchema, handler: handleCreateAnimation });
  registry.register({ name: 'set_animation_param', description: 'Set animation parameter.', schema: setAnimationParamSchema, handler: handleSetAnimationParam });
  registry.register({ name: 'add_animation_library', description: 'Add animation library to player.', schema: addAnimationLibrarySchema, handler: handleAddAnimationLibrary });
  registry.register({ name: 'add_animation_track', description: 'Add track to animation.', schema: addAnimationTrackSchema, handler: handleAddAnimationTrack });
  registry.register({ name: 'set_keyframe', description: 'Set keyframe on track.', schema: setKeyframeSchema, handler: handleSetKeyframe });
  registry.register({ name: 'remove_animation_track', description: 'Remove track from animation.', schema: removeAnimationTrackSchema, handler: handleRemoveAnimationTrack });
  registry.register({ name: 'read_animation_tree', description: 'Read AnimationTree with state machine.', schema: readAnimationTreeSchema, handler: handleReadAnimationTree });
  registry.register({ name: 'set_animation_tree_param', description: 'Set AnimationTree parameter.', schema: setAnimationTreeParamSchema, handler: handleSetAnimationTreeParam });

  // Import (3)
  registry.setCategory('Import');
  registry.register({ name: 'read_import_config', description: 'Read .import file config.', schema: readImportConfigSchema, handler: handleReadImportConfig });
  registry.register({ name: 'list_import_files', description: 'List .import files grouped by type.', schema: listImportFilesSchema, handler: handleListImportFiles });
  registry.register({ name: 'write_import_config', description: 'Write import settings.', schema: writeImportConfigSchema, handler: handleWriteImportConfig });

  // Environment (6)
  registry.setCategory('Environment');
  registry.register({ name: 'read_environment', description: 'Read Environment resource.', schema: readEnvironmentSchema, handler: handleReadEnvironment });
  registry.register({ name: 'list_environments', description: 'List Environment resources.', schema: listEnvironmentsSchema, handler: handleListEnvironments });
  registry.register({ name: 'create_environment', description: 'Create Environment from preset.', schema: createEnvironmentSchema, handler: handleCreateEnvironment });
  registry.register({ name: 'set_environment_param', description: 'Set environment parameter.', schema: setEnvironmentParamSchema, handler: handleSetEnvironmentParam });
  registry.register({ name: 'create_sky', description: 'Create a Sky .tres with a procedural or panorama sky material.', schema: createSkySchema, handler: handleCreateSky });
  registry.register({ name: 'create_world_environment', description: 'Create a .tscn with a WorldEnvironment node referencing an Environment.', schema: createWorldEnvironmentSchema, handler: handleCreateWorldEnvironment });

  // Audio (7)
  registry.setCategory('Audio');
  registry.register({ name: 'read_audio_bus_layout', description: 'Read AudioBusLayout.', schema: readAudioBusLayoutSchema, handler: handleReadAudioBusLayout });
  registry.register({ name: 'list_audio_files', description: 'List audio files by format.', schema: listAudioFilesSchema, handler: handleListAudioFiles });
  registry.register({ name: 'create_audio_bus_layout', description: 'Create AudioBusLayout.', schema: createAudioBusLayoutSchema, handler: handleCreateAudioBusLayout });
  registry.register({ name: 'add_audio_bus', description: 'Add audio bus to layout.', schema: addAudioBusSchema, handler: handleAddAudioBus });
  registry.register({ name: 'remove_audio_bus', description: 'Remove audio bus.', schema: removeAudioBusSchema, handler: handleRemoveAudioBus });
  registry.register({ name: 'add_bus_effect', description: 'Add effect to audio bus.', schema: addBusEffectSchema, handler: handleAddBusEffect });
  registry.register({ name: 'set_bus_volume', description: 'Set bus volume in dB.', schema: setBusVolumeSchema, handler: handleSetBusVolume });

  // Physics (5)
  registry.setCategory('Physics');
  registry.register({ name: 'list_physics_materials', description: 'List PhysicsMaterials.', schema: listPhysicsMaterialsSchema, handler: handleListPhysicsMaterials });
  registry.register({ name: 'read_physics_material', description: 'Read PhysicsMaterial.', schema: readPhysicsMaterialSchema, handler: handleReadPhysicsMaterial });
  registry.register({ name: 'create_physics_material', description: 'Create PhysicsMaterial.', schema: createPhysicsMaterialSchema, handler: handleCreatePhysicsMaterial });
  registry.register({ name: 'read_collision_layers', description: 'Read collision layer names.', schema: readCollisionLayersSchema, handler: (root) => handleReadCollisionLayers(root) });
  registry.register({ name: 'write_collision_layers', description: 'Write/overwrite 2D and 3D collision layer names in project.godot.', schema: writeCollisionLayersSchema, handler: handleWriteCollisionLayers });

  // Inspector (5)
  registry.setCategory('Inspector');
  registry.register({ name: 'list_cameras', description: 'List Camera nodes.', schema: listCamerasSchema, handler: handleListCameras });
  registry.register({ name: 'read_camera', description: 'Read camera configuration.', schema: readCameraSchema, handler: handleReadCamera });
  registry.register({ name: 'list_lights', description: 'List light nodes.', schema: listLightsSchema, handler: handleListLights });
  registry.register({ name: 'set_light_param', description: 'Set light parameter.', schema: setLightParamSchema, handler: handleSetLightParam });
  registry.register({ name: 'read_particles', description: 'List particle systems.', schema: readParticlesSchema, handler: handleReadParticles });

  // TileMap (5)
  registry.setCategory('TileMap');
  registry.register({ name: 'list_tilesets', description: 'List TileSet resources.', schema: listTilesetsSchema, handler: handleListTilesets });
  registry.register({ name: 'read_tileset', description: 'Read TileSet resource.', schema: readTilesetSchema, handler: handleReadTileset });
  registry.register({ name: 'read_tilemap', description: 'Read TileMapLayer in scene.', schema: readTilemapSchema, handler: handleReadTilemap });
  registry.register({ name: 'create_tileset', description: 'Create a TileSet .tres resource.', schema: createTilesetSchema, handler: handleCreateTileset });
  registry.register({ name: 'add_tileset_source', description: 'Add an atlas source (texture) to a TileSet.', schema: addTilesetSourceSchema, handler: handleAddTilesetSource });

  // Navigation (6)
  registry.setCategory('Navigation');
  registry.register({ name: 'list_nav_regions', description: 'List NavigationRegion nodes.', schema: listNavRegionsSchema, handler: handleListNavRegions });
  registry.register({ name: 'read_nav_region', description: 'Read navigation region.', schema: readNavRegionSchema, handler: handleReadNavRegion });
  registry.register({ name: 'create_nav_mesh', description: 'Create NavigationMesh .tres.', schema: createNavMeshSchema, handler: handleCreateNavMesh });
  registry.register({ name: 'read_nav_agent', description: 'Read NavigationAgent properties across scenes.', schema: readNavAgentSchema, handler: handleReadNavAgent });
  registry.register({ name: 'create_nav_link', description: 'Create a NavigationLink3D between two points.', schema: createNavLinkSchema, handler: handleCreateNavLink });
  registry.register({ name: 'read_nav_obstacle', description: 'Read NavigationObstacle nodes across scenes.', schema: readNavObstacleSchema, handler: handleReadNavObstacle });

  // Translation (8)
  registry.setCategory('Translation');
  registry.register({ name: 'list_translations', description: 'List translation files.', schema: listTranslationsSchema, handler: handleListTranslations });
  registry.register({ name: 'read_translation', description: 'Read translation file.', schema: readTranslationSchema, handler: handleReadTranslation });
  registry.register({ name: 'create_translation', description: 'Create translation CSV.', schema: createTranslationSchema, handler: handleCreateTranslation });
  registry.register({ name: 'write_translation', description: 'Write a full translation CSV (keys + entries).', schema: writeTranslationSchema, handler: handleWriteTranslation });
  registry.register({ name: 'add_translation_key', description: 'Append a translation key/row to an existing CSV.', schema: addTranslationKeySchema, handler: handleAddTranslationKey });
  registry.register({ name: 'create_po_translation', description: 'Create a Gettext .po translation file (optionally registering it).', schema: createPoTranslationSchema, handler: handleCreatePoTranslation });
  registry.register({ name: 'register_translation', description: 'Register a translation file in project.godot so Godot loads it.', schema: registerTranslationSchema, handler: handleRegisterTranslation });
  registry.register({ name: 'unregister_translation', description: 'Remove a translation file from the project translation list.', schema: unregisterTranslationSchema, handler: handleUnregisterTranslation });

  // Diff (5)
  registry.setCategory('Diff');
  registry.register({ name: 'diff_scene', description: 'Compare two scene files.', schema: diffSceneSchema, handler: handleDiffScene });
  registry.register({ name: 'diff_resource', description: 'Compare two resource files.', schema: diffResourceSchema, handler: handleDiffResource });
  registry.register({ name: 'diff_script', description: 'Compare two GDScript files line-by-line.', schema: diffScriptSchema, handler: handleDiffScript });
  registry.register({ name: 'diff_project_config', description: 'Compare two config files (project.godot, .cfg, .import) ignoring whitespace and comments.', schema: diffProjectConfigSchema, handler: handleDiffProjectConfig });
  registry.register({ name: 'diff_animation', description: 'Compare two Animation .tres files.', schema: diffAnimationSchema, handler: handleDiffAnimation });

  // Texture (4)
  registry.setCategory('Texture');
  registry.register({ name: 'read_texture_info', description: 'Read texture asset info.', schema: readTextureInfoSchema, handler: handleReadTextureInfo });
  registry.register({ name: 'list_textures', description: 'List all texture/image assets in the project.', schema: listTexturesSchema, handler: handleListTextures });
  registry.register({ name: 'create_image_texture', description: 'Create an ImageTexture .tres pointing at an image file.', schema: createImageTextureSchema, handler: handleCreateImageTexture });
  registry.register({ name: 'set_texture_import_flags', description: 'Set import flags (compress, mipmaps, etc.) in a .import config.', schema: setTextureImportFlagsSchema, handler: handleSetTextureImportFlags });

  // Extension/World/C# (5)
  registry.setCategory('Extension/World/C#');
  registry.register({ name: 'read_gdextension', description: 'Read .gdextension config.', schema: readGdextensionSchema, handler: handleReadGdextension });
  registry.register({ name: 'list_csproj', description: 'List C# project files.', schema: listCsprojSchema, handler: (root) => handleListCsproj(root) });
  registry.register({ name: 'create_world', description: 'Create World3D .tres.', schema: createWorldSchema, handler: handleCreateWorld });
  registry.register({ name: 'create_gdextension', description: 'Create a .gdextension config file.', schema: createGdextensionSchema, handler: handleCreateGdextension });
  registry.register({ name: 'read_csproj', description: 'Read a C# .csproj (assembly, target framework, package refs).', schema: readCsprojSchema, handler: handleReadCsproj });

  // UID (4)
  registry.setCategory('UID');
  registry.register({ name: 'get_uid', description: 'Get UID for a file.', schema: getUidSchema, handler: handleGetUid });
  registry.register({ name: 'update_project_uids', description: 'Scan for missing UIDs.', schema: updateProjectUidsSchema, handler: handleUpdateProjectUids });
  registry.register({ name: 'list_missing_uids', description: 'List files missing UIDs.', schema: listMissingUidsSchema, handler: (root) => handleListMissingUids(root) });
  registry.register({ name: 'fix_missing_uids', description: 'Inject generated UIDs into scene/resource headers missing them.', schema: fixMissingUidsSchema, handler: (root) => handleFixMissingUids(root) });

  // Joints (5)
  registry.setCategory('Joints');
  registry.register({ name: 'create_joint', description: 'Create a physics joint.', schema: createJointSchema, handler: handleCreateJoint });
  registry.register({ name: 'set_joint_param', description: 'Set joint parameter.', schema: setJointParamSchema, handler: handleSetJointParam });
  registry.register({ name: 'list_joints', description: 'List physics joints.', schema: listJointsSchema, handler: handleListJoints });
  registry.register({ name: 'read_joint', description: 'Read a physics joint config in a scene.', schema: readJointSchema, handler: handleReadJoint });
  registry.register({ name: 'remove_joint', description: 'Remove a physics joint node from a scene.', schema: removeJointSchema, handler: handleRemoveJoint });

  // 2D Geometry (4)
  registry.setCategory('2D Geometry');
  registry.register({ name: 'create_collision_polygon', description: 'Create CollisionPolygon2D.', schema: createCollisionPolygonSchema, handler: handleCreateCollisionPolygon });
  registry.register({ name: 'set_shape_points', description: 'Set shape on CollisionShape2D.', schema: setShapePointsSchema, handler: handleSetShapePoints });
  registry.register({ name: 'read_collision_polygon', description: 'Read CollisionPolygon2D points from a scene.', schema: readCollisionPolygonSchema, handler: handleReadCollisionPolygon });
  // 描述别再写 "and write it back" —— 它只返回简化后的点数组，不碰任何文件；
  // 客户端照着描述会以为多边形已经写回场景了。
  registry.register({ name: 'simplify_polygon', description: 'Simplify a polygon via Douglas-Peucker and return the reduced point list (pure computation — nothing is written to disk).', schema: simplifyPolygonSchema, handler: handleSimplifyPolygon });

  // Rendering (5)
  registry.setCategory('Rendering');
  registry.register({ name: 'read_mesh_instance', description: 'Read MeshInstance properties.', schema: readMeshInstanceSchema, handler: handleReadMeshInstance });
  registry.register({ name: 'set_mesh_surface_material', description: 'Set surface material on MeshInstance.', schema: setMeshSurfaceMaterialSchema, handler: handleSetMeshSurfaceMaterial });
  registry.register({ name: 'read_viewport', description: 'Read Viewport settings.', schema: readViewportSchema, handler: handleReadViewport });
  registry.register({ name: 'read_area', description: 'Read Area2D/3D properties.', schema: readAreaSchema, handler: handleReadArea });
  registry.register({ name: 'read_raycast', description: 'List RayCast/ShapeCast nodes.', schema: readRaycastSchema, handler: handleReadRaycast });

  // Domain (14)
  registry.setCategory('Domain');
  registry.register({ name: 'read_curve', description: 'Read Curve resource.', schema: readCurveSchema, handler: handleReadCurve });
  registry.register({ name: 'create_curve', description: 'Create Curve .tres.', schema: createCurveSchema, handler: handleCreateCurve });
  registry.register({ name: 'read_gradient', description: 'Read Gradient resource.', schema: readGradientSchema, handler: handleReadGradient });
  registry.register({ name: 'create_gradient', description: 'Create Gradient .tres.', schema: createGradientSchema, handler: handleCreateGradient });
  registry.register({ name: 'list_paths', description: 'List Path2D/3D nodes.', schema: listPathsSchema, handler: handleListPaths });
  registry.register({ name: 'read_path', description: 'Read Path node with curve.', schema: readPathSchema, handler: handleReadPath });
  registry.register({ name: 'list_skeletons', description: 'List Skeleton nodes.', schema: listSkeletonsSchema, handler: handleListSkeletons });
  registry.register({ name: 'read_skeleton', description: 'Read Skeleton bone hierarchy.', schema: readSkeletonSchema, handler: handleReadSkeleton });
  registry.register({ name: 'read_reflection_probe', description: 'List GI probes.', schema: readReflectionProbeSchema, handler: handleReadReflectionProbe });
  registry.register({ name: 'read_multimesh', description: 'List MultiMeshInstance nodes.', schema: readMultiMeshSchema, handler: handleReadMultiMesh });
  registry.register({ name: 'create_noise_texture', description: 'Create NoiseTexture2D.', schema: createNoiseTextureSchema, handler: handleCreateNoiseTexture });
  registry.register({ name: 'create_multimesh', description: 'Create a MultiMesh .tres resource.', schema: createMultimeshSchema, handler: handleCreateMultimesh });
  registry.register({ name: 'set_skeleton_bone_pose', description: 'Set a bone pose (position/rotation/scale) in a skeleton.', schema: setSkeletonBonePoseSchema, handler: handleSetSkeletonBonePose });
  registry.register({ name: 'write_path_curve', description: 'Write a curve into a Path2D/Path3D node in a scene.', schema: writePathCurveSchema, handler: handleWritePathCurve });

  // Node Inspectors (8)
  registry.setCategory('Node Inspectors');
  registry.register({ name: 'read_character_body', description: 'Read CharacterBody properties.', schema: readCharacterBodySchema, handler: handleReadCharacterBody });
  registry.register({ name: 'read_animated_sprite', description: 'Read AnimatedSprite settings.', schema: readAnimatedSpriteSchema, handler: handleReadAnimatedSprite });
  registry.register({ name: 'read_audio_player', description: 'List AudioStreamPlayer nodes.', schema: readAudioPlayerSchema, handler: handleReadAudioPlayer });
  registry.register({ name: 'read_video_player', description: 'List VideoStreamPlayer nodes.', schema: readVideoPlayerSchema, handler: handleReadVideoPlayer });
  registry.register({ name: 'read_parallax', description: 'Read ParallaxBackground layers.', schema: readParallaxSchema, handler: handleReadParallax });
  registry.register({ name: 'read_rich_text', description: 'List RichTextLabel nodes.', schema: readRichTextSchema, handler: handleReadRichText });
  registry.register({ name: 'read_container', description: 'Read Container layout.', schema: readContainerSchema, handler: handleReadContainer });
  registry.register({ name: 'read_tab_container', description: 'Read TabContainer/TabBar.', schema: readTabContainerSchema, handler: handleReadTabContainer });

  // Utility (9)
  registry.setCategory('Utility');
  registry.register({ name: 'list_all_signals', description: 'List all signal connections across scenes.', schema: listAllSignalsSchema, handler: handleListAllSignals });
  registry.register({ name: 'read_project_icon', description: 'Read project identity.', schema: readProjectIconSchema, handler: (root) => handleReadProjectIcon(root) });
  registry.register({ name: 'read_stylebox', description: 'Read StyleBox resource.', schema: readStyleboxSchema, handler: handleReadStylebox });
  registry.register({ name: 'create_atlas_texture', description: 'Create AtlasTexture .tres.', schema: createAtlasTextureSchema, handler: handleCreateAtlasTexture });
  registry.register({ name: 'list_popups', description: 'List Popup/Window/Dialog nodes.', schema: listPopupsSchema, handler: handleListPopups });
  registry.register({ name: 'generate_cohesion_report', description: 'Project cohesion report.', schema: generateCohesionReportSchema, handler: (root) => handleGenerateCohesionReport(root) });
  registry.register({ name: 'create_theme', description: 'Create a Theme .tres resource.', schema: createThemeSchema, handler: handleCreateTheme });
  registry.register({ name: 'add_theme_type', description: 'Add a control type (font size/color) to a Theme.', schema: addThemeTypeSchema, handler: handleAddThemeType });
  registry.register({ name: 'set_stylebox', description: 'Attach a StyleBoxFlat to a Theme type/state.', schema: setStyleboxSchema, handler: handleSetStylebox });

  // Meta / Introspection (3)
  registry.setCategory('Meta / Introspection');
  registry.register({ name: 'search_tools', description: 'Search all tools by keyword/description to discover the right tool name. Use this instead of guessing among the full catalog.', schema: searchToolsSchema, handler: (_, args) => handleSearchTools(args) });
  registry.register({ name: 'list_tool_categories', description: 'List tool categories with visible tool counts, and how to shrink the catalog via GODOT_MCP_TOOLSETS for tool-budget-limited clients.', schema: listToolCategoriesSchema, handler: () => handleListToolCategories() });
  registry.register({ name: 'get_status', description: 'System status / diagnostics: editor bridge, live-game runtime bridge, toolset filter, and tool count. Use to debug connection issues.', schema: getStatusSchema, handler: (_, args) => handleGetStatus(args) });

  // Runtime (game) (11)
  registry.setCategory('Runtime (game)');
  registry.register({ name: 'runtime_ping', description: 'Check if the live-game runtime bridge is reachable.', schema: runtimePingSchema, handler: (_) => handleRuntimePing() });
  registry.register({ name: 'runtime_get_tree', description: 'Read the running game scene tree (live, inside the played game).', schema: runtimeGetTreeSchema, handler: (_) => handleRuntimeGetTree() });
  registry.register({ name: 'runtime_get_node', description: 'Read live properties of a node in the running game.', schema: runtimeGetNodeSchema, handler: (_, args) => handleRuntimeGetNode(args) });
  registry.register({ name: 'runtime_set_node', description: 'Set properties on a node in the running game (live mutation).', schema: runtimeSetNodeSchema, handler: (_, args) => handleRuntimeSetNode(args) });
  registry.register({ name: 'runtime_call_method', description: 'Call a method on a node in the running game.', schema: runtimeCallMethodSchema, handler: (_, args) => handleRuntimeCallMethod(args) });
  registry.register({ name: 'runtime_emit_signal', description: 'Emit a signal on a node in the running game.', schema: runtimeEmitSignalSchema, handler: (_, args) => handleRuntimeEmitSignal(args) });
  registry.register({ name: 'runtime_input', description: 'Inject a key input event (or press/release an InputMap action) into the running game.', schema: runtimeInputSchema, handler: (_, args) => handleRuntimeInput(args) });
  registry.register({ name: 'runtime_freeze', description: 'Pause (freeze) the running game.', schema: runtimeFreezeSchema, handler: (_) => handleRuntimeFreeze() });
  registry.register({ name: 'runtime_resume', description: 'Resume (unpause) the running game.', schema: runtimeResumeSchema, handler: (_) => handleRuntimeResume() });
  registry.register({ name: 'runtime_step', description: 'Advance the running game by N frames deterministically while paused (frame stepping).', schema: runtimeStepSchema, handler: (_, args) => handleRuntimeStep(args) });
  registry.register({ name: 'runtime_screenshot', description: 'Capture a screenshot of the running game viewport.', schema: runtimeScreenshotSchema, handler: (_, args) => handleRuntimeScreenshot(args) });

  // Logs (5)
  registry.setCategory('Logs');
  registry.register({ name: 'read_game_log', description: 'Read the Godot engine log written by a game run (user://logs/godot.log). Filter by severity (error/warning/script/shader) or regex; tail or head N lines. NOTE: editor sessions never write log files, only actual game runs do.', schema: readGameLogSchema, handler: (root, args) => handleReadGameLog(root, args) });
  registry.register({ name: 'list_game_logs', description: 'List all Godot log files (current + rotated backups) with size and timestamp, newest first.', schema: listGameLogsSchema, handler: (root) => handleListGameLogs(root) });
  registry.register({ name: 'clear_game_logs', description: 'Delete rotated Godot log backups (optionally the current log too).', schema: clearGameLogsSchema, handler: (root, args) => handleClearGameLogs(root, args) });
  registry.register({ name: 'get_user_data_dir', description: 'Resolve where user:// points on this machine for this project (honours use_custom_user_dir), plus the effective file-logging configuration.', schema: getUserDataDirSchema, handler: (root, args) => handleGetUserDataDir(root, args) });
  registry.register({ name: 'configure_file_logging', description: 'Enable/disable engine file logging and set log_path / max_log_files in project.godot.', schema: configureFileLoggingSchema, handler: (root, args) => handleConfigureFileLogging(root, args) });

  // Expose the registry globally so meta/discovery tools can search it.
  setActiveRegistry(registry);
}
