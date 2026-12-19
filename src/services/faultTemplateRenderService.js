// 模块定位：src/services/faultTemplateRenderService.js。
// 公开接口：renderFaultTemplateGrid、renderFaultTemplateDetail。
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
 * 所选模板标识集合（selectedTemplateIds）。
 * @param selectedTemplates 所选模板集合。
 * 返回路径：new Set(list(selectedTemplates).map((item) => item?.id).filter(Boolean))。
 */
function selectedTemplateIds(selectedTemplates) {
  /**
   * Coordinate selected template ids.
   * Return case: new Set(list(selectedTemplates).map((item) => item?.id).filter(Boolean)).
   * Delegates to list.
   */
  return new Set(list(selectedTemplates).map((item) => item?.id).filter(Boolean));
}

/**
 * 渲染故障模板Grid（renderFaultTemplateGrid）。
 * @param host host。
 * @param options 选项；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!host；满足时进入对应处理路径。
 * 成员写入：host.innerHTML；调用时需考虑这些状态变更。
 */
export function renderFaultTemplateGrid(host, options = {}) {
  /**
   * Render fault template grid.
   * Return case: undefined.
   * Early exit when !host: undefined.
   * Updates member state: host.innerHTML.
   * Delegates to list, selectedTemplateIds, templates.forEach.
   */
  if (!host) {
    return;
  }

  const category = options.category || '';
  const templates = list(options.templates);
  const selectedIds = selectedTemplateIds(options.selectedTemplates);
  const onToggle = typeof options.onToggle === 'function' ? options.onToggle : null;
  const documentLike = host.ownerDocument || document;

  host.innerHTML = '';
  templates.forEach((template) => {
    /**
     * Callback for templates.forEach within renderFaultTemplateGrid.
     * @param template Template supplied by the caller.
     * Updates member state: card.className, name.className, name.textContent.
     * Updates member state: desc.className, desc.textContent, tags.className.
     * Delegates to documentLike.createElement, selectedIds.has, text.
     */
    const card = documentLike.createElement('div');
    const selected = selectedIds.has(template.id);
    card.className = `tcard${selected ? ' on' : ''}`;

    const name = documentLike.createElement('div');
    name.className = 'tcard-name';
    name.textContent = text(template.name);

    const desc = documentLike.createElement('div');
    desc.className = 'tcard-desc';
    desc.textContent = text(template.desc);

    const tags = documentLike.createElement('div');
    tags.className = 'tcard-tags';
    list(template.tags).forEach((tagValue) => {
      /**
       * Callback within renderFaultTemplateGrid for the enclosing operation.
       * @param tagValue Tag value supplied by the caller.
       * Updates member state: tag.className, tag.style.background, tag.style.color.
       * Updates member state: tag.style.border, tag.textContent.
       * Delegates to documentLike.createElement, text, tags.appendChild.
       */
      const tag = documentLike.createElement('span');
      const color = text(template.c, '#2563eb');
      tag.className = 'ttag';
      tag.style.background = `color-mix(in srgb, ${color} 10%, #fff)`;
      tag.style.color = color;
      tag.style.border = `1px solid color-mix(in srgb, ${color} 20%, #e5e7eb)`;
      tag.textContent = text(tagValue);
      tags.appendChild(tag);
    });

    card.append(name, desc, tags);
    card.addEventListener('click', () => {
      onToggle?.({ ...template, layer: category }, card);
    });
    host.appendChild(card);
  });
}

/**
 * 渲染故障模板Detail（renderFaultTemplateDetail）。
 * @param host host。
 * @param template 模板。
 * @param options 选项；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!host；满足时进入对应处理路径。
 * 分支条件：!template?.id；满足时进入对应处理路径。
 * 成员写入：host.innerHTML；调用时需考虑这些状态变更。
 */
export function renderFaultTemplateDetail(host, template, options = {}) {
  /**
   * Render fault template detail.
   * Return case: undefined.
   * Early exit when !host: undefined.
   * Updates member state: host.innerHTML.
   * Delegates to list, escapeHtml, getLayerLabel.
   */
  if (!host) {
    return;
  }

  if (!template?.id) {
    host.innerHTML = '<div class="tdph">选择模板查看详情</div>';
    return;
  }

  const getLayerLabel = typeof options.getLayerLabel === 'function' ? options.getLayerLabel : (layer) => layer || '';
  const tags = list(template.tags);
  host.innerHTML = `
    <div class="tdtitle">${escapeHtml(template.name)}</div>
    <div style="font-size:10px;color:var(--text2);line-height:1.5;margin-bottom:10px">${escapeHtml(template.desc)}</div>
    <div class="tdlbl">故障层级</div><div class="tdval">${escapeHtml(getLayerLabel(template.layer))}</div>
    <div class="tdlbl">故障类别</div><div class="tdval">${escapeHtml(tags[0] || '')}</div>
    <div class="tdlbl">持续特征</div><div class="tdval">${escapeHtml(tags[1] || '-')}</div>
    <div class="tdlbl">适用场景</div>
    <div style="font-size:10px;color:var(--text2);margin-top:3px;line-height:1.5">系统建模模块 / 信号链路<br>故障传播与退化仿真</div>
    <div class="tdlbl">危害阈值</div><div class="tdval">0.01 ~ 10.0</div>`;
}
