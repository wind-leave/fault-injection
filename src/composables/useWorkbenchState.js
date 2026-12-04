// 模块定位：src/composables/useWorkbenchState.js。
// 公开接口：createDefaultPythonBinding、createSimulationBlockPythonBinding、createFlowBlockPythonBinding、useWorkbenchState。
// 依赖入口：vue、../constants/defaults.js。
import { reactive, ref } from 'vue';
import { createInitialWorkbenchState } from '../constants/defaults.js';

/**
 * shell状态（shellState）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const shellState = reactive(createInitialWorkbenchState());
/**
 * 运行态就绪状态（runtimeReady）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const runtimeReady = ref(false);
/**
 * 所选节点绑定（selectedNodeBinding）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const selectedNodeBinding = ref(null);

/**
 * 解析端口显示名称（resolvePortDisplayName）。
 * @param item 项。
 * 返回路径：item.displayName ?? item.comment ?? item.name。
 */
function resolvePortDisplayName(item) {
  /**
   * Resolve port display name.
   * Return case: item.displayName ?? item.comment ?? item.name.
   */
  return item.displayName ?? item.comment ?? item.name;
}

/**
 * 创建默认Python绑定（createDefaultPythonBinding）。
 * 返回字段：bound（bound）、moduleId（module标识）、fileName（文件名称）、moduleName（module名称）、moduleCategory（moduleCategory）、sourcePackageId（源包标识）、sourcePackageName（源包名称）、description（说明）、entryFunction（条目Function）、parsedInterface（parsedInterface）、rawSource（原始源）、executionMode（执行模式）、parameters（参数）、portMapping（端口Mapping）。
 */
export function createDefaultPythonBinding() {
  /**
   * Create default python binding.
   * Return case: an object with bound, moduleId, fileName, moduleName, moduleCategory, sourcePackageId, sourcePackageName, description, entryFunction, parsedInterface, rawSource, executionMode and additional fields.
   */
  return {
    bound: false,
    moduleId: null,
    fileName: null,
    moduleName: null,
    moduleCategory: null,
    sourcePackageId: null,
    sourcePackageName: null,
    description: '',
    entryFunction: null,
    parsedInterface: null,
    rawSource: '',
    executionMode: 'mock',
    parameters: [],
    portMapping: {
      inputs: [],
      outputs: [],
      middleVars: []
    }
  };
}

/**
 * 创建仿真块Python绑定（createSimulationBlockPythonBinding）。
 * @param parsedInterface 解析后的接口。
 * @param options 选项；省略时使用 {}。
 * 返回字段：bound（bound）、moduleId（module标识）、moduleCategory（moduleCategory）、sourcePackageId（源包标识）、sourcePackageName（源包名称）、fileName（文件名称）、moduleName（module名称）、description（说明）、entryFunction（条目Function）、parsedInterface（parsedInterface）、rawSource（原始源）、executionMode（执行模式）、parameters（参数）、portMapping（端口Mapping）。
 */
