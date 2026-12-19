// 模块定位：src/services/componentRegistry.js。
// 公开接口：createPythonSimulationComponent、COMPONENT_GROUPS、SIMULATION_MENU_SECTIONS、ELECTRICAL_MENU_SECTIONS、COMPONENT_REGISTRY、buildComponentLibraryFromRegistry、getPaletteGroups、getPaletteMenuSections、getSimulationMenuSections、getElectricalMenuSections。
// 依赖入口：./signalSourceDomainService.js、../constants/displayConsoleConfig.js。
import { createSignalSourceProps } from './signalSourceDomainService.js';
import {
  DISPLAY_CONSOLE_INPUTS,
  DISPLAY_CONSOLE_PRESETS,
  createDisplayConsoleConfig
} from '../constants/displayConsoleConfig.js';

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
  return JSON.parse(JSON.stringify(value));
}

/**
 * 参数默认值集合（parameterDefaultValues）。
 * @param parameters 参数；省略时使用 []。
 * 返回路径：Object.fromEntries(parameters .map((parameter) => { const key = String(parameter?.key ?? '').trim(); const rawValue = pa。
 */
function parameterDefaultValues(parameters = []) {
  /**
   * Coordinate parameter default values.
   * Return case: the result of Object.fromEntries.
   * Delegates to parameters.map.
   */
  return Object.fromEntries(parameters
    .map((parameter) => {
      /**
       * Callback for parameters.map within parameterDefaultValues.
       * @param parameter Parameter supplied by the caller.
       * @returns an array of 2 entries.
       * Delegates to rawValue.map, value.every.
       */
      const key = String(parameter?.key ?? '').trim();
      const rawValue = parameter?.default;
      if (Array.isArray(rawValue)) {
        const value = rawValue.map(Number);
        return [key, value.every(Number.isFinite) ? value : undefined];
      }
      const value = Number(rawValue);
      return [key, Number.isFinite(value) ? value : undefined];
    })
    .filter(([key, value]) => key && value !== undefined));
}

/**
 * 默认物理参数故障槽位集合（defaultPhysicalParameterFaultSlots）。
 * @param parameters 参数；省略时使用 []。
 * 返回路径：parameters.flatMap((parameter) => { const key = String(parameter?.key ?? '').trim(); if (!key) return []; return [{ slot。
 */
function defaultPhysicalParameterFaultSlots(parameters = []) {
  /**
   * Coordinate default physical parameter fault slots.
   * Return case: the result of parameters.flatMap.
   * Delegates to parameters.flatMap.
   */
  return parameters.flatMap((parameter) => {
    /**
     * Callback for parameters.flatMap within defaultPhysicalParameterFaultSlots.
     * @param parameter Parameter supplied by the caller.
     * @returns an empty array.
     * @returns an array of 1 entries.
     * Early exit when !key: an empty array.
     */
    const key = String(parameter?.key ?? '').trim();
    if (!key) return [];
    return [{
      slotId: `physical:parameter:${key}`,
      slotName: String(parameter?.name ?? key),
      layer: 'physical',
      targetField: `params.${key}`,
      bindingObject: key,
      targetVariable: key,
      parameterKey: key,
      ...(parameter?.unit ? { unit: parameter.unit } : {})
    }];
  });
}

/**
 * 合并故障槽位集合（mergeFaultSlots）。
 * @param defaultSlots 默认槽位集合；省略时使用 []。
 * @param configuredSlots configured槽位集合；省略时使用 []。
 * 返回路径：[...slotsByTarget.values()]。
 */
function mergeFaultSlots(defaultSlots = [], configuredSlots = []) {
  /**
   * Coordinate merge fault slots.
   * Return case: an array of 1 entries.
   * Delegates to slotsByTarget.values.
   */
  const slotsByTarget = new Map();
  [...defaultSlots, ...configuredSlots].forEach((slot) => {
    /**
     * Callback within mergeFaultSlots for the enclosing operation.
     * @param slot Slot supplied by the caller.
     * @returns undefined.
     * Early exit when !slot: undefined.
     * Updates member state: slotsByTarget.
     * Delegates to slotsByTarget.set.
     */
    if (!slot) return;
    const key = `${slot.layer ?? ''}:${slot.targetField || slot.slotId || ''}`;
    // Explicit component slots override the generated default for the same
    // parameter while preserving intentionally distinct targets.
    slotsByTarget.set(key, slot);
  });
  return [...slotsByTarget.values()];
}

/**
 * 仿真组件最小值宽度（SIMULATION_COMPONENT_MIN_WIDTH）。
 * 初始值：196。
 */
const SIMULATION_COMPONENT_MIN_WIDTH = 196;
/**
 * 仿真组件最小值高度（SIMULATION_COMPONENT_MIN_HEIGHT）。
 * 初始值：116。
 */
const SIMULATION_COMPONENT_MIN_HEIGHT = 116;
/**
 * 仿真组件最大值宽度（SIMULATION_COMPONENT_MAX_WIDTH）。
 * 初始值：320。
 */
const SIMULATION_COMPONENT_MAX_WIDTH = 320;
/**
 * 仿真组件最大值高度（SIMULATION_COMPONENT_MAX_HEIGHT）。
 * 初始值：2400。
 */
const SIMULATION_COMPONENT_MAX_HEIGHT = 2400;

/**
 * 正维度（positiveDimension）。
 * @param value 值。
 * 返回路径：Number.isFinite(dimension) && dimension > 0 ? Math.round(dimension) : null。
 */
function positiveDimension(value) {
  /**
   * Coordinate positive dimension.
   * Return case: the result of Math.round or null.
   */
  const dimension = Number(value);
  return Number.isFinite(dimension) && dimension > 0 ? Math.round(dimension) : null;
}

/**
 * 解析仿真组件Dimensions（resolveSimulationComponentDimensions）。
 * @param inputs 输入集合。
 * @param outputs 输出集合。
 * @param width 宽度。
 * @param height 高度。
 * 返回字段：width（宽度）、height（高度）。
 */
function resolveSimulationComponentDimensions(inputs, outputs, width, height) {
  /**
   * Resolve simulation component dimensions.
   * Return case: an object with width, height.
   * Delegates to positiveDimension.
   */
  const portCount = Math.max(inputs.length, outputs.length, 1);
  const automaticWidth = Math.min(
    SIMULATION_COMPONENT_MAX_WIDTH,
    SIMULATION_COMPONENT_MIN_WIDTH + Math.max(0, portCount - 2) * 16
  );
  const automaticHeight = Math.min(
    SIMULATION_COMPONENT_MAX_HEIGHT,
    Math.max(SIMULATION_COMPONENT_MIN_HEIGHT, 76 + portCount * 32)
  );
  return {
    width: positiveDimension(width) ?? automaticWidth,
    height: positiveDimension(height) ?? automaticHeight
  };
}

/**
 * 创建显示控制台模板集合（createDisplayConsoleTemplates）。
 * 返回路径：Object.fromEntries(Object.entries(DISPLAY_CONSOLE_PRESETS).map(([templateId, preset]) => { const displayConfig = createD。
 */
function createDisplayConsoleTemplates() {
  /**
   * Create display console templates.
   * Return case: the result of Object.fromEntries.
   */
  return Object.fromEntries(Object.entries(DISPLAY_CONSOLE_PRESETS).map(([templateId, preset]) => {
    /**
     * Callback within createDisplayConsoleTemplates for the enclosing operation.
     * @param [templateId, preset] [template id, preset] supplied by the caller.
     * @returns an array of 2 entries.
     * Delegates to createDisplayConsoleConfig, templateId.match, displayConfig.inputs.map.
     */
    const displayConfig = createDisplayConsoleConfig(preset);
    const consoleNumber = templateId.match(/_(\d+)$/)?.[1] ?? '';
    return [templateId, {
      type: templateId,
      nodeType: 'display_console',
      templateId,
      group: 'display-control',
      label: preset.name || templateId,
      badge: '显控',
      className: 'b-display-console',
      width: 196,
      height: 118,
      palette: {
        icon: consoleNumber ? `显${consoleNumber}` : '显',
        iconClass: 'display-control'
      },
      defaults: {
        name: preset.name || templateId,
        consoleType: '射频参数显控',
        displayConfig,
        inputPortNames: displayConfig.inputs.map((item) => item.label)
      }
    }];
  }));
}

/**
 * 显示控制台模板集合（DISPLAY_CONSOLE_TEMPLATES）。
 * 初始化来源：createDisplayConsoleTemplates；调用结果作为该变量的初始值。
 */
const DISPLAY_CONSOLE_TEMPLATES = createDisplayConsoleTemplates();

/**
 * Build a Python-backed simulation component from one concise interface
 * definition.  The workbench still receives its legacy `defaults`, `ports`
 * and `pythonBinding.portMapping` shapes, but component authors only describe
 * each signal and parameter once.
 */
