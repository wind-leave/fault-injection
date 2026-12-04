<script setup>// 模块定位：src/components/dialogs/PythonBindingDialog.vue。
// 依赖入口：vue、../../composables/useDialogsState.js、../../composables/useWorkbenchState.js、../../services/backendComponentRegistrationClient.js、../../services/pythonParserService.js。
// 视图边界：包含组件模板；scoped 样式仅匹配本组件标记的元素。

import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useDialogsState } from '../../composables/useDialogsState.js';
import { createSimulationBlockPythonBinding } from '../../composables/useWorkbenchState.js';
import { registerBackendSimulationComponent } from '../../services/backendComponentRegistrationClient.js';
import { parsePythonBindingSource } from '../../services/pythonParserService.js';

/**
 * 组件属性（props）。
 * 初始化来源：defineProps；调用结果作为该变量的初始值。
 */
const props = defineProps({ open: { type: Boolean, default: undefined }, targetNode: { type: Object, default: undefined }, parsedInterface: { type: Object, default: undefined } });
/**
 * 发出（emit）。
 * 初始化来源：defineEmits；调用结果作为该变量的初始值。
 */
const emit = defineEmits(['close', 'confirm', 'unbind', 'pick-file']);
const { dialogsState, closePythonBindingDialog, openPythonBindingDialog, setPythonBindingError } = useDialogsState();
/**
 * 文件输入（fileInput）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const fileInput = ref(null);
/**
 * saving（saving）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const saving = ref(false);
/**
 * 可编辑（editable）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const editable = reactive({ fileName: '', moduleName: '', description: '', entryFunction: 'process', rawSource: '', inputs: [], outputs: [], parameters: [], middleVars: [] });
/**
 * controlled打开（controlledOpen）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const controlledOpen = computed(() => props.open ?? dialogsState.pythonBinding.open);
/**
 * controlled目标节点（controlledTargetNode）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const controlledTargetNode = computed(() => props.targetNode ?? dialogsState.pythonBinding.targetNode);
/**
 * 已绑定快照（boundSnapshot）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const boundSnapshot = computed(() => dialogsState.pythonBinding.boundSnapshot ?? {});
/**
 * 解析错误（parseError）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const parseError = computed(() => dialogsState.pythonBinding.parseError);

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
   return JSON.parse(JSON.stringify(value)); }
/**
 * 判断向量（isVector）。
 * @param item 项。
 * 返回路径：/vector|array|list|tuple|\[\]/i.test(String(item?.dataType ?? item?.type ?? ''))。
 */
function isVector(item) {
  /**
   * Determine vector.
   * Return case: /vector|array|list|tuple|\[\]/i.test(String(item?.dataType ?? item?.type ?? '')).
   */
   return /vector|array|list|tuple|\[\]/i.test(String(item?.dataType ?? item?.type ?? '')); }
/**
 * editor类型（editorType）。
 * @param item 项。
 * 返回路径：isVector(item) ? 'number[]' : 'number'。
 */
function editorType(item) {
  /**
   * Coordinate editor type.
   * Return case: "number[]" or "number".
   * Delegates to isVector.
   */
   return isVector(item) ? 'number[]' : 'number'; }
/**
 * 有效Identifier（validIdentifier）。
 * @param value 值。
 * 返回路径：/^[A-Za-z_]\w*$/.test(String(value ?? '').trim())。
 */
function validIdentifier(value) {
  /**
   * Coordinate valid identifier.
   * Return case: /^[A-Za-z_]\w*$/.test(String(value ?? '').trim()).
   */
   return /^[A-Za-z_]\w*$/.test(String(value ?? '').trim()); }
/**
 * 端口草稿（portDraft）。
 * @param item 项。
 * @param index 索引。
 * @param kind 类别。
 * 返回字段：name（名称）、varName（var名称）、type（类型）、vectorLength（向量Length）、vectorElementNames（向量ElementNames）、defaultValue（默认值）、comment（comment）。
 */
function portDraft(item, index, kind) {
  /**
   * Coordinate port draft.
   * Return case: an object with name, varName, type, vectorLength, vectorElementNames, defaultValue, comment.
   * Delegates to editorType.
   */
   return { name: item?.displayName ?? item?.name ?? `${kind}${index + 1}`, varName: item?.varName ?? item?.name ?? '', type: editorType(item), vectorLength: item?.vectorLength ?? '', vectorElementNames: Array.isArray(item?.vectorElementNames) ? [...item.vectorElementNames] : [], defaultValue: item?.default ?? '0', comment: item?.comment ?? '' }; }
/**
 * 参数草稿（parameterDraft）。
 * @param item 项。
 * @param index 索引。
 * 返回字段：name（名称）、key（键）、type（类型）、vectorLength（向量Length）、defaultValue（默认值）、comment（comment）。
 */
function parameterDraft(item, index) {
  /**
   * Coordinate parameter draft.
   * Return case: an object with name, key, type, vectorLength, defaultValue, comment.
   * Delegates to editorType.
   */
   return { name: item?.displayName ?? item?.name ?? `参数${index + 1}`, key: item?.key ?? item?.varName ?? item?.name ?? '', type: editorType(item), vectorLength: item?.vectorLength ?? '', defaultValue: item?.default ?? '0', comment: item?.comment ?? '' }; }
