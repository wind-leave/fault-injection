<script setup>// 模块定位：src/components/layout/WorkbenchTaskbar.vue。
// 依赖入口：../../fragments/taskbar.html?raw。
// 视图边界：包含组件模板；未声明 scoped 的样式参与全局层叠。

import markup from '../../fragments/taskbar.html?raw';
</script>

<template>
  <div class="gz-shell-fragment" data-testid="workbench-taskbar" v-html="markup"></div>
</template>
