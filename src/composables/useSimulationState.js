// 模块定位：src/composables/useSimulationState.js。
// 公开接口：useSimulationState。
// 依赖入口：vue。
import { reactive } from 'vue';

/**
 * 仿真状态（simulationState）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const simulationState = reactive({
  initialized: false,
  running: false,
  paused: false,
  // 持续时间（duration）：映射值为 1000。
  duration: 1000,
  // 阶跃尺寸（stepSize）：映射值为 0.1。
  stepSize: 0.1
});

/**
 * use仿真状态（useSimulationState）。
 * 返回路径：simulationState。
 */
export function useSimulationState() {
  /**
   * Coordinate use simulation state.
   * Return case: the simulation state value.
   */
  return simulationState;
}
