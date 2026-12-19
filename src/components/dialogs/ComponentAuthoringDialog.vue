<script setup>// 模块定位：src/components/dialogs/ComponentAuthoringDialog.vue。
// 依赖入口：vue、../../composables/useDialogsState.js、../../services/authoredComponentCatalogService.js、../../services/backendComponentRegistrationClient.js、../../services/pythonExecutionAdapter.js、../../services/pythonParserService.js。
// 视图边界：包含组件模板；scoped 样式仅匹配本组件标记的元素。

import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { closeComponentAuthoringDialog, openComponentAuthoringDialog, useDialogsState } from '../../composables/useDialogsState.js';
import { registerAuthoredComponent } from '../../services/authoredComponentCatalogService.js';
import { registerBackendSimulationComponent, updateBackendSimulationComponent } from '../../services/backendComponentRegistrationClient.js';
import { executePythonBindingSync } from '../../services/pythonExecutionAdapter.js';
import { parsePythonBindingSource } from '../../services/pythonParserService.js';

const { dialogsState } = useDialogsState();
/**
 * 文件输入（fileInput）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const fileInput = ref(null);
/**
 * 图标文件输入（iconFileInput）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const iconFileInput = ref(null);
/**
 * 源Preview打开（sourcePreviewOpen）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const sourcePreviewOpen = ref(true);
/**
 * editing组件（editingComponent）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const editingComponent = ref(null);
/**
 * 图标Choices（iconChoices）。
 * 按声明顺序保存 6 个初始条目；消费者可据此保持配置顺序。
 */
const iconChoices = ['仿', '信', '传', '控', '算', '波'];
/**
 * 已有Categories（existingCategories）。
 * 按声明顺序保存 2 个初始条目；消费者可据此保持配置顺序。
 */
const existingCategories = ['信号处理', '射频信号'];
/**
 * 表单（form）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const form = reactive({ displayName: '', category: '', customCategory: '', description: '', iconMode: 'preset', icon: '', iconImage: '', iconFileName: '', iconColor: '#1877d3', fileName: '', rawSource: '', entryFunction: 'process', inputs: [], outputs: [], parameters: [] });
/**
 * trial状态（trialState）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const trialState = reactive({ passed: false, creating: false, draftSignature: '', message: '', error: '', outputs: null });
/**
 * 所选分类（selectedCategory）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const selectedCategory = computed(() => form.category === '__custom__' ? form.customCategory.trim() : form.category.trim());
/**
 * 草稿签名（draftSignature）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const draftSignature = computed(() => JSON.stringify(form));
/**
 * 判断Editing（isEditing）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const isEditing = computed(() => Boolean(editingComponent.value));
/**
 * 检查Python绑定（hasPythonBinding）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const hasPythonBinding = computed(() => Boolean(form.rawSource.trim()));
/**
 * 检查是否允许保存（canSave）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const canSave = computed(() => !trialState.creating && trialState.passed && trialState.draftSignature === draftSignature.value);

/**
 * 侧位置（sidePosition）。
 * @param value 值。
 * @param fallback 回退值。
 * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : fallback。
 */
function sidePosition(value, fallback) {
  /**
   * Coordinate side position.
   * Return case: the numeric value or the fallback value.
   */
   const numeric = Number.parseInt(value, 10); return Number.isInteger(numeric) && numeric > 0 ? numeric : fallback; }
/**
 * 空端口（emptyPort）。
 * @param kind 类别。
 * @param index 索引。
 * 返回字段：name（名称）、varName（var名称）、type（类型）、defaultValue（默认值）、vectorLength（向量Length）、vectorElementNames（向量ElementNames）、unit（单位）、side（side）、sidePosition（side位置）。
 */
function emptyPort(kind, index) {
  /**
   * Coordinate empty port.
   * Return case: an object with name, varName, type, defaultValue, vectorLength, vectorElementNames, unit, side, sidePosition.
   */
   return { name: `${kind}${index + 1}`, varName: '', type: 'number', defaultValue: '0', vectorLength: '', vectorElementNames: [], unit: '', side: kind === '输入' ? 'left' : 'right', sidePosition: index + 1 }; }
/**
 * 空参数（emptyParameter）。
 * @param index 索引。
 * 返回字段：name（名称）、key（键）、type（类型）、defaultValue（默认值）、vectorLength（向量Length）、unit（单位）。
 */
function emptyParameter(index) {
  /**
   * Coordinate empty parameter.
   * Return case: an object with name, key, type, defaultValue, vectorLength, unit.
   */
   return { name: `参数${index + 1}`, key: '', type: 'number', defaultValue: '0', vectorLength: '', unit: '' }; }
/**
 * 重置Trial（resetTrial）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function resetTrial() { Object.assign(trialState, { passed: false, creating: false, draftSignature: '', message: '', error: '', outputs: null }); }
/**
 * 重置表单（resetForm）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function resetForm() {
  /**
   * Reset form.
   * Delegates to resetTrial.
   */
   Object.assign(form, { displayName: '', category: '', customCategory: '', description: '', iconMode: 'preset', icon: '', iconImage: '', iconFileName: '', iconColor: '#1877d3', fileName: '', rawSource: '', entryFunction: 'process', inputs: [], outputs: [], parameters: [] }); resetTrial(); }
/**
 * looks同形向量（looksLikeVector）。
 * @param type 类型。
 * 返回路径：/list|array|vector|tuple|sequence|\[\]/i.test(String(type ?? ''))。
 */
function looksLikeVector(type) {
  /**
   * Coordinate looks like vector.
   * Return case: /list|array|vector|tuple|sequence|\[\]/i.test(String(type ?? '')).
   */
   return /list|array|vector|tuple|sequence|\[\]/i.test(String(type ?? '')); }

/**
 * 源值（sourceValue）。
 * @param value 值。
 * @param type 类型。
 * 返回路径：parsed.map(Number)。
 * 返回路径：numeric。
 * 分支条件：type === 'number[]'；满足时进入对应处理路径。
 * 分支条件：!Array.isArray(parsed) || parsed.some((item) => !Number.isFinite(Number(item)))；满足时进入对应处理路径。
 * 后续分支条件：!Number.isFinite(numeric)；按函数中的先后顺序参与处理。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
function sourceValue(value, type) {
  /**
   * Coordinate source value.
   * Return case: the mapped collection.
   * Return case: the numeric value.
   * Delegates to parsed.some, parsed.map.
   * Throws new Error('数组必须由数值组成').
   * Throws new Error(`数组试运行值无效：${error.message}`).
   */
  if (type === 'number[]') {
    try {
      const parsed = JSON.parse(String(value ?? '').trim());
      if (!Array.isArray(parsed) || parsed.some((item) => !Number.isFinite(Number(item)))) throw new Error('数组必须由数值组成');
      return parsed.map(Number);
    } catch (error) { throw new Error(`数组试运行值无效：${error.message}`); }
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error('数值试运行值必须是有限数字');
  return numeric;
}