/**
 * 替换Editor（replaceEditor）。
 * @param next 下一；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function replaceEditor(next = {}) {
  /**
   * Replace editor.
   * Delegates to clone.
   */
   Object.assign(editable, { fileName: next.fileName ?? '', moduleName: next.moduleName ?? '', description: next.description ?? '', entryFunction: next.entryFunction ?? 'process', rawSource: next.rawSource ?? '', inputs: clone(next.inputs ?? []), outputs: clone(next.outputs ?? []), parameters: clone(next.parameters ?? []), middleVars: clone(next.middleVars ?? []) }); }
/**
 * populate从绑定（populateFromBinding）。
 * @param parsedInterface 解析后的接口。
 * @param snapshot 快照；省略时使用 {}。
 * @param target 目标；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function populateFromBinding(parsedInterface, snapshot = {}, target = {}) {
  /**
   * Coordinate populate from binding.
   * Delegates to parsedInputs.filter, replaceEditor, mappedParameters.map.
   */
  const parsed = parsedInterface ?? {};
  const parsedInputs = Array.isArray(parsed.inputs) ? parsed.inputs : [];
  const mappedInputs = snapshot?.portMapping?.inputs;
  const mappedOutputs = snapshot?.portMapping?.outputs;
  const mappedParameters = target?.props?.parameters?.length ? target.props.parameters : (snapshot?.parameters?.length ? snapshot.parameters : parsedInputs.filter((item) => item?.parameter === true));
  replaceEditor({
    fileName: parsed.fileName ?? snapshot?.fileName ?? '', moduleName: parsed.moduleName ?? snapshot?.moduleName ?? '', description: parsed.description ?? snapshot?.description ?? '', entryFunction: parsed.entryFunction ?? snapshot?.entryFunction ?? 'process', rawSource: parsed.rawSource ?? snapshot?.rawSource ?? '',
    inputs: (Array.isArray(mappedInputs) && mappedInputs.length ? mappedInputs : parsedInputs.filter((item) => item?.parameter !== true)).map((item, index) => portDraft(item, index, '输入')),
    outputs: (Array.isArray(mappedOutputs) && mappedOutputs.length ? mappedOutputs : (parsed.outputs ?? [])).map((item, index) => portDraft(item, index, '输出')),
    parameters: mappedParameters.map(parameterDraft), middleVars: (snapshot?.portMapping?.middleVars ?? parsed.middleVars ?? []).map((item, index) => portDraft(item, index, '中间变量'))
  });
}
/**
 * populate从解析后的文件（populateFromParsedFile）。
 * @param parsed 解析后的。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function populateFromParsedFile(parsed) {
  /**
   * Coordinate populate from parsed file.
   * Delegates to replaceEditor.
   */
   replaceEditor({ fileName: parsed.fileName, moduleName: parsed.moduleName, description: parsed.description, entryFunction: parsed.entryFunction, rawSource: parsed.rawSource, inputs: (parsed.inputs ?? []).filter((item) => item?.parameter !== true).map((item, index) => portDraft(item, index, '输入')), outputs: (parsed.outputs ?? []).map((item, index) => portDraft(item, index, '输出')), parameters: (parsed.inputs ?? []).filter((item) => item?.parameter === true).map(parameterDraft), middleVars: (parsed.middleVars ?? []).map((item, index) => portDraft(item, index, '中间变量')) }); }
/**
 * 处理关闭（handleClose）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 外部交互：emit。
 */
function handleClose() {
  /**
   * Handle close.
   * Delegates to closePythonBindingDialog, emit.
   */
   closePythonBindingDialog(); emit('close'); }
/**
 * 处理选取文件（handlePickFile）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 外部交互：emit。
 */
function handlePickFile() {
  /**
   * Handle pick file.
   * Delegates to fileInput.value.click, emit.
   */
   fileInput.value?.click(); emit('pick-file'); }
/**
 * 处理文件Change（handleFileChange）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!file；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 成员写入：event.target.value；调用时需考虑这些状态变更。
 */
async function handleFileChange(event) {
  /**
   * Handle file change.
   * Return case: undefined.
   * Early exit when !file: undefined.
   * Updates member state: event.target.value.
   * Delegates to populateFromParsedFile, parsePythonBindingSource, file.text.
   * Delegates to setPythonBindingError.
   */
   const file = event.target.files?.[0]; if (!file) return; try { populateFromParsedFile(parsePythonBindingSource({ fileName: file.name, source: await file.text() })); setPythonBindingError(''); } catch (error) { setPythonBindingError(error?.message ?? '解析 Python 文件失败'); } finally { event.target.value = ''; } }
/**
 * 添加端口（addPort）。
 * @param kind 类别。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function addPort(kind) {
  /**
   * Add port.
   * Updates member state: editable[].
   * Delegates to editable[].push, portDraft.
   */
   editable[kind].push(portDraft({}, editable[kind].length, kind === 'inputs' ? '输入' : kind === 'outputs' ? '输出' : '中间变量')); }
/**
 * 添加参数（addParameter）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function addParameter() {
  /**
   * Add parameter.
   * Updates member state: editable.parameters.
   * Delegates to editable.parameters.push, parameterDraft.
   */
   editable.parameters.push(parameterDraft({}, editable.parameters.length)); }
/**
 * 移除行（removeRow）。
 * @param kind 类别。
 * @param index 索引。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function removeRow(kind, index) {
  /**
   * Remove row.
   * Updates member state: editable[].
   * Delegates to editable[].splice.
   */
   editable[kind].splice(index, 1); }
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
   const length = Number(item?.vectorLength); return item?.type === 'number[]' && Number.isInteger(length) && length > 0 ? length : 0; }
