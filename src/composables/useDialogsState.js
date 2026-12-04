// 模块定位：src/composables/useDialogsState.js。
// 公开接口：openPythonBindingDialog、closePythonBindingDialog、setPythonBindingPreview、setPythonBindingError、openComponentAuthoringDialog、closeComponentAuthoringDialog、openFaultAuthoringDialog、closeFaultAuthoringDialog、useDialogsState。
// 依赖入口：vue。
import { reactive } from 'vue';

/**
 * 对话框集合状态（dialogsState）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const dialogsState = reactive({
  // 示波器（scope）：映射值为 false。
  scope: false,
  // 模板（template）：映射值为 false。
  template: false,
  // 故障库（faultLibrary）：映射值为 false。
  faultLibrary: false,
  // 电气故障（electricalFault）：映射值为 false。
  electricalFault: false,
  // 协议故障（protocolFault）：映射值为 false。
  protocolFault: false,
  // 配置（config）：映射值为 false。
  config: false,
  // Python绑定（pythonBinding）：使用嵌套对象保存该项配置。
  pythonBinding: {
    open: false,
    targetNode: null,
    parsedInterface: null,
    parseError: '',
    boundSnapshot: null
  },
  // 组件编制（componentAuthoring）：使用嵌套对象保存该项配置。
  componentAuthoring: {
    open: false,
    parsedInterface: null,
    editingComponent: null
  },
  // 故障编制（faultAuthoring）：使用嵌套对象保存该项配置。
  faultAuthoring: {
    open: false,
    target: null
  }
});

/**
 * 打开Python绑定对话框（openPythonBindingDialog）。
 * @param payload 载荷；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.pythonBinding.open、dialogsState.pythonBinding.targetNode、dialogsState.pythonBinding.parsedInterface、dialogsState.pythonBinding.boundSnapshot、dialogsState.pythonBinding.parseError；调用时需考虑这些状态变更。
 */
export function openPythonBindingDialog(payload = {}) {
  /**
   * Open python binding dialog.
   * Updates member state: dialogsState.pythonBinding.open, dialogsState.pythonBinding.targetNode, dialogsState.pythonBinding.parsedInterface.
   * Updates member state: dialogsState.pythonBinding.boundSnapshot, dialogsState.pythonBinding.parseError.
   */
  dialogsState.pythonBinding.open = true;
  dialogsState.pythonBinding.targetNode = payload.targetNode ?? null;
  dialogsState.pythonBinding.parsedInterface = payload.parsedInterface ?? null;
  dialogsState.pythonBinding.boundSnapshot = payload.boundSnapshot ?? null;
  dialogsState.pythonBinding.parseError = payload.parseError ?? '';
}

/**
 * 关闭Python绑定对话框（closePythonBindingDialog）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.pythonBinding.open、dialogsState.pythonBinding.targetNode、dialogsState.pythonBinding.parsedInterface、dialogsState.pythonBinding.boundSnapshot、dialogsState.pythonBinding.parseError；调用时需考虑这些状态变更。
 */
export function closePythonBindingDialog() {
  /**
   * Close python binding dialog.
   * Updates member state: dialogsState.pythonBinding.open, dialogsState.pythonBinding.targetNode, dialogsState.pythonBinding.parsedInterface.
   * Updates member state: dialogsState.pythonBinding.boundSnapshot, dialogsState.pythonBinding.parseError.
   */
  dialogsState.pythonBinding.open = false;
  dialogsState.pythonBinding.targetNode = null;
  dialogsState.pythonBinding.parsedInterface = null;
  dialogsState.pythonBinding.boundSnapshot = null;
  dialogsState.pythonBinding.parseError = '';
}

/**
 * 集合Python绑定Preview（setPythonBindingPreview）。
 * @param parsedInterface 解析后的接口。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.pythonBinding.parsedInterface、dialogsState.pythonBinding.parseError；调用时需考虑这些状态变更。
 */
export function setPythonBindingPreview(parsedInterface) {
  /**
   * Set python binding preview.
   * Updates member state: dialogsState.pythonBinding.parsedInterface, dialogsState.pythonBinding.parseError.
   */
  dialogsState.pythonBinding.parsedInterface = parsedInterface;
  dialogsState.pythonBinding.parseError = '';
}