/**
 * fill从解析后的接口（fillFromParsedInterface）。
 * @param parsed 解析后的。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!form.displayName.trim()；满足时进入对应处理路径。
 * 成员写入：form.fileName、form.rawSource、form.entryFunction、form.displayName、form.inputs、form.parameters、form.outputs、sourcePreviewOpen.value；调用时需考虑这些状态变更。
 */
function fillFromParsedInterface(parsed) {
  /**
   * Coordinate fill from parsed interface.
   * Updates member state: form.fileName, form.rawSource, form.entryFunction.
   * Updates member state: form.displayName, form.inputs, form.parameters.
   * Updates member state: form.outputs, sourcePreviewOpen.value.
   * Delegates to form.displayName.trim, parsedInputs.filter.
   */
  form.fileName = parsed.fileName;
  form.rawSource = parsed.rawSource;
  form.entryFunction = parsed.entryFunction || 'process';
  if (!form.displayName.trim()) form.displayName = parsed.description || parsed.moduleName || '';
  const parsedInputs = parsed.inputs ?? [];
  /**
   * 转换为草稿（asDraft）。
   * @param item 项。
   * @param side 侧。
   * @param index 索引。
   * 返回字段：name（名称）、varName（var名称）、type（类型）、defaultValue（默认值）、vectorLength（向量Length）、vectorElementNames（向量ElementNames）、unit（单位）、side（side）、sidePosition（side位置）。
   */
  const asDraft = (item, side, index) => ({ name: item.displayName || item.name, varName: item.name, type: looksLikeVector(item.type) ? 'number[]' : 'number', defaultValue: item.default ?? (looksLikeVector(item.type) ? '[]' : '0'), vectorLength: item.vectorLength || '', vectorElementNames: Array.isArray(item.vectorElementNames) ? [...item.vectorElementNames] : [], unit: '', side: item.side === 'right' ? 'right' : (item.side === 'left' ? 'left' : side), sidePosition: sidePosition(item.sidePosition, index + 1) });
  form.inputs = parsedInputs.filter((item) => item.parameter !== true).map((item, index) => asDraft(item, 'left', index));
  form.parameters = parsedInputs.filter((item) => item.parameter === true).map((item, index) => ({ ...asDraft(item, 'left', index), key: item.name }));
  form.outputs = (parsed.outputs ?? []).map((item, index) => ({ name: item.displayName || item.name || `输出${index + 1}`, varName: item.name, type: looksLikeVector(item.type) ? 'number[]' : 'number', defaultValue: '', vectorLength: item.vectorLength || '', vectorElementNames: Array.isArray(item.vectorElementNames) ? [...item.vectorElementNames] : [], unit: '', side: item.side === 'left' ? 'left' : 'right', sidePosition: sidePosition(item.sidePosition, index + 1) }));
  sourcePreviewOpen.value = true;
}

/**
 * 可编辑默认（editableDefault）。
 * @param item 项。
 * @param fallback 回退值；省略时使用 '0'。
 * 返回路径：JSON.stringify(value)。
 * 返回路径：value == null || value === '' ? fallback : String(value)。
 * 分支条件：Array.isArray(value)；满足时进入对应处理路径。
 */
function editableDefault(item, fallback = '0') {
  /**
   * Coordinate editable default.
   * Return case: serialized JSON text.
   * Return case: the fallback value or the result of String.
   * Early exit when Array.isArray(value): serialized JSON text.
   */
  const value = item?.defaultValue ?? item?.parsedValue ?? item?.default;
  if (Array.isArray(value)) return JSON.stringify(value);
  return value == null || value === '' ? fallback : String(value);
}

/**
 * fill从已编制组件（fillFromAuthoredComponent）。
 * @param component 组件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：editingComponent.value、sourcePreviewOpen.value；调用时需考虑这些状态变更。
 */
function fillFromAuthoredComponent(component) {
  /**
   * Coordinate fill from authored component.
   * Updates member state: editingComponent.value, sourcePreviewOpen.value.
   * Delegates to existingCategories.includes, resetTrial.
   */
  editingComponent.value = JSON.parse(JSON.stringify(component));
  const categoryLabel = String(component.categoryLabel ?? '').trim();
  const category = !categoryLabel || categoryLabel === '我的组件'
    ? ''
    : (existingCategories.includes(categoryLabel) ? categoryLabel : '__custom__');
  Object.assign(form, {
    displayName: component.name ?? '',
    category,
    customCategory: category === '__custom__' ? categoryLabel : '',
    description: component.description ?? '',
    iconMode: component.iconImage ? 'upload' : (component.iconColor ? 'custom' : 'preset'),
    icon: component.icon ?? '',
    iconImage: component.iconImage ?? '',
    iconFileName: component.iconImage ? '当前已上传图标' : '',
    iconColor: component.iconColor || '#1877d3',
    fileName: component.fileName ?? '',
    rawSource: component.rawSource ?? '',
    entryFunction: component.entryFunction || 'process',
    inputs: (component.inputs ?? []).map((item, index) => ({ ...item, side: item.side === 'right' ? 'right' : 'left', sidePosition: sidePosition(item.sidePosition, index + 1), defaultValue: editableDefault(item, item.type === 'number[]' ? '[]' : '0'), vectorLength: item.vectorLength ?? '', vectorElementNames: Array.isArray(item.vectorElementNames) ? [...item.vectorElementNames] : [] })),
    outputs: (component.outputs ?? []).map((item, index) => ({ ...item, side: item.side === 'left' ? 'left' : 'right', sidePosition: sidePosition(item.sidePosition, index + 1), defaultValue: '', vectorLength: item.vectorLength ?? '', vectorElementNames: Array.isArray(item.vectorElementNames) ? [...item.vectorElementNames] : [] })),
    parameters: (component.parameters ?? []).map((item) => ({ ...item, defaultValue: editableDefault(item, item.type === 'number[]' ? '[]' : '0'), vectorLength: item.vectorLength ?? '' }))
  });
  sourcePreviewOpen.value = true;
  resetTrial();
}

/**
 * 处理文件Change（handleFileChange）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!file；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 成员写入：trialState.error、event.target.value；调用时需考虑这些状态变更。
 */
async function handleFileChange(event) {
  /**
   * Handle file change.
   * Return case: undefined.
   * Early exit when !file: undefined.
   * Updates member state: trialState.error, event.target.value.
   * Delegates to fillFromParsedInterface, parsePythonBindingSource, file.text.
   * Delegates to resetTrial.
   */
  const file = event.target.files?.[0];
  if (!file) return;
  try { fillFromParsedInterface(parsePythonBindingSource({ fileName: file.name, source: await file.text() })); resetTrial(); }
  catch (error) { trialState.error = error?.message ?? '解析 Python 文件失败'; }
  finally { event.target.value = ''; }
}
/**
 * 选择Preset图标（selectPresetIcon）。
 * @param icon 图标。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：form.iconMode、form.icon、form.iconImage、form.iconFileName；调用时需考虑这些状态变更。
 */