export function createPythonSimulationComponent({
  type,
  group = 'simulation',
  simulationMenu,
  simulationMenuLabel,
  paletteMenu,
  paletteMenuLabel,
  label,
  moduleType,
  inputs = [],
  outputs = [],
  parameters = [],
  rawSource,
  description = `${label}模型`,
  entryFunction = 'process',
  executionMode = 'mock',
  sourceKind = 'builtin',
  moduleId = type,
  fileName = `${moduleId}.py`,
  badge = '仿真',
  className = 'b-sim',
  width,
  height,
  title,
  palette = { icon: '仿', iconClass: 'simulation' },
  powerInputs = [{ name: '电源输入', type: '电源', voltage: '28V' }],
  powerOutputs = [{ name: '电源地', type: '电源', voltage: '0V' }],
  requiresPower = true,
  ffunctionNote = '',
  faultSlots = []
}) {
  // Simulation components use a supply terminal only; ground terminals are
  // no longer part of their public interface.
  /**
   * Create python simulation component.
   * Return case: an object with type, nodeType, templateId, group, label, badge, className, width, height, palette, defaults, ports and additional fields; spread fields preserve the supplied base record.
   * Delegates to powerInputs.map, resolveSimulationComponentDimensions, mergeFaultSlots.
   * Delegates to defaultPhysicalParameterFaultSlots, inputs.map, outputs.map.
   * Delegates to parameters.map, clone, parameterDefaultValues.
   */
  powerOutputs = [];
  if (!requiresPower) powerInputs = [];
  powerInputs = powerInputs.map((port) => ({ ...port, supplyType: port.supplyType === 'AC' ? 'AC' : 'DC' }));
  const dimensions = resolveSimulationComponentDimensions(inputs, outputs, width, height);
  const resolvedFaultSlots = mergeFaultSlots(
    defaultPhysicalParameterFaultSlots(parameters),
    faultSlots
  );
  /**
   * 判断向量（isVector）。
   * @param item 项。
   * 返回路径：item.collectionKind === 'vector' || item.dataType === 'vector' || item.type === 'vector' || item.type === '向量'。
   */
  const isVector = (item) => item.collectionKind === 'vector'
    || item.dataType === 'vector' || item.type === 'vector' || item.type === '向量';
  /**
   * 判断复数包络（isComplexEnvelope）。
   * @param item 项。
   * 返回路径：['rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'].includes(typeName)。
   */
  const isComplexEnvelope = (item) => {
    /**
     * Determine complex envelope.
     * @param item Item supplied by the caller.
     * @returns ['rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'].includes(typeN.
     */
    const typeName = String(item?.dataType ?? item?.type ?? '').trim().toLowerCase();
    return ['rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'].includes(typeName);
  };
  /**
   * 信号类型（signalType）。
   * @param item 项。
   * 返回路径：item.type ?? (isVector(item) ? 'vector' : 'float')。
   */
  const signalType = (item) => item.type ?? (isVector(item) ? 'vector' : 'float');
  /**
   * 显示类型（displayType）。
   * @param item 项。
   * 返回路径：item.displayType ?? (isVector(item) ? '向量' : '标量')。
   */
  const displayType = (item) => item.displayType ?? (isVector(item) ? '向量' : '标量');
  /**
   * 侧位置（sidePosition）。
   * @param item 项。
   * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : undefined。
   */
  const sidePosition = (item) => {
    /**
     * Coordinate side position.
     * @param item Item supplied by the caller.
     * @returns the numeric value or the undefined value.
     */
    const numeric = Number.parseInt(item?.sidePosition, 10);
    return Number.isInteger(numeric) && numeric > 0 ? numeric : undefined;
  };
  /**
   * 向量Contract（vectorContract）。
   * @param item 项。
   * 返回字段：vectorLength（向量Length）。
   * 分支条件：!isVector(item) || !Number.isInteger(item.vectorLength) || item.vectorLength < 1；满足时进入对应处理路径。
   */
  const vectorContract = (item) => {
    /**
     * Coordinate vector contract.
     * @param item Item supplied by the caller.
     * @returns an object with .
     * @returns an object with vectorLength; spread fields preserve the supplied base record.
     * Early exit when !isVector(item) || !Number.isInteger(item.vectorLength) || item.vectorLength < 1: an object with .
     * Delegates to isVector, item.vectorElementNames.map, isComplexEnvelope.
     */
    if (!isVector(item) || !Number.isInteger(item.vectorLength) || item.vectorLength < 1) {
      return {};
    }
    const vectorElementNames = Array.isArray(item.vectorElementNames)
      ? item.vectorElementNames.map((name) => String(name ?? '').trim()).slice(0, item.vectorLength)
      : [];
    return {
      ...(isComplexEnvelope(item) ? {} : { dataType: 'vector' }),
      vectorLength: item.vectorLength,
      ...(vectorElementNames.length ? { vectorElementNames } : {})
    };
  };
  /**
   * 标量元素Contract（scalarElementContract）。
   * @param item 项。
   * 返回路径：elementName ? { elementNames: [elementName] } : {}。
   * 分支条件：isVector(item)；满足时进入对应处理路径。
   */
  const scalarElementContract = (item) => {
    /**
     * Coordinate scalar element contract.
     * @param item Item supplied by the caller.
     * @returns an object with .
     * @returns an object with elementNames or an object with .
     * Early exit when isVector(item): an object with .
     * Delegates to isVector.
     */
    if (isVector(item)) {
      return {};
    }
    const elementName = String(
      (Array.isArray(item.elementNames) ? item.elementNames[0] : item.elementName) ?? ''
    ).trim();
    return elementName ? { elementNames: [elementName] } : {};
  };
  /**
   * 复数包络Contract（complexEnvelopeContract）。
   * @param item 项。
   * 返回字段：dataType（数据类型）。
   * 分支条件：!isComplexEnvelope(item)；满足时进入对应处理路径。
   */
  const complexEnvelopeContract = (item) => {
    /**
     * Coordinate complex envelope contract.
     * @param item Item supplied by the caller.
     * @returns an object with .
     * @returns an object with dataType; spread fields preserve the supplied base record.
     * Early exit when !isComplexEnvelope(item): an object with .
     * Delegates to isComplexEnvelope.
     */
    if (!isComplexEnvelope(item)) {
      return {};
    }
    return {
      dataType: 'rf_complex_envelope',
      ...(item.collectionKind === 'vector' ? { collectionKind: 'vector' } : {})
    };
  };
  /**
   * 生成端口（makePort）。
   * @param item 项。
   * @param direction 方向。
   * @param index 索引。
   * 返回字段：id（标识）、portId（端口标识）、signalId（信号标识）、varName（var名称）、name（名称）、displayName（显示名称）、type（类型）、side（side）、direction（direction）。
   * 分支条件：!portId；满足时进入对应处理路径。
   * 显式抛错：Error；由上层调用链处理失败结果。
   */
  const makePort = (item, direction, index) => {
    /**
     * Coordinate make port.
     * @param item Item supplied by the caller.
     * @param direction Port or connection direction selected by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns an object with id, portId, signalId, varName, name, displayName, type, side, direction; spread fields preserve the supplied base record.
     * Delegates to signalType, vectorContract, scalarElementContract.
     * Delegates to complexEnvelopeContract, sidePosition.
     * Throws new Error(`${type}.${direction}s[${index}].portId is required`).
     */
    const portId = String(item.portId ?? '').trim();
    if (!portId) {
      throw new Error(`${type}.${direction}s[${index}].portId is required`);
    }
    return {
      id: String(item.id ?? portId),
      portId,
      signalId: `${type}.${item.varName}`,
      varName: item.varName,
      name: item.name,
      displayName: item.name,
      type: signalType(item),
      ...vectorContract(item),
      ...scalarElementContract(item),
      ...complexEnvelopeContract(item),
      ...(item.allowsVector ? { allowsVector: true } : {}),
      side: item.side === 'left' || item.side === 'right'
        ? item.side
        : (direction === 'input' ? 'left' : 'right'),
      ...(sidePosition(item) ? { sidePosition: sidePosition(item) } : {}),
      ...(item.unit ? { unit: item.unit } : {}),
      direction
    };
  };
  /**
   * 生成绑定端口（makeBindingPort）。
   * @param port 端口。
   * @param item 项。
   * @param connected connected；省略时使用 false。
   * 返回字段：portId（端口标识）、signalId（信号标识）、varName（var名称）、displayName（显示名称）、type（类型）、comment（comment）。
   */
  const makeBindingPort = (port, item, connected = false) => ({
    portId: port.portId,
    signalId: port.signalId,
    varName: port.varName,
    displayName: port.displayName,
    type: port.type,
    ...(port.dataType ? { dataType: port.dataType } : {}),
    ...(port.collectionKind ? { collectionKind: port.collectionKind } : {}),
    ...(port.allowsVector ? { allowsVector: true } : {}),
    ...(port.vectorLength ? { vectorLength: port.vectorLength } : {}),
    ...(port.side ? { side: port.side } : {}),
    ...(port.sidePosition ? { sidePosition: port.sidePosition } : {}),
    ...(Array.isArray(port.vectorElementNames) && port.vectorElementNames.length
      ? { vectorElementNames: clone(port.vectorElementNames) }
      : {}),
    ...(Array.isArray(port.elementNames) && port.elementNames.length
      ? { elementNames: clone(port.elementNames.slice(0, 1)) }
      : {}),
    ...(item.default === undefined ? {} : { default: item.default }),
    comment: item.name,
    ...(connected ? { connected: false } : {})
  });
  const ports = {
    inputs: inputs.map((item, index) => makePort(item, 'input', index)),
    outputs: outputs.map((item, index) => makePort(item, 'output', index))
  };
  const parsedInterface = {
    fileName,
    moduleName: moduleId,
    description,
    entryFunction,
    inputs: [
      ...inputs.map((item) => ({
        name: item.varName,
        displayName: item.name,
        type: signalType(item),
        ...vectorContract(item),
        ...scalarElementContract(item),
        ...complexEnvelopeContract(item),
        comment: item.name,
        ...(item.side ? { side: item.side } : {}),
        ...(sidePosition(item) ? { sidePosition: sidePosition(item) } : {}),
        default: null
      })),
      ...parameters.map((item) => ({
        name: item.key,
        displayName: item.name,
        type: signalType(item),
        comment: item.name,
        default: item.default,
        parameter: true
      }))
    ],
    outputs: outputs.map((item) => ({
      name: item.varName,
      displayName: item.name,
        type: signalType(item),
        ...vectorContract(item),
        ...scalarElementContract(item),
        ...complexEnvelopeContract(item),
        comment: item.name,
        ...(item.side ? { side: item.side } : {}),
        ...(sidePosition(item) ? { sidePosition: sidePosition(item) } : {})
    })),
    middleVars: [],
    ...(rawSource ? { rawSource } : {})
  };

  return {
    type,
    nodeType: 'simulation_block',
    templateId: type,
    group,
    ...(simulationMenu ? { simulationMenu } : {}),
    ...(simulationMenuLabel ? { simulationMenuLabel } : {}),
    ...(paletteMenu ? { paletteMenu } : {}),
    ...(paletteMenuLabel ? { paletteMenuLabel } : {}),
    label,
    badge,
    className,
    width: dimensions.width,
    height: dimensions.height,
    ...(title ? { title } : {}),
    palette,
    defaults: {
      name: label,
      moduleType,
      inputs: inputs.map((item) => ({
        name: item.name,
        type: displayType(item),
        ...vectorContract(item),
        ...scalarElementContract(item),
        ...complexEnvelopeContract(item),
        varName: item.varName,
        side: item.side === 'left' || item.side === 'right' ? item.side : 'left',
        ...(sidePosition(item) ? { sidePosition: sidePosition(item) } : {}),
        ...(item.unit ? { unit: item.unit } : {})
      })),
      outputs: outputs.map((item) => ({
        name: item.name,
        type: displayType(item),
        ...vectorContract(item),
        ...scalarElementContract(item),
        ...complexEnvelopeContract(item),
        varName: item.varName,
        side: item.side === 'left' || item.side === 'right' ? item.side : 'right',
        ...(sidePosition(item) ? { sidePosition: sidePosition(item) } : {}),
        ...(item.unit ? { unit: item.unit } : {})
      })),
      middleVars: [],
      requiresPower,
      powerInputs: clone(powerInputs),
      powerOutputs: clone(powerOutputs),
      parameters: clone(parameters),
      parameterValues: parameterDefaultValues(parameters),
      ffunctionNote
    },
    ports,
    pythonBinding: {
      bound: true,
      // Built-in modules are registered by the simulation backend, so they
      // deliberately do not carry a copy of their Python source in every
      // workbench node.  Mark them explicitly to keep save/import from
      // mistaking the binding for an incomplete custom module.
      sourceKind,
      moduleId,
      fileName,
      moduleName: moduleId,
      moduleCategory: moduleType,
      description,
      entryFunction,
      parsedInterface,
      ...(rawSource ? { rawSource } : {}),
      executionMode,
      portMapping: {
        inputs: ports.inputs.map((port, index) => makeBindingPort(port, { ...inputs[index], default: null }, true)),
        outputs: ports.outputs.map((port, index) => makeBindingPort(port, outputs[index])),
        middleVars: []
      }
    },
    // The legacy canvas copies template slots only when a node is created.
    // Seed parameter slots here so a newly placed component can receive a
    // physical-layer fault immediately, without an extra “save slots” action.
    faultSlots: clone(resolvedFaultSlots)
  };
}

/**
 * 组件GROUPS（COMPONENT_GROUPS）。
 * 按声明顺序保存 8 个初始条目；消费者可据此保持配置顺序。
 */
