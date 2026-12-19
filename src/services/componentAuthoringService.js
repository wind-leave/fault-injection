// 模块定位：src/services/componentAuthoringService.js。
// 公开接口：createComponentTemplateFromPython、addFaultSlotToComponentTemplate、createNodeFromComponentTemplate。
// 依赖入口：../composables/useWorkbenchState.js。
import { createSimulationBlockPythonBinding } from '../composables/useWorkbenchState.js';

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value ?? null))。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value ?? null));
}

/**
 * 数组或空（arrayOrEmpty）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? clone(value) : []。
 */
function arrayOrEmpty(value) {
  /**
   * Coordinate array or empty.
   * Return case: the result of clone or an empty array.
   * Delegates to clone.
   */
  return Array.isArray(value) ? clone(value) : [];
}

/**
 * 文本（text）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：typeof value === 'string' && value.trim() ? value.trim() : fallback。
 */
function text(value, fallback = '') {
  /**
   * Coordinate text.
   * Return case: the result of value.trim or the fallback value.
   * Delegates to value.trim.
   */
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * 解析模块名称（resolveModuleName）。
 * @param parsedInterface 解析后的接口；省略时使用 {}。
 * 返回路径：text( parsedInterface.moduleName, typeof parsedInterface.fileName === 'string' ? parsedInterface.fileName.replace(/\.py$。
 */
function resolveModuleName(parsedInterface = {}) {
  /**
   * Resolve module name.
   * Return case: the result of text.
   * Delegates to text, parsedInterface.fileName.replace.
   */
  return text(
    parsedInterface.moduleName,
    typeof parsedInterface.fileName === 'string'
      ? parsedInterface.fileName.replace(/\.py$/i, '')
      : 'python_module'
  );
}

/**
 * 解析信号标识（resolveSignalId）。
 * @param moduleName 模块名称。
 * @param item 项。
 * @param index 索引。
 * 返回路径：text(item?.signalId, `${moduleName}.${text(item?.name, `signal_${index}`)}`)。
 */
function resolveSignalId(moduleName, item, index) {
  /**
   * Resolve signal id.
   * Return case: the result of text.
   * Delegates to text.
   */
  return text(item?.signalId, `${moduleName}.${text(item?.name, `signal_${index}`)}`);
}

/**
 * 解析显示名称（resolveDisplayName）。
 * @param item 项。
 * @param fallbackName 回退值名称。
 * 返回路径：text(item?.displayName, text(item?.comment, text(item?.name, fallbackName)))。
 */
function resolveDisplayName(item, fallbackName) {
  /**
   * Resolve display name.
   * Return case: the result of text.
   * Delegates to text.
   */
  return text(item?.displayName, text(item?.comment, text(item?.name, fallbackName)));
}

/**
 * 解析侧位置（resolveSidePosition）。
 * @param item 项。
 * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : undefined。
 */
function resolveSidePosition(item) {
  /**
   * Resolve side position.
   * Return case: the numeric value or the undefined value.
   */
  const numeric = Number.parseInt(item?.sidePosition, 10);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : undefined;
}

/**
 * 映射端口列表（mapPortList）。
 * @param items 项集合。
 * @param direction 方向。
 * @param moduleName 模块名称。
 * 返回路径：arrayOrEmpty(items).map((item, index) => { const signalId = resolveSignalId(moduleName, item, index); const name = resol。
 */
function mapPortList(items, direction, moduleName) {
  /**
   * Coordinate map port list.
   * Return case: arrayOrEmpty(items).map((item, index) => { const signalId = resolveSignalId(moduleName, item, index).
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(items).map((item, index) => {
    /**
     * Callback within mapPortList for the enclosing operation.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns an object with id, portId, signalId, varName, name, displayName, type, dataType, vectorLength, comment, direction, side; spread fields preserve the supplied base record.
     * Delegates to resolveSignalId, resolveDisplayName, text.
     */
    const signalId = resolveSignalId(moduleName, item, index);
    const name = resolveDisplayName(item, `${direction}_${index}`);
    const id = text(item.id ?? item.portId, `${direction}-${index}`);

    return {
      id,
      portId: id,
      signalId,
      varName: text(item.name, `signal_${index}`),
      name,
      displayName: name,
      type: text(item.type, 'any'),
      dataType: text(item.dataType, text(item.type, 'any')),
      vectorLength: Number.isInteger(Number(item.vectorLength ?? item.length)) && Number(item.vectorLength ?? item.length) > 1
        ? Number(item.vectorLength ?? item.length)
        : undefined,
      comment: text(item.comment),
      direction,
      side: item?.side === 'left' || item?.side === 'right'
        ? item.side
        : (direction === 'input' ? 'left' : 'right'),
      ...(resolveSidePosition(item) ? { sidePosition: resolveSidePosition(item) } : {})
    };
  });
}

/**
 * 映射状态Variables（mapStateVariables）。
 * @param items 项集合。
 * @param moduleName 模块名称。
 * 返回路径：arrayOrEmpty(items).map((item, index) => { const signalId = resolveSignalId(moduleName, item, index); const name = resol。
 */
function mapStateVariables(items, moduleName) {
  /**
   * Coordinate map state variables.
   * Return case: arrayOrEmpty(items).map((item, index) => { const signalId = resolveSignalId(moduleName, item, index).
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(items).map((item, index) => {
    /**
     * Callback within mapStateVariables for the enclosing operation.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns an object with id, stateId, signalId, varName, name, displayName, type, comment.
     * Delegates to resolveSignalId, resolveDisplayName, text.
     */
    const signalId = resolveSignalId(moduleName, item, index);
    const name = resolveDisplayName(item, `middle_${index}`);
    const id = text(item.id ?? item.stateId, text(item.name, `state_${index}`));

    return {
      id,
      stateId: signalId,
      signalId,
      varName: text(item.name, `signal_${index}`),
      name,
      displayName: name,
      type: text(item.type, 'any'),
      comment: text(item.comment)
    };
  });
}