function selectPresetIcon(icon) {
  /**
   * Select preset icon.
   * Updates member state: form.iconMode, form.icon, form.iconImage.
   * Updates member state: form.iconFileName.
   */
  form.iconMode = 'preset';
  form.icon = icon;
  form.iconImage = '';
  form.iconFileName = '';
}
/**
 * 处理图标模式Change（handleIconModeChange）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：form.icon、form.iconImage、form.iconFileName；调用时需考虑这些状态变更。
 */
function handleIconModeChange() {
  /**
   * Handle icon mode change.
   * Updates member state: form.icon, form.iconImage, form.iconFileName.
   */
  form.icon = '';
  form.iconImage = '';
  form.iconFileName = '';
}
/**
 * 处理图标文件Change（handleIconFileChange）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!file；满足时进入对应处理路径。
 * 分支条件：!/^image\/(png|jpeg|svg\+xml)$/.test(file.type)；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 后续分支条件：file.size > 300 * 1024；按函数中的先后顺序参与处理。
 * 成员写入：form.iconImage、form.iconFileName、form.iconMode、form.icon、trialState.error、event.target.value；调用时需考虑这些状态变更。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
async function handleIconFileChange(event) {
  /**
   * Handle icon file change.
   * Return case: undefined.
   * Early exit when !file: undefined.
   * Updates member state: form.iconImage, form.iconFileName, form.iconMode.
   * Updates member state: form.icon, trialState.error, event.target.value.
   * Throws new Error('图标仅支持 PNG、JPG 或 SVG 格式').
   * Throws new Error('图标文件不能超过 300 KB').
   */
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (!/^image\/(png|jpeg|svg\+xml)$/.test(file.type)) throw new Error('图标仅支持 PNG、JPG 或 SVG 格式');
    if (file.size > 300 * 1024) throw new Error('图标文件不能超过 300 KB');
    form.iconImage = await new Promise((resolve, reject) => {
      /**
       * Callback within handleIconFileChange for the enclosing operation.
       * @param resolve Resolve supplied by the caller.
       * @param reject Reject supplied by the caller.
       * Updates member state: reader.onload, reader.onerror.
       * Delegates to reader.readAsDataURL.
       */
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('读取图标文件失败'));
      reader.readAsDataURL(file);
    });
    form.iconFileName = file.name;
    form.iconMode = 'upload';
    form.icon = '';
  } catch (error) { trialState.error = error?.message ?? '上传图标失败'; }
  finally { event.target.value = ''; }
}
/**
 * 添加输入（addInput）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function addInput() {
  /**
   * Add input.
   * Updates member state: form.inputs.
   * Delegates to form.inputs.push, emptyPort.
   */
   form.inputs.push(emptyPort('输入', form.inputs.length)); }
/**
 * 添加输出（addOutput）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function addOutput() {
  /**
   * Add output.
   * Updates member state: form.outputs.
   * Delegates to form.outputs.push, emptyPort.
   */
   form.outputs.push(emptyPort('输出', form.outputs.length)); }
/**
 * 添加参数（addParameter）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function addParameter() {
  /**
   * Add parameter.
   * Updates member state: form.parameters.
   * Delegates to form.parameters.push, emptyParameter.
   */
   form.parameters.push(emptyParameter(form.parameters.length)); }
/**
 * 移除行（removeRow）。
 * @param rows 行集合。
 * @param index 索引。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function removeRow(rows, index) {
  /**
   * Remove row.
   * Updates member state: rows.
   * Delegates to rows.splice.
   */
   rows.splice(index, 1); }

/**
 * 向量元素数量（vectorElementCount）。
 * @param item 项。
 * 返回路径：item?.type === 'number[]' && Number.isInteger(length) && length > 0 ? length : 0。
 */
function vectorElementCount(item) {
  /**
   * Coordinate vector element count.
   * Return case: the length value or 0.
   */
  const length = Number(item?.vectorLength);
  return item?.type === 'number[]' && Number.isInteger(length) && length > 0 ? length : 0;
}

/**
 * 判断PythonIdentifier（isPythonIdentifier）。
 * @param value 值。
 * 返回路径：/^[A-Za-z_]\w*$/.test(value)。
 */
function isPythonIdentifier(value) {
  /**
   * Determine python identifier.
   * Return case: /^[A-Za-z_]\w*$/.test(value).
   */
  return /^[A-Za-z_]\w*$/.test(value);
}

/**
 * 校验行集合（validateRows）。
 * @param rows 行集合。
 * @param role 角色。
 * @param keyName 键名称。
 * 返回路径：rows.map((item, index) => { const name = String(item.name ?? '').trim(); const key = String(item[keyName] ?? '').trim() 。
 */
function validateRows(rows, role, keyName) {
  /**
   * Validate rows.
   * Return case: the mapped collection.
   * Delegates to rows.map.
   */
  const names = new Set();
  return rows.map((item, index) => {
    /**
     * Callback for rows.map within validateRows.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns an object with name, keyName, type; spread fields preserve the supplied base record.
     * Updates member state: names.
     * Delegates to isPythonIdentifier, names.has, names.add.
     * Throws new Error(`${role} ${index + 1} 的名称不能为空`).
     * Throws new Error(`${role} ${name} 的 Python 变量名只能使用字母、数字和下划线，且不能以数字开头`).
     */
    const name = String(item.name ?? '').trim();
    const key = String(item[keyName] ?? '').trim() || name;
    if (!name || !key) throw new Error(`${role} ${index + 1} 的名称不能为空`);
    if (!isPythonIdentifier(key)) throw new Error(`${role} ${name} 的 Python 变量名只能使用字母、数字和下划线，且不能以数字开头`);
    if (names.has(key)) throw new Error(`${role}名称不能重复：${key}`);
    names.add(key);
    const type = item.type === 'number[]' ? 'number[]' : 'number';
    const vectorLength = item.vectorLength === '' || item.vectorLength == null ? undefined : Number(item.vectorLength);
    if (type === 'number[]' && vectorLength !== undefined && (!Number.isInteger(vectorLength) || vectorLength < 1)) throw new Error(`${role} ${name} 的数组长度必须为正整数`);
    if (type === 'number[]' && vectorLength === undefined) throw new Error(`${role} ${name} 需要设置向量长度，以便命名每个元素`);
    const vectorElementNames = type === 'number[]' && vectorLength
      ? Array.from({ length: vectorLength }, (_, vectorIndex) => String(item.vectorElementNames?.[vectorIndex] ?? '').trim())
      : [];
    if (type === 'number[]' && vectorLength && vectorElementNames.some((elementName) => !elementName)) throw new Error(`${role} ${name} 的每个向量元素都需要命名`);
    const value = role === '输出' ? undefined : sourceValue(item.defaultValue, type);
    if (type === 'number[]' && vectorLength && value && value.length !== vectorLength) throw new Error(`${role} ${name} 的数组长度应为 ${vectorLength}`);
    const side = role === '输出' ? (item.side === 'left' ? 'left' : 'right') : (role === '输入' ? (item.side === 'right' ? 'right' : 'left') : undefined);
    const portSidePosition = side ? sidePosition(item.sidePosition, index + 1) : undefined;
    return { ...item, name, [keyName]: key, type, ...(side ? { side, sidePosition: portSidePosition } : {}), ...(type === 'number[]' && vectorLength ? { vectorLength, vectorElementNames } : {}), ...(role === '输出' ? {} : { parsedValue: value }) };
  });
}

