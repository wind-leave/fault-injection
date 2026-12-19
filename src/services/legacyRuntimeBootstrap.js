// 模块定位：src/services/legacyRuntimeBootstrap.js。
// 公开接口：persistWorkbenchSnapshot、restoreStoredWorkbench、loadDefaultFlightModelPackage、openDefaultBlankWorkspace、mountLegacyRuntime、__resetLegacyRuntimeForTests。
// 依赖入口：./legacy-runtime.txt?raw、./canvasGraph.js、./canvasRenderService.js、./canvasSelectionService.js、./canvasStateService.js、./diagnosticDetectabilityService.js、./faultBindingRuntimeService.js、./faultCatalogRenderService.js、./faultTemplateRenderService.js、./faultParameterPanelSchema.js、./faultSlotPanelSchema.js、./faultTagPanelSchema.js、./propertyPanelSchema.js、./simulationPropertyPanelSchema.js、./simulationInterfaceLockService.js、./signalComponentRuntime.js、./signalSourceDomainService.js、./signalSourceIdentityService.js、./multimeterMeasurementService.js、../constants/displayConsoleConfig.js、./subsystemPropertyPanelSchema.js、./practiceTaskPackageService.js、./complexSpectrumFft.js、./rfComplexEnvelopeWaveform.js、./dMatrixFaultLocalization.js、./backendStepSimulationRuntime.js、./componentRegistry.js、./flightModelPackageService.js、./workbenchSnapshotService.js、../../fault-types/fault-type-catalog.json。
import runtimeSource from './legacy-runtime.txt?raw';
import * as canvasGraph from './canvasGraph.js';
import * as canvasRender from './canvasRenderService.js';
import * as canvasSelection from './canvasSelectionService.js';
import * as canvasState from './canvasStateService.js';
import * as diagnosticDetectability from './diagnosticDetectabilityService.js';
import * as faultBindingRuntimeService from './faultBindingRuntimeService.js';
import * as faultCatalogRender from './faultCatalogRenderService.js';
import * as faultTemplateRender from './faultTemplateRenderService.js';
import * as faultParameterPanelSchema from './faultParameterPanelSchema.js';
import * as faultSlotPanelSchema from './faultSlotPanelSchema.js';
import * as faultTagPanelSchema from './faultTagPanelSchema.js';
import * as propertyPanelSchema from './propertyPanelSchema.js';
import * as simulationPropertyPanelSchema from './simulationPropertyPanelSchema.js';
import * as simulationInterfaceLockService from './simulationInterfaceLockService.js';
import * as signalComponentRuntime from './signalComponentRuntime.js';
import * as signalSourceDomainService from './signalSourceDomainService.js';
import * as signalSourceIdentityService from './signalSourceIdentityService.js';
import * as multimeterMeasurementService from './multimeterMeasurementService.js';
import * as displayConsoleConfig from '../constants/displayConsoleConfig.js';
import * as subsystemPropertyPanelSchema from './subsystemPropertyPanelSchema.js';
import * as practiceTaskPackageService from './practiceTaskPackageService.js';
import { fftComplexForward } from './complexSpectrumFft.js';
import { reconstructRealRfSample } from './rfComplexEnvelopeWaveform.js';
import { diagnoseDMatrixFaultCombinations } from './dMatrixFaultLocalization.js';
import { installBackendStepSimulationRuntime } from './backendStepSimulationRuntime.js';
import {
  COMPONENT_GROUPS,
  COMPONENT_REGISTRY,
  buildComponentLibraryFromRegistry
} from './componentRegistry.js';
import {
  applyFlightModelPackage,
  exportFlightModelPackage,
  validateFlightModelPackage
} from './flightModelPackageService.js';
import {
  createWorkbenchSnapshot,
  restoreWorkbenchSnapshot
} from './workbenchSnapshotService.js';
import faultTypeCatalog from '../../fault-types/fault-type-catalog.json';

/**
 * mounted（mounted）。
 * 初始值：false。
 */
let mounted = false;
/**
 * persist响应PageHide（persistOnPageHide）。
 * 初始值：null。
 */
let persistOnPageHide = null;
/**
 * 默认飞行模型包路径（DEFAULT_FLIGHT_MODEL_PACKAGE_PATH）。
 * 初始值：'model-packages/evtol-small-flight-control-fault-display.json'。
 */
const DEFAULT_FLIGHT_MODEL_PACKAGE_PATH = 'model-packages/evtol-small-flight-control-fault-display.json';
/**
 * 工作台存储键（WORKBENCH_STORAGE_KEY）。
 * 初始值：'gz-workbench-system-model'。
 */
const WORKBENCH_STORAGE_KEY = 'gz-workbench-system-model';

/**
 * persist工作台快照（persistWorkbenchSnapshot）。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!state?.sysLoaded || !state.canvases；满足时进入对应处理路径。
 */
