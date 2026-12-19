// 模块定位：src/services/backendSimulationClient.js。
// 公开接口：BackendSimulationError、runBackendSimulation、createBackendSimulationSession、stepBackendSimulationSession、deleteBackendSimulationSession。
export class BackendSimulationError extends Error {
  /**
   * function Object() { [native code] }（constructor）。
   * @param payload 载荷。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 将后端错误载荷转换为 Error，并保留 errorCode、field、runId 供界面定位失败项。
   * 缺失字段由本构造器填充默认值，调用方可按统一结构处理网络与业务错误。
   * 成员写入：this.name、this.status、this.errorCode、this.field、this.runId；调用时需考虑这些状态变更。
   */
  constructor(payload) {
    /**
     * function Object() { [native code] }
     * Updates member state: this.name, this.status, this.errorCode.
     * Updates member state: this.field, this.runId.
     */
    super(payload?.message ?? 'Backend simulation failed');
    this.name = 'BackendSimulationError';
    this.status = payload?.status ?? 'error';
    this.errorCode = payload?.errorCode ?? 'BACKEND_SIMULATION_FAILED';
    this.field = payload?.field ?? '';
    this.runId = payload?.runId ?? '';
  }
}

/**
 * 读取后端JSON（readBackendJson）。
 * @param response 响应。
 * 返回路径：response.json()。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 直接使用 Response.json()，JSON 解码失败会沿 Promise 拒绝路径传递。
 */
async function readBackendJson(response) {
  /**
   * Read backend json.
   * Return case: the result of response.json.
   * Delegates to response.json.
   */
  return response.json();
}

/**
 * 断言请求可用性（assertFetchAvailable）。
 * @param fetchImpl 请求Impl。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：typeof fetchImpl !== 'function'；满足时进入对应处理路径。
 * 显式抛错：BackendSimulationError；由上层调用链处理失败结果。
 */
function assertFetchAvailable(fetchImpl) {
  /**
   * Coordinate assert fetch available.
   * Throws new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' }).
   */
  if (typeof fetchImpl !== 'function') {
    throw new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' });
  }
}

/**
 * 请求后端JSON（requestBackendJson）。
 * @param endpoint 端点。
 * @param request 请求。
 * @param fetchImpl 请求Impl。
 * 返回路径：payload。
 * 分支条件：!response.ok || payload?.status === 'error'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchImpl。
 * 先验证 fetch 实现，再发送 JSON 请求；注入 fetchImpl 便于替换传输层。
 * HTTP 非成功状态和载荷 status=error 都会转换为 BackendSimulationError。
 * 请求选项在默认 headers 之后展开，调用方传入 headers 时会整体覆盖默认头。
 * 显式抛错：BackendSimulationError；由上层调用链处理失败结果。
 */
async function requestBackendJson(endpoint, request, fetchImpl) {
  /**
   * Coordinate request backend json.
   * Return case: the payload value.
   * Delegates to assertFetchAvailable, fetchImpl, readBackendJson.
   * Throws new BackendSimulationError(payload).
   */
  assertFetchAvailable(fetchImpl);
  const response = await fetchImpl(endpoint, {
    headers: { 'Content-Type': 'application/json' },
    ...request
  });
  const payload = await readBackendJson(response);

  if (!response.ok || payload?.status === 'error') {
    throw new BackendSimulationError(payload);
  }

  return payload;
}

/**
 * 运行后端仿真（runBackendSimulation）。
 * @param executablePackage 可执行包。
 * @param { endpoint = '/api/simulations/run', fetchImpl = globalThis.fetch } 按字段解构的输入；省略时使用 {}。
 * 返回路径：requestBackendJson( endpoint, { method: 'POST', body: JSON.stringify(executablePackage) }, fetchImpl )。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：requestBackendJson。
 */
export async function runBackendSimulation(
  executablePackage,
  { endpoint = '/api/simulations/run', fetchImpl = globalThis.fetch } = {}
) {
  /**
   * Coordinate run backend simulation.
   * Return case: the result of requestBackendJson.
   * Delegates to requestBackendJson.
   */
  return requestBackendJson(
    endpoint,
    {
      method: 'POST',
      body: JSON.stringify(executablePackage)
    },
    fetchImpl
  );
}

/**
 * 创建后端仿真会话（createBackendSimulationSession）。
 * @param executablePackage 可执行包。
 * @param { endpoint = '/api/simulations/session', fetchImpl = globalThis.fetch } 按字段解构的输入；省略时使用 {}。
 * 返回路径：requestBackendJson( endpoint, { method: 'POST', body: JSON.stringify(executablePackage) }, fetchImpl )。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：requestBackendJson。
 */
export async function createBackendSimulationSession(
  executablePackage,
  { endpoint = '/api/simulations/session', fetchImpl = globalThis.fetch } = {}
) {
  /**
   * Create backend simulation session.
   * Return case: the result of requestBackendJson.
   * Delegates to requestBackendJson.
   */
  return requestBackendJson(
    endpoint,
    {
      method: 'POST',
      body: JSON.stringify(executablePackage)
    },
    fetchImpl
  );
}

/**
 * 阶跃后端仿真会话（stepBackendSimulationSession）。
 * @param sessionId 会话标识。
 * @param { steps = 1, actualOnly = true, endpointBase = '/api/simulations/session', fetchImpl = glo 按字段解构的输入；省略时使用 {}。
 * 返回路径：requestBackendJson( `${endpointBase}/${encodeURIComponent(sessionId)}/step`, { method: 'POST', body: JSON.stringify({ st。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：requestBackendJson。
 */
export async function stepBackendSimulationSession(
  sessionId,
  {
    steps = 1,
    actualOnly = true,
    endpointBase = '/api/simulations/session',
    fetchImpl = globalThis.fetch
  } = {}
) {
  /**
   * Coordinate step backend simulation session.
   * Return case: the result of requestBackendJson.
   * Delegates to requestBackendJson, encodeURIComponent.
   */
  return requestBackendJson(
    `${endpointBase}/${encodeURIComponent(sessionId)}/step`,
    {
      method: 'POST',
      body: JSON.stringify({ steps, actualOnly })
    },
    fetchImpl
  );
}

/**
 * 删除后端仿真会话（deleteBackendSimulationSession）。
 * @param sessionId 会话标识。
 * @param { endpointBase = '/api/simulations/session', fetchImpl = globalThis.fetch } 按字段解构的输入；省略时使用 {}。
 * 返回路径：requestBackendJson( `${endpointBase}/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }, fetchImpl )。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：requestBackendJson。
 */
export async function deleteBackendSimulationSession(
  sessionId,
  { endpointBase = '/api/simulations/session', fetchImpl = globalThis.fetch } = {}
) {
  /**
   * Delete backend simulation session.
   * Return case: the result of requestBackendJson.
   * Delegates to requestBackendJson, encodeURIComponent.
   */
  return requestBackendJson(
    `${endpointBase}/${encodeURIComponent(sessionId)}`,
    {
      method: 'DELETE'
    },
    fetchImpl
  );
}