/**
 * 校验草稿（validateDraft）。
 * 返回字段：parsed（parsed）、inputs（输入集合）、outputs（输出集合）、parameters（参数）。
 * 分支条件：!form.displayName.trim()；满足时进入对应处理路径。
 * 分支条件：form.iconMode === 'upload' ? !form.iconImage : !form.icon.trim()；满足时进入对应处理路径。
 * 后续分支条件：Boolean(form.fileName) !== Boolean(form.rawSource.trim())；按函数中的先后顺序参与处理。
 * 后续分支条件：form.category === '__custom__' && !form.customCategory.trim()；按函数中的先后顺序参与处理。
 * 后续分支条件：duplicateParameter；按函数中的先后顺序参与处理。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
function validateDraft() {
  /**
   * Validate draft.
   * Return case: an object with parsed, inputs, outputs, parameters.
   * Delegates to form.displayName.trim, form.icon.trim, form.rawSource.trim.
   * Delegates to form.customCategory.trim, parsePythonBindingSource, validateRows.
   * Delegates to inputs.map, parameters.find.
   * Throws new Error('请填写仿真组件名称').
   * Throws new Error('请选择、设计或上传组件图标').
   */
  if (!form.displayName.trim()) throw new Error('请填写仿真组件名称');
  if (form.iconMode === 'upload' ? !form.iconImage : !form.icon.trim()) throw new Error('请选择、设计或上传组件图标');
  if (Boolean(form.fileName) !== Boolean(form.rawSource.trim())) throw new Error('Python 组件文件信息不完整，请重新选择文件');
  if (form.category === '__custom__' && !form.customCategory.trim()) throw new Error('请填写二级菜单名称');
  const parsed = hasPythonBinding.value
    ? parsePythonBindingSource({ fileName: form.fileName, source: form.rawSource })
    : null;
  const inputs = validateRows(form.inputs, '输入', 'varName');
  const outputs = validateRows(form.outputs, '输出', 'varName');
  const parameters = validateRows(form.parameters, '参数', 'key');
  const inputNames = new Set(inputs.map((item) => item.varName));
  const duplicateParameter = parameters.find((item) => inputNames.has(item.key));
  if (duplicateParameter) throw new Error(`参数 ${duplicateParameter.name} 与输入变量重名：${duplicateParameter.key}`);
  return { parsed, inputs, outputs, parameters };
}

/**
 * 运行Trial（runTrial）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：parsed；满足时进入对应处理路径。
 * 成员写入：trialState.passed、trialState.draftSignature、trialState.outputs、trialState.message、trialState.error；调用时需考虑这些状态变更。
 */
function runTrial() {
  /**
   * Coordinate run trial.
   * Updates member state: trialState.passed, trialState.draftSignature, trialState.outputs.
   * Updates member state: trialState.message, trialState.error.
   * Delegates to resetTrial, validateDraft, inputs.map.
   * Delegates to parameters.map, executePythonBindingSync, outputs.map.
   */
  resetTrial();
  try {
    const { parsed, inputs, outputs, parameters } = validateDraft();
    let result = null;
    if (parsed) {
      const inputsForTrial = Object.fromEntries(inputs.map((item) => [item.varName, item.parsedValue]));
      const parametersForTrial = Object.fromEntries(parameters.map((item) => [item.key, item.parsedValue]));
      result = executePythonBindingSync({ adapterMode: 'mock', payload: { moduleName: parsed.moduleName, entryFunction: parsed.entryFunction, source: form.rawSource, inputs: { ...inputsForTrial, ...parametersForTrial }, outputNames: outputs.map((item) => item.varName), middleVarNames: [] } });
    }
    trialState.passed = true;
    trialState.draftSignature = draftSignature.value;
    trialState.outputs = result?.outputs ?? null;
    trialState.message = parsed
      ? `已完成 ${inputs.length} 个输入、${outputs.length} 个输出和 ${parameters.length} 个参数的本地试运行。`
      : `已校验 ${inputs.length} 个输入、${outputs.length} 个输出和 ${parameters.length} 个参数；组件暂不绑定 Python。`;
  } catch (error) { trialState.error = error?.message ?? '组件校验失败'; }
}

/**
 * 保存组件（saveComponent）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!canSave.value；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 成员写入：trialState.creating、trialState.error；调用时需考虑这些状态变更。
 */
async function saveComponent() {
  /**
   * Save component.
   * Return case: undefined.
   * Early exit when !canSave.value: undefined.
   * Updates member state: trialState.creating, trialState.error.
   * Delegates to validateDraft, Date.now, inputs.map.
   * Delegates to outputs.map, parameters.map, updateBackendSimulationComponent.
   * Delegates to registerBackendSimulationComponent, registerAuthoredComponent, closeComponentAuthoringDialog.
   */
  if (!canSave.value) return;
  try {
    trialState.creating = true;
    trialState.error = '';
    const { inputs, outputs, parameters } = validateDraft();
    const original = editingComponent.value;
    const updatesRegisteredBackend = original?.executionMode === 'backend' && Boolean(original.moduleId);
    const componentType = original?.type || `custom_component_${Date.now().toString(36)}`;
    const moduleId = original?.moduleId || componentType;
    const backendPayload = {
      moduleId,
      source: form.rawSource,
      entryFunction: form.entryFunction,
      inputs: inputs.map(({ varName, type, vectorLength }) => ({ varName, type, ...(vectorLength ? { vectorLength } : {}) })),
      outputs: outputs.map(({ varName, type, vectorLength }) => ({ varName, type, ...(vectorLength ? { vectorLength } : {}) })),
      parameters: parameters.map(({ key, type, vectorLength, parsedValue }) => ({ key, type, default: parsedValue, ...(vectorLength ? { vectorLength } : {}) }))
    };
    const backendComponent = hasPythonBinding.value
      ? (updatesRegisteredBackend
          ? await updateBackendSimulationComponent(moduleId, backendPayload)
          : await registerBackendSimulationComponent(backendPayload))
      : { moduleId };
    registerAuthoredComponent({ id: original?.id, type: componentType, moduleId: backendComponent.moduleId, executionMode: hasPythonBinding.value ? 'backend' : 'mock', name: form.displayName, categoryLabel: selectedCategory.value, description: form.description, icon: form.icon, iconImage: form.iconImage, iconColor: form.iconMode === 'custom' ? form.iconColor : '', fileName: hasPythonBinding.value ? (form.fileName || `${backendComponent.moduleId}.py`) : '', rawSource: form.rawSource, entryFunction: form.entryFunction, inputs, outputs, parameters });
    closeComponentAuthoringDialog();
  } catch (error) {
    trialState.error = error?.message ?? (isEditing.value ? '修改仿真组件失败' : '创建仿真组件失败');
  } finally {
    trialState.creating = false;
  }
}
/**
 * 处理打开事件（handleOpenEvent）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：component；满足时进入对应处理路径。
 * 分支条件：parsed；满足时进入对应处理路径。
 * 成员写入：editingComponent.value；调用时需考虑这些状态变更。
 */