/**
 * 解析默认（parseDefault）。
 * @param value 值。
 * @param type 类型。
 * @param label 标签。
 * 返回路径：result.map(Number)。
 * 返回路径：numeric。
 * 分支条件：type === 'number[]'；满足时进入对应处理路径。
 * 分支条件：!Array.isArray(result) || result.some((item) => !Number.isFinite(Number(item)))；满足时进入对应处理路径。
 * 后续分支条件：!Number.isFinite(numeric)；按函数中的先后顺序参与处理。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
function parseDefault(value, type, label) {
  /**
   * Parse default.
   * Return case: the mapped collection.
   * Return case: the numeric value.
   * Delegates to result.some, result.map.
   * Throws new Error().
   * Throws new Error(`${label} 的默认值必须是数值数组。`).
   */
   if (type === 'number[]') { try { const result = JSON.parse(String(value ?? '[]')); if (!Array.isArray(result) || result.some((item) => !Number.isFinite(Number(item)))) throw new Error(); return result.map(Number); } catch { throw new Error(`${label} 的默认值必须是数值数组。`); } } const numeric = Number(value); if (!Number.isFinite(numeric)) throw new Error(`${label} 的默认值必须是有效数值。`); return numeric; }
/**
 * 规范化行集合（normalizeRows）。
 * @param rows 行集合。
 * @param kind 类别。
 * @param keyField 键字段。
 * @param { defaults = false, namedElements = false } 按字段解构的输入；省略时使用 {}。
 * 返回路径：rows.map((item, index) => { const name = String(item.name ?? '').trim(); const key = String(item[keyField] ?? '').trim()。
 */
function normalizeRows(rows, kind, keyField, { defaults = false, namedElements = false } = {}) {
  /**
   * Normalize rows.
   * Return case: the mapped collection.
   * Delegates to rows.map.
   */
   const names = new Set(); return rows.map((item, index) => { const name = String(item.name ?? '').trim(); const key = String(item[keyField] ?? '').trim(); if (!name || !key || !validIdentifier(key)) throw new Error(`${kind} ${index + 1} 的变量名必须是合法的 Python 标识符。`); if (names.has(key)) throw new Error(`${kind}变量名不能重复：${key}`); names.add(key); const type = item.type === 'number[]' ? 'number[]' : 'number'; const vectorLength = type === 'number[]' && item.vectorLength !== '' ? Number(item.vectorLength) : undefined; if (vectorLength !== undefined && (!Number.isInteger(vectorLength) || vectorLength < 1)) throw new Error(`${kind} ${name} 的数组长度必须是正整数。`); if (namedElements && type === 'number[]' && vectorLength === undefined) throw new Error(`${kind} ${name} 需要设置数组长度，以便命名每个元素。`); const vectorElementNames = namedElements && type === 'number[]' ? Array.from({ length: vectorLength }, (_, vectorIndex) => String(item.vectorElementNames?.[vectorIndex] ?? '').trim()) : []; if (namedElements && type === 'number[]' && vectorElementNames.some((elementName) => !elementName)) throw new Error(`${kind} ${name} 的每个向量元素都需要命名。`); const normalized = { name, [keyField]: key, type, ...(type === 'number[]' && vectorLength ? { vectorLength, ...(namedElements ? { vectorElementNames } : {}) } : {}), comment: String(item.comment ?? '').trim() }; if (defaults) normalized.defaultValue = parseDefault(item.defaultValue, type, `${kind} ${name}`); return normalized; }); }
/**
 * 转换为解析后的端口（toParsedPort）。
 * @param item 项。
 * @param { parameter = false } 按字段解构的输入；省略时使用 {}。
 * 返回字段：name（名称）、displayName（显示名称）、type（类型）。
 */
function toParsedPort(item, { parameter = false } = {}) {
  /**
   * Coordinate to parsed port.
   * Return case: an object with name, displayName, type; spread fields preserve the supplied base record.
   */
   return { name: item.varName ?? item.key, displayName: item.name, type: item.type === 'number[]' ? 'vector' : 'float', ...(item.type === 'number[]' ? { dataType: 'vector' } : {}), ...(item.vectorLength ? { vectorLength: item.vectorLength, ...(Array.isArray(item.vectorElementNames) && item.vectorElementNames.length ? { vectorElementNames: [...item.vectorElementNames] } : {}) } : {}), ...(item.comment ? { comment: item.comment } : {}), ...(parameter ? { parameter: true, default: item.defaultValue } : { default: item.defaultValue ?? null }) }; }
/**
 * 转换为节点端口（toNodePort）。
 * @param item 项。
 * @param direction 方向。
 * @param index 索引。
 * 返回字段：portId（端口标识）、name（名称）、displayName（显示名称）、varName（var名称）、type（类型）。
 */
function toNodePort(item, direction, index) {
  /**
   * Coordinate to node port.
   * Return case: an object with portId, name, displayName, varName, type; spread fields preserve the supplied base record.
   */
   return { portId: `${direction}-${index}`, name: item.name, displayName: item.name, varName: item.varName, type: item.type === 'number[]' ? 'vector' : 'float', ...(item.type === 'number[]' ? { dataType: 'vector' } : {}), ...(item.vectorLength ? { vectorLength: item.vectorLength, ...(Array.isArray(item.vectorElementNames) && item.vectorElementNames.length ? { vectorElementNames: [...item.vectorElementNames] } : {}) } : {}), ...(item.comment ? { comment: item.comment } : {}) }; }
/**
 * 转换为节点参数（toNodeParameter）。
 * @param item 项。
 * 返回字段：key（键）、name（名称）、type（类型）、default（默认）。
 */
