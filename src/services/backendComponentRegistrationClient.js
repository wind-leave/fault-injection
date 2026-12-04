// 模块定位：src/services/backendComponentRegistrationClient.js。
// 公开接口：registerBackendSimulationComponent、unregisterBackendSimulationComponent、updateBackendSimulationComponent、unregisterBackendSimulationComponents。
// 依赖入口：./backendSimulationClient.js。
import { BackendSimulationError } from './backendSimulationClient.js';

/**
 * 注册后端仿真组件（registerBackendSimulationComponent）。
 * @param component 组件。
 * @param { endpoint = '/api/components/register', fetchImpl = globalThis.fetch, registrationToken = 按字段解构的输入；省略时使用 {}。
 * 返回路径：payload.component。
 * 分支条件：typeof fetchImpl !== 'function'；满足时进入对应处理路径。
 * 分支条件：!response.ok || payload?.status === 'error'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchImpl。
 * 显式抛错：BackendSimulationError；由上层调用链处理失败结果。
 */
export async function registerBackendSimulationComponent(
  component,
  { endpoint = '/api/components/register', fetchImpl = globalThis.fetch, registrationToken = '' } = {}
) {
  /**
   * Register backend simulation component.
   * Return case: payload.component.
   * Delegates to fetchImpl, response.json.
   * Throws new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' }).
   * Throws new BackendSimulationError(payload).
   */
  if (typeof fetchImpl !== 'function') {
    throw new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' });
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(registrationToken ? { 'X-GZ-Component-Registration-Token': registrationToken } : {})
    },
    body: JSON.stringify(component)
  });
  const payload = await response.json();
  if (!response.ok || payload?.status === 'error') {
    throw new BackendSimulationError(payload);
  }
  return payload.component;
}

/**
 * unregister后端仿真组件（unregisterBackendSimulationComponent）。
 * @param moduleId 模块标识。
 * @param { endpointBase = '/api/components', fetchImpl = globalThis.fetch, registrationToken = '' } 按字段解构的输入；省略时使用 {}。
 * 返回路径：payload.component。
 * 分支条件：typeof fetchImpl !== 'function'；满足时进入对应处理路径。
 * 分支条件：!response.ok || payload?.status === 'error'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchImpl。
 * 显式抛错：BackendSimulationError；由上层调用链处理失败结果。
 */
export async function unregisterBackendSimulationComponent(
  moduleId,
  { endpointBase = '/api/components', fetchImpl = globalThis.fetch, registrationToken = '' } = {}
) {
  /**
   * Unregister backend simulation component.
   * Return case: payload.component.
   * Delegates to fetchImpl, encodeURIComponent, response.json.
   * Throws new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' }).
   * Throws new BackendSimulationError(payload).
   */
  if (typeof fetchImpl !== 'function') {
    throw new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' });
  }
  const response = await fetchImpl(`${endpointBase}/${encodeURIComponent(moduleId)}`, {
    method: 'DELETE',
    headers: registrationToken ? { 'X-GZ-Component-Registration-Token': registrationToken } : {}
  });
  const payload = await response.json();
  if (!response.ok || payload?.status === 'error') {
    throw new BackendSimulationError(payload);
  }
  return payload.component;
}

/**
 * 更新后端仿真组件（updateBackendSimulationComponent）。
 * @param moduleId 模块标识。
 * @param component 组件。
 * @param { endpointBase = '/api/components', fetchImpl = globalThis.fetch, registrationToken = '' } 按字段解构的输入；省略时使用 {}。
 * 返回路径：payload.component。
 * 分支条件：typeof fetchImpl !== 'function'；满足时进入对应处理路径。
 * 分支条件：!response.ok || payload?.status === 'error'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchImpl。
 * 显式抛错：BackendSimulationError；由上层调用链处理失败结果。
 */
export async function updateBackendSimulationComponent(
  moduleId,
  component,
  { endpointBase = '/api/components', fetchImpl = globalThis.fetch, registrationToken = '' } = {}
) {
  /**
   * Update backend simulation component.
   * Return case: payload.component.
   * Delegates to fetchImpl, encodeURIComponent, response.json.
   * Throws new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' }).
   * Throws new BackendSimulationError(payload).
   */
  if (typeof fetchImpl !== 'function') {
    throw new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' });
  }
  const response = await fetchImpl(`${endpointBase}/${encodeURIComponent(moduleId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(registrationToken ? { 'X-GZ-Component-Registration-Token': registrationToken } : {})
    },
    body: JSON.stringify({ ...component, moduleId })
  });
  const payload = await response.json();
  if (!response.ok || payload?.status === 'error') {
    throw new BackendSimulationError(payload);
  }
  return payload.component;
}

/**
 * unregister后端仿真组件集合（unregisterBackendSimulationComponents）。
 * @param moduleIds 模块标识集合。
 * @param { endpoint = '/api/components/batch-delete', fetchImpl = globalThis.fetch, registrationTok 按字段解构的输入；省略时使用 {}。
 * 返回路径：payload.components。
 * 分支条件：typeof fetchImpl !== 'function'；满足时进入对应处理路径。
 * 分支条件：!response.ok || payload?.status === 'error'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchImpl。
 * 显式抛错：BackendSimulationError；由上层调用链处理失败结果。
 */
export async function unregisterBackendSimulationComponents(
  moduleIds,
  { endpoint = '/api/components/batch-delete', fetchImpl = globalThis.fetch, registrationToken = '' } = {}
) {
  /**
   * Unregister backend simulation components.
   * Return case: payload.components.
   * Delegates to fetchImpl, response.json.
   * Throws new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' }).
   * Throws new BackendSimulationError(payload).
   */
  if (typeof fetchImpl !== 'function') {
    throw new BackendSimulationError({ errorCode: 'FETCH_UNAVAILABLE', message: 'fetch is unavailable' });
  }
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(registrationToken ? { 'X-GZ-Component-Registration-Token': registrationToken } : {})
    },
    body: JSON.stringify({ moduleIds })
  });
  const payload = await response.json();
  if (!response.ok || payload?.status === 'error') {
    throw new BackendSimulationError(payload);
  }
  return payload.components;
}