export function persistWorkbenchSnapshot() {
  /**
   * Coordinate persist workbench snapshot.
   * Return case: false.
   * Return case: true.
   * Early exit when !state?.sysLoaded || !state.canvases: false.
   * Delegates to window.localStorage.setItem, createWorkbenchSnapshot.
   */
  const state = window.__GZ_STATE__;
  if (!state?.sysLoaded || !state.canvases) {
    return false;
  }
  try {
    window.localStorage?.setItem(WORKBENCH_STORAGE_KEY, JSON.stringify(createWorkbenchSnapshot(state)));
    return true;
  } catch (error) {
    console.warn('Failed to persist workbench on page exit', error);
    return false;
  }
}

/**
 * restore已存储工作台（restoreStoredWorkbench）。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：typeof window.restoreSystemModelSnapshot !== 'function'；满足时进入对应处理路径。
 * 分支条件：!raw；满足时进入对应处理路径。
 * 后续分支条件：!snapshot || typeof snapshot !== 'object' || (!snapshot.canvases && !snapshot.modelNodes)；按函数中的先后顺序参与处理。
 * 成员写入：state.sysLoaded、state.systemSaved、state.step、state.faultLoaded、state.faultModels；调用时需考虑这些状态变更。
 */
export function restoreStoredWorkbench() {
  /**
   * Restore stored workbench.
   * Return case: false.
   * Return case: true.
   * Early exit when typeof window.restoreSystemModelSnapshot !== 'function': false.
   * Early exit when !raw: false.
   * Early exit when !snapshot || typeof snapshot !== 'object' || (!snapshot.canvases && !snapshot.modelNodes): false.
   * Updates member state: state.sysLoaded, state.systemSaved, state.step.
   * Updates member state: state.faultLoaded, state.faultModels.
   * Delegates to window.localStorage.getItem, window.restoreSystemModelSnapshot, window.buildDiagnosticTestPointModel.
   * Delegates to window.updateUI.
   */
  if (typeof window.restoreSystemModelSnapshot !== 'function') {
    return false;
  }
  try {
    const raw = window.localStorage?.getItem(WORKBENCH_STORAGE_KEY);
    if (!raw) {
      return false;
    }
    const snapshot = JSON.parse(raw);
    if (!snapshot || typeof snapshot !== 'object' || (!snapshot.canvases && !snapshot.modelNodes)) {
      return false;
    }
    window.restoreSystemModelSnapshot(snapshot);
    const state = window.__GZ_STATE__;
    state.sysLoaded = true;
    state.systemSaved = true;
    state.step = Object.values(state.canvases ?? {}).some((canvas) => canvas.nodes?.length) ? 2 : 1;
    state.faultLoaded = Boolean(state.importedFaultModels?.length);
    state.faultModels = state.importedFaultModels?.length ?? 0;
    window.buildDiagnosticTestPointModel?.({ includeAllCanvases: true });
    window.updateUI?.();
    return true;
  } catch (error) {
    console.warn('Failed to restore saved workbench', error);
    return false;
  }
}

/**
 * 规范化基础地址（normalizeBaseUrl）。
 * @param baseUrl 基础地址；省略时使用 './'。
 * 返回路径：baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`。
 */
function normalizeBaseUrl(baseUrl = './') {
  /**
   * Normalize base url.
   * Return case: the base url value or formatted text assembled from the current values.
   * Delegates to baseUrl.endsWith.
   */
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}

/**
 * 获取App公开基础地址（getAppPublicBaseUrl）。
 * 返回路径：new URL(configuredBaseUrl, window.location.origin).toString()。
 * 返回路径：new URL(moduleScript.src.includes('/assets/') ? '../' : './', moduleScript.src).toString()。
 * 分支条件：configuredBaseUrl !== './'；满足时进入对应处理路径。
 * 分支条件：moduleScript?.src；满足时进入对应处理路径。
 */
function getAppPublicBaseUrl() {
  /**
   * Resolve app public base url.
   * Return case: new URL(configuredBaseUrl, window.location.origin).toString().
   * Return case: new URL(moduleScript.src.includes('/assets/') ? '../' : './', moduleScript.src).toString().
   * Return case: new URL('./', window.location.href).toString().
   * Early exit when configuredBaseUrl !== './': new URL(configuredBaseUrl, window.location.origin).toString().
   * Early exit when moduleScript?.src: new URL(moduleScript.src.includes('/assets/') ? '../' : './', moduleScript.src).toString().
   * Delegates to normalizeBaseUrl, document.querySelector, moduleScript.src.includes.
   */
  const configuredBaseUrl = normalizeBaseUrl(import.meta.env.BASE_URL || './');
  if (configuredBaseUrl !== './') {
    return new URL(configuredBaseUrl, window.location.origin).toString();
  }

  const moduleScript = document.querySelector('script[type="module"][src]');
  if (moduleScript?.src) {
    return new URL(moduleScript.src.includes('/assets/') ? '../' : './', moduleScript.src).toString();
  }

  return new URL('./', window.location.href).toString();
}

/**
 * 获取默认飞行模型包地址（getDefaultFlightModelPackageUrl）。
 * 返回路径：new URL(DEFAULT_FLIGHT_MODEL_PACKAGE_PATH, getAppPublicBaseUrl()).toString()。
 */