function handleOpenEvent(event) {
  /**
   * Handle open event.
   * Updates member state: editingComponent.value.
   * Delegates to resetForm, fillFromAuthoredComponent, fillFromParsedInterface.
   * Delegates to openComponentAuthoringDialog.
   */
  resetForm();
  editingComponent.value = null;
  const component = event.detail?.component;
  const parsed = event.detail?.parsedInterface;
  if (component) fillFromAuthoredComponent(component);
  else if (parsed) fillFromParsedInterface(parsed);
  openComponentAuthoringDialog({ parsedInterface: parsed ?? null, editingComponent: component ?? null });
}
watch(draftSignature, (next, previous) => { if (next !== previous && trialState.passed) resetTrial(); });
onMounted(() => window.addEventListener('gz:open-component-authoring', handleOpenEvent));
onBeforeUnmount(() => window.removeEventListener('gz:open-component-authoring', handleOpenEvent));
</script>

<template>
  <div v-if="dialogsState.componentAuthoring.open" class="overlay overlay--vue open" data-testid="component-authoring-dialog">
    <div class="modal authoring-modal component-authoring-modal" role="dialog" aria-modal="true" aria-labelledby="component-authoring-title">
      <div class="mhead"><div><div id="component-authoring-title" class="mtitle">{{ isEditing ? '修改仿真组件' : '新增仿真组件' }}</div><div class="authoring-modal__sub">Python 文件为可选项；未绑定时校验组件定义后即可保存。</div></div><button class="mclose" type="button" aria-label="关闭" @click="closeComponentAuthoringDialog">×</button></div>
      <div class="mbody authoring-modal__body component-authoring-modal__body">
        <section class="authoring-card authoring-form"><div class="authoring-card__eyebrow">基础信息</div><label class="authoring-form__row"><span>组件名称 <b>*</b></span><input v-model="form.displayName" data-authoring-component-name type="text" placeholder="例如：温度传感器"></label><label class="authoring-form__row"><span>所属二级菜单</span><select v-model="form.category"><option value="">不分类（我的组件）</option><option v-for="category in existingCategories" :key="category" :value="category">{{ category }}</option><option value="__custom__">新建二级菜单…</option></select></label><label v-if="form.category === '__custom__'" class="authoring-form__row"><span>菜单名称</span><input v-model="form.customCategory" type="text" placeholder="例如：传感器模型"></label><label class="authoring-form__row"><span>组件说明</span><textarea v-model="form.description" rows="2" placeholder="选填"></textarea></label><div class="authoring-form__row component-icon-row"><span>组件图标 <b>*</b></span><div class="component-icon-editor"><div class="component-icon-mode"><label><input v-model="form.iconMode" type="radio" value="preset" @change="handleIconModeChange"> 预设图标</label><label><input v-model="form.iconMode" type="radio" value="custom" @change="handleIconModeChange"> 自定义文字</label><label><input v-model="form.iconMode" type="radio" value="upload" @change="handleIconModeChange"> 上传图片</label></div><div v-if="form.iconMode === 'preset'" class="component-icon-picker"><button v-for="icon in iconChoices" :key="icon" type="button" :class="{ active: form.icon === icon }" @click="selectPresetIcon(icon)">{{ icon }}</button></div><div v-else-if="form.iconMode === 'custom'" class="component-custom-icon-fields"><input v-model="form.icon" maxlength="2" type="text" placeholder="输入 1–2 个文字"><label title="图标背景色"><input v-model="form.iconColor" type="color"></label><span class="component-custom-icon-preview" :style="{ backgroundColor: form.iconColor }">{{ form.icon || '图' }}</span></div><div v-else class="component-upload-icon"><button class="btn-ok btn-ok-b" type="button" @click="iconFileInput?.click()">上传图标</button><span>{{ form.iconFileName || '支持 PNG、JPG、SVG，不超过 300 KB' }}</span><img v-if="form.iconImage" :src="form.iconImage" alt="上传图标预览"><input ref="iconFileInput" class="component-file-input" type="file" accept="image/png,image/jpeg,image/svg+xml" @change="handleIconFileChange"></div></div></div></section>
        <section class="authoring-card component-source-card"><div class="authoring-card__eyebrow">Python 组件文件 <span class="component-definition-muted">选填</span></div><div class="component-file-row"><button class="btn-ok btn-ok-b" type="button" @click="fileInput?.click()">选择 .py 文件</button><span>{{ form.fileName || '暂不绑定 Python' }}</span></div><input ref="fileInput" class="component-file-input" type="file" accept=".py" @change="handleFileChange"><div v-if="form.rawSource" class="component-source-preview"><button type="button" class="component-source-preview__toggle" @click="sourcePreviewOpen = !sourcePreviewOpen"><span>已上传文件内容（{{ form.fileName }}）</span><span>{{ sourcePreviewOpen ? '收起' : '展开' }}</span></button><pre v-if="sourcePreviewOpen"><code>{{ form.rawSource }}</code></pre></div><p v-else class="component-source-card__hint">可以直接创建未绑定组件；选择 Python 文件后会自动识别函数接口并在创建前试运行。</p></section>
        <section class="authoring-card"><div class="authoring-card__head"><div><div class="authoring-card__eyebrow">输入</div><p class="component-definition-help">填写传入 Python 函数的变量；可将每个输入端口放在画布左侧或右侧，并指定该侧的端口序号。“试运行值”只用于本地校验。</p></div><button type="button" class="authoring-add" @click="addInput">+ 新增输入</button></div><template v-if="form.inputs.length"><div class="component-definition-list component-definition-list--eight"><div class="component-definition-labels"><span>画布显示名</span><span>Python 变量名</span><span>数据类型</span><span>数组固定长度</span><span>试运行值</span><span>画布位置</span><span>侧内序号</span><span></span></div><div v-for="(item, index) in form.inputs" :key="`input-${index}`" class="component-definition-row"><input v-model="item.name" placeholder="例如：温度"><input v-model="item.varName" placeholder="例如：temperature"><select v-model="item.type"><option value="number">数值</option><option value="number[]">数值数组</option></select><input v-if="item.type === 'number[]'" v-model="item.vectorLength" type="number" min="1" placeholder="必填"><span v-else class="component-definition-muted">仅数组填写</span><input v-model="item.defaultValue" :placeholder="item.type === 'number[]' ? '例如：[1,2,3]' : '例如：25'"><select v-model="item.side" :data-authoring-input-side="index"><option value="left">左侧</option><option value="right">右侧</option></select><input v-model="item.sidePosition" :data-authoring-input-side-position="index" type="number" min="1" step="1" placeholder="例如：3"><button type="button" class="authoring-remove" @click="removeRow(form.inputs, index)">删除</button></div></div><div v-for="(item, index) in form.inputs" :key="`input-vector-names-${index}`" v-show="vectorElementCount(item)" class="vector-element-names" :data-vector-element-names="`input-${index}`"><span>{{ item.name || `输入 ${index + 1}` }} 的元素名称</span><div class="vector-element-names__items"><label v-for="elementIndex in vectorElementCount(item)" :key="elementIndex"><span>元素 {{ elementIndex }}</span><input v-model="item.vectorElementNames[elementIndex - 1]" :data-vector-element-name="`input-${index}-${elementIndex - 1}`" :placeholder="`例如：通道 ${elementIndex}`"></label></div></div></template><div v-else class="authoring-empty">可不填写；无输入组件可作为信号源使用。</div></section>
        <section class="authoring-card"><div class="authoring-card__head"><div><div class="authoring-card__eyebrow">输出</div><p class="component-definition-help">填写 Python 函数返回结果中要输出到画布的变量；可将每个输出端口放在画布左侧或右侧，并指定该侧的端口序号。</p></div><button type="button" class="authoring-add" @click="addOutput">+ 新增输出</button></div><template v-if="form.outputs.length"><div class="component-definition-list component-definition-list--seven"><div class="component-definition-labels"><span>画布显示名</span><span>Python 返回变量名</span><span>数据类型</span><span>数组固定长度</span><span>画布位置</span><span>侧内序号</span><span></span></div><div v-for="(item, index) in form.outputs" :key="`output-${index}`" class="component-definition-row"><input v-model="item.name" placeholder="例如：处理后温度"><input v-model="item.varName" placeholder="例如：filtered_temperature"><select v-model="item.type"><option value="number">数值</option><option value="number[]">数值数组</option></select><input v-if="item.type === 'number[]'" v-model="item.vectorLength" type="number" min="1" placeholder="必填"><span v-else class="component-definition-muted">仅数组填写</span><select v-model="item.side" :data-authoring-output-side="index"><option value="left">左侧</option><option value="right">右侧</option></select><input v-model="item.sidePosition" :data-authoring-output-side-position="index" type="number" min="1" step="1" placeholder="例如：3"><button type="button" class="authoring-remove" @click="removeRow(form.outputs, index)">删除</button></div></div><div v-for="(item, index) in form.outputs" :key="`output-vector-names-${index}`" v-show="vectorElementCount(item)" class="vector-element-names" :data-vector-element-names="`output-${index}`"><span>{{ item.name || `输出 ${index + 1}` }} 的元素名称</span><div class="vector-element-names__items"><label v-for="elementIndex in vectorElementCount(item)" :key="elementIndex"><span>元素 {{ elementIndex }}</span><input v-model="item.vectorElementNames[elementIndex - 1]" :data-vector-element-name="`output-${index}-${elementIndex - 1}`" :placeholder="`例如：通道 ${elementIndex}`"></label></div></div></template><div v-else class="authoring-empty">可不填写；无输出组件可作为监测或终端组件使用。</div></section>
        <section class="authoring-card"><div class="authoring-card__head"><div><div class="authoring-card__eyebrow">模型参数</div><p class="component-definition-help">组件自身的可配置值，不从连线传入。创建后可在组件属性中修改默认值。</p></div><button type="button" class="authoring-add" @click="addParameter">+ 新增参数</button></div><div v-if="form.parameters.length" class="component-definition-list component-definition-list--six"><div class="component-definition-labels"><span>属性显示名</span><span>Python 参数名</span><span>数据类型</span><span>数组固定长度</span><span>默认值</span><span></span></div><div v-for="(item, index) in form.parameters" :key="`parameter-${index}`" class="component-definition-row"><input v-model="item.name" placeholder="例如：增益"><input v-model="item.key" placeholder="例如：gain"><select v-model="item.type"><option value="number">数值</option><option value="number[]">数值数组</option></select><input v-if="item.type === 'number[]'" v-model="item.vectorLength" type="number" min="1" placeholder="选填"><span v-else class="component-definition-muted">仅数组填写</span><input v-model="item.defaultValue" :placeholder="item.type === 'number[]' ? '例如：[1,2,3]' : '例如：1.0'"><button type="button" class="authoring-remove" @click="removeRow(form.parameters, index)">删除</button></div></div><div v-else class="authoring-empty">暂无模型参数。</div></section>
        <div v-if="trialState.error" class="component-trial component-trial--error">{{ trialState.error }}</div><div v-else-if="trialState.passed" class="component-trial component-trial--success"><strong>{{ hasPythonBinding ? '校验并试运行通过' : '组件定义校验通过' }}</strong><span>{{ trialState.message }}</span><code v-if="trialState.outputs">{{ JSON.stringify(trialState.outputs) }}</code></div>
      </div>
      <div class="mfoot component-authoring-modal__foot"><button class="btn-cancel" type="button" @click="closeComponentAuthoringDialog">取消</button><button class="btn-ok btn-ok-b" type="button" data-test-authored-component @click="runTrial">{{ hasPythonBinding ? '校验并试运行' : '校验组件定义' }}</button><button class="component-create-button" :class="{ 'is-ready': canSave }" type="button" data-save-authored-component :disabled="!canSave" @click="saveComponent"><span class="component-create-button__icon">{{ canSave ? '✓' : (isEditing ? '✎' : '＋') }}</span><span>{{ canSave ? (isEditing ? '保存修改' : '创建仿真组件') : (isEditing ? (hasPythonBinding ? '试运行后保存' : '校验后保存') : (hasPythonBinding ? '试运行后创建' : '校验后创建')) }}</span></button></div>
    </div>
  </div>
