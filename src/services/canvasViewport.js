// 模块定位：src/services/canvasViewport.js。
// 公开接口：createCanvasViewport。
/**
 * 创建画布视口（createCanvasViewport）。
 * 返回字段：scale（缩放）、panX（panX）、panY（panY）。
 */
export function createCanvasViewport() {
  return {
    scale: 1,
    panX: 0,
    panY: 0
  };
}
