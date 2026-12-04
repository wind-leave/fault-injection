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

  const abnormalIndices = points.flatMap((point, index) => pointStates[pointId(point)] === 'abnormal' ? [index] : []);
  const allNormal = abnormalIndices.length === 0;
  // With OR detectability, a fault affecting a normal point cannot belong to
  // any matching combination.
  const viableRows = rows.map((row) => ({
    row,
    signature: points.map((point, index) => cellDetectable(row, point, index))
  })).filter(({ signature }) => signature.every((detectable, index) => !detectable || pointStates[pointId(points[index])] === 'abnormal'));

  const candidates = [];
  const chosen = [];
  const coverage = Array(points.length).fill(false);

  /**
   * 遍历（visit）。
   * @param start 启动。
   * @param remaining remaining。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：uncovered.length；满足时进入对应处理路径。
   * 分支条件：uncovered.length > remaining * maxNewCoverage || uncovered.some((index) => !available.some(({ signature }) => signature[index]))；满足时进入对应处理路径。
   * 后续分支条件：remaining === 0；按函数中的先后顺序参与处理。
   * 后续分支条件：uncovered.length === 0；按函数中的先后顺序参与处理。
   */
  function visit(start, remaining) {
    /**
     * Coordinate visit.
     * Return case: undefined.
     * Early exit when uncovered.length > remaining * maxNewCoverage || uncovered.some((index) => !available.some(({ signat: undefined.
     * Updates member state: candidates, chosen.
     * Delegates to abnormalIndices.filter, viableRows.slice, available.map.
     * Delegates to uncovered.some, candidates.push, candidateFromRows.
     * Delegates to chosen.map, coverage.slice, chosen.push.
     */
    const uncovered = abnormalIndices.filter((index) => !coverage[index]);
    if (uncovered.length) {
      const available = viableRows.slice(start);
      const maxNewCoverage = Math.max(0, ...available.map(({ signature }) => uncovered.filter((index) => signature[index]).length));
      if (uncovered.length > remaining * maxNewCoverage
        || uncovered.some((index) => !available.some(({ signature }) => signature[index]))) return;
    }
    if (remaining === 0) {
      if (uncovered.length === 0) {
        candidates.push(candidateFromRows(chosen.map((item) => item.row)));
      }
      return;
    }
    for (let index = start; index <= viableRows.length - remaining; index += 1) {
      const item = viableRows[index];
      const previous = coverage.slice();
      chosen.push(item);
      item.signature.forEach((detectable, pointIndex) => { coverage[pointIndex] ||= detectable; });
      visit(index + 1, remaining - 1);
      chosen.pop();
      previous.forEach((value, pointIndex) => { coverage[pointIndex] = value; });
    }
  }

  // Show simpler explanations first, including exact single-fault matches.
  for (let size = 1; size <= viableRows.length; size += 1) visit(0, size);
  return { complete: true, incompletePointIds: [], candidates, allNormal };
}