function toNodeParameter(item) {
  /**
   * Coordinate to node parameter.
   * Return case: an object with key, name, type, default; spread fields preserve the supplied base record.
   */
   return { key: item.key, name: item.name, type: item.type === 'number[]' ? 'vector' : 'float', ...(item.type === 'number[]' ? { dataType: 'vector' } : {}), ...(item.vectorLength ? { vectorLength: item.vectorLength } : {}), default: item.defaultValue, ...(item.comment ? { comment: item.comment } : {}) }; }
/**
 * 创建实例模块标识（createInstanceModuleId）。
 * @param nodeId 节点标识。
 * 返回路径：`custom_instance_${nodePart.slice(0, 28)}_${Date.now().toString(36)}`。
 */
function createInstanceModuleId(nodeId) {
  /**
   * Create instance module id.
   * Return case: formatted text assembled from the current values.
   * Delegates to nodePart.slice, Date.now.
   */
   const nodePart = String(nodeId ?? 'node').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'node'; return `custom_instance_${nodePart.slice(0, 28)}_${Date.now().toString(36)}`; }

/**
 * 处理Confirm（handleConfirm）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!controlledTargetNode.value?.id || saving.value；满足时进入对应处理路径。
 * 分支条件：collisions；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：window.dispatchEvent、emit。
 * 后续分支条件：!editable.rawSource.trim()；按函数中的先后顺序参与处理。
 * 后续分支条件：needsBackendInstance；按函数中的先后顺序参与处理。
 * 成员写入：saving.value；调用时需考虑这些状态变更。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
async function handleConfirm() {
  /**
   * Handle confirm.
   * Return case: undefined.
   * Early exit when !controlledTargetNode.value?.id || saving.value: undefined.
   * Updates member state: saving.value.
   * Delegates to setPythonBindingError, normalizeRows, parameters.find.
   * Delegates to editable.rawSource.trim, inputs.map, parameters.map.
   * Delegates to outputs.map, editable.middleVars.map, registerBackendSimulationComponent.
   * Throws new Error(`参数 ${collisions.key} 不能与输入变量同名。`).
   * Throws new Error('请先选择当前节点要绑定的 Python 文件。').
   */
  if (!controlledTargetNode.value?.id || saving.value) return;
  try {
    saving.value = true; setPythonBindingError('');
    const inputs = normalizeRows(editable.inputs, '输入', 'varName', { defaults: true, namedElements: true });
    const outputs = normalizeRows(editable.outputs, '输出', 'varName', { namedElements: true });
    const parameters = normalizeRows(editable.parameters, '参数', 'key', { defaults: true });
    const collisions = parameters.find((item) => inputs.some((input) => input.varName === item.key));
    if (collisions) throw new Error(`参数 ${collisions.key} 不能与输入变量同名。`);
    if (!editable.rawSource.trim()) throw new Error('请先选择当前节点要绑定的 Python 文件。');
    const parsedInterface = { fileName: editable.fileName || 'instance.py', moduleName: editable.moduleName || 'instance', description: editable.description, entryFunction: editable.entryFunction || 'process', rawSource: editable.rawSource, inputs: [...inputs.map((item) => toParsedPort(item)), ...parameters.map((item) => toParsedPort({ ...item, varName: item.key }, { parameter: true }))], outputs: outputs.map((item) => toParsedPort(item)), middleVars: editable.middleVars.map((item) => toParsedPort(item)) };
    const existing = boundSnapshot.value;
    const needsBackendInstance = existing.executionMode === 'backend';
    let moduleId = existing.moduleId ?? parsedInterface.moduleName;
    let fileName = parsedInterface.fileName;
    if (needsBackendInstance) {
      const registered = await registerBackendSimulationComponent({ moduleId: createInstanceModuleId(controlledTargetNode.value.id), source: parsedInterface.rawSource, entryFunction: parsedInterface.entryFunction, inputs: inputs.map(({ varName, type, vectorLength }) => ({ varName, type, ...(vectorLength ? { vectorLength } : {}) })), outputs: outputs.map(({ varName, type, vectorLength }) => ({ varName, type, ...(vectorLength ? { vectorLength } : {}) })), parameters: parameters.map(({ key, type, vectorLength, defaultValue }) => ({ key, type, default: defaultValue, ...(vectorLength ? { vectorLength } : {}) })) });
      moduleId = registered.moduleId; fileName = `${moduleId}.py`;
    }
    const binding = { ...createSimulationBlockPythonBinding(parsedInterface, { moduleId, moduleCategory: existing.moduleCategory, sourcePackageId: existing.sourcePackageId, sourcePackageName: existing.sourcePackageName, executionMode: needsBackendInstance ? 'backend' : (existing.executionMode ?? 'mock'), parameters: parameters.map(toNodeParameter) }), moduleId, fileName, moduleName: moduleId, sourceKind: needsBackendInstance ? 'instance' : (existing.sourceKind ?? 'instance'), instanceOverride: true };
    const interfaceDefinition = { inputs: inputs.map((item, index) => toNodePort(item, 'input', index)), outputs: outputs.map((item, index) => toNodePort(item, 'output', index)), middleVars: editable.middleVars.map((item, index) => toNodePort(item, 'middle', index)), parameters: parameters.map(toNodeParameter) };
    const detail = { nodeId: controlledTargetNode.value.id, binding, interfaceDefinition };
    window.dispatchEvent(new CustomEvent('gz:python-binding-confirm', { detail })); emit('confirm', detail); handleClose();
  } catch (error) { setPythonBindingError(error?.message ?? '保存当前组件的 Python 绑定失败'); }
  finally { saving.value = false; }
}
/**
 * 处理解除绑定（handleUnbind）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!controlledTargetNode.value?.id；满足时进入对应处理路径。
 * 外部交互：window.dispatchEvent、emit。
 */