function getDefaultFlightModelPackageUrl() {
  /**
   * Resolve default flight model package url.
   * Return case: new URL(DEFAULT_FLIGHT_MODEL_PACKAGE_PATH, getAppPublicBaseUrl()).toString().
   * Delegates to getAppPublicBaseUrl.
   */
  return new URL(DEFAULT_FLIGHT_MODEL_PACKAGE_PATH, getAppPublicBaseUrl()).toString();
}

/**
 * 重置已存储工作台IfRequested（resetStoredWorkbenchIfRequested）。
 * @param options 选项；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!options.resetStoredWorkbench；满足时进入对应处理路径。
 */
function resetStoredWorkbenchIfRequested(options = {}) {
  /**
   * Reset stored workbench if requested.
   * Return case: undefined.
   * Early exit when !options.resetStoredWorkbench: undefined.
   * Delegates to window.localStorage.removeItem.
   */
  if (!options.resetStoredWorkbench) {
    return;
  }

  try {
    window.localStorage?.removeItem(WORKBENCH_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in hardened browser contexts; forced import still proceeds.
  }
}

/**
 * 判断是否需要Skip默认飞行模型加载（shouldSkipDefaultFlightModelLoad）。
 * @param { force = false } 按字段解构的输入；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：force；满足时进入对应处理路径。
 * 分支条件：!window.__GZ_AUTO_LOAD_DEFAULT_MODEL__ || import.meta.env.MODE === 'test' || window.__GZ_DISABLE_DEFAULT_MODEL__；满足时进入对应处理路径。
 */
function shouldSkipDefaultFlightModelLoad({ force = false } = {}) {
  /**
   * Determine whether to skip default flight model load.
   * Return case: false.
   * Return case: true.
   * Return case: the result of Boolean.
   * Early exit when force: false.
   * Early exit when !window.__GZ_AUTO_LOAD_DEFAULT_MODEL__ || import.meta.env.MODE === 'test' || window.__GZ_DISABLE_DEF: true.
   */
  if (force) {
    return false;
  }

  if (!window.__GZ_AUTO_LOAD_DEFAULT_MODEL__ || import.meta.env.MODE === 'test' || window.__GZ_DISABLE_DEFAULT_MODEL__) {
    return true;
  }

  const state = window.__GZ_STATE__;
  return Boolean(state?.sysLoaded || state?.modelNodes?.length || window.__GZ_DEFAULT_FLIGHT_MODEL_LOADING__);
}

/**
 * 加载默认飞行模型包（loadDefaultFlightModelPackage）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：ok（ok）、skipped（skipped）、reason（reason）、errors（错误集合）。
 * 返回路径：result。
 * 分支条件：shouldSkipDefaultFlightModelLoad(options)；满足时进入对应处理路径。
 * 分支条件：typeof packageApi?.importObject !== 'function'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchDefaultFlightModelPackage。
 * 后续分支条件：options.publicDemo；按函数中的先后顺序参与处理。
 * 成员写入：window.__GZ_DEFAULT_FLIGHT_MODEL_LOADING__、window.__GZ_DEFAULT_FLIGHT_MODEL_STATE__、window.__GZ_PUBLIC_DEMO_MODE__；调用时需考虑这些状态变更。
 */
export async function loadDefaultFlightModelPackage(options = {}) {
  /**
   * Load default flight model package.
   * Return case: an object with ok, skipped, reason.
   * Return case: an object with ok, errors.
   * Return case: the result value.
   * Early exit when shouldSkipDefaultFlightModelLoad(options): an object with ok, skipped, reason.
   * Early exit when typeof packageApi?.importObject !== 'function': an object with ok, errors.
   * Updates member state: window.__GZ_DEFAULT_FLIGHT_MODEL_LOADING__, window.__GZ_DEFAULT_FLIGHT_MODEL_STATE__, window.__GZ_PUBLIC_DEMO_MODE__.
   * Delegates to shouldSkipDefaultFlightModelLoad, resetStoredWorkbenchIfRequested, fetchDefaultFlightModelPackage.
   * Delegates to packageApi.importObject, getDefaultFlightModelPackageUrl.
   */
  if (shouldSkipDefaultFlightModelLoad(options)) {
    return { ok: false, skipped: true, reason: 'default-model-load-skipped' };
  }

  const packageApi = window.__GZ_FLIGHT_MODEL_PACKAGE__;
  if (typeof packageApi?.importObject !== 'function') {
    return { ok: false, errors: ['Flight model package bridge is not ready.'] };
  }

  window.__GZ_DEFAULT_FLIGHT_MODEL_LOADING__ = true;
  resetStoredWorkbenchIfRequested(options);

  try {
    const pkg = options.packageObject ?? await fetchDefaultFlightModelPackage(options.url);
    const result = packageApi.importObject(pkg);

    window.__GZ_DEFAULT_FLIGHT_MODEL_STATE__ = {
      loaded: Boolean(result?.ok),
      modelId: result?.descriptor?.modelId ?? pkg?.modelId ?? null,
      modelName: result?.descriptor?.modelName ?? pkg?.modelName ?? null,
      source: options.packageObject ? 'provided-object' : options.url ?? getDefaultFlightModelPackageUrl(),
      publicDemo: Boolean(options.publicDemo),
      errors: result?.errors ?? []
    };

    if (options.publicDemo) {
      window.__GZ_PUBLIC_DEMO_MODE__ = true;
    }

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load default flight model package.';
    window.__GZ_DEFAULT_FLIGHT_MODEL_STATE__ = {
      loaded: false,
      modelId: null,
      modelName: null,
      source: options.url ?? getDefaultFlightModelPackageUrl(),
      errors: [message]
    };
    return { ok: false, errors: [message] };
  } finally {
    window.__GZ_DEFAULT_FLIGHT_MODEL_LOADING__ = false;
  }
}

/**
 * 请求默认飞行模型包（fetchDefaultFlightModelPackage）。
 * @param url 地址；省略时使用 getDefaultFlightModelPackageUrl()。
 * 返回路径：response.json()。
 * 分支条件：!response.ok；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetch。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
async function fetchDefaultFlightModelPackage(url = getDefaultFlightModelPackageUrl()) {
  /**
   * Coordinate fetch default flight model package.
   * Return case: the result of response.json.
   * Delegates to fetch, response.json.
   * Throws new Error(`Failed to fetch default flight model package: ${response.status}`).
   */
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch default flight model package: ${response.status}`);
  }
  return response.json();
}

/**
 * 创建导出元信息（createExportMeta）。
 * @param state 状态；省略时使用 {}。
 * 返回字段：modelId（模型标识）、modelName（模型名称）、description（说明）、systemFamily（系统Family）、supportedFaultLibraries（支持的故障Libraries）、capabilities（capabilities）、source（源）。
 * 分支条件：activeModelPackage；满足时进入对应处理路径。
 */
function createExportMeta(state = {}) {
  /**
   * Create export meta.
   * Return case: an object with modelId, modelName, description, systemFamily, supportedFaultLibraries, capabilities, source.
   * Early exit when activeModelPackage: an object with modelId, modelName, description, systemFamily, supportedFaultLibraries, capabilities, source.
   * Delegates to state.taskName.trim.
   */
  const activeModelPackage = state.activeModelPackage ?? null;
  const taskName = typeof state.taskName === 'string' && state.taskName.trim()
    ? state.taskName.trim()
    : null;
  if (activeModelPackage) {
    return {
      modelId: activeModelPackage.modelId ?? 'workbench-export',
      modelName: taskName ?? activeModelPackage.modelName ?? 'Workbench Export',
      description: activeModelPackage.description ?? '',
      systemFamily: activeModelPackage.systemFamily ?? null,
      supportedFaultLibraries: Array.isArray(activeModelPackage.supportedFaultLibraries)
        ? activeModelPackage.supportedFaultLibraries
        : [],
      capabilities: activeModelPackage.capabilities ?? {},
      source: activeModelPackage.source ?? { origin: 'workbench-import' }
    };
  }

  return {
    modelId: 'workbench-export',
    modelName: taskName ?? 'Workbench Export',
    description: '',
    systemFamily: null,
    supportedFaultLibraries: [],
    capabilities: {},
    source: { origin: 'workbench-export' }
  };
}

/**
 * 创建导出快照（createExportSnapshot）。
 * @param state 状态；省略时使用 {}。
 * 返回字段：modelNodes（模型节点集合）、modelEdges（模型连线集合）。
 * 返回路径：snapshot。
 * 分支条件：!rootCanvas；满足时进入对应处理路径。
 */
function createExportSnapshot(state = {}) {
  /**
   * Create export snapshot.
   * Return case: the snapshot value.
   * Return case: an object with modelNodes, modelEdges; spread fields preserve the supplied base record.
   * Early exit when !rootCanvas: the snapshot value.
   * Delegates to createWorkbenchSnapshot.
   */
  const snapshot = createWorkbenchSnapshot(state);
  const rootCanvas = snapshot.canvases?.[snapshot.rootCanvasId];
  if (!rootCanvas) {
    return snapshot;
  }
  return {
    ...snapshot,
    modelNodes: rootCanvas.nodes,
    modelEdges: rootCanvas.edges
  };
}

/**
 * 打开默认BlankWorkspace（openDefaultBlankWorkspace）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
export function openDefaultBlankWorkspace() {
  /**
   * Open default blank workspace.
   * Delegates to window.doCreateBlankWorkspace.
   */
  window.doCreateBlankWorkspace?.({ silent: true, preserveStoredWorkbench: true });
}

/**
 * mountLegacy运行态（mountLegacyRuntime）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：mounted || window.__GZ_LEGACY_RUNTIME_BOOTED__；满足时进入对应处理路径。
 * 分支条件：import.meta.env.MODE !== 'test'；满足时进入对应处理路径。
 * 外部交互：window.addEventListener。
 * 成员写入：window.__GZ_AUTO_LOAD_DEFAULT_MODEL__、window.__GZ_WORKBENCH_SNAPSHOT__、window.__GZ_CANVAS_GRAPH__、window.__GZ_CANVAS_RENDER__、window.__GZ_CANVAS_SELECTION__、window.__GZ_CANVAS_STATE__、window.__GZ_DIAGNOSTIC_DETECTABILITY__、window.__GZ_FAULT_BINDING_RUNTIME__、window.__GZ_FAULT_CATALOG_RENDER__、window.__GZ_FAULT_TEMPLATE_RENDER__；调用时需考虑这些状态变更。
 */
export function mountLegacyRuntime() {
  /**
   * Coordinate mount legacy runtime.
   * Return case: undefined.
   * Early exit when mounted || window.__GZ_LEGACY_RUNTIME_BOOTED__: undefined.
   * Updates member state: window.__GZ_AUTO_LOAD_DEFAULT_MODEL__, window.__GZ_WORKBENCH_SNAPSHOT__, window.__GZ_CANVAS_GRAPH__.
   * Updates member state: window.__GZ_CANVAS_RENDER__, window.__GZ_CANVAS_SELECTION__, window.__GZ_CANVAS_STATE__.
   * Updates member state: window.__GZ_DIAGNOSTIC_DETECTABILITY__, window.__GZ_FAULT_BINDING_RUNTIME__, window.__GZ_FAULT_CATALOG_RENDER__.
   * Delegates to buildComponentLibraryFromRegistry, window.eval, installBackendStepSimulationRuntime.
   * Delegates to openDefaultBlankWorkspace, restoreStoredWorkbench, window.addEventListener.
   */
  if (mounted || window.__GZ_LEGACY_RUNTIME_BOOTED__) {
    return;
  }

  window.__GZ_AUTO_LOAD_DEFAULT_MODEL__ = window.__GZ_AUTO_LOAD_DEFAULT_MODEL__ ?? true;
  window.__GZ_WORKBENCH_SNAPSHOT__ = {
    createWorkbenchSnapshot,
    restoreWorkbenchSnapshot
  };
  window.__GZ_CANVAS_GRAPH__ = canvasGraph;
  window.__GZ_CANVAS_RENDER__ = canvasRender;
  window.__GZ_CANVAS_SELECTION__ = canvasSelection;
  window.__GZ_CANVAS_STATE__ = canvasState;
  window.__GZ_DIAGNOSTIC_DETECTABILITY__ = diagnosticDetectability;
  window.__GZ_FAULT_BINDING_RUNTIME__ = faultBindingRuntimeService;
  window.__GZ_FAULT_CATALOG_RENDER__ = faultCatalogRender;
  window.__GZ_FAULT_TEMPLATE_RENDER__ = faultTemplateRender;
  window.__GZ_FAULT_TYPE_CATALOG__ = faultTypeCatalog;
  window.__GZ_FAULT_PARAMETER_PANEL_SCHEMA__ = faultParameterPanelSchema;
  window.__GZ_FAULT_SLOT_PANEL_SCHEMA__ = faultSlotPanelSchema;
  window.__GZ_FAULT_TAG_PANEL_SCHEMA__ = faultTagPanelSchema;
  window.__GZ_COMPONENT_GROUPS__ = COMPONENT_GROUPS;
  window.__GZ_COMPONENT_REGISTRY__ = COMPONENT_REGISTRY;
  window.__GZ_COMPONENT_LIBRARY__ = buildComponentLibraryFromRegistry(COMPONENT_REGISTRY);
  window.__GZ_PROPERTY_PANEL_SCHEMA__ = propertyPanelSchema;
  window.__GZ_SIMULATION_PROPERTY_PANEL_SCHEMA__ = simulationPropertyPanelSchema;
  window.__GZ_SIMULATION_INTERFACE_LOCK__ = simulationInterfaceLockService;
  window.__GZ_SUBSYSTEM_PROPERTY_PANEL_SCHEMA__ = subsystemPropertyPanelSchema;
  window.__GZ_SIGNAL_COMPONENT_RUNTIME__ = signalComponentRuntime;
  window.__GZ_SIGNAL_SOURCE_DOMAIN__ = signalSourceDomainService;
  window.__GZ_SIGNAL_SOURCE_IDENTITY__ = signalSourceIdentityService;
  window.__GZ_MULTIMETER_MEASUREMENT__ = multimeterMeasurementService;
  window.__GZ_DISPLAY_CONSOLE_CONFIG__ = displayConsoleConfig;
  window.__GZ_PRACTICE_TASK_PACKAGE__ = practiceTaskPackageService;
  window.__GZ_FLIGHT_MODEL_PACKAGE__ = {
    /**
     * 校验（validate）。
     * @param pkg 包。
     * 返回路径：validateFlightModelPackage(pkg)。
     */
    validate(pkg) {
      /**
       * Validate .
       * Return case: the result of validateFlightModelPackage.
       * Delegates to validateFlightModelPackage.
       */
      return validateFlightModelPackage(pkg);
    },
    /**
     * 导入对象（importObject）。
     * @param pkg 包。
     * @param { replaceWorkspace = false } 按字段解构的输入；省略时使用 {}。
     * 返回字段：ok（ok）、errors（错误集合）。
     * 返回路径：result。
     * 分支条件：!result.ok；满足时进入对应处理路径。
     * 分支条件：typeof window.__GZ_APPLY_FLIGHT_MODEL_PACKAGE__ === 'function'；满足时进入对应处理路径。
     * 后续分支条件：replaceWorkspace；按函数中的先后顺序参与处理。
     * 后续分支条件：simulation?.running || simulation?.backendSessionId || simulation?.backendStepPending；按函数中的先后顺序参与处理。
     */
    importObject(pkg, { replaceWorkspace = false } = {}) {
      /**
       * Import object.
       * Return case: the result value.
       * Return case: an object with ok, errors.
       * Early exit when !result.ok: the result value.
       * Delegates to applyFlightModelPackage, createWorkbenchSnapshot, window.simStop.
       * Delegates to window.doCreateBlankWorkspace, window.__GZ_APPLY_FLIGHT_MODEL_PACKAGE__.
       */
      const result = applyFlightModelPackage(pkg, {
        existingSnapshot: replaceWorkspace ? null : createWorkbenchSnapshot(window.__GZ_STATE__ ?? {})
      });
      if (!result.ok) {
        return result;
      }

      try {
        if (typeof window.__GZ_APPLY_FLIGHT_MODEL_PACKAGE__ === 'function') {
          if (replaceWorkspace) {
            const simulation = window.__GZ_SIM__;
            if (simulation?.running || simulation?.backendSessionId || simulation?.backendStepPending) {
              void window.simStop?.();
            }
            window.doCreateBlankWorkspace({ silent: true, preserveStoredWorkbench: true });
          }
          window.__GZ_APPLY_FLIGHT_MODEL_PACKAGE__(pkg, result);
        }
      } catch (error) {
        return {
          ok: false,
          errors: [error instanceof Error ? error.message : 'Failed to apply flight model package.']
        };
      }

      return result;
    },
    /**
     * 导出当前（exportCurrent）。
     * 返回路径：exportFlightModelPackage({ meta: { ...createExportMeta(state), diagnosticModel: { ...(state.diagnosticModel && typeof st。
     */
    exportCurrent() {
      /**
       * Export current.
       * Return case: the result of exportFlightModelPackage.
       * Delegates to exportFlightModelPackage, createExportMeta, createExportSnapshot.
       */
      const state = window.__GZ_STATE__ ?? {};

      return exportFlightModelPackage({
        meta: {
          ...createExportMeta(state),
          diagnosticModel: {
            ...(state.diagnosticModel && typeof state.diagnosticModel === 'object' ? state.diagnosticModel : {}),
            testPoints: Array.isArray(state.diagnosticTestPoints) && state.diagnosticTestPoints.length
              ? state.diagnosticTestPoints
              : (Array.isArray(state.testPoints) ? state.testPoints : [])
          }
        },
        state: createExportSnapshot(state),
        faultLibrary: state.availableFaultModels ?? []
      });
    }
  };
  window.__GZ_LOAD_DEFAULT_FLIGHT_MODEL__ = loadDefaultFlightModelPackage;
  window.__GZ_COMPLEX_SPECTRUM_FFT__ = fftComplexForward;
  window.__GZ_RECONSTRUCT_REAL_RF_SAMPLE__ = reconstructRealRfSample;
  window.__GZ_DIAGNOSE_D_MATRIX_FAULTS__ = diagnoseDMatrixFaultCombinations;
  window.eval(`${runtimeSource}\n//# sourceURL=gz-legacy-runtime.js`);
  installBackendStepSimulationRuntime(window, {
    enabled: import.meta.env.MODE !== 'test',
    /**
     * 响应错误（onError）。
     * @param error 错误。
     * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
     */
    onError(error) {
      console.warn('[backend-step-simulation] falling back to legacy runtime', error);
    }
  });

  if (import.meta.env.MODE !== 'test') {
    openDefaultBlankWorkspace();
    restoreStoredWorkbench();
  }

  persistOnPageHide = () => persistWorkbenchSnapshot();
  window.addEventListener('pagehide', persistOnPageHide);
  window.addEventListener('beforeunload', persistOnPageHide);

  window.__GZ_LEGACY_RUNTIME_BOOTED__ = true;
  mounted = true;
}