export function createSimulationBlockPythonBinding(parsedInterface, options = {}) {
  /**
   * Create simulation block python binding.
   * Return case: an object with bound, moduleId, moduleCategory, sourcePackageId, sourcePackageName, fileName, moduleName, description, entryFunction, parsedInterface, rawSource, executionMode and additional fields; spread fields preserve the s
   * Delegates to parsedInterface.fileName.replace, createDefaultPythonBinding, inputItems.map.
   */
  const inputItems = (parsedInterface.inputs ?? []).filter((item) => item?.parameter !== true);
  const parameterItems = (parsedInterface.inputs ?? []).filter((item) => item?.parameter === true);
  const moduleId =
    options.moduleId ??
    parsedInterface.moduleName ??
    (typeof parsedInterface.fileName === 'string'
      ? parsedInterface.fileName.replace(/\.py$/i, '')
      : null);

  return {
    ...createDefaultPythonBinding(),
    bound: true,
    moduleId,
    moduleCategory: options.moduleCategory ?? 'uncategorized',
    sourcePackageId: options.sourcePackageId ?? null,
    sourcePackageName: options.sourcePackageName ?? null,
    fileName: parsedInterface.fileName,
    moduleName: parsedInterface.moduleName,
    description: parsedInterface.description,
    entryFunction: parsedInterface.entryFunction,
    parsedInterface,
    rawSource: parsedInterface.rawSource,
    executionMode: options.executionMode ?? 'mock',
    parameters: (options.parameters ?? parameterItems).map((item) => ({ ...item })),
    portMapping: {
      inputs: inputItems.map((item, index) => ({
        portId: `input-${index}`,
        varName: item.name,
        displayName: resolvePortDisplayName(item),
        type: item.type ?? 'any',
        ...(item.dataType ? { dataType: item.dataType } : {}),
        ...(Number.isInteger(item.vectorLength) && item.vectorLength > 0
          ? { vectorLength: item.vectorLength }
          : {}),
        ...(Array.isArray(item.vectorElementNames) && item.vectorElementNames.length
          ? { vectorElementNames: [...item.vectorElementNames] }
          : {}),
        default: item.default ?? null,
        comment: item.comment ?? '',
        connected: false
      })),
      outputs: (parsedInterface.outputs ?? []).map((item, index) => ({
        portId: `output-${index}`,
        varName: item.name,
        displayName: resolvePortDisplayName(item),
        type: item.type ?? 'any',
        ...(item.dataType ? { dataType: item.dataType } : {}),
        ...(Number.isInteger(item.vectorLength) && item.vectorLength > 0
          ? { vectorLength: item.vectorLength }
          : {}),
        ...(Array.isArray(item.vectorElementNames) && item.vectorElementNames.length
          ? { vectorElementNames: [...item.vectorElementNames] }
          : {}),
        comment: item.comment ?? ''
      })),
      middleVars: (parsedInterface.middleVars ?? []).map((item, index) => ({
        portId: `middle-${index}`,
        varName: item.name,
        displayName: resolvePortDisplayName(item),
        type: item.type ?? 'any',
        ...(item.dataType ? { dataType: item.dataType } : {}),
        ...(Number.isInteger(item.vectorLength) && item.vectorLength > 0
          ? { vectorLength: item.vectorLength }
          : {}),
        ...(Array.isArray(item.vectorElementNames) && item.vectorElementNames.length
          ? { vectorElementNames: [...item.vectorElementNames] }
          : {}),
        comment: item.comment ?? ''
      }))
    }
  };
}

/**
 * 创建流程块Python绑定（createFlowBlockPythonBinding）。
 * 初始值：createSimulationBlockPythonBinding。
 */
export const createFlowBlockPythonBinding = createSimulationBlockPythonBinding;

/**
 * use工作台状态（useWorkbenchState）。
 * 返回字段：shellState（shell状态）、runtimeReady（运行态就绪状态）、selectedNodeBinding（所选节点绑定）、markReady（mark就绪状态）、setSelectedNodeBinding（集合所选节点绑定）。
 */
export function useWorkbenchState() {
  /**
   * mark就绪状态（markReady）。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 成员写入：runtimeReady.value；调用时需考虑这些状态变更。
   */
  /**
   * Coordinate use workbench state.
   * Return case: an object with shellState, runtimeReady, selectedNodeBinding, markReady, setSelectedNodeBinding.
   */
  function markReady() {
    /**
     * Coordinate mark ready.
     * Updates member state: runtimeReady.value.
     */
    runtimeReady.value = true;
  }

  /**
   * 集合所选节点绑定（setSelectedNodeBinding）。
   * @param payload 载荷。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 成员写入：selectedNodeBinding.value；调用时需考虑这些状态变更。
   */
  function setSelectedNodeBinding(payload) {
    /**
     * Set selected node binding.
     * Updates member state: selectedNodeBinding.value.
     */
    selectedNodeBinding.value = payload;
  }

  return {
    shellState,
    runtimeReady,
    selectedNodeBinding,
    markReady,
    setSelectedNodeBinding
  };
}
