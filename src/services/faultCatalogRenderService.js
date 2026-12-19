// 模块定位：src/services/faultCatalogRenderService.js。
// 公开接口：renderFaultCatalogList。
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
 * 文本（text）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：value == null ? fallback : String(value)。
 */
function text(value, fallback = '') {
  /**
   * Coordinate text.
   * Return case: the fallback value or the result of String.
   */
  return value == null ? fallback : String(value);
}

/**
 * 转义HTML（escapeHtml）。
 * @param value 值；省略时使用 ''。
 * 返回路径：text(value) .replaceAll('&', '&amp;') .replaceAll('<', '&lt;') .replaceAll('>', '&gt;') .replaceAll('"', '&quot;') .repl。
 */
function escapeHtml(value = '') {
  /**
   * Coordinate escape html.
   * Return case: text(value) .replaceAll('&', '&amp;') .replaceAll('<', '&lt;') .replaceAll('>', '&gt;') .replaceAll(.
   * Delegates to text.
   */
  return text(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * 默认层标签（defaultLayerLabel）。
 * @param layer 层。
 * 返回路径：layer || ''。
 */
function defaultLayerLabel(layer) {
  /**
   * Coordinate default layer label.
   * Return case: layer || ''.
   */
  return layer || '';
}

/**
 * 默认元信息（defaultMeta）。
 * @param model 模型。
 * 返回路径：`${model?.tags?.[0] || 'Fault'} · ${model?.layer || ''} · ${model?.createdAt || '-'}`。
 */
function defaultMeta(model) {
  /**
   * Coordinate default meta.
   * Return case: formatted text assembled from the current values.
   */
  return `${model?.tags?.[0] || 'Fault'} · ${model?.layer || ''} · ${model?.createdAt || '-'}`;
}

/**
 * 层图标（layerIcon）。
 * @param layer 层。
 * 返回路径：'电'。
 * 返回路径：'物'。
 * 分支条件：layer === 'electrical'；满足时进入对应处理路径。
 * 分支条件：layer === 'physical'；满足时进入对应处理路径。
 */
function layerIcon(layer) {
  /**
   * Coordinate layer icon.
   * Return case: "电".
   * Return case: "物".
   * Return case: "协".
   * Early exit when layer === 'electrical': "电".
   * Early exit when layer === 'physical': "物".
   */
  if (layer === 'electrical') {
    return '电';
  }
  if (layer === 'physical') {
    return '物';
  }
  return '协';
}

/**
 * 渲染故障目录列表（renderFaultCatalogList）。
 * @param host host。
 * @param hintHost hintHost。
 * @param options 选项；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!host；满足时进入对应处理路径。
 * 分支条件：!models.length；满足时进入对应处理路径。
 * 后续分支条件：!hintHost；按函数中的先后顺序参与处理。
 * 成员写入：host.innerHTML、hintHost.textContent；调用时需考虑这些状态变更。
 */
export function renderFaultCatalogList(host, hintHost, options = {}) {
  /**
   * Render fault catalog list.
   * Return case: undefined.
   * Early exit when !host: undefined.
   * Early exit when !hintHost: undefined.
   * Updates member state: host.innerHTML, hintHost.textContent.
   * Delegates to list, escapeHtml, models.forEach.
   * Delegates to models.find, getLayerLabel.
   */
  if (!host) {
    return;
  }

  const models = list(options.models);
  const importedIds = new Set(list(options.importedModels).map((model) => model?.id).filter(Boolean));
  const selectedId = options.selectedId || '';
  const buildMeta = typeof options.buildMeta === 'function' ? options.buildMeta : defaultMeta;
  const getLayerLabel = typeof options.getLayerLabel === 'function' ? options.getLayerLabel : defaultLayerLabel;
  const renderItem = typeof options.renderItem === 'function' ? options.renderItem : null;
  const selectIgnoreSelector = options.selectIgnoreSelector || '';
  const onSelect = typeof options.onSelect === 'function' ? options.onSelect : null;
  const documentLike = host.ownerDocument || document;

  host.innerHTML = '';
  if (!models.length) {
    host.innerHTML = `<div class="ifm-empty">${escapeHtml(options.emptyMessage || '当前没有可导入的故障模型，请先从模板库新建。')}</div>`;
  } else {
    models.forEach((model) => {
      /**
       * Callback for models.forEach within renderFaultCatalogList.
       * @param model Model supplied by the caller.
       * Updates member state: item.className, item.dataset.faultId, item.innerHTML.
       * Delegates to importedIds.has, documentLike.createElement, renderItem.
       */
      const imported = importedIds.has(model.id);
      const item = documentLike.createElement('div');
      item.className = `ifm-item${selectedId === model.id ? ' on' : ''}${imported ? ' is-imported' : ''}`;
      item.dataset.faultId = model.id || '';
      item.innerHTML = renderItem ? renderItem(model, imported) : `
        <div class="ifm-icon">${escapeHtml(layerIcon(model.layer))}</div>
        <div style="min-width:0;flex:1">
          <div class="ifm-name">${escapeHtml(model.name)}</div>
          <div class="ifm-meta">${escapeHtml(buildMeta(model))}</div>
        </div>
        ${imported ? '<span class="ifm-state">已导入</span>' : ''}`;
      item.addEventListener('click', (event) => {
        /**
         * Handle the click event within renderFaultCatalogList.
         * @param event Event passed by the event source.
         * @returns undefined.
         * Early exit when selectIgnoreSelector && event.target?.closest?.(selectIgnoreSelector): undefined.
         * Delegates to event.target.closest, onSelect.
         */
        if (selectIgnoreSelector && event.target?.closest?.(selectIgnoreSelector)) {
          return;
        }
        onSelect?.(model.id, event);
      });
      host.appendChild(item);
    });
  }

  if (!hintHost) {
    return;
  }

  const selected = models.find((model) => model.id === selectedId);
  hintHost.textContent = selected
    ? `已选：${selected.name} · ${getLayerLabel(selected.layer)}`
    : '已选：未选择故障模型';
}