/**
 * 重置Legacy运行态面向Tests（__resetLegacyRuntimeForTests）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：persistOnPageHide；满足时进入对应处理路径。
 * 分支条件：runtimeListeners；满足时进入对应处理路径。
 * 后续分支条件：runtimeListeners.canvasWindowKeydown；按函数中的先后顺序参与处理。
 * 后续分支条件：runtimeListeners.canvasWindowResize；按函数中的先后顺序参与处理。
 * 后续分支条件：runtimeListeners.pythonBindingConfirm；按函数中的先后顺序参与处理。
 */
export function __resetLegacyRuntimeForTests() {
  /**
   * Reset legacy runtime for tests.
   * Delegates to window.removeEventListener, document.removeEventListener, document.getElementById.
   * Delegates to window.__layeredFaultTargetCleanups.forEach.
   */
  if (persistOnPageHide) {
    window.removeEventListener('pagehide', persistOnPageHide);
    window.removeEventListener('beforeunload', persistOnPageHide);
    persistOnPageHide = null;
  }
  const runtimeListeners = window.__GZ_RUNTIME_LISTENERS__;
  if (runtimeListeners) {
    if (runtimeListeners.canvasWindowKeydown) {
      window.removeEventListener('keydown', runtimeListeners.canvasWindowKeydown);
    }
    if (runtimeListeners.canvasWindowResize) {
      window.removeEventListener('resize', runtimeListeners.canvasWindowResize);
    }
    if (runtimeListeners.pythonBindingConfirm) {
      window.removeEventListener('gz:python-binding-confirm', runtimeListeners.pythonBindingConfirm);
    }
    if (runtimeListeners.pythonBindingUnbind) {
      window.removeEventListener('gz:python-binding-unbind', runtimeListeners.pythonBindingUnbind);
    }
    if (runtimeListeners.overlayEscapeKeydown) {
      document.removeEventListener('keydown', runtimeListeners.overlayEscapeKeydown);
    }
    if (runtimeListeners.scopeWindowDragPointerMove) {
      window.removeEventListener('pointermove', runtimeListeners.scopeWindowDragPointerMove);
      window.removeEventListener('mousemove', runtimeListeners.scopeWindowDragPointerMove);
      document.removeEventListener('pointermove', runtimeListeners.scopeWindowDragPointerMove);
      document.removeEventListener('mousemove', runtimeListeners.scopeWindowDragPointerMove);
      document.removeEventListener('pointermove', runtimeListeners.scopeWindowDragPointerMove, true);
      document.removeEventListener('mousemove', runtimeListeners.scopeWindowDragPointerMove, true);
    }
    if (runtimeListeners.scopeWindowDragPointerUp) {
      window.removeEventListener('pointerup', runtimeListeners.scopeWindowDragPointerUp);
      window.removeEventListener('mouseup', runtimeListeners.scopeWindowDragPointerUp);
      document.removeEventListener('pointerup', runtimeListeners.scopeWindowDragPointerUp);
      document.removeEventListener('mouseup', runtimeListeners.scopeWindowDragPointerUp);
      document.removeEventListener('pointerup', runtimeListeners.scopeWindowDragPointerUp, true);
      document.removeEventListener('mouseup', runtimeListeners.scopeWindowDragPointerUp, true);
    }
    if (runtimeListeners.scopeWindowDragPointerCancel) {
      window.removeEventListener('pointercancel', runtimeListeners.scopeWindowDragPointerCancel);
      document.removeEventListener('pointercancel', runtimeListeners.scopeWindowDragPointerCancel);
      document.removeEventListener('pointercancel', runtimeListeners.scopeWindowDragPointerCancel, true);
    }
    if (runtimeListeners.scopeWindowDragLostPointerCapture) {
      document.removeEventListener('lostpointercapture', runtimeListeners.scopeWindowDragLostPointerCapture);
    }
    if (runtimeListeners.scopeWindowDragWindowBlur) {
      window.removeEventListener('blur', runtimeListeners.scopeWindowDragWindowBlur);
    }
    if (runtimeListeners.canvasCommandPointerEnd) {
      window.removeEventListener('pointerup', runtimeListeners.canvasCommandPointerEnd);
      window.removeEventListener('pointercancel', runtimeListeners.canvasCommandPointerEnd);
    }
    if (runtimeListeners.canvasCommandKeydown) {
      window.removeEventListener('keydown', runtimeListeners.canvasCommandKeydown);
    }
    if (runtimeListeners.canvasCommandToolbarClick) {
      document.removeEventListener('click', runtimeListeners.canvasCommandToolbarClick);
    }
    if (runtimeListeners.canvasCommandFullscreenChange) {
      document.removeEventListener('fullscreenchange', runtimeListeners.canvasCommandFullscreenChange);
    }
    if (runtimeListeners.diagnosticPointSearchInput) {
      document.removeEventListener('input', runtimeListeners.diagnosticPointSearchInput);
    }
    if (runtimeListeners.diagnosticPointSearchClick) {
      document.removeEventListener('click', runtimeListeners.diagnosticPointSearchClick);
    }
    if (runtimeListeners.simulationConfigInput) {
      document.getElementById('sim-dur')?.removeEventListener('input', runtimeListeners.simulationConfigInput);
      document.getElementById('sim-step')?.removeEventListener('input', runtimeListeners.simulationConfigInput);
      document.getElementById('sim-dur-unit')?.removeEventListener('change', runtimeListeners.simulationConfigInput);
      document.getElementById('sim-step-unit')?.removeEventListener('change', runtimeListeners.simulationConfigInput);
      document.getElementById('sim-dur')?.removeEventListener('change', runtimeListeners.simulationConfigInput);
      document.getElementById('sim-step')?.removeEventListener('change', runtimeListeners.simulationConfigInput);
    }
  }

  mounted = false;
  delete window.__GZ_LEGACY_RUNTIME_BOOTED__;
  delete window.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__;
  delete window.__GZ_WORKBENCH_SNAPSHOT__;
  delete window.__GZ_CANVAS_GRAPH__;
  delete window.__GZ_CANVAS_RENDER__;
  delete window.__GZ_CANVAS_SELECTION__;
  delete window.__GZ_CANVAS_STATE__;
  delete window.__GZ_DIAGNOSTIC_DETECTABILITY__;
  delete window.__GZ_RESOLVE_TEST_POINT_DETECTS__;
  delete window.__GZ_INIT_TEST_POINT_DETECTABILITY__;
  delete window.__GZ_FAULT_BINDING_RUNTIME__;
  delete window.__GZ_FAULT_CATALOG_RENDER__;
  delete window.__GZ_FAULT_TEMPLATE_RENDER__;
  delete window.__GZ_FAULT_TYPE_CATALOG__;
  delete window.__GZ_FAULT_PARAMETER_PANEL_SCHEMA__;
  delete window.__GZ_FAULT_SLOT_PANEL_SCHEMA__;
  delete window.__GZ_FAULT_TAG_PANEL_SCHEMA__;
  delete window.__GZ_COMPONENT_GROUPS__;
  delete window.__GZ_COMPONENT_REGISTRY__;
  delete window.__GZ_COMPONENT_LIBRARY__;
  delete window.__GZ_PROPERTY_PANEL_SCHEMA__;
  delete window.__GZ_SIMULATION_PROPERTY_PANEL_SCHEMA__;
  delete window.__GZ_SIMULATION_INTERFACE_LOCK__;
  delete window.__GZ_SUBSYSTEM_PROPERTY_PANEL_SCHEMA__;
  delete window.__GZ_SIGNAL_COMPONENT_RUNTIME__;
  delete window.__GZ_SIGNAL_SOURCE_DOMAIN__;
  delete window.__GZ_MULTIMETER_MEASUREMENT__;
  delete window.__GZ_PRACTICE_TASK_PACKAGE__;
  delete window.__GZ_MULTIMETER_LEAD_BINDING__;
  delete window.beginMultimeterLeadBinding;
  delete window.__multimeterCanvasLeadControlsWrapped;
  delete window.__multimeterCanvasLeadControlsFinalWrapped;
  delete window.__GZ_FLIGHT_MODEL_PACKAGE__;
  delete window.__GZ_LOAD_DEFAULT_FLIGHT_MODEL__;
  delete window.__GZ_DEFAULT_FLIGHT_MODEL_LOADING__;
  delete window.__GZ_DEFAULT_FLIGHT_MODEL_STATE__;
  delete window.__GZ_PUBLIC_DEMO_MODE__;
  delete window.__GZ_DIAGNOSTIC_FAULT_CATALOG_SOURCE__;
  delete window.__GZ_DIAGNOSTIC_FAULT_CATALOG_SYNC__;
  delete window.__GZ_DISABLE_DEFAULT_MODEL__;
  delete window.__GZ_APPLY_FLIGHT_MODEL_PACKAGE__;
  delete window.__GZ_PYTHON_BINDING_EVENTS__;
  delete window.__simulationPowerPortsInstalled;
  delete window.__GZ_SCOPE_WINDOW_DRAG_BOUND__;
  delete window.__GZ_RUNTIME_LISTENERS__;
  delete window.__compactDiagnosisSearchEvents;
  delete window.__visualInjectionRemoveWrapped;
  delete window.__visualInjectionRenderModelNodesWrapped;
  delete window.__faultTaskLoaderUpdateWrapped;
  delete window.__faultTaskLoaderApplyWrapped;
  delete window.__layeredFaultGetNodePortsWrapped;
  delete window.__layeredFaultSubtitleWrapped;
  delete window.__layeredFaultCreateNodeWrapped;
  delete window.__layeredFaultSelectNodeWrapped;
  delete window.__layeredFaultRenderModelNodesWrapped;
  delete window.__layeredFaultRenderEdgesWrapped;
  delete window.__layeredFaultPortClickWrapped;
  if (window.__layeredFaultTargetCleanups) {
    window.__layeredFaultTargetCleanups.forEach((cleanup) => {
      /**
       * Callback for window.__layeredFaultTargetCleanups.forEach within __resetLegacyRuntimeForTests.
       * @param cleanup Cleanup supplied by the caller.
       * Delegates to cleanup.
       */
      try {
        cleanup();
      } catch {
        // Ignore stale DOM listener cleanup during test reset.
      }
    });
  }
  delete window.__layeredFaultTargetCleanups;
  if (window.__layeredFaultBindingClickHandler) {
    document.removeEventListener('click', window.__layeredFaultBindingClickHandler, true);
  }
  delete window.__layeredFaultBindingClickHandler;
}