/**
 * 映射参数（mapParameters）。
 * @param inputs 输入集合。
 * @param moduleName 模块名称。
 * 返回路径：arrayOrEmpty(inputs) .filter((item) => item.default !== null && item.default !== undefined) .map((item, index) => { cons。
 */
function mapParameters(inputs, moduleName) {
  /**
   * Coordinate map parameters.
   * Return case: arrayOrEmpty(inputs) .filter((item) => item.default !== null && item.default !== undefined) .map((it.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(inputs)
    .filter((item) => item.default !== null && item.default !== undefined)
    .map((item, index) => {
      /**
       * Callback within mapParameters for the enclosing operation.
       * @param item Item supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns an object with id, parameterId, signalId, varName, name, displayName, type, default, comment.
       * Delegates to resolveSignalId, resolveDisplayName, text.
       */
      const signalId = resolveSignalId(moduleName, item, index);
      const name = resolveDisplayName(item, `parameter_${index}`);
      const id = text(item.id ?? item.parameterId, text(item.name, `parameter_${index}`));

      return {
        id,
        parameterId: `${signalId}.default`,
        signalId,
        varName: text(item.name, `signal_${index}`),
        name,
        displayName: name,
        type: text(item.type, 'any'),
        default: clone(item.default),
        comment: text(item.comment)
      };
    });
}

/**
 * enrich绑定信号标识集合（enrichBindingSignalIds）。
 * @param binding 绑定。
 * @param ports 端口集合。
 * @param stateVariables 状态Variables。
 * 返回路径：nextBinding。
 * 成员写入：nextBinding.portMapping；调用时需考虑这些状态变更。
 */
