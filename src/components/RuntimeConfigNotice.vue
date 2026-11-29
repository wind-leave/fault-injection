<script setup>// 模块定位：src/components/RuntimeConfigNotice.vue。
// 依赖入口：vue。
// 视图边界：包含组件模板；scoped 样式仅匹配本组件标记的元素。

import { ref } from 'vue';

defineProps({ message: { type: String, default: '' } });
/**
 * dismissed（dismissed）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const dismissed = ref(false);
</script>

<template>
  <div v-if="message && !dismissed" class="runtime-config-notice" role="alert">
    <span>{{ message }}</span>
    <button type="button" aria-label="关闭配置提示" @click="dismissed = true">关闭</button>
  </div>
</template>

<style scoped>
/* .runtime-config-notice：定位方式=fixed；顶部偏移=56px；左侧偏移=50%；几何变换=translateX(-50%)。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 采用固定定位并脱离普通文档流；没有建立新包含块的祖先时以视口为参照。 */
/* 叠放层级设为 10000；比较范围受所在层叠上下文限制。 */
.runtime-config-notice {
  position: fixed;
  top: 56px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10000;
  display: flex;
  align-items: center;
  gap: 16px;
  max-width: min(800px, calc(100vw - 32px));
  padding: 12px 16px;
  border: 1px solid #bf8700;
  border-radius: 6px;
  background: #fff8c5;
  color: #3b2300;
  font-size: 13px;
  overflow-wrap: anywhere;
}
/* .runtime-config-notice button：内边距=4px 8px；边框=1px solid currentColor；圆角=4px；背景=transparent。 */
/* 禁止该弹性子项在主轴空间不足时收缩，保留其声明尺寸。 */
.runtime-config-notice button {
  flex-shrink: 0;
  padding: 4px 8px;
  border: 1px solid currentColor;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
</style>
