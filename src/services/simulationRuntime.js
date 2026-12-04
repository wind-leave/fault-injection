// 模块定位：src/services/simulationRuntime.js。
// 公开接口：createSimulationRuntimeFacade。
// 依赖入口：./pythonExecutionAdapter.js、./pythonFlowBindingRuntime.js、./faultInjectionService.js、./modelFaultCompatibilityService.js、./backendExecutablePackageService.js、./backendSimulationClient.js。
import { executePythonBindingSync } from './pythonExecutionAdapter.js';
import {
  executeFlowBlockPythonBindingSync,
  executeSimulationBlockPythonBindingSync,
  getPythonBindingDefaultValue
} from './pythonFlowBindingRuntime.js';
import {
  applyComplexEnvelopeFault,
  applyComplexEnvelopeFaultBindings,
  applyScalarFault,
  applyScalarFaultBindings,
  appendFaultBinding,
  buildFaultPythonModuleSpec,
  createFaultBinding,
  createInjectedFaultPayload,
  findCompatibleFaultTarget,
  getFaultBindings,
  getFaultRuntimeBehavior,
  hasActiveFaultBinding,
  inferFaultPropagationMode,
  isFaultActive,
  resolveFaultParameters
} from './faultInjectionService.js';
import {
  describeModelFaultCompatibility,
  filterCompatibleFaultTypes,
  getModelFaultLibraryIds,
  getModelSystemFamily,
  isFaultCompatibleWithModel,
  isFaultLibraryCompatibleWithModel
} from './modelFaultCompatibilityService.js';
import {
  buildBackendExecutablePackage,
  remapSubsystemBoundaryReferences
} from './backendExecutablePackageService.js';
import {
  createBackendSimulationSession,
  deleteBackendSimulationSession,
  runBackendSimulation,
  stepBackendSimulationSession
} from './backendSimulationClient.js';

/**
 * 创建仿真运行态Facade（createSimulationRuntimeFacade）。
 * 返回字段：initialize（初始化）、run（运行）、pause（pause）、step（步进）、stop（停止）、executePythonBindingSync（执行Python绑定同步）、executeFlowBlockPythonBindingSync（执行流程BlockPython绑定同步）、executeSimulationBlockPythonBindingSync（执行仿真BlockPython绑定同步）、getPythonBindingDefaultValue（获取Python绑定默认值）、backend（后端）、faultInjection（故障注入）。
 */
export function createSimulationRuntimeFacade() {
  /**
   * Create simulation runtime facade.
   * Return case: an object with initialize, run, pause, step, stop, executePythonBindingSync, executeFlowBlockPythonBindingSync, executeSimulationBlockPythonBindingSync, getPythonBindingDefaultValue, backend, faultInjection.
   */
  return {
    /**
     * 初始化（initialize）。
     * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
     */
    initialize() {
      /**
       * Coordinate initialize.
       * Delegates to window.simInit.
       */
      window.simInit?.();
    },
    /**
     * 运行（run）。
     * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
     */
    run() {
      /**
       * Coordinate run.
       * Delegates to window.simRun.
       */
      window.simRun?.();
    },
    /**
     * pause（pause）。
     * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
     */
    pause() {
      /**
       * Coordinate pause.
       * Delegates to window.simPause.
       */
      window.simPause?.();
    },
    /**
     * 阶跃（step）。
     * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
     */
    step() {
      /**
       * Coordinate step.
       * Delegates to window.simStep.
       */
      window.simStep?.();
    },
    /**
     * 停止（stop）。
     * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
     */
    stop() {
      /**
       * Stop .
       * Delegates to window.simStop.
       */
      window.simStop?.();
    },
    executePythonBindingSync,
    executeFlowBlockPythonBindingSync,
    executeSimulationBlockPythonBindingSync,
    getPythonBindingDefaultValue,
    backend: {
      buildExecutablePackage: buildBackendExecutablePackage,
      remapSubsystemBoundaryReferences,
      runSimulation: runBackendSimulation,
      createSession: createBackendSimulationSession,
      stepSession: stepBackendSimulationSession,
      deleteSession: deleteBackendSimulationSession
    },
    faultInjection: {
      applyComplexEnvelopeFault,
      applyComplexEnvelopeFaultBindings,
      applyScalarFault,
      applyScalarFaultBindings,
      appendFaultBinding,
      buildFaultPythonModuleSpec,
      createFaultBinding,
      createInjectedFaultPayload,
      findCompatibleFaultTarget,
      getFaultBindings,
      getFaultRuntimeBehavior,
      hasActiveFaultBinding,
      inferFaultPropagationMode,
      isFaultActive,
      resolveFaultParameters,
      compatibility: {
        describeModelFaultCompatibility,
        filterCompatibleFaultTypes,
        getModelFaultLibraryIds,
        getModelSystemFamily,
        isFaultCompatibleWithModel,
        isFaultLibraryCompatibleWithModel
      }
    }
  };
}

if (typeof window !== 'undefined') {
  window.__GZ_PYTHON_RUNTIME__ = {
    executePythonBindingSync,
    executeFlowBlockPythonBindingSync,
    executeSimulationBlockPythonBindingSync,
    getPythonBindingDefaultValue
  };
  window.__GZ_FAULT_INJECTION_RUNTIME__ = {
    applyComplexEnvelopeFault,
    applyComplexEnvelopeFaultBindings,
    applyScalarFault,
    applyScalarFaultBindings,
    appendFaultBinding,
    buildFaultPythonModuleSpec,
    createFaultBinding,
    createInjectedFaultPayload,
    findCompatibleFaultTarget,
    getFaultBindings,
    getFaultRuntimeBehavior,
    hasActiveFaultBinding,
    inferFaultPropagationMode,
    isFaultActive,
    resolveFaultParameters,
    compatibility: {
      describeModelFaultCompatibility,
      filterCompatibleFaultTypes,
      getModelFaultLibraryIds,
      getModelSystemFamily,
      isFaultCompatibleWithModel,
      isFaultLibraryCompatibleWithModel
    }
  };
  window.__GZ_BACKEND_SIMULATION__ = {
    buildExecutablePackage: buildBackendExecutablePackage,
    remapSubsystemBoundaryReferences,
    runSimulation: runBackendSimulation,
    createSession: createBackendSimulationSession,
    stepSession: stepBackendSimulationSession,
    deleteSession: deleteBackendSimulationSession
  };
}