export const COMPONENT_GROUPS = [
  { id: 'signals', label: '系统信号', icon: '信', tone: 'system', defaultOpen: true },
  { id: 'electrical', label: '电气组件', icon: '电', tone: 'system', defaultOpen: true, componentsVisible: true, externalOnly: true },
  { id: 'simulation', label: '仿真组件', icon: '仿', tone: 'system', defaultOpen: true, componentsVisible: true, externalOnly: true },
  { id: 'subsystem', label: '子系统', icon: '子', tone: 'system', defaultOpen: true },
  { id: 'faults', label: '故障组件', icon: '故', tone: 'fault', defaultOpen: true },
  { id: 'instruments', label: '测量仪器', icon: '测', tone: 'instrument', defaultOpen: true },
  { id: 'display-control', label: '显控组件', icon: '显', tone: 'system', defaultOpen: true },
  { id: 'can-lines', label: '总线与连接', icon: '线', tone: 'link', defaultOpen: true }
];

// 仿真组件在左侧工具箱中的二级菜单。新增模板时只需设置
// `simulationMenu`，即可自动归入对应分类。
/**
 * 仿真菜单区域集合（SIMULATION_MENU_SECTIONS）。
 * 按声明顺序保存 2 个初始条目；消费者可据此保持配置顺序。
 */
export const SIMULATION_MENU_SECTIONS = [
  { id: 'signal-processing', label: '信号处理模型', icon: '信', defaultOpen: true },
  { id: 'rf-signal', label: '射频信号模型', icon: 'RF', defaultOpen: true }
];

// 电气组件使用与仿真组件相同的折叠二级菜单机制。新增电气模板时，
// 设置 `paletteMenu` 即可归入对应类别。
/**
 * 电气菜单区域集合（ELECTRICAL_MENU_SECTIONS）。
 * 按声明顺序保存 2 个初始条目；消费者可据此保持配置顺序。
 */
export const ELECTRICAL_MENU_SECTIONS = [
  { id: 'power-source', label: '电源模块', icon: '源', defaultOpen: true },
  { id: 'power-conversion', label: '电能变换', icon: '变', defaultOpen: true }
];

/**
 * 创建Blank子系统模板（createBlankSubsystemTemplate）。
 * @param templateId 模板标识。
 * @param name 名称。
 * @param subsystemId 子系统标识。
 * 返回字段：type（类型）、nodeType（节点类型）、templateId（模板标识）、group（分组）、label（标签）、badge（badge）、className（class名称）、width（宽度）、height（高度）、palette（组件面板）、defaults（defaults）。
 */
function createBlankSubsystemTemplate(templateId, name, subsystemId) {
  /**
   * Create blank subsystem template.
   * Return case: an object with type, nodeType, templateId, group, label, badge, className, width, height, palette, defaults.
   */
  return {
    type: templateId,
    nodeType: 'subsystem_block',
    templateId,
    group: 'subsystem',
    label: name,
    badge: '子系统',
    className: 'b-subsystem',
    width: 180,
    height: 92,
    palette: { icon: '子', iconClass: 'subsystem' },
    defaults: { name, subsystemId, description: '', targetCanvasId: '' }
  };
}

/**
 * 组件注册表（COMPONENT_REGISTRY）。
 * 字段索引：signal_source、signal_source_digital、signal_source_command、signal_source_rf、electrical_ac_power_source、electrical_dc_power_source、electrical_dc_boost、electrical_ac_dc_matching、electrical_ground、middle_var_assign、flow_block、gain_block、sum_block、mux_block、simulation_block、vector2_passthrough。
 */
