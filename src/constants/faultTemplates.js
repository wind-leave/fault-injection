// 模块定位：src/constants/faultTemplates.js。
// 公开接口：protocolFaultTemplates。
/**
 * 协议故障模板集合（protocolFaultTemplates）。
 * 按声明顺序保存 4 个初始条目；消费者可据此保持配置顺序。
 */
export const protocolFaultTemplates = [
  { id: 'drop', label: '丢包', layer: 'protocol', target: 'can' },
  { id: 'delay', label: '延迟', layer: 'protocol', target: 'can' },
  { id: 'bitflip', label: '位翻转', layer: 'protocol', target: 'can' },
  { id: 'replay', label: '重放', layer: 'protocol', target: 'can' }
];