/**
 * 集合Python绑定错误（setPythonBindingError）。
 * @param message 消息。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.pythonBinding.parseError；调用时需考虑这些状态变更。
 */
export function setPythonBindingError(message) {
  /**
   * Set python binding error.
   * Updates member state: dialogsState.pythonBinding.parseError.
   */
  dialogsState.pythonBinding.parseError = message;
}

/**
 * 打开组件编制对话框（openComponentAuthoringDialog）。
 * @param payload 载荷；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.componentAuthoring.open、dialogsState.componentAuthoring.parsedInterface、dialogsState.componentAuthoring.editingComponent；调用时需考虑这些状态变更。
 */
export function openComponentAuthoringDialog(payload = {}) {
  /**
   * Open component authoring dialog.
   * Updates member state: dialogsState.componentAuthoring.open, dialogsState.componentAuthoring.parsedInterface, dialogsState.componentAuthoring.editingComponent.
   */
  dialogsState.componentAuthoring.open = true;
  dialogsState.componentAuthoring.parsedInterface = payload.parsedInterface ?? null;
  dialogsState.componentAuthoring.editingComponent = payload.editingComponent ?? null;
}

/**
 * 关闭组件编制对话框（closeComponentAuthoringDialog）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.componentAuthoring.open、dialogsState.componentAuthoring.parsedInterface、dialogsState.componentAuthoring.editingComponent；调用时需考虑这些状态变更。
 */
export function closeComponentAuthoringDialog() {
  /**
   * Close component authoring dialog.
   * Updates member state: dialogsState.componentAuthoring.open, dialogsState.componentAuthoring.parsedInterface, dialogsState.componentAuthoring.editingComponent.
   */
  dialogsState.componentAuthoring.open = false;
  dialogsState.componentAuthoring.parsedInterface = null;
  dialogsState.componentAuthoring.editingComponent = null;
}

/**
 * 打开故障编制对话框（openFaultAuthoringDialog）。
 * @param payload 载荷；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.faultAuthoring.open、dialogsState.faultAuthoring.target；调用时需考虑这些状态变更。
 */
export function openFaultAuthoringDialog(payload = {}) {
  /**
   * Open fault authoring dialog.
   * Updates member state: dialogsState.faultAuthoring.open, dialogsState.faultAuthoring.target.
   */
  dialogsState.faultAuthoring.open = true;
  dialogsState.faultAuthoring.target = payload.target ?? null;
}

/**
 * 关闭故障编制对话框（closeFaultAuthoringDialog）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：dialogsState.faultAuthoring.open、dialogsState.faultAuthoring.target；调用时需考虑这些状态变更。
 */
export function closeFaultAuthoringDialog() {
  /**
   * Close fault authoring dialog.
   * Updates member state: dialogsState.faultAuthoring.open, dialogsState.faultAuthoring.target.
   */
  dialogsState.faultAuthoring.open = false;
  dialogsState.faultAuthoring.target = null;
}

/**
 * use对话框集合状态（useDialogsState）。
 * 返回字段：dialogsState（dialogs状态）、openPythonBindingDialog（打开Python绑定对话框）、closePythonBindingDialog（关闭Python绑定对话框）、setPythonBindingPreview（集合Python绑定Preview）、setPythonBindingError（集合Python绑定错误）、openComponentAuthoringDialog（打开组件编制对话框）、closeComponentAuthoringDialog（关闭组件编制对话框）、openFaultAuthoringDialog（打开故障编制对话框）、closeFaultAuthoringDialog（关闭故障编制对话框）。
 */
export function useDialogsState() {
  /**
   * Coordinate use dialogs state.
   * Return case: an object with dialogsState, openPythonBindingDialog, closePythonBindingDialog, setPythonBindingPreview, setPythonBindingError, openComponentAuthoringDialog, closeComponentAuthoringDialog, openFaultAuthoringDialog, closeFaultAu
   */
  return {
    dialogsState,
    openPythonBindingDialog,
    closePythonBindingDialog,
    setPythonBindingPreview,
    setPythonBindingError,
    openComponentAuthoringDialog,
    closeComponentAuthoringDialog,
    openFaultAuthoringDialog,
    closeFaultAuthoringDialog
  };
}
