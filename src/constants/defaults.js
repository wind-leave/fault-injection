// 模块定位：src/constants/defaults.js。
// 公开接口：createInitialWorkbenchState。
// 依赖入口：./componentLibrary.js。
import {
  edgeComponents,
  faultInjectionComponents,
  instrumentComponents,
  systemModelingComponents
} from './componentLibrary.js';

/**
 * 创建初始工作台状态（createInitialWorkbenchState）。
 * 返回字段：title（标题）、tabs（tabs）、topActions（top动作集合）、palette（组件面板）。
 */
export function createInitialWorkbenchState() {
  /**
   * Create initial workbench state.
   * Return case: an object with title, tabs, topActions, palette.
   */
  return {
    title: '故障注入平台',
    tabs: ['系统建模', '故障注入', '仿真分析'],
    topActions: ['导入系统模型', '导入故障模型', '保存系统模型', '保存仿真结果'],
    palette: {
      systemModeling: systemModelingComponents,
      faultInjection: faultInjectionComponents,
      instruments: instrumentComponents,
      edges: edgeComponents
    }
  };
}