function enrichBindingSignalIds(binding, ports, stateVariables) {
  /**
   * Coordinate enrich binding signal ids.
   * Return case: the next binding value.
   * Updates member state: nextBinding.portMapping.
   * Delegates to clone, arrayOrEmpty.
   */
  const nextBinding = clone(binding);
  nextBinding.portMapping = {
    ...nextBinding.portMapping,
    inputs: arrayOrEmpty(nextBinding.portMapping?.inputs).map((item, index) => ({
      ...item,
      signalId: ports.inputs[index]?.signalId ?? item.signalId
    })),
    outputs: arrayOrEmpty(nextBinding.portMapping?.outputs).map((item, index) => ({
      ...item,
      signalId: ports.outputs[index]?.signalId ?? item.signalId
    })),
    middleVars: arrayOrEmpty(nextBinding.portMapping?.middleVars).map((item, index) => ({
      ...item,
      signalId: stateVariables[index]?.signalId ?? item.signalId
    }))
  };

  return nextBinding;
}

/**
 * 映射组件属性端口集合（mapPropsPorts）。
 * @param items 项集合。
 * @param defaultSide 默认侧。
 * 返回路径：arrayOrEmpty(items).map((item) => ({ signalId: item.signalId, varName: item.varName, name: item.displayName, displayName。
 */
function mapPropsPorts(items, defaultSide) {
  /**
   * Coordinate map props ports.
   * Return case: arrayOrEmpty(items).map((item) => ({ signalId: item.signalId, varName: item.varName, name: item.disp.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(items).map((item) => ({
    signalId: item.signalId,
    varName: item.varName,
    name: item.displayName,
    displayName: item.displayName,
    type: item.type,
    dataType: item.dataType,
    vectorLength: item.vectorLength,
    comment: item.comment,
    side: item?.side === 'left' || item?.side === 'right'
      ? item.side
      : defaultSide,
    ...(resolveSidePosition(item) ? { sidePosition: resolveSidePosition(item) } : {})
  }));
}

/**
 * 创建组件模板从Python（createComponentTemplateFromPython）。
 * @param { templateId, displayName, category = '仿真模块', geometry = 'rect', parsedInterface } 按字段解构的输入；省略时使用 {}。
 * 返回字段：templateId（模板标识）、type（类型）、displayName（显示名称）、category（category）、geometry（geometry）、ports（端口集合）、parameters（参数）、stateVariables（状态Variables）、pythonBinding（Python绑定）、faultSlots（故障Slots）。
 * 分支条件：!templateId；满足时进入对应处理路径。
 * 分支条件：!parsedInterface?.entryFunction；满足时进入对应处理路径。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function createComponentTemplateFromPython({
  templateId,
  displayName,
  category = '仿真模块',
  geometry = 'rect',
  parsedInterface
} = {}) {
  /**
   * Create component template from python.
   * Return case: an object with templateId, type, displayName, category, geometry, ports, parameters, stateVariables, pythonBinding, faultSlots.
   * Delegates to clone, resolveModuleName, mapPortList.
   * Delegates to mapStateVariables, enrichBindingSignalIds, createSimulationBlockPythonBinding.
   * Delegates to text, mapParameters.
   * Throws new Error('Missing templateId').
   * Throws new Error('Missing parsed Python entry function').
   */
  if (!templateId) {
    throw new Error('Missing templateId');
  }
  if (!parsedInterface?.entryFunction) {
    throw new Error('Missing parsed Python entry function');
  }

  const safeParsedInterface = clone(parsedInterface);
  const moduleName = resolveModuleName(safeParsedInterface);
  const ports = {
    inputs: mapPortList(safeParsedInterface.inputs, 'input', moduleName),
    outputs: mapPortList(safeParsedInterface.outputs, 'output', moduleName)
  };
  const stateVariables = mapStateVariables(safeParsedInterface.middleVars, moduleName);
  const pythonBinding = enrichBindingSignalIds(
    createSimulationBlockPythonBinding(safeParsedInterface, { moduleCategory: category }),
    ports,
    stateVariables
  );

  return {
    templateId,
    type: 'simulation_block',
    displayName: text(displayName, safeParsedInterface.description ?? templateId),
    category,
    geometry,
    ports,
    parameters: mapParameters(safeParsedInterface.inputs, moduleName),
    stateVariables,
    pythonBinding,
    faultSlots: []
  };
}

