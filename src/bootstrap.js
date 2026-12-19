// 模块定位：src/bootstrap.js。
// 公开接口：initializeWorkbench。
// 依赖入口：vue、./services/displayConsoleRuntimeConfig.js、./services/paletteMenuRuntimeConfig.js。
import { createApp } from 'vue';
import { loadDisplayConsoleRuntimeConfig } from './services/displayConsoleRuntimeConfig.js';
import { loadPaletteMenuRuntimeConfig } from './services/paletteMenuRuntimeConfig.js';

/**
 * 初始化工作台（initializeWorkbench）。
 * @param { loadConfig = loadDisplayConsoleRuntimeConfig, loadMenuConfig = loadPaletteMenuRuntimeCon 按字段解构的输入；省略时使用 {}。
 * 返回路径：mountApp(App, { runtimeConfigError: [consoleConfig.error, menuConfig.error].filter(Boolean).join(' '), paletteMenuConfig。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 */
export async function initializeWorkbench({
  loadConfig = loadDisplayConsoleRuntimeConfig,
  loadMenuConfig = loadPaletteMenuRuntimeConfig,
  importApp = () => import('./App.vue'),
  mountApp = (App, props) => createApp(App, props).mount('#app')
} = {}) {
  // App's imports create component templates and the initial workbench state.
  // They must not run until the runtime presets have been installed.
  /**
   * Coordinate initialize workbench.
   * Return case: the result of mountApp.
   * Delegates to Promise.all, loadConfig, loadMenuConfig.
   * Delegates to importApp, mountApp.
   */
  const [consoleConfig, menuConfig] = await Promise.all([loadConfig(), loadMenuConfig()]);
  const { default: App } = await importApp();
  return mountApp(App, {
    runtimeConfigError: [consoleConfig.error, menuConfig.error].filter(Boolean).join(' '),
    paletteMenuConfig: menuConfig.sections
  });
}
