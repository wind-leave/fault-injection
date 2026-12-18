// 模块定位：src/services/dMatrixFaultLocalization.js。
// 公开接口：diagnoseDMatrixFaultCombinations。
/**
 * 点标识（pointId）。
 * @param point 点。
 * 返回路径：String(point?.pointId || point?.id || '')。
 */
function pointId(point) {
  /**
   * Coordinate point id.
   * Return case: the result of String.
   */
  return String(point?.pointId || point?.id || '');
}

/**
 * cellDetectable（cellDetectable）。
 * @param row 行。
 * @param point 点。
 * @param index 索引。
 * 返回路径：Boolean(cell?.detectable)。
 */
function cellDetectable(row, point, index) {
  /**
   * Coordinate cell detectable.
   * Return case: the result of Boolean.
   * Delegates to pointId, cells.find.
   */
  const cells = Array.isArray(row?.cells) ? row.cells : [];
  const id = pointId(point);
  const code = String(point?.shortName || point?.pointCode || '');
  const cell = cells.find((item) =>
    (id && String(item?.pointId || '') === id)
    || (code && String(item?.pointCode || '') === code)
  ) || cells[index];
  return Boolean(cell?.detectable);
}

/**
 * candidate从行集合（candidateFromRows）。
 * @param rows 行集合。
 * 返回字段：faultIds（故障标识集合）、faultCount（故障数量）、mode（模式）、faultId（故障标识）、faultDisplayName（故障显示名称）、faultDisplayDetail（故障显示Detail）、targetLabel（目标标签）、layer（layer）。
 * 分支条件：rows.length === 1；满足时进入对应处理路径。
 */
function candidateFromRows(rows) {
  /**
   * Coordinate candidate from rows.
   * Return case: an object with faultIds, faultCount, mode; spread fields preserve the supplied base record.
   * Return case: an object with faultId, faultIds, faultCount, mode, faultDisplayName, faultDisplayDetail, targetLabel, layer.
   * Delegates to rows.map, faultIds.join, names.join.
   */
  if (rows.length === 1) {
    const row = rows[0];
    return { ...row, faultIds: [row.faultId], faultCount: 1, mode: 'single' };
  }
  const faultIds = rows.map((row) => row.faultId);
  const names = rows.map((row) => row.faultDisplayName || row.faultName || row.faultId);
  return {
    faultId: faultIds.join('||'),
    faultIds,
    faultCount: rows.length,
    mode: 'multiple',
    faultDisplayName: names.join(' + '),
    faultDisplayDetail: rows.map((row) => row.faultDisplayDetail || row.faultName || row.faultId).join(' + '),
    targetLabel: [...new Set(rows.map((row) => row.targetLabel).filter(Boolean))].join('、'),
    layer: [...new Set(rows.map((row) => row.layer).filter(Boolean))].join(' + ')
  };
}

/**
 * diagnoseD矩阵故障Combinations（diagnoseDMatrixFaultCombinations）。
 * @param model 模型。
 * @param pointStates 点状态集合。
 * 返回字段：complete（complete）、incompletePointIds（incomplete点标识集合）、candidates（candidates）、allNormal（全部Normal）。
 * 分支条件：incompletePointIds.length；满足时进入对应处理路径。
 */
export function diagnoseDMatrixFaultCombinations(model, pointStates) {
  /**
   * Coordinate diagnose d matrix fault combinations.
   * Return case: an object with complete, incompletePointIds, candidates, allNormal.
   * Early exit when incompletePointIds.length: an object with complete, incompletePointIds, candidates, allNormal.
   * Delegates to points.map, points.flatMap, rows.map.
   * Delegates to Array, visit.
   */
  const points = Array.isArray(model?.points) ? model.points : [];
  // Enabled rows identify the injected target; every matrix row remains a
  // possible diagnosis, just as it does when generating combination paths.
  const rows = Array.isArray(model?.rows) ? model.rows : [];
  const incompletePointIds = points.map(pointId).filter((id) => pointStates?.[id] !== 'normal' && pointStates?.[id] !== 'abnormal');
  if (incompletePointIds.length) {
    return { complete: false, incompletePointIds, candidates: [], allNormal: false };
  }

  // BigInt keeps the mask accurate for matrices with more than 32 points.
  const bits = points.map((_, index) => 1n << BigInt(index));
  const abnormal = points.reduce((mask, point, index) =>
    pointStates[pointId(point)] === 'abnormal' ? mask | bits[index] : mask, 0n);
  const allNormal = abnormal === 0n;
  const masks = [];
  const mutex = [];
  let maskable = 0n;
  for (const rule of model?.faultRelations ?? []) {
    const type = String(rule.type || rule.relationType || '').toLowerCase();
    const ids = rule.faultIds ?? [rule.sourceFaultId || rule.source, rule.targetFaultId || rule.target].filter(Boolean);
    if (['mutex', 'mutuallyexclusive', 'mutually_exclusive', '互斥'].includes(type) && ids.length >= 2) {
      mutex.push(ids);
    } else if (['masks', 'mask', '掩盖'].includes(type) && ids.length) {
      const codes = new Set(rule.pointIds?.length ? rule.pointIds : [rule.pointId || rule.pointCode]);
      const masked = points.reduce((value, point, index) =>
        codes.has(pointId(point)) || codes.has(point.shortName || point.pointCode) ? value | bits[index] : value, 0n);
      masks.push({ ids, masked });
      maskable |= masked;
    }
  }
  const viableRows = rows.map((row) => ({
    row,
    signature: points.reduce((mask, point, index) =>
      cellDetectable(row, point, index) ? mask | bits[index] : mask, 0n)
  })).filter(({ signature }) => !(signature & ~(abnormal | maskable)));

  const suffix = Array(viableRows.length + 1).fill(0n);
  for (let i = viableRows.length - 1; i >= 0; i -= 1) {
    suffix[i] = suffix[i + 1] | viableRows[i].signature;
  }
  const candidates = [];
  const chosen = [];
  const containsAll = (ids) => ids.every((id) => chosen.some((row) => row.faultId === id));

  function visit(start, remaining, coverage) {
    if (abnormal & ~(coverage | suffix[start])) return;
    if (remaining === 0) {
      for (const { ids, masked } of masks) {
        if (containsAll(ids)) coverage &= ~masked;
      }
      if (coverage === abnormal) candidates.push(candidateFromRows(chosen));
      return;
    }
    for (let index = start; index <= viableRows.length - remaining; index += 1) {
      const { row, signature } = viableRows[index];
      chosen.push(row);
      if (!mutex.some(containsAll)) visit(index + 1, remaining - 1, coverage | signature);
      chosen.pop();
    }
  }

  // Show simpler explanations first, including exact single-fault matches.
  const maxConcurrentFaults = 4;
  for (let size = 1; size <= Math.min(maxConcurrentFaults, viableRows.length); size += 1) visit(0, size, 0n);
  return { complete: true, incompletePointIds: [], candidates, allNormal };
}