function handleUnbind() {
  /**
   * Handle unbind.
   * Return case: undefined.
   * Early exit when !controlledTargetNode.value?.id: undefined.
   * Delegates to window.dispatchEvent, emit, handleClose.
   */
   if (!controlledTargetNode.value?.id) return; const detail = { nodeId: controlledTargetNode.value.id }; window.dispatchEvent(new CustomEvent('gz:python-binding-unbind', { detail })); emit('unbind', detail); handleClose(); }
/**
 * 处理打开事件（handleOpenEvent）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function handleOpenEvent(event) {
  /**
   * Handle open event.
   * Delegates to openPythonBindingDialog, populateFromBinding.
   */
   openPythonBindingDialog(event.detail ?? {}); populateFromBinding(event.detail?.parsedInterface ?? event.detail?.boundSnapshot?.parsedInterface, event.detail?.boundSnapshot, event.detail?.targetNode); }
watch(() => props.parsedInterface, (value) => { if (value) populateFromBinding(value, boundSnapshot.value, controlledTargetNode.value); }, { immediate: true });
onMounted(() => window.addEventListener('gz:open-python-binding', handleOpenEvent));
onBeforeUnmount(() => window.removeEventListener('gz:open-python-binding', handleOpenEvent));
</script>

<template>
  <div v-if="controlledOpen" class="overlay overlay--vue open" data-testid="python-binding-dialog">
    <div class="modal python-binding-modal" role="dialog" aria-modal="true" aria-labelledby="python-binding-title">
      <div class="mhead"><div><div id="python-binding-title" class="mtitle python-binding-modal__title">编辑组件 Python 绑定</div><div class="python-binding-modal__sub">{{ controlledTargetNode?.label ?? controlledTargetNode?.props?.name ?? '未选中仿真组件' }} · 修改只作用于当前画布组件</div></div><button class="mclose" type="button" @click="handleClose">×</button></div>
      <div class="mbody python-binding-modal__body">
        <section class="python-binding-modal__panel python-binding-modal__panel--left">
          <div class="python-binding-modal__toolbar"><button class="btn-ok btn-ok-b" type="button" @click="handlePickFile">更换 .py 文件</button><input ref="fileInput" class="python-binding-modal__input" type="file" accept=".py" @change="handleFileChange"><span>{{ editable.fileName || '尚未选择文件' }}</span></div>
          <div v-if="parseError" class="python-binding-modal__error">{{ parseError }}</div>
          <div class="python-binding-modal__summary"><strong>{{ editable.fileName || '当前节点绑定' }}</strong><span>{{ editable.moduleName || 'instance' }} · {{ editable.entryFunction }}</span><p>保存后会创建该节点专用的后端模块，组件库及后续拖入的同类组件不会改变。</p></div>
          <div class="python-binding-modal__groups">
            <section class="python-binding-group">
              <div class="python-binding-group__head"><span>输入变量</span><button type="button" @click="addPort('inputs')">+ 新增输入</button></div>
              <div class="python-binding-labels"><span>显示名</span><span>Python 变量名</span><span>类型</span><span>试运行默认值</span><span></span></div>
              <div v-for="(item, index) in editable.inputs" :key="`input-${index}`" class="python-binding-row"><input v-model="item.name"><input v-model="item.varName"><select v-model="item.type"><option value="number">数值</option><option value="number[]">数组</option></select><input v-model="item.defaultValue"><button type="button" class="python-binding-remove" @click="removeRow('inputs', index)">删除</button></div>
              <div v-for="(item, index) in editable.inputs" :key="`input-elements-${index}`" v-show="item.type === 'number[]'" class="python-binding-vector-elements"><label>数组长度<input v-model="item.vectorLength" type="number" min="1" placeholder="必填"></label><div v-if="vectorElementCount(item)" class="python-binding-vector-elements__names"><label v-for="elementIndex in vectorElementCount(item)" :key="elementIndex">元素 {{ elementIndex }}<input v-model="item.vectorElementNames[elementIndex - 1]" :data-python-binding-vector-element="`input-${index}-${elementIndex - 1}`" :placeholder="`例如：通道 ${elementIndex}`"></label></div></div>
            </section>
            <section class="python-binding-group">
              <div class="python-binding-group__head"><span>输出变量</span><button type="button" @click="addPort('outputs')">+ 新增输出</button></div>
              <div class="python-binding-labels"><span>显示名</span><span>Python 返回变量名</span><span>类型</span><span>数组长度</span><span></span></div>
              <div v-for="(item, index) in editable.outputs" :key="`output-${index}`" class="python-binding-row"><input v-model="item.name"><input v-model="item.varName"><select v-model="item.type"><option value="number">数值</option><option value="number[]">数组</option></select><input v-model="item.vectorLength" :disabled="item.type !== 'number[]'"><button type="button" class="python-binding-remove" @click="removeRow('outputs', index)">删除</button></div>
              <div v-for="(item, index) in editable.outputs" :key="`output-elements-${index}`" v-show="vectorElementCount(item)" class="python-binding-vector-elements"><strong>{{ item.name || `输出 ${index + 1}` }} 的元素名称</strong><div class="python-binding-vector-elements__names"><label v-for="elementIndex in vectorElementCount(item)" :key="elementIndex">元素 {{ elementIndex }}<input v-model="item.vectorElementNames[elementIndex - 1]" :data-python-binding-vector-element="`output-${index}-${elementIndex - 1}`" :placeholder="`例如：通道 ${elementIndex}`"></label></div></div>
            </section>
            <section class="python-binding-group">
              <div class="python-binding-group__head"><span>模型参数</span><button type="button" @click="addParameter">+ 新增参数</button></div>
              <div class="python-binding-labels"><span>显示名</span><span>Python 参数名</span><span>类型</span><span>默认值</span><span></span></div>
              <div v-for="(item, index) in editable.parameters" :key="`parameter-${index}`" class="python-binding-row"><input v-model="item.name"><input v-model="item.key"><select v-model="item.type"><option value="number">数值</option><option value="number[]">数组</option></select><input v-model="item.defaultValue"><button type="button" class="python-binding-remove" @click="removeRow('parameters', index)">删除</button></div>
            </section>
          </div>
        </section>
        <section class="python-binding-modal__panel python-binding-modal__panel--right"><div class="python-binding-group__head python-binding-modal__code-head">源码预览</div><pre class="python-binding-modal__code">{{ editable.rawSource || '请选择 .py 文件后显示源码。' }}</pre></section>
      </div>
      <div class="mfoot"><button class="btn-cancel" type="button" :disabled="saving" @click="handleClose">取消</button><button class="btn-ok btn-ok-r" type="button" :disabled="saving" @click="handleUnbind">解除绑定</button><button class="btn-ok btn-ok-b" type="button" :disabled="saving || !editable.rawSource" @click="handleConfirm">{{ saving ? '正在保存…' : '保存当前组件' }}</button></div>
    </div>
  </div>
