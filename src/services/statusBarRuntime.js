// 模块定位：src/services/statusBarRuntime.js。
// 公开接口：formatStatusMetrics、applyLevelFilter、cycleLevelFilter、selectStatusView、clearStatusLog、exportStatusLog、beginLiveStatus、updateLiveStatus、pushStatusEntry、publishSimulationSummary、bindStatusBarInteractions、unbindStatusBarInteractions。
/**
 * 级别序列（LEVEL_SEQUENCE）。
 * 按声明顺序保存 5 个初始条目；消费者可据此保持配置顺序。
 */
const LEVEL_SEQUENCE = ['all', 'info', 'ok', 'warn', 'error'];
/**
 * 级别标签集合（LEVEL_LABELS）。
 * 字段索引：all、info、ok、warn、error。
 */
const LEVEL_LABELS = {
  // 全部（all）：映射值为 '全部级别'。
  all: '全部级别',
  info: '信息',
  ok: '成功',
  warn: '警告',
  // 错误（error）：映射值为 '错误'。
  error: '错误'
};
/**
 * 级别标记类（LEVEL_BADGE_CLASS）。
 * 字段索引：info、ok、warn、error。
 */
const LEVEL_BADGE_CLASS = {
  info: 'sbar-badge--info',
  ok: 'sbar-badge--ok',
  warn: 'sbar-badge--warn',
  // 错误（error）：映射值为 'sbar-badge--error'。
  error: 'sbar-badge--error'
};
/**
 * 空标签集合（EMPTY_LABELS）。
 * 字段索引：log、alerts、results、performance。
 */
const EMPTY_LABELS = {
  log: '暂无匹配记录',
  alerts: '暂无告警记录',
  // 结果集合（results）：映射值为 '暂无仿真结果'。
  results: '暂无仿真结果',
  performance: '暂无性能趋势'
};
/**
 * 最大值条目集合PER视图（MAX_ENTRIES_PER_VIEW）。
 * 初始值：60。
 */
const MAX_ENTRIES_PER_VIEW = 60;

/**
 * 已绑定根（boundRoot）。
 * 初始值：null。
 */
let boundRoot = null;
/**
 * 已绑定Handler（boundHandler）。
 * 初始值：null。
 */
let boundHandler = null;
/**
 * 已绑定MetricObserver（boundMetricObserver）。
 * 初始值：null。
 */
let boundMetricObserver = null;
/**
 * metric同步Scheduled（metricSyncScheduled）。
 * 初始值：false。
 */
let metricSyncScheduled = false;

/**
 * 获取根（getRoot）。
 * 返回路径：document.querySelector('.sbar')。
 */
function getRoot() {
  /**
   * Resolve root.
   * Return case: the result of document.querySelector.
   * Delegates to document.querySelector.
   */
  return document.querySelector('.sbar');
}

/**
 * 获取行集合（getRows）。
 * @param root 根；省略时使用 getRoot()。
 * 返回路径：Array.from(root?.querySelectorAll('[data-log-entry]') || [])。
 */
function getRows(root = getRoot()) {
  /**
   * Resolve rows.
   * Return case: the result of Array.from.
   * Delegates to root.querySelectorAll.
   */
  return Array.from(root?.querySelectorAll('[data-log-entry]') || []);
}

/**
 * 获取Table（getTable）。
 * @param root 根；省略时使用 getRoot()。
 * 返回路径：root?.querySelector('[data-status-log-scroll]') || root?.querySelector('.sbar-log-table') || null。
 */
function getTable(root = getRoot()) {
  /**
   * Resolve table.
   * Return case: root?.querySelector('[data-status-log-scroll]') || root?.querySelector('.sbar-log-table') || null.
   * Delegates to root.querySelector.
   */
  return root?.querySelector('[data-status-log-scroll]') || root?.querySelector('.sbar-log-table') || null;
}

/**
 * 获取空（getEmpty）。
 * @param root 根；省略时使用 getRoot()。
 * 返回路径：root?.querySelector('[data-status-empty]') || null。
 */
function getEmpty(root = getRoot()) {
  /**
   * Resolve empty.
   * Return case: root?.querySelector('[data-status-empty]') || null.
   * Delegates to root.querySelector.
   */
  return root?.querySelector('[data-status-empty]') || null;
}

/**
 * 转换为Metric数值（toMetricNumber）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：Number.isFinite(number) ? number : fallback。
 */
