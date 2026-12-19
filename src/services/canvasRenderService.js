// 模块定位：src/services/canvasRenderService.js。
// 公开接口：renderCanvasBreadcrumbs、createEdgeDomElements。
/**
 * SVGNS（SVG_NS）。
 * 初始值：'http://www.w3.org/2000/svg'。
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * 列表（list）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function list(value) {
  /**
   * Coordinate list.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
}

/**
 * 转义HTML（escapeHtml）。
 * @param value 值；省略时使用 ''。
 * 返回路径：String(value) .replaceAll('&', '&amp;') .replaceAll('<', '&lt;') .replaceAll('>', '&gt;') .replaceAll('"', '&quot;') .re。
 */
function escapeHtml(value = '') {
  /**
   * Coordinate escape html.
   * Return case: String(value) .replaceAll('&', '&amp;') .replaceAll('<', '&lt;') .replaceAll('>', '&gt;') .replaceAl.
   */
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * 创建Svg元素（createSvgElement）。
 * @param documentLike 文档同形。
 * @param tagName 标签名称。
 * 返回路径：documentLike.createElementNS(SVG_NS, tagName)。
 */
function createSvgElement(documentLike, tagName) {
  /**
   * Create svg element.
   * Return case: the result of documentLike.createElementNS.
   * Delegates to documentLike.createElementNS.
   */
  return documentLike.createElementNS(SVG_NS, tagName);
}

/**
 * 渲染画布Breadcrumbs（renderCanvasBreadcrumbs）。
 * @param host host。
 * @param options 选项；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!host；满足时进入对应处理路径。
 * 成员写入：host.innerHTML；调用时需考虑这些状态变更。
 */
export function renderCanvasBreadcrumbs(host, options = {}) {
  /**
   * Render canvas breadcrumbs.
   * Return case: undefined.
   * Early exit when !host: undefined.
   * Updates member state: host.innerHTML.
   * Delegates to list, trail.map, host.querySelectorAll.
   */
  if (!host) {
    return;
  }

  const rootCanvasId = options.rootCanvasId || 'canvas-root';
  const activeCanvasId = options.activeCanvasId || rootCanvasId;
  const getCanvasRecord = typeof options.getCanvasRecord === 'function' ? options.getCanvasRecord : () => null;
  const navigateToCanvas = typeof options.navigateToCanvas === 'function' ? options.navigateToCanvas : () => {};
  const escape = options.escapeHtml || escapeHtml;
  const trail = list(options.trail).filter(Boolean);

  host.innerHTML = trail.map((canvasId, index) => {
    /**
     * Callback for trail.map within renderCanvasBreadcrumbs.
     * @param canvasId Stable identifier of the canvas record.
     * @param index Zero-based position in the current sequence.
     * @returns formatted text assembled from the current values.
     * Delegates to getCanvasRecord, escape.
     */
    const canvas = getCanvasRecord(canvasId);
    const label = canvasId === rootCanvasId ? '顶层' : (canvas?.name || canvasId);
    const isLast = index === trail.length - 1;
    return `
      <button type="button" class="canvas-breadcrumbs__item${isLast ? ' is-active' : ''}" data-canvas-id="${escape(canvasId)}" ${canvasId === rootCanvasId ? 'data-breadcrumb-root="true"' : ''} ${isLast ? 'aria-current="page"' : ''}>
        ${escape(label)}
      </button>
      ${!isLast ? '<span class="canvas-breadcrumbs__sep">/</span>' : ''}`;
  }).join('');

  host.querySelectorAll('[data-canvas-id]').forEach((button) => {
    /**
     * Callback within renderCanvasBreadcrumbs for the enclosing operation.
     * @param button DOM button whose enabled state or label is updated.
     * Delegates to button.addEventListener.
     */
    button.addEventListener('click', () => {
      /**
       * Handle the click event within renderCanvasBreadcrumbs.
       * @returns undefined.
       * Early exit when canvasId === activeCanvasId: undefined.
       * Delegates to navigateToCanvas.
       */
      const canvasId = button.dataset.canvasId || rootCanvasId;
      if (canvasId === activeCanvasId) {
        return;
      }
      navigateToCanvas(canvasId);
    });
  });
}

/**
 * 创建连线DomElements（createEdgeDomElements）。
 * @param documentLike 文档同形。
 * @param options 选项；省略时使用 {}。
 * 返回字段：hit（hit）、path（路径）、label（标签）。
 * 外部交互：hit.addEventListener、path.addEventListener、label.addEventListener。
 * 成员写入：hit.dataset.edgeId、path.dataset.edgeId、label.dataset.edgeId、label.textContent；调用时需考虑这些状态变更。
 */
export function createEdgeDomElements(documentLike, options = {}) {
  /**
   * Create edge dom elements.
   * Return case: an object with hit, path, label.
   * Updates member state: hit.dataset.edgeId, path.dataset.edgeId, label.dataset.edgeId.
   * Updates member state: label.textContent.
   * Delegates to createSvgElement, hit.setAttribute, hit.addEventListener.
   * Delegates to path.setAttribute, path.addEventListener, label.setAttribute.
   * Delegates to label.addEventListener.
   */
  const edge = options.edge || {};
  const edgePath = options.edgePath || '';
  const selected = Boolean(options.selected);
  const faulted = Boolean(edge.injectedFault);
  const lineType = edge.lineType || 'normal';
  const sourcePort = options.sourcePort || { x: 0, y: 0 };
  const targetPort = options.targetPort || { x: 0, y: 0 };
  const onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;

  /**
   * 处理选择（handleSelect）。
   * @param event 事件。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   */
  const handleSelect = (event) => {
    /**
     * Handle select.
     * @param event Event passed by the event source.
     * Delegates to event.stopPropagation, onSelect.
     */
    event.stopPropagation();
    onSelect?.(edge.id, event);
  };

  const hit = createSvgElement(documentLike, 'path');
  hit.setAttribute('d', edgePath);
  hit.setAttribute('class', 'edge-hit');
  hit.dataset.edgeId = edge.id || '';
  hit.addEventListener('click', handleSelect);

  const path = createSvgElement(documentLike, 'path');
  path.setAttribute('d', edgePath);
  path.setAttribute('class', `edge-path edge-path--${lineType}${selected ? ' is-selected' : ''}${faulted ? ' is-faulted' : ''}`);
  path.setAttribute('marker-end', faulted ? 'url(#edge-arrow-fault)' : `url(#edge-arrow-${lineType})`);
  path.dataset.edgeId = edge.id || '';
  path.addEventListener('click', handleSelect);

  const label = createSvgElement(documentLike, 'text');
  label.setAttribute('class', `edge-label${selected ? ' is-selected' : ''}${faulted ? ' is-faulted' : ''}`);
  label.setAttribute('x', String(Math.round((sourcePort.x + targetPort.x) / 2)));
  label.setAttribute('y', String(Math.round((sourcePort.y + targetPort.y) / 2) - 10));
  label.setAttribute('text-anchor', 'middle');
  label.dataset.edgeId = edge.id || '';
  label.textContent = options.labelText || '';
  label.addEventListener('click', handleSelect);

  return { hit, path, label };
}
