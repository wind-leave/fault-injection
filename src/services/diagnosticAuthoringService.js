// 模块定位：src/services/diagnosticAuthoringService.js。
// 公开接口：upsertDetectability、buildDMatrixRows。
// 依赖入口：./authoringModelService.js。
import { normalizeAuthoringPackage } from './authoringModelService.js';

/**
 * 数组或空（arrayOrEmpty）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function arrayOrEmpty(value) {
  return Array.isArray(value) ? value : [];
}

/**
 * 规范化可检测性行（normalizeDetectabilityRow）。
 * @param row 行；省略时使用 {}。
 * 返回字段：faultTypeId（故障类型标识）、targetId（目标标识）、slotId（slot标识）、testPointId（测试点标识）、detectable（detectable）、signature（signature）、confidence（confidence）。
 */
function normalizeDetectabilityRow(row = {}) {
  return {
    faultTypeId: row.faultTypeId,
    targetId: row.targetId || '',
    slotId: row.slotId || '',
    testPointId: row.testPointId,
    detectable: Boolean(row.detectable),
    signature: row.signature || '',
    confidence: Number.isFinite(row.confidence) ? row.confidence : 0
  };
}

/**
 * 可检测性键（detectabilityKey）。
 * @param row 行。
 * 返回路径：[ row?.faultTypeId || '', row?.targetId || '', row?.slotId || '', row?.testPointId || '' ].join('\u0000')。
 */
function detectabilityKey(row) {
  return [
    row?.faultTypeId || '',
    row?.targetId || '',
    row?.slotId || '',
    row?.testPointId || ''
  ].join('\u0000');
}

/**
 * 故障分组键（faultGroupKey）。
 * @param row 行。
 * 返回路径：[row?.faultTypeId || '', row?.targetId || '', row?.slotId || ''].join('\u0000')。
 */
function faultGroupKey(row) {
  return [row?.faultTypeId || '', row?.targetId || '', row?.slotId || ''].join('\u0000');
}

/**
 * 故障名称按标识（faultNameById）。
 * @param pkg 包。
 * 返回路径：new Map( arrayOrEmpty(pkg.faultTypeCatalog).map((faultType) => [ faultType?.id, faultType?.displayName || faultType?.nam。
 */
function faultNameById(pkg) {
  return new Map(
    arrayOrEmpty(pkg.faultTypeCatalog).map((faultType) => [
      faultType?.id,
      faultType?.displayName || faultType?.name || faultType?.id
    ])
  );
}

/**
 * 创建D矩阵行（createDMatrixRow）。
 * @param row 行。
 * @param testPointIds 测试点标识集合。
 * @param faultNames 故障名称集合。
 * 返回字段：faultTypeId（故障类型标识）、faultName（故障名称）、targetId（目标标识）、slotId（slot标识）。
 */
function createDMatrixRow(row, testPointIds, faultNames) {
  return {
    faultTypeId: row.faultTypeId,
    faultName: faultNames.get(row.faultTypeId) || row.faultTypeId,
    targetId: row.targetId || '',
    slotId: row.slotId || '',
    ...Object.fromEntries(testPointIds.map((testPointId) => [testPointId, 0]))
  };
}

/**
 * upsert可检测性（upsertDetectability）。
 * @param modelPackage 模型包。
 * @param row 行。
 * 返回字段：diagnosticModel（诊断模型）。
 */
export function upsertDetectability(modelPackage, row) {
  const pkg = normalizeAuthoringPackage(modelPackage);
  const nextRow = normalizeDetectabilityRow(row);
  const rowKey = detectabilityKey(nextRow);
  const detectabilityMatrix = arrayOrEmpty(pkg.diagnosticModel?.detectabilityMatrix);
  const index = detectabilityMatrix.findIndex((item) => detectabilityKey(item) === rowKey);
  const nextMatrix = index === -1
    ? [...detectabilityMatrix, nextRow]
    : detectabilityMatrix.map((item, itemIndex) => (itemIndex === index ? nextRow : item));

  return {
    ...pkg,
    diagnosticModel: {
      ...pkg.diagnosticModel,
      detectabilityMatrix: nextMatrix
    }
  };
}

/**
 * 构建D矩阵行集合（buildDMatrixRows）。
 * @param modelPackage 模型包。
 * 返回路径：rows。
 */
export function buildDMatrixRows(modelPackage) {
  const pkg = normalizeAuthoringPackage(modelPackage);
  const testPointIds = arrayOrEmpty(pkg.diagnosticModel?.testPoints)
    .map((testPoint) => testPoint?.testPointId)
    .filter(Boolean);
  const faultNames = faultNameById(pkg);
  const rows = [];
  const rowIndexByKey = new Map();

  arrayOrEmpty(pkg.diagnosticModel?.detectabilityMatrix).forEach((detectabilityRow) => {
    const key = faultGroupKey(detectabilityRow);
    if (!rowIndexByKey.has(key)) {
      rowIndexByKey.set(key, rows.length);
      rows.push(createDMatrixRow(detectabilityRow, testPointIds, faultNames));
    }

    const row = rows[rowIndexByKey.get(key)];
    if (testPointIds.includes(detectabilityRow?.testPointId)) {
      row[detectabilityRow.testPointId] = detectabilityRow.detectable ? 1 : 0;
    }
  });

  return rows;
}