function toMetricNumber(value, fallback = 0) {
  /**
   * Coordinate to metric number.
   * Return case: the number value or the fallback value.
   */
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

/**
 * 解析MetricNumbers（parseMetricNumbers）。
 * @param text 文本；省略时使用 ''。
 * 返回路径：Array.from(String(text).matchAll(/\d+/g)).map((match) => Number(match[0]))。
 */
function parseMetricNumbers(text = '') {
  /**
   * Parse metric numbers.
   * Return case: Array.from(String(text).matchAll(/\d+/g)).map((match) => Number(match[0])).
   */
  return Array.from(String(text).matchAll(/\d+/g)).map((match) => Number(match[0]));
}

/**
 * 追加Metric数值（appendMetricNumber）。
 * @param target 目标。
 * @param value 值。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：number.className、number.textContent；调用时需考虑这些状态变更。
 */
function appendMetricNumber(target, value) {
  /**
   * Append metric number.
   * Updates member state: number.className, number.textContent.
   * Delegates to document.createElement, toMetricNumber, target.append.
   */
  const number = document.createElement('span');
  number.className = 'sbar-metric-number';
  number.textContent = String(toMetricNumber(value));
  target.append(number);
}

/**
 * 追加Metric单位（appendMetricUnit）。
 * @param target 目标。
 * @param text 文本。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：unit.className、unit.textContent；调用时需考虑这些状态变更。
 */
function appendMetricUnit(target, text) {
  /**
   * Append metric unit.
   * Updates member state: unit.className, unit.textContent.
   * Delegates to document.createElement, target.append.
   */
  const unit = document.createElement('span');
  unit.className = 'sbar-metric-unit';
  unit.textContent = text;
  target.append(unit);
}

/**
 * 追加MetricSeparator（appendMetricSeparator）。
 * @param target 目标。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：separator.className、separator.textContent；调用时需考虑这些状态变更。
 */
function appendMetricSeparator(target) {
  /**
   * Append metric separator.
   * Updates member state: separator.className, separator.textContent.
   * Delegates to document.createElement, target.append.
   */
  const separator = document.createElement('span');
  separator.className = 'sbar-metric-sep';
  separator.textContent = '·';
  target.append(separator);
}

/**
 * 渲染组件Metric（renderComponentMetric）。
 * @param target 目标。
 * @param components 组件集合。
 * @param links links。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!target；满足时进入对应处理路径。
 */
function renderComponentMetric(target, components, links) {
  /**
   * Render component metric.
   * Return case: undefined.
   * Early exit when !target: undefined.
   * Updates member state: target.classList.
   * Delegates to target.classList.add, target.replaceChildren, appendMetricNumber.
   * Delegates to appendMetricUnit, appendMetricSeparator.
   */
  if (!target) {
    return;
  }
  target.classList.add('sbar-metric-line');
  target.replaceChildren();
  appendMetricNumber(target, components);
  appendMetricUnit(target, '组件');
  appendMetricSeparator(target);
  appendMetricNumber(target, links);
  appendMetricUnit(target, '连线');
}

/**
 * 渲染故障Metric（renderFaultMetric）。
 * @param target 目标。
 * @param faults 故障集合。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!target；满足时进入对应处理路径。
 */
function renderFaultMetric(target, faults) {
  /**
   * Render fault metric.
   * Return case: undefined.
   * Early exit when !target: undefined.
   * Updates member state: target.classList.
   * Delegates to target.classList.add, target.replaceChildren, appendMetricNumber.
   * Delegates to appendMetricUnit.
   */
  if (!target) {
    return;
  }
  target.classList.add('sbar-metric-line');
  target.replaceChildren();
  appendMetricNumber(target, faults);
  appendMetricUnit(target, '故障');
}

/**
 * 更新状态Pill（updateStatePill）。
 * @param state 状态。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!statePill || typeof state !== 'string'；满足时进入对应处理路径。
 * 分支条件：dot；满足时进入对应处理路径。
 */
function updateStatePill(state) {
  /**
   * Update state pill.
   * Return case: undefined.
   * Early exit when !statePill || typeof state !== 'string': undefined.
   * Delegates to document.querySelector, document.getElementById, statePill.replaceChildren.
   * Delegates to statePill.append, document.createTextNode.
   */
  const statePill = document.querySelector('.sbar-state');
  const dot = document.getElementById('sdot');
  if (!statePill || typeof state !== 'string') {
    return;
  }
  statePill.replaceChildren();
  if (dot) {
    statePill.append(dot);
  }
  statePill.append(document.createTextNode(state));
}

/**
 * 读取Metrics从文本（readMetricsFromText）。
 * 返回字段：components（组件集合）、links（links）、faults（故障集合）。
 */
function readMetricsFromText() {
  /**
   * Read metrics from text.
   * Return case: an object with components, links, faults.
   * Delegates to parseMetricNumbers, document.getElementById.
   */
  const componentNumbers = parseMetricNumbers(document.getElementById('sblk')?.textContent || '');
  const faultNumbers = parseMetricNumbers(document.getElementById('sflt')?.textContent || '');
  return {
    components: componentNumbers[0] ?? 0,
    links: componentNumbers[1] ?? 0,
    faults: faultNumbers[0] ?? 0
  };
}

/**
 * metricsNeedFormatting（metricsNeedFormatting）。
 * 返回路径：Boolean( components && faults && (!components.querySelector('.sbar-metric-number') || !faults.querySelector('.sbar-metri。
 */
function metricsNeedFormatting() {
  /**
   * Coordinate metrics need formatting.
   * Return case: the result of Boolean.
   * Delegates to document.getElementById, components.querySelector, faults.querySelector.
   */
  const components = document.getElementById('sblk');
  const faults = document.getElementById('sflt');
  return Boolean(
    components &&
      faults &&
      (!components.querySelector('.sbar-metric-number') || !faults.querySelector('.sbar-metric-number'))
  );
}

/**
 * 格式化状态Metrics（formatStatusMetrics）。
 * @param metrics metrics；省略时使用 {}。
 * 返回字段：ok（ok）、reason（reason）、metrics（metrics）。
 * 分支条件：!root；满足时进入对应处理路径。
 * 分支条件：timeEl && typeof next.time === 'string'；满足时进入对应处理路径。
 * 成员写入：timeEl.textContent；调用时需考虑这些状态变更。
 */
export function formatStatusMetrics(metrics = {}) {
  /**
   * Format status metrics.
   * Return case: an object with ok, reason.
   * Return case: an object with ok, metrics.
   * Early exit when !root: an object with ok, reason.
   * Updates member state: timeEl.textContent.
   * Delegates to getRoot, readMetricsFromText, toMetricNumber.
   * Delegates to renderComponentMetric, document.getElementById, renderFaultMetric.
   * Delegates to updateStatePill, root.querySelector.
   */
  const root = getRoot();
  if (!root) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  const current = readMetricsFromText();
  const next = {
    components: toMetricNumber(metrics.components, current.components),
    links: toMetricNumber(metrics.links, current.links),
    faults: toMetricNumber(metrics.faults, current.faults),
    state: metrics.state,
    time: metrics.time
  };

  renderComponentMetric(document.getElementById('sblk'), next.components, next.links);
  renderFaultMetric(document.getElementById('sflt'), next.faults);
  updateStatePill(next.state);

  const timeEl = root.querySelector('.sbar-time');
  if (timeEl && typeof next.time === 'string') {
    timeEl.textContent = next.time;
  }

  return { ok: true, metrics: next };
}

/**
 * scheduleMetricFormatting（scheduleMetricFormatting）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：metricSyncScheduled；满足时进入对应处理路径。
 */
function scheduleMetricFormatting() {
  /**
   * Schedule metric formatting.
   * Return case: undefined.
   * Early exit when metricSyncScheduled: undefined.
   * Delegates to enqueue.
   */
  if (metricSyncScheduled) {
    return;
  }
  metricSyncScheduled = true;
  const enqueue = window.queueMicrotask || ((callback) => Promise.resolve().then(callback));
  enqueue(() => {
    /**
     * Callback for enqueue within scheduleMetricFormatting.
     * Delegates to metricsNeedFormatting, formatStatusMetrics, readMetricsFromText.
     */
    metricSyncScheduled = false;
    if (metricsNeedFormatting()) {
      formatStatusMetrics(readMetricsFromText());
    }
  });
}

/**
 * 绑定MetricFormattingObserver（bindMetricFormattingObserver）。
 * @param root 根。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：typeof MutationObserver === 'undefined'；满足时进入对应处理路径。
 * 分支条件：targets.length === 0；满足时进入对应处理路径。
 */
function bindMetricFormattingObserver(root) {
  /**
   * Bind metric formatting observer.
   * Return case: undefined.
   * Early exit when typeof MutationObserver === 'undefined': undefined.
   * Early exit when targets.length === 0: undefined.
   * Delegates to boundMetricObserver.disconnect, formatStatusMetrics, readMetricsFromText.
   * Delegates to document.getElementById, boundMetricObserver.observe.
   */
  boundMetricObserver?.disconnect();
  boundMetricObserver = null;
  formatStatusMetrics(readMetricsFromText());
  if (typeof MutationObserver === 'undefined') {
    return;
  }
  const targets = [document.getElementById('sblk'), document.getElementById('sflt')].filter(Boolean);
  if (targets.length === 0) {
    return;
  }
  boundMetricObserver = new MutationObserver(scheduleMetricFormatting);
  for (const target of targets) {
    boundMetricObserver.observe(target, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }
}

/**
 * 集合空状态（setEmptyState）。
 * @param root 根。
 * @param visible 可见状态。
 * @param text 文本。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!empty；满足时进入对应处理路径。
 * 成员写入：empty.textContent；调用时需考虑这些状态变更。
 */
function setEmptyState(root, visible, text) {
  /**
   * Set empty state.
   * Return case: undefined.
   * Early exit when !empty: undefined.
   * Updates member state: empty.textContent.
   * Delegates to getEmpty, empty.classList.toggle.
   */
  const empty = getEmpty(root);
  if (!empty) {
    return;
  }
  empty.textContent = text;
  empty.classList.toggle('is-hidden', !visible);
}

/**
 * 同步级别Button（syncLevelButton）。
 * @param root 根。
 * @param level 级别。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!button；满足时进入对应处理路径。
 * 成员写入：button.dataset.level、button.textContent；调用时需考虑这些状态变更。
 */
function syncLevelButton(root, level) {
  /**
   * Synchronize level button.
   * Return case: undefined.
   * Early exit when !button: undefined.
   * Updates member state: button.dataset.level, button.textContent.
   * Delegates to root.querySelector, button.setAttribute.
   */
  const button = root?.querySelector('[data-status-action="level"]');
  if (!button) {
    return;
  }
  button.dataset.level = level;
  button.textContent = LEVEL_LABELS[level] || LEVEL_LABELS.all;
  button.setAttribute('aria-label', `日志级别过滤：${button.textContent}`);
}

/**
 * 刷新行集合（refreshRows）。
 * @param root 根；省略时使用 getRoot()。
 * 返回字段：visibleCount（可见状态数量）、view（view）、level（level）、cleared（cleared）。
 * 分支条件：!root；满足时进入对应处理路径。
 * 分支条件：visible；满足时进入对应处理路径。
 */
function refreshRows(root = getRoot()) {
  /**
   * Refresh rows.
   * Return case: an object with visibleCount.
   * Return case: an object with visibleCount, view, level, cleared.
   * Early exit when !root: an object with visibleCount.
   * Delegates to getRows, row.classList.toggle, setEmptyState.
   * Delegates to syncLevelButton.
   */
  if (!root) {
    return { visibleCount: 0 };
  }
  const view = root.dataset.activeView || 'log';
  const level = root.dataset.filterLevel || 'all';
  const cleared = root.dataset.logCleared === 'true';
  let visibleCount = 0;

  for (const row of getRows(root)) {
    const rowView = row.dataset.view || 'log';
    const rowLevel = row.dataset.level || 'info';
    const matchesView = rowView === view;
    const matchesLevel = level === 'all' || rowLevel === level;
    const visible = !cleared && matchesView && matchesLevel;
    row.classList.toggle('is-hidden', !visible);
    if (visible) {
      visibleCount += 1;
    }
  }

  const emptyText = cleared ? '日志已清空 · 新事件会继续显示' : EMPTY_LABELS[view] || EMPTY_LABELS.log;
  setEmptyState(root, visibleCount === 0, emptyText);
  syncLevelButton(root, level);
  return { visibleCount, view, level, cleared };
}

/**
 * 应用级别滤波（applyLevelFilter）。
 * @param level 级别；省略时使用 'all'。
 * 返回字段：ok（ok）、reason（reason）。
 * 分支条件：!root；满足时进入对应处理路径。
 * 成员写入：root.dataset.filterLevel；调用时需考虑这些状态变更。
 */
export function applyLevelFilter(level = 'all') {
  /**
   * Apply level filter.
   * Return case: an object with ok, reason.
   * Return case: an object with ok; spread fields preserve the supplied base record.
   * Early exit when !root: an object with ok, reason.
   * Updates member state: root.dataset.filterLevel.
   * Delegates to getRoot, LEVEL_SEQUENCE.includes, refreshRows.
   */
  const root = getRoot();
  if (!root) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  const nextLevel = LEVEL_SEQUENCE.includes(level) ? level : 'all';
  root.dataset.filterLevel = nextLevel;
  return { ok: true, ...refreshRows(root) };
}

/**
 * cycle级别滤波（cycleLevelFilter）。
 * 返回字段：ok（ok）、reason（reason）。
 * 返回路径：applyLevelFilter(nextLevel)。
 * 分支条件：!root；满足时进入对应处理路径。
 */
export function cycleLevelFilter() {
  /**
   * Coordinate cycle level filter.
   * Return case: an object with ok, reason.
   * Return case: the result of applyLevelFilter.
   * Early exit when !root: an object with ok, reason.
   * Delegates to getRoot, LEVEL_SEQUENCE.indexOf, applyLevelFilter.
   */
  const root = getRoot();
  if (!root) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  const current = root.dataset.filterLevel || 'all';
  const currentIndex = LEVEL_SEQUENCE.indexOf(current);
  const nextLevel = LEVEL_SEQUENCE[(currentIndex + 1) % LEVEL_SEQUENCE.length] || 'all';
  return applyLevelFilter(nextLevel);
}

/**
 * 选择状态视图（selectStatusView）。
 * @param view 视图；省略时使用 'log'。
 * 返回字段：ok（ok）、reason（reason）。
 * 分支条件：!root；满足时进入对应处理路径。
 * 成员写入：root.dataset.activeView、root.dataset.logCleared；调用时需考虑这些状态变更。
 */
export function selectStatusView(view = 'log') {
  /**
   * Select status view.
   * Return case: an object with ok, reason.
   * Return case: an object with ok; spread fields preserve the supplied base record.
   * Early exit when !root: an object with ok, reason.
   * Updates member state: root.dataset.activeView, root.dataset.logCleared.
   * Delegates to getRoot, root.querySelectorAll, tab.classList.toggle.
   * Delegates to tab.setAttribute, refreshRows.
   */
  const root = getRoot();
  if (!root) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  root.dataset.activeView = view;
  root.dataset.logCleared = 'false';
  for (const tab of root.querySelectorAll('[data-status-tab]')) {
    const active = tab.dataset.statusTab === view;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  return { ok: true, ...refreshRows(root) };
}

/**
 * 清理状态Log（clearStatusLog）。
 * 返回字段：ok（ok）、reason（reason）。
 * 分支条件：!root；满足时进入对应处理路径。
 * 分支条件：statusText；满足时进入对应处理路径。
 * 成员写入：root.dataset.logCleared、statusText.textContent；调用时需考虑这些状态变更。
 */
export function clearStatusLog() {
  /**
   * Clear status log.
   * Return case: an object with ok, reason.
   * Return case: an object with ok; spread fields preserve the supplied base record.
   * Early exit when !root: an object with ok, reason.
   * Updates member state: root.dataset.logCleared, statusText.textContent.
   * Delegates to getRoot, document.getElementById, refreshRows.
   */
  const root = getRoot();
  if (!root) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  root.dataset.logCleared = 'true';
  const statusText = document.getElementById('stxt');
  if (statusText) {
    statusText.textContent = '日志已清空 · 新事件会继续显示';
  }
  return { ok: true, ...refreshRows(root) };
}

/**
 * 导出状态Log（exportStatusLog）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：ok（ok）、reason（reason）、content（content）。
 * 分支条件：!root；满足时进入对应处理路径。
 * 分支条件：shouldDownload && typeof Blob !== 'undefined' && window.URL?.createObjectURL；满足时进入对应处理路径。
 * 外部交互：window.setTimeout。
 * 成员写入：link.href、link.download；调用时需考虑这些状态变更。
 */
export function exportStatusLog(options = {}) {
  /**
   * Export status log.
   * Return case: an object with ok, reason, content.
   * Return case: an object with ok, content.
   * Early exit when !root: an object with ok, reason, content.
   * Updates member state: lines, link.href, link.download.
   * Delegates to getRoot, getRows, lines.push.
   * Delegates to cells.join, lines.join, window.URL.createObjectURL.
   * Delegates to document.createElement, link.click, window.setTimeout.
   */
  const root = getRoot();
  if (!root) {
    return { ok: false, reason: 'missing-statusbar', content: '' };
  }
  const lines = ['时间,级别,来源,消息'];
  for (const row of getRows(root)) {
    const cells = Array.from(row.children).map((cell) => `"${cell.textContent.trim().replaceAll('"', '""')}"`);
    lines.push(cells.join(','));
  }
  const content = lines.join('\n');

  const userAgent = window.navigator?.userAgent || '';
  const shouldDownload = options.download !== false && !/jsdom/i.test(userAgent);
  if (shouldDownload && typeof Blob !== 'undefined' && window.URL?.createObjectURL) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const href = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = 'gz-status-log.csv';
    link.click();
    window.setTimeout(() => window.URL.revokeObjectURL(href), 0);
  }

  return { ok: true, content };
}

/**
 * 格式化状态时间（formatStatusTime）。
 * @param date date；省略时使用 new Date()。
 * 返回路径：date.toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })。
 */
function formatStatusTime(date = new Date()) {
  /**
   * Format status time.
   * Return case: the result of date.toLocaleTimeString.
   * Delegates to date.toLocaleTimeString.
   */
  return date.toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

/**
 * 初始化模板Times（initializeTemplateTimes）。
 * @param root 根；省略时使用 getRoot()。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function initializeTemplateTimes(root = getRoot()) {
  /**
   * Coordinate initialize template times.
   * Delegates to Date.now, root.querySelectorAll, times.forEach.
   */
  const timestamp = Date.now();
  const times = Array.from(root?.querySelectorAll('[data-status-live-time], [data-status-created-time]') || []);
  times.forEach((time, index) => {
    /**
     * Callback for times.forEach within initializeTemplateTimes.
     * @param time Simulation time at the current sample.
     * @param index Zero-based position in the current sequence.
     * Updates member state: time.textContent, row.dataset.statusTimestamp.
     * Delegates to formatStatusTime, time.closest.
     */
    const rowTimestamp = timestamp - index;
    time.textContent = formatStatusTime(new Date(rowTimestamp));
    const row = time.closest('[data-log-entry]');
    if (row) {
      row.dataset.statusTimestamp = String(rowTimestamp);
    }
  });
}

/**
 * 插入状态行按时间（insertStatusRowByTime）。
 * @param table table。
 * @param row 行。
 * @param timestamp 时间戳。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：nextRow；满足时进入对应处理路径。
 */
function insertStatusRowByTime(table, row, timestamp) {
  /**
   * Coordinate insert status row by time.
   * Return case: undefined.
   * Delegates to table.querySelectorAll, table.insertBefore, table.querySelector.
   */
  const nextRow = Array.from(table.querySelectorAll('[data-log-entry]')).find((existingRow) => {
    const existingTimestamp = Number(existingRow.dataset.statusTimestamp || 0);
    return existingTimestamp <= timestamp;
  });
  if (nextRow) {
    table.insertBefore(row, nextRow);
    return;
  }
  const empty = table.querySelector('[data-status-empty]');
  table.insertBefore(row, empty || null);
}

/**
 * beginLive状态（beginLiveStatus）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：ok（ok）、reason（reason）、previousRow（前一行）。
 * 返回路径：result。
 * 分支条件：!root || !table；满足时进入对应处理路径。
 * 分支条件：previousRow；满足时进入对应处理路径。
 * 后续分支条件：!result.ok；按函数中的先后顺序参与处理。
 * 后续分支条件：cells[3]；按函数中的先后顺序参与处理。
 * 成员写入：row.dataset.statusKey、cells[3].id；调用时需考虑这些状态变更。
 */
export function beginLiveStatus(options = {}) {
  /**
   * Coordinate begin live status.
   * Return case: an object with ok, reason.
   * Return case: the result value.
   * Return case: an object with previousRow; spread fields preserve the supplied base record.
   * Early exit when !root || !table: an object with ok, reason.
   * Early exit when !result.ok: the result value.
   * Updates member state: row.dataset.statusKey, cells[].id.
   * Delegates to getRoot, getTable, root.querySelector.
   * Delegates to previousRow.removeAttribute, previousRow.querySelector, pushStatusEntry.
   * Delegates to row.setAttribute, cells[].setAttribute.
   */
  const root = getRoot();
  const table = getTable(root);
  if (!root || !table) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  const previousRow = root.querySelector('[data-status-live-row]');
  if (previousRow) {
    previousRow.removeAttribute('data-status-live-row');
    previousRow.removeAttribute('data-status-key');
    previousRow.querySelector('[data-status-live-time]')?.removeAttribute('data-status-live-time');
    previousRow.querySelector('#stxt')?.removeAttribute('id');
  }

  const result = pushStatusEntry({
    level: options.level || 'info',
    source: options.source || '系统',
    message: options.message || '仿真准备运行',
    time: options.time,
    timestamp: options.timestamp,
    view: 'log'
  });
  if (!result.ok) {
    return result;
  }
  const row = result.row;
  row.setAttribute('data-status-live-row', '');
  row.dataset.statusKey = String(options.key || 'simulation-starting');
  const cells = row.children;
  cells[0]?.setAttribute('data-status-live-time', '');
  if (cells[3]) {
    cells[3].id = 'stxt';
  }
  return { ...result, previousRow };
}

/**
 * 更新Live状态（updateLiveStatus）。
 * @param message 消息。
 * @param options 选项；省略时使用 {}。
 * 返回字段：ok（ok）、reason（reason）、row（行）。
 * 分支条件：!row || !messageElement；满足时进入对应处理路径。
 * 分支条件：timeElement && options.updateTime === true && statusChanged；满足时进入对应处理路径。
 * 后续分支条件：statusKey；按函数中的先后顺序参与处理。
 * 成员写入：messageElement.textContent、timeElement.textContent、row.dataset.statusKey；调用时需考虑这些状态变更。
 */
export function updateLiveStatus(message, options = {}) {
  /**
   * Update live status.
   * Return case: an object with ok, reason.
   * Return case: an object with ok, row.
   * Early exit when !row || !messageElement: an object with ok, reason.
   * Updates member state: messageElement.textContent, timeElement.textContent, row.dataset.statusKey.
   * Delegates to getRoot, root.querySelector, row.querySelector.
   * Delegates to formatStatusTime.
   */
  const root = getRoot();
  const row = root?.querySelector('[data-status-live-row]');
  const messageElement = row?.querySelector('#stxt');
  if (!row || !messageElement) {
    return { ok: false, reason: 'missing-live-status-row' };
  }
  messageElement.textContent = String(message ?? '');
  const timeElement = row.querySelector('[data-status-live-time]');
  const statusKey = String(options.key || '');
  const statusChanged = !statusKey || row.dataset.statusKey !== statusKey;
  if (timeElement && options.updateTime === true && statusChanged) {
    timeElement.textContent = options.time || formatStatusTime();
  }
  if (statusKey) {
    row.dataset.statusKey = statusKey;
  }
  return { ok: true, row };
}

/**
 * 追加状态条目（pushStatusEntry）。
 * @param entry 条目；省略时使用 {}。
 * 返回字段：ok（ok）、reason（reason）、row（行）。
 * 分支条件：!root || !table；满足时进入对应处理路径。
 * 成员写入：row.className、row.dataset.logEntry、row.dataset.level、row.dataset.view、row.dataset.statusTimestamp、time.textContent、badgeCell.className、badgeCell.textContent、source.textContent、message.textContent；调用时需考虑这些状态变更。
 */
export function pushStatusEntry(entry = {}) {
  /**
   * Coordinate push status entry.
   * Return case: an object with ok, reason.
   * Return case: an object with ok, row.
   * Early exit when !root || !table: an object with ok, reason.
   * Updates member state: row.className, row.dataset.logEntry, row.dataset.level.
   * Updates member state: row.dataset.view, row.dataset.statusTimestamp, time.textContent.
   * Updates member state: badgeCell.className, badgeCell.textContent, source.textContent.
   * Delegates to getRoot, getTable, document.createElement.
   * Delegates to Date.now, formatStatusTime, row.append.
   * Delegates to insertStatusRowByTime, getRows, rows.slice.
   */
  const root = getRoot();
  const table = getTable(root);
  if (!root || !table) {
    return { ok: false, reason: 'missing-statusbar' };
  }
  const level = LEVEL_LABELS[entry.level] && entry.level !== 'all' ? entry.level : 'info';
  const view = entry.view || (level === 'warn' || level === 'error' ? 'alerts' : 'log');
  const row = document.createElement('div');
  row.className = 'sbar-row';
  row.dataset.logEntry = '';
  row.dataset.level = level;
  row.dataset.view = view;

  const timestamp = Number.isFinite(Number(entry.timestamp)) ? Number(entry.timestamp) : Date.now();
  row.dataset.statusTimestamp = String(timestamp);
  const time = document.createElement('span');
  time.textContent = entry.time || formatStatusTime(new Date(timestamp));
  const badgeCell = document.createElement('span');
  badgeCell.className = `sbar-badge ${LEVEL_BADGE_CLASS[level] || LEVEL_BADGE_CLASS.info}`;
  badgeCell.textContent = LEVEL_LABELS[level] || LEVEL_LABELS.info;
  const source = document.createElement('span');
  source.textContent = entry.source || '系统';
  const message = document.createElement('span');
  message.textContent = entry.message || '状态更新';

  row.append(time, badgeCell, source, message);
  insertStatusRowByTime(table, row, timestamp);

  const rows = getRows(root).filter((entryRow) => (
    !entryRow.hasAttribute('data-status-live-row') && (entryRow.dataset.view || 'log') === view
  ));
  for (const staleRow of rows.slice(MAX_ENTRIES_PER_VIEW)) {
    staleRow.remove();
  }

  root.dataset.logCleared = 'false';
  refreshRows(root);
  table.scrollTop = 0;
  return { ok: true, row };
}

/**
 * 格式化仿真数值（formatSimulationNumber）。
 * @param value 值。
 * @param fractionDigits fractionDigits；省略时使用 2。
 * 返回路径：'0'。
 * 返回路径：Number(number.toFixed(fractionDigits)).toString()。
 * 分支条件：!Number.isFinite(number)；满足时进入对应处理路径。
 */
function formatSimulationNumber(value, fractionDigits = 2) {
  /**
   * Format simulation number.
   * Return case: "0".
   * Return case: Number(number.toFixed(fractionDigits)).toString().
   * Early exit when !Number.isFinite(number): "0".
   * Delegates to number.toFixed.
   */
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return '0';
  }
  return Number(number.toFixed(fractionDigits)).toString();
}

/**
 * 规范化仿真时间单位（normalizeSimulationTimeUnit）。
 * @param value 值。
 * 返回路径：'µs'。
 * 返回路径：['s', 'ms', 'ns', 'ps'].includes(unit) ? unit : 's'。
 * 分支条件：unit === 'us' || unit === 'µs' || unit === 'μs'；满足时进入对应处理路径。
 */
function normalizeSimulationTimeUnit(value) {
  /**
   * Normalize simulation time unit.
   * Return case: "µs".
   * Return case: the unit value or "s".
   * Early exit when unit === 'us' || unit === 'µs' || unit === 'μs': "µs".
   */
  const unit = String(value || 's').trim().toLowerCase();
  if (unit === 'us' || unit === 'µs' || unit === 'μs') {
    return 'µs';
  }
  return ['s', 'ms', 'ns', 'ps'].includes(unit) ? unit : 's';
}

/**
 * 格式化仿真时间（formatSimulationTime）。
 * @param value 值。
 * @param unit 单位。
 * @param fractionDigits fractionDigits。
 * 返回路径：formatSimulationNumber(Number(value) / scales[unit], fractionDigits)。
 */
function formatSimulationTime(value, unit, fractionDigits) {
  /**
   * Format simulation time.
   * Return case: the result of formatSimulationNumber.
   * Delegates to formatSimulationNumber.
   */
  const scales = { s: 1, ms: 1e-3, 'µs': 1e-6, ns: 1e-9, ps: 1e-12 };
  return formatSimulationNumber(Number(value) / scales[unit], fractionDigits);
}

/**
 * 规范化仿真Summary（normalizeSimulationSummary）。
 * @param summary summary；省略时使用 {}。
 * 返回字段：datasetName（dataset名称）、duration（持续时间）、elapsedSeconds（elapsedSeconds）、timeUnit（时间单位）、faults（故障集合）、sampleRate（采样速率）、status（状态）、stepIndex（步进索引）、stepSize（步进尺寸）。
 */
function normalizeSimulationSummary(summary = {}) {
  /**
   * Normalize simulation summary.
   * Return case: an object with datasetName, duration, elapsedSeconds, timeUnit, faults, sampleRate, status, stepIndex, stepSize.
   * Delegates to normalizeSimulationTimeUnit, formatSimulationTime, toMetricNumber.
   */
  const timeUnit = normalizeSimulationTimeUnit(summary.timeUnit ?? summary.durationUnit);
  const duration = formatSimulationTime(summary.duration, timeUnit, 2);
  const elapsedSeconds = formatSimulationTime(summary.elapsedSeconds ?? summary.time ?? 0, timeUnit, 2);
  const stepSize = formatSimulationTime(summary.stepSize, timeUnit, 4);
  return {
    datasetName: String(summary.datasetName || summary.name || 'test'),
    duration,
    elapsedSeconds,
    timeUnit,
    faults: toMetricNumber(summary.faults, 0),
    sampleRate: String(summary.sampleRate || '-'),
    status: String(summary.status || 'updated'),
    stepIndex: toMetricNumber(summary.stepIndex, 0),
    stepSize
  };
}

/**
 * publish仿真Summary（publishSimulationSummary）。
 * @param summary summary；省略时使用 {}。
 * 返回字段：ok（ok）、performance（performance）、result（结果）、summary（summary）。
 */
export function publishSimulationSummary(summary = {}) {
  /**
   * Coordinate publish simulation summary.
   * Return case: an object with ok, performance, result, summary.
   * Delegates to normalizeSimulationSummary, pushStatusEntry.
   */
  const normalized = normalizeSimulationSummary(summary);
  const result = pushStatusEntry({
    level: normalized.status === 'completed' ? 'ok' : 'info',
    source: '仿真结果',
    view: 'results',
    message: `${normalized.datasetName} · ${normalized.status} · ${normalized.stepIndex} steps · ${normalized.duration}${normalized.timeUnit} · faults ${normalized.faults}`
  });
  const performance = pushStatusEntry({
    level: 'info',
    source: '性能趋势',
    view: 'performance',
    message: `${normalized.datasetName} · ${normalized.sampleRate} · elapsed ${normalized.elapsedSeconds}${normalized.timeUnit} · step ${normalized.stepSize}${normalized.timeUnit} · ${normalized.stepIndex} samples`
  });
  return {
    ok: result.ok && performance.ok,
    performance,
    result,
    summary: normalized
  };
}

/**
 * 处理状态BarClick（handleStatusBarClick）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：tab；满足时进入对应处理路径。
 * 分支条件：!action；满足时进入对应处理路径。
 * 后续分支条件：action.dataset.statusAction === 'clear'；按函数中的先后顺序参与处理。
 * 后续分支条件：action.dataset.statusAction === 'level'；按函数中的先后顺序参与处理。
 * 后续分支条件：action.dataset.statusAction === 'export'；按函数中的先后顺序参与处理。
 */
function handleStatusBarClick(event) {
  /**
   * Handle status bar click.
   * Return case: undefined.
   * Early exit when !action: undefined.
   * Delegates to event.target.closest, selectStatusView, clearStatusLog.
   * Delegates to cycleLevelFilter, exportStatusLog.
   */
  const tab = event.target.closest?.('[data-status-tab]');
  if (tab) {
    selectStatusView(tab.dataset.statusTab || 'log');
    return;
  }
  const action = event.target.closest?.('[data-status-action]');
  if (!action) {
    return;
  }
  if (action.dataset.statusAction === 'clear') {
    clearStatusLog();
  } else if (action.dataset.statusAction === 'level') {
    cycleLevelFilter();
  } else if (action.dataset.statusAction === 'export') {
    exportStatusLog();
  }
}

/**
 * 绑定状态BarInteractions（bindStatusBarInteractions）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!root || root === boundRoot；满足时进入对应处理路径。
 * 外部交互：boundRoot.addEventListener。
 * 成员写入：root.dataset.activeView、root.dataset.filterLevel、root.dataset.logCleared、window.__GZ_STATUS_BAR__；调用时需考虑这些状态变更。
 */
export function bindStatusBarInteractions() {
  /**
   * Bind status bar interactions.
   * Return case: undefined.
   * Early exit when !root || root === boundRoot: undefined.
   * Updates member state: root.dataset.activeView, root.dataset.filterLevel, root.dataset.logCleared.
   * Updates member state: window.__GZ_STATUS_BAR__.
   * Delegates to getRoot, unbindStatusBarInteractions, boundRoot.addEventListener.
   * Delegates to bindMetricFormattingObserver, initializeTemplateTimes, refreshRows.
   */
  const root = getRoot();
  if (!root || root === boundRoot) {
    return;
  }
  unbindStatusBarInteractions();
  boundRoot = root;
  boundHandler = handleStatusBarClick;
  boundRoot.addEventListener('click', boundHandler);
  root.dataset.activeView = root.dataset.activeView || 'log';
  root.dataset.filterLevel = root.dataset.filterLevel || 'all';
  root.dataset.logCleared = root.dataset.logCleared || 'false';
  bindMetricFormattingObserver(root);
  initializeTemplateTimes(root);
  refreshRows(root);
  window.__GZ_STATUS_BAR__ = {
    applyLevelFilter,
    bind: bindStatusBarInteractions,
    beginLiveStatus,
    clear: clearStatusLog,
    cycleLevelFilter,
    exportLog: exportStatusLog,
    formatMetrics: formatStatusMetrics,
    pushEntry: pushStatusEntry,
    publishSimulationSummary,
    refresh: refreshRows,
    selectView: selectStatusView,
    updateLiveStatus,
    unbind: unbindStatusBarInteractions
  };
}

/**
 * 解除绑定状态BarInteractions（unbindStatusBarInteractions）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：boundRoot && boundHandler；满足时进入对应处理路径。
 */
export function unbindStatusBarInteractions() {
  /**
   * Coordinate unbind status bar interactions.
   * Delegates to boundRoot.removeEventListener, boundMetricObserver.disconnect.
   */
  if (boundRoot && boundHandler) {
    boundRoot.removeEventListener('click', boundHandler);
  }
  boundMetricObserver?.disconnect();
  boundMetricObserver = null;
  boundRoot = null;
  boundHandler = null;
}
