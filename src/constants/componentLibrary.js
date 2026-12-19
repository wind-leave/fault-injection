// 模块定位：src/constants/componentLibrary.js。
// 公开接口：systemModelingComponents、faultInjectionComponents、instrumentComponents、edgeComponents。
/**
 * 系统Modeling组件集合（systemModelingComponents）。
 * 按声明顺序保存 7 个初始条目；消费者可据此保持配置顺序。
 */
export const systemModelingComponents = [
  { type: 'signal_source', label: '信号源' },
  { type: 'flow_block', label: '信号适配块' },
  { type: 'gain_block', label: '增益块' },
  { type: 'sum_block', label: '求和块' },
  { type: 'mux_block', label: 'Mux 块' },
  { type: 'simulation_block', label: '仿真块' },
  { type: 'subsystem_block', label: '子系统块' }
];

/**
 * 故障注入组件集合（faultInjectionComponents）。
 * 按声明顺序保存 3 个初始条目；消费者可据此保持配置顺序。
 */
export const faultInjectionComponents = [
  { type: 'physical_fault_injector', label: '物理层注入' },
  { type: 'electrical_fault_injector', label: '电气层注入' },
  { type: 'protocol_fault_injector', label: '协议层注入' }
];

/**
 * instrument组件集合（instrumentComponents）。
 * 按声明顺序保存 4 个初始条目；消费者可据此保持配置顺序。
 */
export const instrumentComponents = [
  { type: 'XHFSQ', label: '信号发生器' },
  { type: 'instrument_scope', label: '示波器' },
  { type: 'instrument_spectrum', label: '频谱分析仪' },
  { type: 'instrument_logger', label: '数据记录仪' }
];

/**
 * 连线组件集合（edgeComponents）。
 * 按声明顺序保存 2 个初始条目；消费者可据此保持配置顺序。
 */
export const edgeComponents = [
  { type: 'normal', label: '普通连接线' },
  { type: 'power', label: '电源线' }
];

edgeComponents.splice(1, 1, { type: 'can', label: 'CAN 总线' });