/**
 * 添加故障槽位转换为组件模板（addFaultSlotToComponentTemplate）。
 * @param template 模板。
 * @param slot 槽位。
 * 返回路径：nextTemplate。
 * 分支条件：!slotId；满足时进入对应处理路径。
 * 成员写入：nextSlot.displayName、nextSlot.slotName、nextSlot.kind、nextSlot.allowedFaultTypeIds、nextTemplate.faultSlots；调用时需考虑这些状态变更。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function addFaultSlotToComponentTemplate(template, slot) {
  /**
   * Add fault slot to component template.
   * Return case: the next template value.
   * Updates member state: nextSlot.displayName, nextSlot.slotName, nextSlot.kind.
   * Updates member state: nextSlot.allowedFaultTypeIds, nextTemplate.faultSlots.
   * Delegates to clone, text, arrayOrEmpty.
   * Delegates to existingSlots.findIndex, existingSlots.map.
   * Throws new Error('Missing slotId').
   */
  const nextTemplate = clone(template);
  const nextSlot = clone(slot);
  const slotId = nextSlot?.slotId;

  if (!slotId) {
    throw new Error('Missing slotId');
  }

  nextSlot.displayName = text(nextSlot.displayName ?? nextSlot.slotName, slotId);
  nextSlot.slotName = text(nextSlot.slotName ?? nextSlot.displayName, slotId);
  nextSlot.kind = text(nextSlot.kind, 'output_signal');
  nextSlot.allowedFaultTypeIds = arrayOrEmpty(nextSlot.allowedFaultTypeIds ?? nextSlot.allowedFaultIds);
  delete nextSlot.allowedFaultIds;

  const existingSlots = arrayOrEmpty(nextTemplate.faultSlots);
  const index = existingSlots.findIndex((item) => item?.slotId === slotId);
  nextTemplate.faultSlots = index === -1
    ? [...existingSlots, nextSlot]
    : existingSlots.map((item, itemIndex) => (itemIndex === index ? nextSlot : item));

  return nextTemplate;
}

/**
 * 创建节点从组件模板（createNodeFromComponentTemplate）。
 * @param template 模板。
 * @param { id, x = 0, y = 0 } 按字段解构的输入；省略时使用 {}。
 * 返回字段：id（标识）、templateId（模板标识）、type（类型）、x（x）、y（y）、w（w）、h（h）、geometry（geometry）、props（props）、ports（端口集合）、parameters（参数）、stateVariables（状态Variables）、faultSlots（故障Slots）、pythonBinding（Python绑定）。
 * 分支条件：!id；满足时进入对应处理路径。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function createNodeFromComponentTemplate(template, { id, x = 0, y = 0 } = {}) {
  /**
   * Create node from component template.
   * Return case: an object with id, templateId, type, x, y, w, h, geometry, props, ports, parameters, stateVariables and additional fields.
   * Delegates to clone, arrayOrEmpty, mapPropsPorts.
   * Throws new Error('Missing id').
   */
  const safeTemplate = clone(template);

  if (!id) {
    throw new Error('Missing id');
  }

  return {
    id,
    templateId: safeTemplate.templateId,
    type: 'simulation_block',
    x,
    y,
    w: 176,
    h: 96,
    geometry: safeTemplate.geometry ?? 'rect',
    props: {
      name: safeTemplate.displayName,
      moduleType: safeTemplate.category ?? '仿真模块',
      geometry: safeTemplate.geometry ?? 'rect',
      parameters: arrayOrEmpty(safeTemplate.parameters),
      inputs: mapPropsPorts(safeTemplate.ports?.inputs, 'left'),
      outputs: mapPropsPorts(safeTemplate.ports?.outputs, 'right'),
      middleVars: mapPropsPorts(safeTemplate.stateVariables)
    },
    ports: clone(safeTemplate.ports),
    parameters: arrayOrEmpty(safeTemplate.parameters),
    stateVariables: arrayOrEmpty(safeTemplate.stateVariables),
    faultSlots: arrayOrEmpty(safeTemplate.faultSlots),
    pythonBinding: {
      ...clone(safeTemplate.pythonBinding),
      bound: true
    }
  };
}