export const COMPONENT_REGISTRY = {
  // 信号源（signal_source）：使用嵌套对象保存该项配置。
  signal_source: {
    type: 'signal_source',
    nodeType: 'signal_source',
    group: 'signals',
    label: '模拟信号源',
    badge: '模拟',
    className: 'b-source',
    width: 164,
    height: 84,
    palette: {
      icon: 'A',
      iconClass: 'source'
    },
    defaults: createSignalSourceProps('analog')
  },
  // 信号源digital（signal_source_digital）：使用嵌套对象保存该项配置。
  signal_source_digital: {
    type: 'signal_source_digital',
    nodeType: 'signal_source',
    group: 'signals',
    label: '数字信号源',
    badge: '数字',
    className: 'b-source',
    width: 164,
    height: 84,
    palette: {
      icon: 'D',
      iconClass: 'source'
    },
    defaults: createSignalSourceProps('digital')
  },
  // 信号源命令（signal_source_command）：使用嵌套对象保存该项配置。
  signal_source_command: {
    type: 'signal_source_command',
    nodeType: 'signal_source',
    group: 'signals',
    label: '指令信号源',
    badge: '指令',
    className: 'b-source',
    width: 164,
    height: 84,
    palette: {
      visible: false,
      icon: 'C',
      iconClass: 'source'
    },
    defaults: createSignalSourceProps('command')
  },
  // 信号源射频（signal_source_rf）：使用嵌套对象保存该项配置。
  signal_source_rf: {
    type: 'signal_source_rf',
    nodeType: 'signal_source',
    group: 'signals',
    label: '射频信号源',
    badge: '射频',
    className: 'b-source',
    width: 164,
    height: 84,
    palette: {
      icon: 'RF',
      iconClass: 'source'
    },
    defaults: createSignalSourceProps('rf')
  },
  // 电气交流功率源（electrical_ac_power_source）：由 createPythonSimulationComponent({ type: 'electrical_ac_power_source', group: 'electrical', paletteMe 提供。
  electrical_ac_power_source: createPythonSimulationComponent({
    type: 'electrical_ac_power_source',
    group: 'electrical',
    paletteMenu: 'power-source',
    label: '交流电源模块',
    moduleType: '电气电源模型',
    title: '输出可配置幅值与频率的交流电压',
    palette: { icon: 'AC', iconClass: 'electrical' },
    description: '交流电源仿真组件，输出单路交流电压。',
    inputs: [],
    outputs: [
      { portId: 'output-0', name: '交流电输出', varName: 'ac_output', type: 'float', unit: 'VAC' }
    ],
    parameters: [
      { key: 'voltage_rms', name: '有效值电压', default: 220, min: 0, unit: 'V' },
      { key: 'frequency_hz', name: '频率', default: 50, min: 0, unit: 'Hz' },
      { key: 'phase_deg', name: '初始相位', default: 0, min: -360, max: 360, unit: '°' }
    ],
    powerInputs: [],
    powerOutputs: [],
    ffunctionNote: '按设定有效值、频率和相位输出正弦交流电压。',
    executionMode: 'backend'
  }),
  // 电气直流功率源（electrical_dc_power_source）：由 createPythonSimulationComponent({ type: 'electrical_dc_power_source', group: 'electrical', paletteMe 提供。
  electrical_dc_power_source: createPythonSimulationComponent({
    type: 'electrical_dc_power_source',
    group: 'electrical',
    paletteMenu: 'power-source',
    label: '直流电源模块',
    moduleType: '电气电源模型',
    title: '输出可配置额定电压的稳定直流电压',
    palette: { icon: 'DC', iconClass: 'electrical' },
    description: '直流电源仿真组件，输出单路稳定直流电压。',
    inputs: [],
    outputs: [
      { portId: 'output-0', name: '直流电输出', varName: 'dc_output', type: 'float', unit: 'VDC' }
    ],
    parameters: [
      { key: 'output_voltage', name: '输出电压', default: 28, min: 0, max: 1000000, unit: 'V' }
    ],
    powerInputs: [],
    powerOutputs: [],
    ffunctionNote: '按设定输出稳定的直流电压。',
    executionMode: 'backend'
  }),
  // 电气直流boost（electrical_dc_boost）：由 createPythonSimulationComponent({ type: 'electrical_dc_boost', group: 'electrical', paletteMenu: 'po 提供。
  electrical_dc_boost: createPythonSimulationComponent({
    type: 'electrical_dc_boost',
    group: 'electrical',
    paletteMenu: 'power-conversion',
    label: '直流升压模块',
    moduleType: '电气变换模型',
    title: '单路直流电压输入，经升压后输出单路直流电压',
    palette: { icon: 'DC↑', iconClass: 'electrical' },
    description: '直流升压仿真组件，输入和输出均为直流电。',
    inputs: [
      { portId: 'input-0', name: '直流电输入', varName: 'dc_input', type: 'float', unit: 'VDC' }
    ],
    outputs: [
      { portId: 'output-0', name: '直流电输出', varName: 'dc_output', type: 'float', unit: 'VDC' }
    ],
    parameters: [
      { key: 'boost_ratio', name: '升压倍率', default: 2, min: 0, max: 100 },
      { key: 'efficiency', name: '转换效率', default: 0.95, min: 0, max: 1 }
    ],
    powerInputs: [],
    powerOutputs: [],
    ffunctionNote: '输出直流电压等于输入直流电压乘以升压倍率和转换效率。',
    executionMode: 'backend'
  }),
  // 电气交流直流matching（electrical_ac_dc_matching）：由 createPythonSimulationComponent({ type: 'electrical_ac_dc_matching', group: 'electrical', paletteMen 提供。
  electrical_ac_dc_matching: createPythonSimulationComponent({
    type: 'electrical_ac_dc_matching',
    group: 'electrical',
    paletteMenu: 'power-conversion',
    label: '直流匹配模块',
    moduleType: '电气变换模型',
    title: '单路交流电输入，经整流匹配后输出单路直流电压',
    palette: { icon: 'AC/DC', iconClass: 'electrical' },
    description: '直流匹配仿真组件，输入为交流电，输出为直流电。',
    inputs: [
      { portId: 'input-0', name: '交流电输入', varName: 'ac_input', type: 'float', unit: 'VAC' }
    ],
    outputs: [
      { portId: 'output-0', name: '直流电输出', varName: 'dc_output', type: 'float', unit: 'VDC' }
    ],
    parameters: [
      { key: 'conversion_gain', name: '匹配系数', default: 1, min: 0, max: 100 }
    ],
    powerInputs: [],
    powerOutputs: [],
    ffunctionNote: '对输入交流电进行全波整流，并按匹配系数输出直流电压。',
    executionMode: 'backend'
  }),
  // 电气ground（electrical_ground）：由 createPythonSimulationComponent({ type: 'electrical_ground', group: 'electrical', label: '地面组件', mod 提供。
  electrical_ground: createPythonSimulationComponent({
    type: 'electrical_ground',
    group: 'electrical',
    label: '地面组件',
    moduleType: '电气端接模型',
    title: '单路电气输入的地面端接组件',
    // Kept for loading legacy drawings only; it is no longer displayed in
    // the electrical component palette.
    palette: { visible: false, icon: 'GND', iconClass: 'electrical' },
    description: '地面组件仅接收一路电气输入，不提供输出端口。',
    inputs: [
      { portId: 'input-0', name: '交流/直流电输入', varName: 'ground_input', type: 'float', unit: 'VAC/VDC' }
    ],
    outputs: [],
    powerInputs: [],
    powerOutputs: [],
    ffunctionNote: '接收并端接一路电气输入，不输出后续信号。',
    executionMode: 'backend'
  }),
  middle_var_assign: {
    type: 'middle_var_assign',
    group: 'signals',
    label: '中间变量赋值块',
    badge: '赋值',
    className: 'b-assign',
    width: 176,
    height: 82,
    palette: {
      visible: false,
      icon: '中',
      iconClass: 'middle'
    },
    defaults: {
      name: '中间变量赋值块',
      targetNodeId: '',
      targetVarName: '',
      assignMode: 'constant',
      constantValue: '0'
    }
  },
  // 流程块（flow_block）：使用嵌套对象保存该项配置。
  flow_block: {
    type: 'flow_block',
    group: 'legacy-hidden',
    label: '信号适配块',
    badge: '适配',
    className: 'b-flow',
    width: 168,
    height: 88,
    title: '统一输入输出的数据类型和格式',
    palette: {
      icon: 'F',
      iconClass: 'flow'
    },
    defaults: {
      name: '信号适配块',
      inputName: '输入信号',
      inputFormat: '标量',
      outputName: '输出信号',
      outputFormat: '标量'
    }
  },
  // 增益块（gain_block）：使用嵌套对象保存该项配置。
  gain_block: {
    type: 'gain_block',
    group: 'legacy-hidden',
    label: '增益块',
    badge: '增益',
    className: 'b-gain',
    width: 156,
    height: 84,
    palette: {
      icon: '×',
      iconClass: 'gain'
    },
    defaults: {
      name: '增益块',
      gain: '1.0',
      inputFormat: '标量',
      outputFormat: '标量'
    }
  },
  sum_block: {
    type: 'sum_block',
    group: 'legacy-hidden',
    label: '求和块',
    badge: '求和',
    className: 'b-sum',
    width: 164,
    height: 88,
    palette: {
      icon: '+',
      iconClass: 'sum'
    },
    defaults: {
      name: '求和块',
      inputCount: 2,
      signs: ['+', '+'],
      outputFormat: '标量'
    }
  },
  mux_block: {
    type: 'mux_block',
    group: 'legacy-hidden',
    label: 'Mux 块',
    badge: 'Mux',
    className: 'b-mux',
    width: 164,
    height: 88,
    palette: {
      icon: 'M',
      iconClass: 'mux'
    },
    defaults: {
      name: 'Mux 块',
      inputCount: 2,
      outputFormat: '向量'
    }
  },
  // 仿真块（simulation_block）：使用嵌套对象保存该项配置。
  simulation_block: {
    type: 'simulation_block',
    group: 'simulation',
    label: '仿真块',
    badge: '仿真',
    className: 'b-sim',
    width: 174,
    height: 92,
    palette: {
      icon: 'P',
      iconClass: 'simulation',
      visible: false
    },
    defaults: {
      name: '仿真块',
      moduleType: '一阶函数',
      inputs: [{ name: '输入 1', type: '标量' }],
      outputs: [{ name: '输出 1', type: '标量' }],
      middleVars: [{ name: '中间量 1', type: '标量' }],
      powerInputs: [{ name: '电源输入', type: '电源', voltage: '28V' }],
      powerOutputs: [{ name: '电源地', type: '电源', voltage: '0V' }],
      ffunctionNote: '当前预留 Python 函数接口，可在后续导入函数定义。'
    }
  },
  vector2_passthrough: createPythonSimulationComponent({
    type: 'vector2_passthrough',
    simulationMenu: 'signal-processing',
    label: '二维向量传递组件',
    moduleType: '向量处理模型',
    title: '将长度为 2 的输入向量逐元素传递到长度为 2 的输出向量',
    palette: { icon: 'V2', iconClass: 'simulation', visible: false },
    description: '二维向量传递仿真组件',
    inputs: [
      {
        portId: 'input-0',
        name: '二维输入向量',
        varName: 'input_vector',
        type: 'vector',
        vectorLength: 2
      }
    ],
    outputs: [
      {
        portId: 'output-0',
        name: '二维输出向量',
        varName: 'output_vector',
        type: 'vector',
        vectorLength: 2
      }
    ],
    ffunctionNote: '将输入二维向量逐元素传递至输出端口。',
    executionMode: 'backend'
  }),
  // 标量转换为四维向量（scalar_to_vector4）：由 createPythonSimulationComponent({ type: 'scalar_to_vector4', simulationMenu: 'signal-processing', la 提供。
  scalar_to_vector4: createPythonSimulationComponent({
    type: 'scalar_to_vector4',
    simulationMenu: 'signal-processing',
    label: '标量转四维向量',
    moduleType: '信号转换模型',
    title: '将一个标量输入复制为长度为 4 的输出向量',
    palette: { icon: 'S4', iconClass: 'simulation' },
    description: '标量复制为四维向量的仿真组件',
    inputs: [
      {
        portId: 'input-0',
        name: '标量输入',
        varName: 'scalar_input',
        type: 'float'
      }
    ],
    outputs: [
      {
        portId: 'output-0',
        name: '四维输出向量',
        varName: 'vector_output',
        type: 'vector',
        vectorLength: 4
      }
    ],
    ffunctionNote: '将标量输入值复制到四维输出向量的四个分量。',
    executionMode: 'backend'
  }),
  // 射频复数包络标量源（rf_complex_envelope_scalar_source）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_scalar_source', simulationMenu: 'rf-sig 提供。
  rf_complex_envelope_scalar_source: createPythonSimulationComponent({
    type: 'rf_complex_envelope_scalar_source',
    simulationMenu: 'rf-signal',
    label: '复数包络标量源',
    moduleType: '射频复数包络模型',
    title: '无输入，输出可配置的单路脉冲复数包络标量',
    palette: { icon: 'CE', iconClass: 'simulation' },
    description: '根据脉宽、重周、中心频率和功率输出单路矩形脉冲复数包络。',
    inputs: [],
    outputs: [
      {
        portId: 'output-0',
        name: '复数包络输出',
        varName: 'output_envelope',
        dataType: 'rf_complex_envelope',
        unit: 'V'
      }
    ],
    parameters: [
      { key: 'pulse_width_seconds', name: '脉宽', default: 0.001, min: 0, max: 1000000, unit: 's' },
      { key: 'pulse_period_seconds', name: '重周', default: 0.01, min: 0, max: 1000000, unit: 's' },
      { key: 'center_frequency_hz', name: '中心频率', default: 10, min: 0, max: 1000000000000, unit: 'Hz' },
      { key: 'power_dbm', name: '功率', default: 0, min: -300, max: 100, unit: 'dBm' }
    ],
    requiresPower: false,
    ffunctionNote: '按脉宽和重周生成矩形脉冲；功率以 dBm 配置并按 50 Ω 换算为峰值电压。脉冲内 I 为峰值电压、Q 为 0，脉冲外 I/Q 均为 0；输出是单个复数包络对象。',
    executionMode: 'backend'
  }),
  // 射频复数包络转换为四维向量（rf_complex_envelope_to_vector4）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_to_vector4', simulationMenu: 'rf-signal 提供。
  rf_complex_envelope_to_vector4: createPythonSimulationComponent({
    type: 'rf_complex_envelope_to_vector4',
    simulationMenu: 'rf-signal',
    label: '复数包络标量转四维向量',
    moduleType: '射频复数包络模型',
    title: '将单路复数包络复制为四路复数包络向量',
    palette: { icon: 'CE4', iconClass: 'simulation' },
    description: '将单路 I/Q 复数包络复制为固定长度为 4 的独立向量',
    inputs: [
      {
        portId: 'input-0',
        name: '复数包络输入',
        varName: 'input_envelope',
        dataType: 'rf_complex_envelope',
        unit: 'V'
      }
    ],
    outputs: [
      {
        portId: 'output-0',
        name: '四路复数包络输出',
        varName: 'envelope_vector',
        dataType: 'rf_complex_envelope',
        collectionKind: 'vector',
        vectorLength: 4,
        unit: 'V'
      }
    ],
    ffunctionNote: '将单路 I/Q 复数包络规范化后复制为四个彼此独立的输出分量。',
    executionMode: 'backend'
  }),
  // 射频复数包络四维向量功率分配器（rf_complex_envelope_vector4_power_divider）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_vector4_power_divider', simulationMenu: 提供。
  rf_complex_envelope_vector4_power_divider: createPythonSimulationComponent({
    type: 'rf_complex_envelope_vector4_power_divider',
    simulationMenu: 'rf-signal',
    label: '复数包络功分组件',
    moduleType: '射频复数包络模型',
    title: '将单路复数包络等功率分配为固定四路输出',
    palette: { icon: 'P4', iconClass: 'simulation' },
    description: '单路复数包络输入、长度为 4 的复数包络向量输出。四个输出端均按四路等功率分配进行幅度缩放。',
    inputs: [
      {
        portId: 'input-0',
        name: '复数包络输入',
        varName: 'input_envelope',
        dataType: 'rf_complex_envelope',
        unit: 'V'
      }
    ],
    outputs: [
      {
        portId: 'output-0',
        name: '四路功分复数包络输出',
        varName: 'output_envelope_vector',
        dataType: 'rf_complex_envelope',
        collectionKind: 'vector',
        vectorLength: 4,
        unit: 'V'
      }
    ],
    ffunctionNote: '将单路复数包络复制到固定四路输出，并对每个输出的 I/Q 分量应用 1/2 的幅度系数，实现四路等功率分配。',
    executionMode: 'backend'
  }),
  // 射频频带通过滤波（rf_band_pass_filter）：由 createPythonSimulationComponent({ type: 'rf_band_pass_filter', simulationMenu: 'rf-signal', label: ' 提供。
  rf_band_pass_filter: createPythonSimulationComponent({
    type: 'rf_band_pass_filter',
    simulationMenu: 'rf-signal',
    label: '带通滤波组件',
    moduleType: '射频处理模型',
    title: '按中心频率和带宽高抑制滤除通带外的射频信号',
    palette: { icon: 'BPF', iconClass: 'simulation' },
    description: '129 抽头 FIR 标量射频带通滤波器，通带外具有高阻带抑制',
    inputs: [{ portId: 'input-0', name: '射频输入', varName: 'rf_input', unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '滤波输出', varName: 'filtered_signal', unit: 'V' }],
    parameters: [
      { key: 'center_frequency_hz', name: '中心频率', default: 1000000, min: 0, max: 1000000000000, unit: 'Hz' },
      { key: 'bandwidth_hz', name: '带宽', default: 100000, min: 1, max: 1000000000000, unit: 'Hz' }
    ],
    requiresPower: false,
    ffunctionNote: '使用中心频率和带宽确定通带下、上截止频率；采用 129 抽头 FIR，约有 64 个仿真步的群时延，重置或改参后需约 129 个步长稳定。',
    executionMode: 'backend'
  }),
  // 射频复数包络选择器（rf_complex_envelope_selector）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_selector', simulationMenu: 'rf-signal', 提供。
  rf_complex_envelope_selector: createPythonSimulationComponent({
    type: 'rf_complex_envelope_selector',
    simulationMenu: 'rf-signal',
    label: '复数包络选择器',
    moduleType: '射频复数包络模型',
    title: '在两路复数包络信号之间选择一路输出',
    palette: { icon: 'SEL', iconClass: 'simulation' },
    description: '保持 I/Q、参考频率和阻抗元数据不变地路由所选输入。',
    inputs: [
      { portId: 'input-0', name: '四路复数包络输入 1', varName: 'input_1', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' },
      { portId: 'input-0', name: '四路复数包络输入 2', varName: 'input_2', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }
    ],
    outputs: [{ portId: 'output-0', name: '四路复数包络输出', varName: 'selected_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    parameters: [{ key: 'selected_input', name: '选择输入', default: 1, min: 1, max: 2, step: 1 }],
    requiresPower: false,
    ffunctionNote: '选择输入 1 或输入 2；输出完整保留所选信号的 I、Q 和参考频率。',
    executionMode: 'backend'
  }),
  // 射频复数包络四维向量dual输出接收机（rf_complex_envelope_vector4_dual_output_receiver）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_vector4_dual_output_receiver', simulati 提供。
  rf_complex_envelope_vector4_dual_output_receiver: createPythonSimulationComponent({
    type: 'rf_complex_envelope_vector4_dual_output_receiver',
    simulationMenu: 'rf-signal',
    label: '四路复数包络双输出接收器',
    moduleType: '射频复数包络模型',
    title: '接收四路复数包络向量并输出两组独立的四路复数包络向量',
    palette: { icon: 'RX2', iconClass: 'simulation' },
    description: '一个长度为 4 的复数包络向量输入端口，两个长度为 4 的复数包络向量输出端口。',
    inputs: [{
      portId: 'input-0',
      name: '四路复数包络输入',
      varName: 'input_envelope_vector',
      dataType: 'rf_complex_envelope',
      collectionKind: 'vector',
      vectorLength: 4,
      unit: 'V'
    }],
    outputs: [
      {
        portId: 'output-0',
        name: '四路复数包络输出 1',
        varName: 'output_envelope_vector_1',
        dataType: 'rf_complex_envelope',
        collectionKind: 'vector',
        vectorLength: 4,
        unit: 'V'
      },
      {
        portId: 'output-1',
        name: '四路复数包络输出 2',
        varName: 'output_envelope_vector_2',
        dataType: 'rf_complex_envelope',
        collectionKind: 'vector',
        vectorLength: 4,
        unit: 'V'
      }
    ],
    requiresPower: false,
    ffunctionNote: '严格接收长度为 4 的复数包络向量；两个输出均完整保留每一路的 I、Q、参考频率、阻抗和单位，且使用相互独立的数据副本。',
    executionMode: 'backend'
  }),
  // 射频复数包络增益（rf_complex_envelope_gain）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_gain', simulationMenu: 'rf-signal', lab 提供。
  rf_complex_envelope_gain: createPythonSimulationComponent({
    type: 'rf_complex_envelope_gain',
    simulationMenu: 'rf-signal',
    label: '复数包络增益/衰减',
    moduleType: '射频复数包络模型',
    title: '以 dB 同步放大或衰减 I/Q',
    palette: { icon: 'dB', iconClass: 'simulation' },
    description: '正增益放大，负增益衰减，且不改变参考频率或相位。',
    inputs: [{ portId: 'input-0', name: '复数包络输入', varName: 'input_envelope', dataType: 'rf_complex_envelope', unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '复数包络输出', varName: 'output_envelope', dataType: 'rf_complex_envelope', unit: 'V' }],
    parameters: [{ key: 'gain_db', name: '增益', default: 0, min: -200, max: 200, unit: 'dB' }],
    requiresPower: false,
    ffunctionNote: 'I、Q 同时乘以 10^(增益/20)；负 dB 即衰减。',
    executionMode: 'backend'
  }),
  // 射频复数包络限幅器（rf_complex_envelope_limiter）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_limiter', simulationMenu: 'rf-signal',  提供。
  rf_complex_envelope_limiter: createPythonSimulationComponent({
    type: 'rf_complex_envelope_limiter',
    simulationMenu: 'rf-signal',
    label: '复数包络限幅器',
    moduleType: '射频复数包络模型',
    title: '限制复数包络模值并保留相位',
    palette: { icon: 'LIM', iconClass: 'simulation' },
    description: '当 I/Q 合成幅度超过限幅值时，按相同比例压缩 I、Q。',
    inputs: [{ portId: 'input-0', name: '四路复数包络输入', varName: 'input_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '四路复数包络输出', varName: 'output_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    parameters: [{ key: 'limit_amplitude', name: '限幅值', default: 1, min: 0, max: 1000000, unit: 'V' }],
    requiresPower: false,
    ffunctionNote: '限制 sqrt(I²+Q²)，不会分别裁剪 I、Q，因此保持瞬时相位。',
    executionMode: 'backend'
  }),
  // 射频复数包络频带通过滤波（rf_complex_envelope_band_pass_filter）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_band_pass_filter', simulationMenu: 'rf- 提供。
  rf_complex_envelope_band_pass_filter: createPythonSimulationComponent({
    type: 'rf_complex_envelope_band_pass_filter',
    simulationMenu: 'rf-signal',
    label: '复数包络带通滤波器',
    moduleType: '射频复数包络模型',
    title: '按绝对射频中心频率和带宽过滤复数包络',
    palette: { icon: 'BPF', iconClass: 'simulation' },
    description: '以参考频率判定射频通带，在包络域平滑脉冲边沿和调制分量。',
    inputs: [{ portId: 'input-0', name: '四路复数包络输入', varName: 'input_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '四路滤波复数包络输出', varName: 'filtered_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    parameters: [
      { key: 'center_frequency_hz', name: '中心频率', default: 1000000, min: 0, max: 1000000000000, unit: 'Hz' },
      { key: 'bandwidth_hz', name: '带宽', default: 100000, min: 1, max: 1000000000000, unit: 'Hz' }
    ],
    requiresPower: false,
    ffunctionNote: '参考频率落在中心频率 ± 带宽/2 内时通过；带宽同时作为包络平滑的等效通带。',
    executionMode: 'backend'
  }),
  // 射频复数包络幅度相位调制器（rf_complex_envelope_amplitude_phase_modulator）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_amplitude_phase_modulator', simulationM 提供。
  rf_complex_envelope_amplitude_phase_modulator: createPythonSimulationComponent({
    type: 'rf_complex_envelope_amplitude_phase_modulator',
    simulationMenu: 'rf-signal',
    label: '复数包络幅相调制器',
    moduleType: '射频复数包络模型',
    title: '对单路复数包络进行幅度缩放和相位旋转',
    palette: { icon: 'AMφ', iconClass: 'simulation' },
    description: '在 I/Q 平面中执行幅度缩放与相位旋转。',
    inputs: [{ portId: 'input-0', name: '四路复数包络输入', varName: 'input_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '四路复数包络输出', varName: 'output_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    parameters: [
      { key: 'amplitude_scale', name: '幅度系数', default: 1, min: 0, max: 1000000 },
      { key: 'phase_shift_deg', name: '相位偏移', default: 0, min: -360, max: 360, unit: '°' }
    ],
    requiresPower: false,
    ffunctionNote: '输出包络为幅度系数 × 输入包络，并在 I/Q 平面旋转设定相位。',
    executionMode: 'backend'
  }),
  // 射频复数包络下变频器（rf_complex_envelope_downconverter）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_downconverter', simulationMenu: 'rf-sig 提供。
  rf_complex_envelope_downconverter: createPythonSimulationComponent({
    type: 'rf_complex_envelope_downconverter',
    simulationMenu: 'rf-signal',
    label: '复数包络下变频器',
    moduleType: '射频复数包络模型',
    title: '使用本振将复数包络下变频',
    palette: { icon: '↓RF', iconClass: 'simulation' },
    description: '从参考频率减去本振频率，并按照本振相位旋转 I/Q。',
    inputs: [{ portId: 'input-0', name: '四路复数包络输入', varName: 'input_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '四路复数包络输出', varName: 'output_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    parameters: [
      { key: 'lo_frequency_hz', name: '本振频率', default: 0, min: 0, max: 1000000000000, unit: 'Hz' },
      { key: 'lo_phase_deg', name: '本振相位', default: 0, min: -360, max: 360, unit: '°' },
      { key: 'conversion_gain', name: '变频增益', default: 1, min: 0, max: 1000000 }
    ],
    requiresPower: false,
    ffunctionNote: '输出参考频率为 |输入参考频率 − 本振频率|。输入频率低于本振时会自动完成 I/Q 共轭，正确表示频谱反转。',
    executionMode: 'backend'
  }),
  // 射频复数包络上变频器（rf_complex_envelope_upconverter）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_upconverter', simulationMenu: 'rf-signa 提供。
  rf_complex_envelope_upconverter: createPythonSimulationComponent({
    type: 'rf_complex_envelope_upconverter',
    simulationMenu: 'rf-signal',
    label: '复数包络上变频器',
    moduleType: '射频复数包络模型',
    title: '使用本振将复数包络上变频',
    palette: { icon: '↑RF', iconClass: 'simulation' },
    description: '将本振频率加到参考频率，并按照本振相位旋转 I/Q。',
    inputs: [{ portId: 'input-0', name: '四路复数包络输入', varName: 'input_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    outputs: [{ portId: 'output-0', name: '四路复数包络输出', varName: 'output_envelope', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    parameters: [
      { key: 'lo_frequency_hz', name: '本振频率', default: 0, min: 0, max: 1000000000000, unit: 'Hz' },
      { key: 'lo_phase_deg', name: '本振相位', default: 0, min: -360, max: 360, unit: '°' },
      { key: 'conversion_gain', name: '变频增益', default: 1, min: 0, max: 1000000 }
    ],
    requiresPower: false,
    ffunctionNote: '输出参考频率为输入参考频率 + 本振频率；本振相位在 I/Q 平面中同步旋转。',
    executionMode: 'backend'
  }),
  // 射频幅度相位调制器（rf_amplitude_phase_modulator）：由 createPythonSimulationComponent({ type: 'rf_amplitude_phase_modulator', simulationMenu: 'rf-signal', 提供。
  rf_amplitude_phase_modulator: createPythonSimulationComponent({
    type: 'rf_amplitude_phase_modulator',
    simulationMenu: 'rf-signal',
    label: '幅相调制组件',
    moduleType: '射频处理模型',
    title: '对 I/Q 信号执行幅度缩放和相位旋转',
    palette: { icon: 'AMφ', iconClass: 'simulation' },
    description: '双路 I/Q 射频信号的幅度和相位调制组件',
    inputs: [
      { portId: 'input-0', name: 'I 路输入', varName: 'input_i', unit: 'V' },
      { portId: 'input-1', name: 'Q 路输入', varName: 'input_q', unit: 'V' }
    ],
    outputs: [
      { portId: 'output-0', name: 'I 路输出', varName: 'output_i', unit: 'V' },
      { portId: 'output-1', name: 'Q 路输出', varName: 'output_q', unit: 'V' }
    ],
    parameters: [
      { key: 'amplitude_scale', name: '幅度系数', default: 1, min: 0, max: 1000000 },
      { key: 'phase_shift_deg', name: '相位偏移', default: 0, min: -360, max: 360, unit: '°' },
      { key: 'output_filter_cutoff_hz', name: '输出滤波截止频率', default: 0, min: 0, max: 1000000000, unit: 'Hz' }
    ],
    requiresPower: false,
    ffunctionNote: '在 I/Q 平面上作真实相位旋转；截止频率为 0 时不启用输出滤波。',
    executionMode: 'backend'
  }),
  // 射频four通道源（rf_four_channel_source）：由 createPythonSimulationComponent({ type: 'rf_four_channel_source', simulationMenu: 'rf-signal', label 提供。
  rf_four_channel_source: createPythonSimulationComponent({
    type: 'rf_four_channel_source',
    simulationMenu: 'rf-signal',
    label: '四通道射频数据源',
    moduleType: '射频信号源模型',
    title: '无输入，按仿真时间输出四路同步脉冲射频数据',
    palette: { icon: 'RF4', iconClass: 'simulation', visible: false },
    description: '四通道射频数据源仿真组件',
    inputs: [],
    outputs: [
      {
        portId: 'output-0',
        name: '射频数据（四组）',
        varName: 'rf_samples',
        type: 'vector',
        vectorLength: 4,
        unit: 'V'
      }
    ],
    parameters: [
      { key: 'sample_1', name: '通道 1 幅度', default: 1.0, unit: 'V' },
      { key: 'sample_2', name: '通道 2 幅度', default: 0.8, unit: 'V' },
      { key: 'sample_3', name: '通道 3 幅度', default: 0.6, unit: 'V' },
      { key: 'sample_4', name: '通道 4 幅度', default: 0.4, unit: 'V' },
      { key: 'center_frequency_hz', name: '中心频率', default: 100, unit: 'Hz' },
      { key: 'pulse_width_seconds', name: '脉宽', default: 0.001, unit: 's' },
      { key: 'pulse_period_seconds', name: '重周', default: 0.001, unit: 's' },
      { key: 'phase_deg', name: '初始相位', default: 0, unit: '°' }
    ],
    ffunctionNote: '内置四通道射频脉冲源：每个仿真步按中心频率、脉宽和重周计算四路同步载波，脉冲窗口外输出为 0。',
    executionMode: 'backend'
  }),
  // 射频four输出源（rf_four_output_source）：由 createPythonSimulationComponent({ type: 'rf_four_output_source', simulationMenu: 'rf-signal', label: 提供。
  rf_four_output_source: createPythonSimulationComponent({
    type: 'rf_four_output_source',
    simulationMenu: 'rf-signal',
    label: '四接口射频信号输出',
    moduleType: '射频信号源模型',
    title: '无输入，按仿真时间从四个独立射频接口输出同步脉冲载波',
    palette: { icon: 'RF4', iconClass: 'simulation' },
    description: '四个独立标量输出接口的同步脉冲射频信号源',
    inputs: [],
    outputs: Array.from({ length: 4 }, (_, index) => ({
      portId: `output-${index}`,
      name: `射频输出 ${index + 1}`,
      varName: `rf_output_${index + 1}`,
      unit: 'V'
    })),
    parameters: [
      { key: 'sample_1', name: '接口 1 幅度', default: 1.0, unit: 'V' },
      { key: 'sample_2', name: '接口 2 幅度', default: 0.8, unit: 'V' },
      { key: 'sample_3', name: '接口 3 幅度', default: 0.6, unit: 'V' },
      { key: 'sample_4', name: '接口 4 幅度', default: 0.4, unit: 'V' },
      { key: 'center_frequency_hz', name: '中心频率', default: 100, unit: 'Hz' },
      { key: 'pulse_width_seconds', name: '脉宽', default: 0.001, unit: 's' },
      { key: 'pulse_period_seconds', name: '重周', default: 0.001, unit: 's' },
      { key: 'phase_deg', name: '初始相位', default: 0, unit: '°' }
    ],
    ffunctionNote: '四个接口输出共用载波频率、脉宽、重周和初始相位；各接口可分别设置幅度，脉冲窗口外输出为 0。',
    executionMode: 'backend'
  }),
  // 射频four端口updownconverter（rf_four_port_up_down_converter）：由 createPythonSimulationComponent({ type: 'rf_four_port_up_down_converter', simulationMenu: 'rf-signal 提供。
  rf_four_port_up_down_converter: createPythonSimulationComponent({
    type: 'rf_four_port_up_down_converter',
    simulationMenu: 'rf-signal',
    label: '四接口上下变频器',
    moduleType: '射频处理模型',
    title: '双路向量输入、双路向量输出的上下变频组件',
    palette: { icon: '↕RF', iconClass: 'simulation' },
    description: '下变频射频与上变频基带各使用一个二维向量端口的四接口组件',
    inputs: [
      {
        portId: 'input-0',
        name: '下变频射频输入（2 路）',
        varName: 'downconvert_rf_inputs',
        type: 'vector',
        vectorLength: 2,
        vectorElementNames: ['下变频射频输入 1', '下变频射频输入 2'],
        unit: 'V'
      },
      {
        portId: 'input-1',
        name: '上变频基带输入（2 路）',
        varName: 'upconvert_baseband_inputs',
        type: 'vector',
        vectorLength: 2,
        vectorElementNames: ['上变频基带输入 1（I）', '上变频基带输入 2（I）'],
        unit: 'V'
      }
    ],
    outputs: [
      {
        portId: 'output-0',
        name: '下变频基带输出（2 路）',
        varName: 'downconverted_baseband_outputs',
        type: 'vector',
        vectorLength: 2,
        vectorElementNames: ['下变频基带输出 1（I）', '下变频基带输出 2（I）'],
        unit: 'V'
      },
      {
        portId: 'output-1',
        name: '上变频射频输出（2 路）',
        varName: 'upconverted_rf_outputs',
        type: 'vector',
        vectorLength: 2,
        vectorElementNames: ['上变频射频输出 1', '上变频射频输出 2'],
        unit: 'V'
      }
    ],
    parameters: [
      { key: 'downconvert_lo_frequency_hz', name: '下变频本振频率', default: 100, unit: 'Hz' },
      { key: 'upconvert_lo_frequency_hz', name: '上变频本振频率', default: 100, unit: 'Hz' },
      { key: 'lo_phase_deg', name: '本振相位', default: 0, unit: '°' },
      { key: 'downconversion_gain', name: '下变频增益', default: 1 },
      { key: 'upconversion_gain', name: '上变频增益', default: 1 },
      { key: 'downconvert_low_pass_cutoff_hz', name: '下变频低通截止频率', default: 20, unit: 'Hz' }
    ],
    ffunctionNote: '下变频射频输入向量的两个元素分别下变频并组成 I 路基带输出向量；上变频基带输入向量的两个元素分别上变频，Q 路固定为 0。',
    executionMode: 'backend'
  }),
  // 射频脉冲特征提取器（rf_pulse_feature_extractor）：由 createPythonSimulationComponent({ type: 'rf_pulse_feature_extractor', simulationMenu: 'rf-signal', l 提供。
  rf_pulse_feature_extractor: createPythonSimulationComponent({
    type: 'rf_pulse_feature_extractor',
    simulationMenu: 'rf-signal',
    label: '射频脉冲特征提取',
    moduleType: '射频信号处理模型',
    title: '对下变频 I、Q 两路信号进行正频率 FFT 与复数包络分析，输出脉冲数量及四项脉冲参数',
    palette: { icon: 'FFT', iconClass: 'simulation' },
    description: '对独立的 I、Q 输入进行正频率选峰和复数选频包络的脉冲参数提取组件',
    inputs: [
      { portId: 'input-0', name: '中频 I', varName: 'if_i', unit: 'V' },
      { portId: 'input-1', name: '中频 Q', varName: 'if_q', unit: 'V' }
    ],
    outputs: [
      { portId: 'output-0', name: '中心频率', varName: 'center_frequency_hz', unit: 'Hz' },
      { portId: 'output-1', name: '重复周期', varName: 'pulse_period_seconds', unit: 's' },
      { portId: 'output-2', name: '脉宽', varName: 'pulse_width_seconds', unit: 's' },
      { portId: 'output-3', name: '脉冲幅度', varName: 'pulse_amplitude_adc', unit: 'ADC(0-255)' },
      { portId: 'output-4', name: '脉冲个数', varName: 'pulse_count', unit: '个' }
    ],
    parameters: [
      { key: 'fft_size', name: 'FFT 点数', default: 1024 },
      { key: 'adc_full_scale', name: 'A/D 满量程', default: 1, unit: 'V' },
      { key: 'envelope_threshold_adc', name: '包络门限', default: 12, unit: 'ADC' },
      { key: 'complex_filter_bandwidth_hz', name: '复数包络滤波带宽', default: 2000000000, unit: 'Hz' }
    ],
    ffunctionNote: '中频 I、Q 两路输入分别进行 A/D 8 位量化并组成复数信号；滑动复数 FFT 仅搜索正频率主峰给出差频中心频率。该分量下移至直流并经复数低通后取模，包络门限检测上升沿以累计脉冲个数、计算重复周期和脉宽；脉冲幅度输出为 0–255 的整数。',
    executionMode: 'backend'
  }),
  // 射频复数包络脉冲特征提取器（rf_complex_envelope_pulse_feature_extractor）：由 createPythonSimulationComponent({ type: 'rf_complex_envelope_pulse_feature_extractor', simulationMen 提供。
  rf_complex_envelope_pulse_feature_extractor: createPythonSimulationComponent({
    type: 'rf_complex_envelope_pulse_feature_extractor',
    simulationMenu: 'rf-signal',
    label: '复数包络脉冲特征提取',
    moduleType: '射频复数包络模型',
    title: '从四路复数包络提取脉冲特征，输出长度为 7 的向量',
    palette: { icon: 'FFT', iconClass: 'simulation' },
    description: '以固定四路复数包络向量输入的 I/Q 模值检测脉冲；按第 1 至第 4 路顺序选取首个非零复包络，并利用其参考频率输出绝对射频中心频率。',
    inputs: [{ portId: 'input-0', name: '四路复数包络输入', varName: 'input_envelope_vector', dataType: 'rf_complex_envelope', collectionKind: 'vector', vectorLength: 4, unit: 'V' }],
    outputs: [{
      portId: 'output-0', name: '脉冲特征向量', varName: 'pulse_features',
      type: 'vector', vectorLength: 7,
      vectorElementNames: ['中心频率', '重复周期', '脉宽', '脉冲幅度', '脉冲个数', '预留 1', '预留 2']
    }],
    parameters: [
      { key: 'fft_size', name: 'FFT 点数', default: 1024, min: 4, max: 4096 },
      { key: 'adc_full_scale', name: 'A/D 满量程', default: 1, min: 1e-9, unit: 'V' },
      { key: 'envelope_threshold_adc', name: '包络门限', default: 12, min: 0, max: 255, unit: 'ADC' },
      { key: 'envelope_smoothing', name: '包络平滑系数', default: 1, min: 0, max: 1 }
    ],
    requiresPower: false,
    ffunctionNote: '按 1→4 路顺序选取首个 I、Q 不同时为 0 的复包络；再对其 sqrt(I²+Q²) 检测脉冲上升沿。中心频率为 referenceFrequencyHz 加上带符号基带 FFT 峰值。默认平滑系数为 1，以保留脉冲边沿时间。单路输出向量依次为中心频率（Hz）、重复周期（s）、脉宽（s）、幅度（ADC）、脉冲个数、预留 1（0）、预留 2（0）。',
    executionMode: 'backend'
  }),
  // 射频下变频器（rf_downconverter）：由 createPythonSimulationComponent({ type: 'rf_downconverter', simulationMenu: 'rf-signal', label: '射频下 提供。
  rf_downconverter: createPythonSimulationComponent({
    type: 'rf_downconverter',
    simulationMenu: 'rf-signal',
    label: '射频下变频器',
    moduleType: '射频处理模型',
    title: '将单路实数射频输入与本振混频、低通滤波后输出中频 I/Q 信号',
    palette: { icon: '↓RF', iconClass: 'simulation' },
    description: '单路射频下变频仿真组件',
    inputs: [
      { portId: 'input-0', name: '射频输入 1', varName: 'rf_input', unit: 'V' },
      { portId: 'input-1', name: '射频输入 2', varName: 'rf_input_2', unit: 'V' }
    ],
    outputs: [
      { portId: 'output-0', name: '中频 I', varName: 'if_i', unit: 'V' },
      { portId: 'output-1', name: '中频 Q', varName: 'if_q', unit: 'V' },
      {
        portId: 'output-2',
        name: '中频 I/Q（2 路）',
        varName: 'if_iq',
        type: 'vector',
        vectorLength: 2,
        vectorElementNames: ['中频 I', '中频 Q'],
        unit: 'V'
      }
    ],
    parameters: [
      {
        key: 'input_mode',
        name: '输入选择模式',
        default: 1,
        min: 1,
        max: 2,
        step: 1,
        control: 'stepper',
        diagnosticCondition: true,
        options: [
          { value: 1, label: '模式 1：第一路输入' },
          { value: 2, label: '模式 2：第二路输入' }
        ]
      },
      { key: 'lo_frequency_hz', name: '本振频率', default: 990000000, unit: 'Hz' },
      { key: 'lo_phase_deg', name: '本振相位', default: 0, unit: '°' },
      { key: 'conversion_gain', name: '变频增益', default: 1 },
      { key: 'low_pass_cutoff_hz', name: '低通截止频率', default: 20000000, unit: 'Hz' }
    ],
    ffunctionNote: '单路实数射频信号与本振正交混频，输出低通后的中频 I/Q 两路标量；默认本振为 990 MHz，可将 1 GHz 射频下变至约 10 MHz 中频。',
    executionMode: 'backend'
  }),
  11: createPythonSimulationComponent({
    type: '11',
    fileName: 'signal_fanout7.py',
    simulationMenu: 'rf-signal',
    label: '11',
    moduleType: '信号分发模型',
    title: '将单路输入复制为长度为七的输出向量，无需电源',
    palette: { icon: 'T', iconClass: 'simulation' },
    description: '一路标量输入、一路七维向量输出的信号分发组件',
    inputs: [
      {
        portId: 'input-0',
        name: '信号输入',
        varName: 'input'
      }
    ],
    outputs: [{
      portId: 'output-0',
      name: '七维向量输出',
      varName: 'output_vector',
      type: 'vector',
      vectorLength: 7,
      vectorElementNames: Array.from({ length: 7 }, (_, index) => `元素 ${index + 1}`)
    }],
    requiresPower: false,
    ffunctionNote: '一个输出端口，输出长度为 7 的向量，七个元素均等于输入标量，无需电源输入。',
    executionMode: 'backend'
  }),
  // 射频限制amplifydownconvertsplit8（rf_limit_amplify_downconvert_split8）：由 createPythonSimulationComponent({ type: 'rf_limit_amplify_downconvert_split8', simulationMenu: 'rf-s 提供。
  rf_limit_amplify_downconvert_split8: createPythonSimulationComponent({
    type: 'rf_limit_amplify_downconvert_split8',
    simulationMenu: 'rf-signal',
    label: '射频限放下变频八路功分',
    moduleType: '射频处理模型',
    title: '四路射频数据经限幅、放大、下变频及 4 分 8 后输出八路标量信号',
    palette: { icon: 'RF8', iconClass: 'simulation' },
    description: '射频限幅、放大、下变频与八路功分仿真组件',
    inputs: [
      {
        portId: 'input-0',
        name: '四路射频输入',
        varName: 'rf_input',
        type: 'vector',
        vectorLength: 4,
        unit: 'V'
      }
    ],
    outputs: Array.from({ length: 8 }, (_, index) => ({
      portId: `output-${index}`,
      name: `射频输出 ${index + 1}`,
      varName: `rf_output_${index + 1}`,
      unit: 'V'
    })),
    parameters: [
      { key: 'limit_amplitude', name: '限幅值', default: 1, unit: 'V' },
      { key: 'gain_db', name: '放大增益', default: 0, unit: 'dB' },
      { key: 'lo_frequency_hz', name: '本振频率', default: 5, unit: 'Hz' },
      { key: 'lo_phase_deg', name: '本振相位', default: 0, unit: '°' },
      { key: 'conversion_gain', name: '下变频增益', default: 1 },
      { key: 'low_pass_cutoff_hz', name: '下变频低通截止频率', default: 5, unit: 'Hz' },
      { key: 'split_insertion_loss_db', name: '功分插入损耗', default: 0, unit: 'dB' }
    ],
    ffunctionNote: '处理顺序：四路输入分别执行限幅 → 放大 → 下变频与低通滤波（I 路）→ 1 分 2；默认限幅为 1 V、本振为 5 Hz，最终输出八个独立标量。',
    executionMode: 'backend'
  }),
  // 子系统块（subsystem_block）：使用嵌套对象保存该项配置。
  subsystem_block: {
    type: 'subsystem_block',
    group: 'subsystem',
    label: '机架A',
    badge: '子系统',
    className: 'b-subsystem',
    width: 180,
    height: 92,
    palette: {
      icon: '子',
      iconClass: 'subsystem'
    },
    defaults: {
      name: '机架A',
      subsystemId: 'DZDK_A',
      description: '',
      targetCanvasId: ''
    }
  },
  // 子系统块2（subsystem_block_2）：由 createBlankSubsystemTemplate('subsystem_block_2', '机架B', 'DZDK_B') 提供。
  subsystem_block_2: createBlankSubsystemTemplate('subsystem_block_2', '机架B', 'DZDK_B'),
  // 子系统块3（subsystem_block_3）：由 createBlankSubsystemTemplate('subsystem_block_3', '机架C', 'DZDK_C') 提供。
  subsystem_block_3: createBlankSubsystemTemplate('subsystem_block_3', '机架C', 'DZDK_C'),
  // 子系统块4（subsystem_block_4）：由 createBlankSubsystemTemplate('subsystem_block_4', '机架D', 'DZDK_D') 提供。
  subsystem_block_4: createBlankSubsystemTemplate('subsystem_block_4', '机架D', 'DZDK_D'),
  // 子系统in端口（subsystem_in_port）：使用嵌套对象保存该项配置。
  subsystem_in_port: {
    type: 'subsystem_in_port',
    group: 'subsystem',
    palette: {
      visible: false
    },
    label: '子系统输入口',
    badge: 'IN',
    className: 'b-subsystem-port-in',
    width: 132,
    height: 72,
    defaults: {
      name: '子系统输入口'
    }
  },
  // 子系统out端口（subsystem_out_port）：使用嵌套对象保存该项配置。
  subsystem_out_port: {
    type: 'subsystem_out_port',
    group: 'subsystem',
    palette: {
      visible: false
    },
    label: '子系统输出口',
    badge: 'OUT',
    className: 'b-subsystem-port-out',
    width: 132,
    height: 72,
    defaults: {
      name: '子系统输出口'
    }
  },
  // 物理故障injector（physical_fault_injector）：使用嵌套对象保存该项配置。
  physical_fault_injector: {
    type: 'physical_fault_injector',
    group: 'faults',
    label: '物理层注入',
    badge: '故障',
    className: 'b-fault',
    width: 196,
    height: 96,
    palette: {
      icon: 'F',
      iconClass: 'fault'
    },
    defaults: {
      name: '物理层注入',
      faultType: '物理参数故障',
      layer: '物理层',
      layerKey: 'physical'
    }
  },
  // 电气故障injector（electrical_fault_injector）：使用嵌套对象保存该项配置。
  electrical_fault_injector: {
    type: 'electrical_fault_injector',
    group: 'faults',
    label: '电气层注入',
    badge: '故障',
    className: 'b-fault',
    width: 196,
    height: 96,
    palette: {
      icon: 'E',
      iconClass: 'fault'
    },
    defaults: {
      name: '电气层注入',
      faultType: '电气信号故障',
      layer: '电气层',
      layerKey: 'electrical'
    }
  },
  // 协议故障injector（protocol_fault_injector）：使用嵌套对象保存该项配置。
  protocol_fault_injector: {
    type: 'protocol_fault_injector',
    group: 'faults',
    label: '协议层注入',
    badge: '故障',
    className: 'b-fault',
    width: 196,
    height: 96,
    palette: {
      icon: 'P',
      iconClass: 'fault'
    },
    defaults: {
      name: '协议层注入',
      faultType: '数字协议故障',
      layer: '协议层',
      layerKey: 'protocol'
    }
  },
  // instrument示波器（instrument_scope）：使用嵌套对象保存该项配置。
  instrument_scope: {
    type: 'instrument_scope',
    group: 'instruments',
    label: '示波器',
    badge: '仪器',
    className: 'b-inst',
    width: 150,
    height: 74,
    palette: {
      icon: '波',
      iconClass: 'scope'
    },
    defaults: {
      name: '示波器',
      instrumentType: '波形监测',
      sampleRate: '64kHz',
      signal: '流程块输出',
      inputPortNameCh1: 'CH1',
      inputPortNameCh2: 'CH2'
    }
  },
  XHFSQ: {
    type: 'XHFSQ',
    nodeType: 'signal_source',
    templateId: 'XHFSQ',
    group: 'instruments',
    label: '信号发生器',
    badge: '发生器',
    className: 'b-inst',
    width: 196,
    height: 116,
    palette: {
      icon: 'RF',
      iconClass: 'scope'
    },
    defaults: createSignalSourceProps('rf', {
      name: '信号发生器',
      outputPortName: '复数包络输出',
      outputPortId: 'XHFSQ_X1',
      outputFormat: '复数包络',
      rfComplexEnvelopeMode: 'scalar',
      centerFrequency: '10',
      centerFrequencyUnit: 'GHz',
      pulseWidth: '1',
      pulseWidthUnit: 'ms',
      pulsePeriod: '10',
      pulsePeriodUnit: 'ms'
    })
  },
  // instrument频谱（instrument_spectrum）：使用嵌套对象保存该项配置。
  instrument_spectrum: {
    type: 'instrument_spectrum',
    group: 'instruments',
    label: '频谱分析仪',
    badge: '频谱',
    className: 'b-inst',
    width: 172,
    height: 82,
    palette: {
      icon: '谱',
      iconClass: 'spectrum'
    },
    defaults: {
      name: '频谱分析仪',
      instrumentType: '频谱分析',
      signal: '仿真块输出',
      inputPortName: '观测输入',
      frequencyRange: '0-16kHz',
      tuningMode: 'startStop',
      // 默认展示所选频率范围内的完整单边频谱；需要时可手动开启峰值自动聚焦。
      autoFrequencyRange: 'off',
      fftSize: '1024',
      windowFunction: 'Hann',
      amplitudeUnit: 'dB',
      referenceLevel: '10',
      autoRange: 'off',
      dynamicRange: '80',
      detector: 'Sample',
      traceMode: 'Clear/Write',
      markerFrequency: ''
    }
  },
  instrument_logger: {
    type: 'instrument_logger',
    group: 'instruments',
    label: '数据记录仪',
    badge: '仪器',
    className: 'b-inst',
    width: 158,
    height: 74,
    palette: {
      visible: false,
      icon: '记',
      iconClass: 'logger'
    },
    defaults: {
      name: '数据记录仪',
      instrumentType: '数据记录',
      sampleRate: '10Hz',
      signal: '系统总线',
      inputPortNameHigh: '正端（VΩ）',
      inputPortNameLow: '负端（COM）'
    }
  },
  instrument_multimeter: {
    type: 'instrument_multimeter',
    group: 'instruments',
    label: '数字万用表',
    badge: '万用表',
    className: 'b-inst',
    width: 166,
    height: 82,
    palette: {
      icon: 'VΩ',
      iconClass: 'multimeter'
    },
    defaults: {
      name: '数字万用表',
      instrumentType: '数字万用表',
      measurementMode: '直流电压',
      positiveLead: { nodeId: '', direction: '', portIndex: 0 },
      negativeLead: { nodeId: '', direction: '', portIndex: 0 },
      range: 'Auto',
      refreshRate: '5Hz',
      sampleRate: '5Hz',
      signal: '输入信号',
      inputPortName: '观测输入'
    }
  },
  // 显示控制台（display_console）：使用嵌套对象保存该项配置。
  display_console: {
    type: 'display_console',
    group: 'display-control',
    label: '显控台',
    badge: '显控',
    className: 'b-display-console',
    width: 196,
    height: 118,
    palette: {
      visible: false,
      icon: '显',
      iconClass: 'display-control'
    },
    defaults: {
      name: '显控台',
      consoleType: '射频参数显控',
      inputPortNames: DISPLAY_CONSOLE_INPUTS.map((item) => item.label),
      displayConfig: createDisplayConsoleConfig()
    }
  },
  link_normal: {
    type: 'link_normal',
    group: 'can-lines',
    paletteKind: 'line-tool',
    lineType: 'normal',
    label: '普通连接线',
    badge: '连接',
    className: 'b-link',
    width: 154,
    height: 64,
    palette: {
      icon: '线',
      iconClass: 'link'
    },
    defaults: {
      name: '普通连接线',
      linkType: '普通连接线',
      sourcePort: '源端口',
      targetPort: '目标端口'
    }
  },
  // link检查是否允许（link_can）：使用嵌套对象保存该项配置。
  link_can: {
    type: 'link_can',
    group: 'can-lines',
    paletteKind: 'line-tool',
    lineType: 'can',
    label: '电源线',
    badge: '连接',
    className: 'b-link',
    width: 154,
    height: 64,
    palette: {
      icon: '电',
      iconClass: 'link'
    },
    defaults: {
      name: '电源线',
      linkType: '电源线',
      sourcePort: '电源输出',
      targetPort: '电源输入'
    }
  }
};

// 以配置文件为准生成显控台模板。新增 DISPLAY_CONSOLE_PRESETS 项后，会自动出现在左侧显控组件栏。
Object.assign(COMPONENT_REGISTRY, DISPLAY_CONSOLE_TEMPLATES);
Object.assign(COMPONENT_REGISTRY.link_can, {
  label: 'CAN 总线',
  palette: { icon: 'CAN', iconClass: 'link', visible: false },
  defaults: {
    name: 'CAN 总线',
    linkType: 'CAN 总线',
    sourcePort: 'CAN 发送端',
    targetPort: 'CAN 接收端'
  }
});
/**
 * THREE相位交流输出集合（THREE_PHASE_AC_OUTPUTS）。
 * 按声明顺序保存 3 个初始条目；消费者可据此保持配置顺序。
 */
const THREE_PHASE_AC_OUTPUTS = [
  { id: 'output-0', portId: 'output-0', signalId: 'electrical_ac_power_source.ac_phase_a', varName: 'ac_phase_a', name: 'A 相交流输出', displayName: 'A 相交流输出', type: 'float', unit: 'VAC', direction: 'output' },
  { id: 'output-1', portId: 'output-1', signalId: 'electrical_ac_power_source.ac_phase_b', varName: 'ac_phase_b', name: 'B 相交流输出', displayName: 'B 相交流输出', type: 'float', unit: 'VAC', direction: 'output' },
  { id: 'output-2', portId: 'output-2', signalId: 'electrical_ac_power_source.ac_phase_c', varName: 'ac_phase_c', name: 'C 相交流输出', displayName: 'C 相交流输出', type: 'float', unit: 'VAC', direction: 'output' }
];
/**
 * three相位交流源（threePhaseAcSource）。
 * 初始值：COMPONENT_REGISTRY.electrical_ac_power_source。
 */
const threePhaseAcSource = COMPONENT_REGISTRY.electrical_ac_power_source;
if (threePhaseAcSource) {
  threePhaseAcSource.defaults.outputs = THREE_PHASE_AC_OUTPUTS.map((port) => ({
    name: port.name, type: '标量', varName: port.varName, unit: port.unit
  }));
  threePhaseAcSource.ports.outputs = clone(THREE_PHASE_AC_OUTPUTS);
  threePhaseAcSource.pythonBinding.parsedInterface.outputs = THREE_PHASE_AC_OUTPUTS.map((port) => ({
    name: port.varName, displayName: port.displayName, type: port.type, comment: port.name
  }));
  threePhaseAcSource.pythonBinding.portMapping.outputs = THREE_PHASE_AC_OUTPUTS.map((port) => ({
    portId: port.portId, signalId: port.signalId, varName: port.varName,
    displayName: port.displayName, type: port.type, comment: port.name
  }));
}
Object.values(COMPONENT_REGISTRY).forEach((component) => {
  /**
   * Callback for the enclosing operation.
   * @param component Component supplied by the caller.
   * Updates member state: component.className, component.badge.
   */
  if (component?.group === 'electrical') {
    component.className = 'b-electrical';
    component.badge = '电气';
  }
});
Object.values(COMPONENT_REGISTRY).forEach((component) => {
  /**
   * Callback for the enclosing operation.
   * @param component Component supplied by the caller.
   * Updates member state: component.defaults.powerOutputs, component.defaults.powerInputs.
   */
  if (component?.nodeType === 'simulation_block' && component.defaults) {
    component.defaults.powerOutputs = [];
    component.defaults.powerInputs = (component.defaults.powerInputs || []).map((port) => ({
      ...port,
      supplyType: port.supplyType === 'AC' ? 'AC' : 'DC'
    }));
  }
});
delete COMPONENT_REGISTRY.electrical_ground;
delete COMPONENT_REGISTRY.airspeed_sensor;
delete COMPONENT_REGISTRY.barometer_sensor;

/**
 * 构建组件库从注册表（buildComponentLibraryFromRegistry）。
 * @param registry 注册表；省略时使用 COMPONENT_REGISTRY。
 * 返回路径：Object.fromEntries( Object.entries(registry).map(([type, item]) => [ type, { label: item.label, badge: item.badge, class。
 */
export function buildComponentLibraryFromRegistry(registry = COMPONENT_REGISTRY) {
  /**
   * Build component library from registry.
   * Return case: the result of Object.fromEntries.
   */
  return Object.fromEntries(
    Object.entries(registry).map(([type, item]) => [
      type,
      {
        label: item.label,
        badge: item.badge,
        className: item.className,
        nodeType: item.nodeType,
        templateId: item.templateId,
        width: item.width,
        height: item.height,
        defaults: clone(item.defaults),
        ports: item.ports ? clone(item.ports) : undefined,
        pythonBinding: item.pythonBinding ? clone(item.pythonBinding) : undefined,
        faultSlots: item.faultSlots ? clone(item.faultSlots) : undefined
      }
    ])
  );
}

/**
 * 获取组件面板Groups（getPaletteGroups）。
 * @param groups groups；省略时使用 COMPONENT_GROUPS。
 * @param registry 注册表；省略时使用 COMPONENT_REGISTRY。
 * 返回路径：groups.map((group) => ({ ...clone(group), components: entries .filter(([, item]) => item.group === group.id && item.pale。
 */
export function getPaletteGroups(groups = COMPONENT_GROUPS, registry = COMPONENT_REGISTRY) {
  /**
   * Resolve palette groups.
   * Return case: the mapped collection.
   * Delegates to groups.map.
   */
  const entries = Object.entries(registry);

  return groups.map((group) => ({
    ...clone(group),
    components: entries
      .filter(([, item]) => item.group === group.id && item.palette?.visible !== false)
      .map(([type, item]) => ({
        type,
        ...clone(item)
      }))
  }));
}

/**
 * 获取组件面板菜单区域集合（getPaletteMenuSections）。
 * @param components 组件集合；省略时使用 []。
 * @param sections 区域集合；省略时使用 []。
 * 返回路径：resolvedSections .filter((section) => categorized.has(section.id)) .map((section) => ({ ...clone(section), components: c。
 */
export function getPaletteMenuSections(components = [], sections = []) {
  /**
   * Resolve palette menu sections.
   * Return case: resolvedSections .filter((section) => categorized.has(section.id)) .map((section) => ({ ...clone(sec.
   * Delegates to sections.map, components.forEach, dynamicSections.values.
   * Delegates to resolvedSections.filter.
   */
  const sectionById = new Map(sections.map((section) => [section.id, section]));
  const categorized = new Map();
  const dynamicSections = new Map();

  components.forEach((component) => {
    // `simulationMenu` remains supported for saved and authored simulation
    // components. New palette groups use the neutral `paletteMenu` field.
    /**
     * Callback for components.forEach within getPaletteMenuSections.
     * @param component Component supplied by the caller.
     * Updates member state: dynamicSections, items, categorized.
     * Delegates to sectionById.has, dynamicSections.has, dynamicSections.set.
     */
    const requestedSectionId = component.paletteMenu ?? component.simulationMenu;
    const sectionId = sectionById.has(requestedSectionId)
      ? requestedSectionId
      : requestedSectionId || 'uncategorized';
    if (!sectionById.has(sectionId) && !dynamicSections.has(sectionId)) {
      dynamicSections.set(sectionId, {
        id: sectionId,
        label: component.paletteMenuLabel || component.simulationMenuLabel || component.moduleType || '未分类模型',
        icon: component.palette?.icon || '仿',
        defaultOpen: true
      });
    }
    const items = categorized.get(sectionId) ?? [];
    items.push(component);
    categorized.set(sectionId, items);
  });

  const resolvedSections = [
    ...sections,
    ...[...dynamicSections.values()].filter((section) => !sectionById.has(section.id))
  ];

  return resolvedSections
    .filter((section) => categorized.has(section.id))
    .map((section) => ({
      ...clone(section),
      components: categorized.get(section.id)
    }));
}

/**
 * 获取仿真菜单区域集合（getSimulationMenuSections）。
 * @param components 组件集合；省略时使用 []。
 * @param sections 区域集合；省略时使用 SIMULATION_MENU_SECTIONS。
 * 返回路径：getPaletteMenuSections(components, sections)。
 */
export function getSimulationMenuSections(
  components = [],
  sections = SIMULATION_MENU_SECTIONS
) {
  /**
   * Resolve simulation menu sections.
   * Return case: the result of getPaletteMenuSections.
   * Delegates to getPaletteMenuSections.
   */
  return getPaletteMenuSections(components, sections);
}

/**
 * 获取电气菜单区域集合（getElectricalMenuSections）。
 * @param components 组件集合；省略时使用 []。
 * @param sections 区域集合；省略时使用 ELECTRICAL_MENU_SECTIONS。
 * 返回路径：getPaletteMenuSections(components, sections)。
 */
export function getElectricalMenuSections(
  components = [],
  sections = ELECTRICAL_MENU_SECTIONS
) {
  /**
   * Resolve electrical menu sections.
   * Return case: the result of getPaletteMenuSections.
   * Delegates to getPaletteMenuSections.
   */
  return getPaletteMenuSections(components, sections);
}