</template>

<style scoped>
/* .component-authoring-modal：宽度=min(1040px,calc(100vw - 32px))。 */
.component-authoring-modal{width:min(1040px,calc(100vw - 32px));}
/* .component-authoring-modal__body：布局方式=grid；网格列分配=repeat(2,minmax(0,1fr))；元素间距=12px；内边距=16px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.component-authoring-modal__body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:12px;padding:16px;}
/* .component-authoring-modal__body>.authoring-card：外边距=0。 */
.component-authoring-modal__body>.authoring-card{margin:0}
/* .component-authoring-modal__body>.authoring-card:nth-child(n+3)：网格列范围=1/-1。 */
.component-authoring-modal__body>.authoring-card:nth-child(n+3){grid-column:1/-1}
/* .authoring-card__head,.component-file-row,.component-icon-picker,.component-trial：布局方式=flex；交叉轴对齐=center；元素间距=10px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.authoring-card__head,.component-file-row,.component-icon-picker,.component-trial{display:flex;align-items:center;gap:10px}
/* .authoring-card__head：主轴对齐=space-between；交叉轴对齐=flex-start。 */
.authoring-card__head{justify-content:space-between;align-items:flex-start}
/* .authoring-add,.authoring-remove：边框=0；圆角=6px；指针样式=pointer；字号=11px。 */
.authoring-add,.authoring-remove{border:0;border-radius:6px;cursor:pointer;font-size:11px}
/* .authoring-add：弹性空间分配=none；内边距=5px 8px；背景=#e9f5ff；文字颜色=#1770c4。 */
.authoring-add{flex:none;padding:5px 8px;background:#e9f5ff;color:#1770c4}
/* .authoring-remove：内边距=5px 7px；背景=#fff1f1；文字颜色=#c83b3b。 */
.authoring-remove{padding:5px 7px;background:#fff1f1;color:#c83b3b}
/* .component-file-row span：最小宽度=0；溢出处理=hidden；文本截断=ellipsis；空白与换行规则=nowrap。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
/* 文本满足溢出裁剪条件时显示省略号；截断效果依赖宽度、换行和 overflow 的共同约束。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.component-file-row span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--textm);font-size:12px}
/* .component-file-input：布局方式=none。 */
.component-file-input{display:none}
/* .component-source-card：最小高度=0。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
.component-source-card{min-height:0}
/* .component-source-card__hint,.component-definition-help：外边距=5px 0 0；文字颜色=var(--textm)；字号=11px；行高=1.55。 */
.component-source-card__hint,.component-definition-help{margin:5px 0 0;color:var(--textm);font-size:11px;line-height:1.55}
/* .component-source-preview：边框=1px solid #d9e6f3；圆角=7px；溢出处理=hidden；背景=#f7faff。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.component-source-preview{margin-top:10px;border:1px solid #d9e6f3;border-radius:7px;overflow:hidden;background:#f7faff}
/* .component-source-preview__toggle：布局方式=flex；宽度=100%；主轴对齐=space-between；边框=0。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.component-source-preview__toggle{display:flex;width:100%;justify-content:space-between;border:0;padding:8px 10px;background:#edf5fc;color:#24577f;cursor:pointer;font-size:11px;text-align:left}
/* .component-source-preview pre：最大高度=200px；溢出处理=auto；外边距=0；内边距=10px。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
.component-source-preview pre{max-height:200px;overflow:auto;margin:0;padding:10px;background:#172432;color:#e7f2ff;font:11px/1.5 Consolas,"Courier New",monospace;white-space:pre}
/* .component-icon-row：交叉轴对齐=flex-start。 */
.component-icon-row{align-items:flex-start}
/* .component-icon-editor：布局方式=flex；最小宽度=0；弹性空间分配=1；主轴方向=column。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.component-icon-editor{display:flex;min-width:0;flex:1;flex-direction:column;gap:7px}
/* .component-icon-mode：布局方式=flex；换行规则=wrap；元素间距=10px；文字颜色=var(--text2)。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.component-icon-mode{display:flex;flex-wrap:wrap;gap:10px;color:var(--text2);font-size:11px}
/* .component-icon-mode label：布局方式=flex；交叉轴对齐=center；元素间距=3px；指针样式=pointer。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.component-icon-mode label{display:flex;align-items:center;gap:3px;cursor:pointer}
/* .component-icon-picker：换行规则=wrap。 */
.component-icon-picker{flex-wrap:wrap}
/* .component-icon-picker button：宽度=30px；高度=30px；边框=1px solid var(--border)；圆角=7px。 */
.component-icon-picker button{width:30px;height:30px;border:1px solid var(--border);border-radius:7px;background:#fff;color:var(--text2);cursor:pointer}
/* .component-icon-picker button.active：背景=#e9f5ff；文字颜色=var(--blue)；阴影=0 0 0 2px rgba(54,143,234,.12)。 */
.component-icon-picker button.active{border-color:var(--blue);background:#e9f5ff;color:var(--blue);box-shadow:0 0 0 2px rgba(54,143,234,.12)}
/* .component-custom-icon-fields,.component-upload-icon：布局方式=flex；交叉轴对齐=center；元素间距=8px；最小宽度=0。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.component-custom-icon-fields,.component-upload-icon{display:flex;align-items:center;gap:8px;min-width:0}
/* .component-custom-icon-fields>input：宽度=128px；高度=30px；内边距=4px 7px；边框=1px solid var(--border)。 */
.component-custom-icon-fields>input{width:128px;height:30px;padding:4px 7px;border:1px solid var(--border);border-radius:6px;font-size:11px}
/* .component-custom-icon-fields input[type="color"]：宽度=32px；高度=30px；内边距=2px；边框=1px solid var(--border)。 */
.component-custom-icon-fields input[type="color"]{width:32px;height:30px;padding:2px;border:1px solid var(--border);border-radius:6px;cursor:pointer}
/* .component-custom-icon-preview：布局方式=inline-flex；交叉轴对齐=center；主轴对齐=center；宽度=30px。 */
.component-custom-icon-preview{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:7px;color:#fff;font-size:11px;font-weight:700}
/* .component-upload-icon span：最小宽度=0；溢出处理=hidden；文字颜色=var(--textm)；字号=11px。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
/* 文本满足溢出裁剪条件时显示省略号；截断效果依赖宽度、换行和 overflow 的共同约束。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.component-upload-icon span{min-width:0;overflow:hidden;color:var(--textm);font-size:11px;text-overflow:ellipsis;white-space:nowrap}
/* .component-upload-icon img：宽度=30px；高度=30px；弹性空间分配=none；边框=1px solid var(--border)。 */
.component-upload-icon img{width:30px;height:30px;flex:none;border:1px solid var(--border);border-radius:7px;object-fit:contain;background:#fff}
/* .component-definition-list：布局方式=flex；主轴方向=column；元素间距=7px。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
.component-definition-list{display:flex;flex-direction:column;gap:7px;margin-top:9px}
/* .component-definition-labels,.component-definition-row：布局方式=grid；元素间距=7px；交叉轴对齐=center。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.component-definition-labels,.component-definition-row{display:grid;gap:7px;align-items:center}
/* .component-definition-list--six .component-definition-labels,.component-definition-list--six .component-definition-row：网格列分配=1.05fr 1fr 88px 88px minmax(120px,.85fr) 54px。 */
.component-definition-list--six .component-definition-labels,.component-definition-list--six .component-definition-row{grid-template-columns:1.05fr 1fr 88px 88px minmax(120px,.85fr) 54px}
/* .component-definition-list--five .component-definition-labels,.component-definition-list--five .component-definition-row：网格列分配=1.05fr 1fr 120px minmax(100px,.85fr) 54px。 */
.component-definition-list--five .component-definition-labels,.component-definition-list--five .component-definition-row{grid-template-columns:1.05fr 1fr 120px minmax(100px,.85fr) 54px}
/* .component-definition-list--seven .component-definition-labels,.component-definition-list--seven .component-definition-row：网格列分配=1.05fr 1fr 88px 88px minmax(105px,.8fr) 72px 54px。 */
.component-definition-list--seven .component-definition-labels,.component-definition-list--seven .component-definition-row{grid-template-columns:1.05fr 1fr 88px 88px minmax(105px,.8fr) 72px 54px}
/* .component-definition-list--eight .component-definition-labels,.component-definition-list--eight .component-definition-row：网格列分配=1.05fr 1fr 78px 78px minmax(95px,.75fr) 70px 66px 54px。 */
.component-definition-list--eight .component-definition-labels,.component-definition-list--eight .component-definition-row{grid-template-columns:1.05fr 1fr 78px 78px minmax(95px,.75fr) 70px 66px 54px}
/* .component-definition-labels span：内边距=0 2px；文字颜色=var(--textm)；字号=10px；行高=1.3。 */
.component-definition-labels span{padding:0 2px;color:var(--textm);font-size:10px;line-height:1.3}
/* .component-definition-row input,.component-definition-row select：最小宽度=0；高度=30px；内边距=4px 7px；边框=1px solid var(--border)。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.component-definition-row input,.component-definition-row select{min-width:0;height:30px;padding:4px 7px;border:1px solid var(--border);border-radius:6px;background:#fff;color:var(--text);font-size:11px}
/* .component-definition-muted：内边距=0 6px；文字颜色=#9aa8b6；字号=10px；空白与换行规则=nowrap。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.component-definition-muted{padding:0 6px;color:#9aa8b6;font-size:10px;white-space:nowrap}
/* .vector-element-names：布局方式=flex；交叉轴对齐=flex-start；元素间距=10px；内边距=8px 10px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.vector-element-names{display:flex;align-items:flex-start;gap:10px;margin-top:8px;padding:8px 10px;border:1px solid #d9e6f3;border-radius:7px;background:#f7faff;color:#48607e;font-size:11px}
/* .vector-element-names>span：空白与换行规则=nowrap；字重=650。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.vector-element-names>span{padding-top:6px;white-space:nowrap;font-weight:650}
/* .vector-element-names__items：布局方式=grid；弹性空间分配=1；网格列分配=repeat(auto-fit,minmax(130px,1fr))；元素间距=7px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.vector-element-names__items{display:grid;flex:1;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px}
/* .vector-element-names__items label：布局方式=flex；交叉轴对齐=center；元素间距=5px；最小宽度=0。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.vector-element-names__items label{display:flex;align-items:center;gap:5px;min-width:0;color:var(--textm);font-size:10px}
/* .vector-element-names__items input：最小宽度=0；弹性空间分配=1；高度=30px；内边距=4px 7px。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.vector-element-names__items input{min-width:0;flex:1;height:30px;padding:4px 7px;border:1px solid var(--border);border-radius:6px;background:#fff;color:var(--text);font-size:11px}
/* .component-trial：网格列范围=1/-1；交叉轴对齐=flex-start；主轴方向=column；内边距=10px 12px。 */
.component-trial{grid-column:1/-1;align-items:flex-start;flex-direction:column;padding:10px 12px;border:1px solid;border-radius:8px;font-size:12px}
/* .component-trial--success：背景=#f0fbf3；文字颜色=#176b32。 */
.component-trial--success{border-color:#9ed8b0;background:#f0fbf3;color:#176b32}
/* .component-trial--error：背景=#fff4f4；文字颜色=#b42318。 */
.component-trial--error{border-color:#f0b3b3;background:#fff4f4;color:#b42318}
/* .component-trial code：布局方式=block；最大宽度=100%；溢出处理=auto；文字颜色=inherit。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
.component-trial code{display:block;max-width:100%;overflow:auto;color:inherit;white-space:pre-wrap}
/* .component-authoring-modal__foot：元素间距=10px；内边距=12px 16px；背景=linear-gradient(180deg,#fbfdff,#f2f7fc)。 */
.component-authoring-modal__foot{gap:10px;padding:12px 16px;background:linear-gradient(180deg,#fbfdff,#f2f7fc)}
/* .component-create-button：布局方式=inline-flex；交叉轴对齐=center；主轴对齐=center；元素间距=7px。 */
.component-create-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-width:148px;height:36px;padding:0 15px;border:1px solid #c6d3e0;border-radius:8px;background:#e8edf3;color:#8b98a6;box-shadow:none;font-size:12px;font-weight:700;letter-spacing:.1px;cursor:not-allowed;transition:transform .16s ease,box-shadow .16s ease,background .16s ease,border-color .16s ease}
/* .component-create-button__icon：布局方式=inline-flex；交叉轴对齐=center；主轴对齐=center；宽度=17px。 */
.component-create-button__icon{display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;background:rgba(255,255,255,.6);font-size:13px;line-height:1}
/* .component-create-button.is-ready：背景=linear-gradient(135deg,#1677e8 0%,#075cbd 100%)；文字颜色=#fff；阴影=0 5px 12px rgba(19,103,203,.26)；指针样式=pointer。 */
.component-create-button.is-ready{border-color:#1268cf;background:linear-gradient(135deg,#1677e8 0%,#075cbd 100%);color:#fff;box-shadow:0 5px 12px rgba(19,103,203,.26);cursor:pointer}
/* .component-create-button.is-ready:hover：几何变换=translateY(-1px)；背景=linear-gradient(135deg,#2587f5 0%,#0753ad 100%)；阴影=0 8px 17px rgba(19,103,203,.32)。 */
.component-create-button.is-ready:hover{transform:translateY(-1px);background:linear-gradient(135deg,#2587f5 0%,#0753ad 100%);box-shadow:0 8px 17px rgba(19,103,203,.32)}
/* .component-create-button.is-ready:active：几何变换=translateY(0)；阴影=0 3px 8px rgba(19,103,203,.24)。 */
.component-create-button.is-ready:active{transform:translateY(0);box-shadow:0 3px 8px rgba(19,103,203,.24)}
/* .component-create-button:focus-visible：outline=3px solid rgba(45,139,239,.26)；outline-offset=2px。 */
.component-create-button:focus-visible{outline:3px solid rgba(45,139,239,.26);outline-offset:2px}
@media (max-width:720px){/* .component-authoring-modal__body：网格列分配=1fr。 */
.component-authoring-modal__body{grid-template-columns:1fr}/* .component-definition-labels：布局方式=none。 */
.component-definition-labels{display:none}/* .component-definition-row,.component-definition-list--six .component-definition-row,.component-definition-list--five .component-definition-row,.component-defini：网格列分配=1fr 1fr。 */
.component-definition-row,.component-definition-list--six .component-definition-row,.component-definition-list--five .component-definition-row,.component-definition-list--seven .component-definition-row,.component-definition-list--eight .component-definition-row{grid-template-columns:1fr 1fr}/* .component-authoring-modal__body>.authoring-card:nth-child(n+3)：网格列范围=auto。 */
.component-authoring-modal__body>.authoring-card:nth-child(n+3){grid-column:auto}}
</style>