</template>

<style scoped>
/* .overlay--vue：布局方式=flex；交叉轴对齐=center；主轴对齐=center；背景=rgba(15,30,49,.42)。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.overlay--vue{display:flex;align-items:center;justify-content:center;background:rgba(15,30,49,.42)}
/* .python-binding-modal：宽度=min(1180px,calc(100vw - 40px))；高度=min(780px,calc(100vh - 40px))；溢出处理=hidden；边框=1px solid rgba(196,215,238,.9)。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.python-binding-modal{width:min(1180px,calc(100vw - 40px));height:min(780px,calc(100vh - 40px));overflow:hidden;border:1px solid rgba(196,215,238,.9);border-radius:16px;background:#fff;box-shadow:0 18px 48px rgba(10,35,66,.24)}
/* .python-binding-modal :deep(.mhead)：最小高度=76px；内边距=16px 24px；背景=linear-gradient(110deg,#f9fcff 0%,#edf6ff 56%,#fff 100%)。 */
.python-binding-modal :deep(.mhead){min-height:76px;padding:16px 24px;border-bottom:1px solid #dce8f5;background:linear-gradient(110deg,#f9fcff 0%,#edf6ff 56%,#fff 100%)}
/* .python-binding-modal :deep(.mfoot)：最小高度=70px；内边距=14px 24px；背景=#fbfdff。 */
.python-binding-modal :deep(.mfoot){min-height:70px;padding:14px 24px;border-top:1px solid #dce8f5;background:#fbfdff}
/* .python-binding-modal__title：文字颜色=#153f71；字号=20px。 */
.python-binding-modal__title{color:#153f71;font-size:20px;letter-spacing:.2px}/* .python-binding-modal__sub：文字颜色=#68809b；字号=12px。 */
.python-binding-modal__sub{margin-top:5px;color:#68809b;font-size:12px}/* .python-binding-modal__body：布局方式=grid；网格列分配=minmax(0,1.56fr) minmax(330px,.82fr)；最小高度=0。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
.python-binding-modal__body{display:grid;grid-template-columns:minmax(0,1.56fr) minmax(330px,.82fr);min-height:0}/* .python-binding-modal__panel：最小宽度=0；溢出处理=hidden。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.python-binding-modal__panel{min-width:0;overflow:hidden}/* .python-binding-modal__panel--left：布局方式=flex；主轴方向=column；背景=linear-gradient(180deg,#f7fbff 0%,#fff 31%)。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
.python-binding-modal__panel--left{display:flex;flex-direction:column;background:linear-gradient(180deg,#f7fbff 0%,#fff 31%)}/* .python-binding-modal__panel--right：布局方式=flex；主轴方向=column；背景=#102235。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
.python-binding-modal__panel--right{display:flex;flex-direction:column;border-left:1px solid #dbe7f4;background:#102235}
/* .python-binding-modal__toolbar：布局方式=flex；交叉轴对齐=center；元素间距=12px；内边距=15px 22px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.python-binding-modal__toolbar{display:flex;align-items:center;gap:12px;padding:15px 22px;border-bottom:1px solid #e2ecf6;background:#fff}/* .python-binding-modal__toolbar :deep(.btn-ok)：高度=34px；内边距=0 13px；圆角=8px；字重=700。 */
.python-binding-modal__toolbar :deep(.btn-ok){height:34px;padding:0 13px;border-radius:8px;font-weight:700}/* .python-binding-modal__toolbar span：最小宽度=0；溢出处理=hidden；文字颜色=#5d7895；字号=12px。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
/* 文本满足溢出裁剪条件时显示省略号；截断效果依赖宽度、换行和 overflow 的共同约束。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.python-binding-modal__toolbar span{min-width:0;overflow:hidden;color:#5d7895;font-size:12px;text-overflow:ellipsis;white-space:nowrap}/* .python-binding-modal__input：布局方式=none。 */
.python-binding-modal__input{display:none}/* .python-binding-modal__error：外边距=14px 22px 0；内边距=10px 12px；边框=1px solid #f1b7b7；圆角=9px。 */
.python-binding-modal__error{margin:14px 22px 0;padding:10px 12px;border:1px solid #f1b7b7;border-radius:9px;background:#fff5f5;color:#b42318;font-size:12px;line-height:1.5}/* .python-binding-modal__summary：定位方式=relative；外边距=15px 22px 0；内边距=13px 16px 13px 18px；边框=1px solid #cfe1f6。 */
.python-binding-modal__summary{position:relative;margin:15px 22px 0;padding:13px 16px 13px 18px;border:1px solid #cfe1f6;border-radius:10px;background:linear-gradient(105deg,#edf7ff,#fff)}/* .python-binding-modal__summary:before：定位方式=absolute；左侧偏移=0；顶部偏移=12px；底部偏移=12px。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
.python-binding-modal__summary:before{position:absolute;left:0;top:12px;bottom:12px;width:3px;border-radius:4px;background:#287ee0;content:''}/* .python-binding-modal__summary strong,.python-binding-modal__summary span：布局方式=block。 */
.python-binding-modal__summary strong,.python-binding-modal__summary span{display:block}/* .python-binding-modal__summary strong：文字颜色=#163d6e；字号=14px。 */
.python-binding-modal__summary strong{color:#163d6e;font-size:14px}/* .python-binding-modal__summary span：文字颜色=#1872d2。 */
.python-binding-modal__summary span{margin-top:4px;color:#1872d2;font:10px Consolas,monospace}/* .python-binding-modal__summary p：外边距=8px 0 0；文字颜色=#667f99；字号=11px；行高=1.6。 */
.python-binding-modal__summary p{margin:8px 0 0;color:#667f99;font-size:11px;line-height:1.6}/* .python-binding-modal__groups：弹性空间分配=1；溢出处理=auto；内边距=15px 22px 22px；布局方式=flex。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
.python-binding-modal__groups{flex:1;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:15px 22px 22px;display:flex;flex-direction:column;gap:13px;contain:layout paint;transform:translateZ(0)}/* .python-binding-group：内边距=13px；边框=1px solid #d6e4f3；圆角=12px；背景=#fff。 */
.python-binding-group{padding:13px;border:1px solid #d6e4f3;border-radius:12px;background:#fff;content-visibility:auto;contain-intrinsic-size:160px}/* .python-binding-group__head：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；文字颜色=#193f6f。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.python-binding-group__head{display:flex;align-items:center;justify-content:space-between;color:#193f6f;font-size:13px;font-weight:750}/* .python-binding-group__head span：布局方式=flex；交叉轴对齐=center；元素间距=7px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.python-binding-group__head span{display:flex;align-items:center;gap:7px}/* .python-binding-group__head span:before：宽度=7px；高度=7px；圆角=50%；背景=#3188e7。 */
.python-binding-group__head span:before{width:7px;height:7px;border-radius:50%;background:#3188e7;box-shadow:0 0 0 4px #e6f2ff;content:''}/* .python-binding-group__head button：边框=1px solid #cbe1f7；圆角=7px；背景=#edf7ff；文字颜色=#126dc7。 */
.python-binding-group__head button{border:1px solid #cbe1f7;border-radius:7px;background:#edf7ff;color:#126dc7;padding:5px 9px;cursor:pointer;font-size:11px;font-weight:650}/* .python-binding-group__head button:hover：背景=#dcefff。 */
.python-binding-group__head button:hover{border-color:#68a9eb;background:#dcefff}/* .python-binding-labels,.python-binding-row：布局方式=grid；网格列分配=1.15fr 1.15fr 82px minmax(96px,.82fr) 48px；元素间距=8px；交叉轴对齐=center。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.python-binding-labels,.python-binding-row{display:grid;grid-template-columns:1.15fr 1.15fr 82px minmax(96px,.82fr) 48px;gap:8px;align-items:center}/* .python-binding-labels：内边距=0 5px。 */
.python-binding-labels{margin-top:13px;padding:0 5px}/* .python-binding-labels span：文字颜色=#8498ad；字号=10px；字重=650。 */
.python-binding-labels span{color:#8498ad;font-size:10px;font-weight:650}/* .python-binding-row：内边距=5px；圆角=8px；背景=#f8fbfe。 */
.python-binding-row{margin-top:7px;padding:5px;border-radius:8px;background:#f8fbfe}/* .python-binding-row:hover：背景=#f1f8ff。 */
.python-binding-row:hover{background:#f1f8ff}/* .python-binding-row input,.python-binding-row select：最小宽度=0；高度=32px；边框=1px solid #d7e2ee；圆角=6px。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.python-binding-row input,.python-binding-row select{min-width:0;height:32px;border:1px solid #d7e2ee;border-radius:6px;padding:5px 8px;background:#fff;color:#203b59;font-size:11px;outline:none}/* .python-binding-row input:focus,.python-binding-row select:focus：阴影=0 0 0 3px rgba(50,139,232,.12)。 */
.python-binding-row input:focus,.python-binding-row select:focus{border-color:#4d9ceb;box-shadow:0 0 0 3px rgba(50,139,232,.12)}/* .python-binding-row input:disabled：背景=#edf2f7；文字颜色=#9aa8b6。 */
.python-binding-row input:disabled{background:#edf2f7;color:#9aa8b6}/* .python-binding-remove：高度=30px；边框=1px solid #f1cccc；圆角=6px；背景=#fff。 */
.python-binding-remove{height:30px;border:1px solid #f1cccc;border-radius:6px;background:#fff;color:#d34b4b;padding:4px;cursor:pointer;font-size:10px}/* .python-binding-remove:hover：背景=#fff2f2。 */
.python-binding-remove:hover{border-color:#e67d7d;background:#fff2f2}/* .python-binding-modal__code-head：外边距=18px 18px 0；内边距=0 0 12px；文字颜色=#ddecff；字号=12px。 */
.python-binding-modal__code-head{margin:18px 18px 0;padding:0 0 12px;border-bottom:1px solid rgba(159,193,228,.25);color:#ddecff;font-size:12px}/* .python-binding-modal__code-head:before：背景=#6bb3ff；阴影=0 0 0 4px rgba(107,179,255,.14)。 */
.python-binding-modal__code-head:before{background:#6bb3ff!important;box-shadow:0 0 0 4px rgba(107,179,255,.14)!important}/* .python-binding-modal__code：弹性空间分配=1；溢出处理=auto；几何变换=translateZ(0)；外边距=0。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
.python-binding-modal__code{flex:1;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;contain:layout paint;transform:translateZ(0);margin:0;padding:17px 19px;color:#d6e9ff;font:12px/1.75 "Cascadia Mono",Consolas,monospace;white-space:pre-wrap;word-break:break-word}/* .python-binding-modal__code::selection：背景=#2f6fab；文字颜色=#fff。 */
.python-binding-modal__code::selection{background:#2f6fab;color:#fff}/* .python-binding-modal :deep(.btn-cancel),.python-binding-modal :deep(.btn-ok)：高度=36px；圆角=8px；内边距=0 15px；字重=650。 */
.python-binding-modal :deep(.btn-cancel),.python-binding-modal :deep(.btn-ok){height:36px;border-radius:8px;padding:0 15px;font-weight:650}
@media(max-width:860px){/* .python-binding-modal：宽度=calc(100vw - 20px)；高度=min(900px,calc(100vh - 20px))；圆角=12px。 */
.python-binding-modal{width:calc(100vw - 20px);height:min(900px,calc(100vh - 20px));border-radius:12px}/* .python-binding-modal :deep(.mhead)：内边距=13px 16px。 */
.python-binding-modal :deep(.mhead){padding:13px 16px}/* .python-binding-modal__body：网格列分配=1fr。 */
.python-binding-modal__body{grid-template-columns:1fr}/* .python-binding-modal__panel--left：border-bottom=1px solid #dbe7f4。 */
.python-binding-modal__panel--left{border-bottom:1px solid #dbe7f4}/* .python-binding-modal__panel--right：最小高度=230px。 */
.python-binding-modal__panel--right{min-height:230px;border-left:0}/* .python-binding-modal__toolbar,.python-binding-modal__groups：padding-left=14px；padding-right=14px。 */
.python-binding-modal__toolbar,.python-binding-modal__groups{padding-left:14px;padding-right:14px}/* .python-binding-modal__summary：margin-left=14px；margin-right=14px。 */
.python-binding-modal__summary{margin-left:14px;margin-right:14px}/* .python-binding-labels：布局方式=none。 */
.python-binding-labels{display:none}/* .python-binding-row：网格列分配=1fr 1fr。 */
.python-binding-row{grid-template-columns:1fr 1fr}/* .python-binding-row select,.python-binding-row button：网格列范围=auto。 */
.python-binding-row select,.python-binding-row button{grid-column:auto}/* .python-binding-modal :deep(.mfoot)：内边距=11px 14px。 */
.python-binding-modal :deep(.mfoot){padding:11px 14px}}
/* .python-binding-vector-elements：布局方式=flex；主轴方向=column；元素间距=8px；外边距=8px 5px 0。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
.python-binding-vector-elements{display:flex;flex-direction:column;gap:8px;margin:8px 5px 0;padding:9px 10px;border:1px dashed #bdd8f0;border-radius:8px;background:#f7fbff;color:#496985;font-size:11px}/* .python-binding-vector-elements>label：布局方式=flex；交叉轴对齐=center；元素间距=8px；字重=650。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.python-binding-vector-elements>label{display:flex;align-items:center;gap:8px;font-weight:650}/* .python-binding-vector-elements>label input：宽度=96px；高度=28px；边框=1px solid #d7e2ee；圆角=6px。 */
.python-binding-vector-elements>label input{width:96px;height:28px;border:1px solid #d7e2ee;border-radius:6px;padding:4px 7px;background:#fff;color:#203b59}/* .python-binding-vector-elements__names：布局方式=grid；网格列分配=repeat(auto-fit,minmax(150px,1fr))；元素间距=7px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.python-binding-vector-elements__names{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:7px}/* .python-binding-vector-elements__names label：布局方式=flex；交叉轴对齐=center；元素间距=6px；最小宽度=0。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.python-binding-vector-elements__names label{display:flex;align-items:center;gap:6px;min-width:0}/* .python-binding-vector-elements__names input：最小宽度=0；弹性空间分配=1；高度=28px；边框=1px solid #d7e2ee。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.python-binding-vector-elements__names input{min-width:0;flex:1;height:28px;border:1px solid #d7e2ee;border-radius:6px;padding:4px 7px;background:#fff;color:#203b59;font-size:11px}
</style>
