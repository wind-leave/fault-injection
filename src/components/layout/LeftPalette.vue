<script setup>// 模块定位：src/components/layout/LeftPalette.vue。
// 依赖入口：vue、../../services/componentRegistry.js、../../services/authoredComponentCatalogService.js、../../services/discoveredComponentCatalogService.js。
// 视图边界：包含组件模板；scoped 样式仅匹配本组件标记的元素。

import { computed, onBeforeUnmount, onMounted, reactive } from 'vue';
import { ELECTRICAL_MENU_SECTIONS, getPaletteGroups, getPaletteMenuSections, SIMULATION_MENU_SECTIONS } from '../../services/componentRegistry.js';
import { useAuthoredComponentCatalog } from '../../services/authoredComponentCatalogService.js';
import { useDiscoveredComponentCatalog } from '../../services/discoveredComponentCatalogService.js';

/**
 * 组件属性（props）。
 * 初始化来源：defineProps；调用结果作为该变量的初始值。
 */
const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false
  },
  // 菜单配置（menuConfig）：使用嵌套对象保存该项配置。
  menuConfig: {
    type: Object,
    default: () => ({})
  }
});

/**
 * 发出（emit）。
 * 初始化来源：defineEmits；调用结果作为该变量的初始值。
 */
const emit = defineEmits(['toggle-collapse']);

/**
 * 组件面板Groups（paletteGroups）。
 * 初始化来源：getPaletteGroups；调用结果作为该变量的初始值。
 */
const paletteGroups = getPaletteGroups();
/**
 * 已编制目录（authoredCatalog）。
 * 初始化来源：useAuthoredComponentCatalog；调用结果作为该变量的初始值。
 */
const authoredCatalog = useAuthoredComponentCatalog();
/**
 * discovered目录（discoveredCatalog）。
 * 初始化来源：useDiscoveredComponentCatalog；调用结果作为该变量的初始值。
 */
const discoveredCatalog = useDiscoveredComponentCatalog();
/**
 * 分组打开（groupOpen）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const groupOpen = reactive(Object.fromEntries(
  paletteGroups.map((group) => [group.id, group.defaultOpen !== false])
));
/**
 * consumed组件面板键集合（consumedPaletteKeys）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const consumedPaletteKeys = reactive(new Set());
/**
 * 组件面板菜单打开（paletteMenuOpen）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const paletteMenuOpen = reactive({});

/**
 * 组件面板菜单区域集合（paletteMenuSections）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const paletteMenuSections = computed(() => {
  // 新建组件已注册到全局组件库；这里只借助目录的响应式变化重新读取组件库，
  // 不能再把 authoredCatalog.components 追加一次，否则会在左栏出现两份。
  /**
   * Callback for computed.
   * @returns an object with electrical, simulation.
   * Delegates to getPaletteGroups, groupSections.
   */
  void authoredCatalog.components.length;
  void discoveredCatalog.components;
  const groups = getPaletteGroups();
  /**
   * 分组组件集合（groupComponents）。
   * @param groupId 分组标识。
   * 返回路径：[]。
   * 返回路径：(group?.components ?? []).filter((component) => !group.externalOnly || component.palette?.source === 'external')。
   * 分支条件：group?.componentsVisible === false；满足时进入对应处理路径。
   */
  const groupComponents = (groupId) => {
    /**
     * Coordinate group components.
     * @param groupId Stable identifier for the group.
     * @returns an empty array.
     * @returns (group?.components ?? []).filter((component) => !group.externalOnly || component.palette?.source ===.
     * Early exit when group?.componentsVisible === false: an empty array.
     * Delegates to groups.find.
     */
    const group = groups.find((item) => item.id === groupId);
    if (group?.componentsVisible === false) return [];
    return (group?.components ?? []).filter((component) => !group.externalOnly || component.palette?.source === 'external');
  };
  /**
   * 分组区域集合（groupSections）。
   * @param groupId 分组标识。
   * @param defaults 默认值集合。
   * 返回路径：getPaletteMenuSections(groupComponents(groupId), [ ...configured, ...defaults.filter((section) => !configuredIds.has(sec。
   */
  const groupSections = (groupId, defaults) => {
    /**
     * Coordinate group sections.
     * @param groupId Stable identifier for the group.
     * @param defaults Defaults supplied by the caller.
     * @returns the result of getPaletteMenuSections.
     * Delegates to configured.map, getPaletteMenuSections, groupComponents.
     * Delegates to defaults.filter.
     */
    const configured = props.menuConfig[groupId] ?? [];
    const configuredIds = new Set(configured.map((section) => section.id));
    return getPaletteMenuSections(groupComponents(groupId), [
      ...configured,
      ...defaults.filter((section) => !configuredIds.has(section.id))
    ]);
  };
  return {
    electrical: groupSections('electrical', ELECTRICAL_MENU_SECTIONS),
    simulation: groupSections('simulation', SIMULATION_MENU_SECTIONS)
  };
});

/**
 * 组件面板键（paletteKey）。
 * @param component 组件。
 * 返回路径：component.paletteKey || component.templateId || component.type。
 */
function paletteKey(component) {
  /**
   * Coordinate palette key.
   * Return case: component.paletteKey || component.templateId || component.type.
   */
  return component.paletteKey || component.templateId || component.type;
}

/**
 * 判断组件面板组件可用性（isPaletteComponentAvailable）。
 * @param component 组件。
 * 返回路径：component.palette?.repeatable === true || !isOneShotTemplate || !consumedPaletteKeys.has(paletteKey(component))。
 */
function isPaletteComponentAvailable(component) {
  /**
   * Determine palette component available.
   * Return case: component.palette?.repeatable === true || !isOneShotTemplate || !consumedPaletteKeys.has(paletteKey(.
   * Delegates to consumedPaletteKeys.has, paletteKey.
   */
  const isOneShotTemplate = ['simulation', 'electrical', 'display-control'].includes(component.group);
  return component.palette?.repeatable === true || !isOneShotTemplate || !consumedPaletteKeys.has(paletteKey(component));
}

/**
 * 组件面板菜单区域集合面向（paletteMenuSectionsFor）。
 * @param group 分组。
 * 返回路径：paletteMenuSections.value[group.id] ?? []。
 */
function paletteMenuSectionsFor(group) {
  /**
   * Coordinate palette menu sections for.
   * Return case: paletteMenuSections.value[group.id] ?? [].
   */
  return paletteMenuSections.value[group.id] ?? [];
}

/**
 * 可用性组件面板菜单数量（availablePaletteMenuCount）。
 * @param section 区域。
 * 返回路径：section.components.filter(isPaletteComponentAvailable).length。
 */
function availablePaletteMenuCount(section) {
  /**
   * Coordinate available palette menu count.
   * Return case: section.components.filter(isPaletteComponentAvailable).length.
   * Delegates to section.components.filter.
   */
  return section.components.filter(isPaletteComponentAvailable).length;
}

/**
 * 处理组件面板组件Created（handlePaletteComponentCreated）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：key；满足时进入对应处理路径。
 */
function handlePaletteComponentCreated(event) {
  /**
   * Handle palette component created.
   * Updates member state: consumedPaletteKeys.
   * Delegates to consumedPaletteKeys.add.
   */
  const key = event.detail?.paletteKey;
  if (key) {
    consumedPaletteKeys.add(key);
  }
}

/**
 * 处理组件面板组件Deleted（handlePaletteComponentDeleted）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：key；满足时进入对应处理路径。
 */
function handlePaletteComponentDeleted(event) {
  /**
   * Handle palette component deleted.
   * Updates member state: consumedPaletteKeys.
   * Delegates to consumedPaletteKeys.delete.
   */
  const key = event.detail?.paletteKey;
  if (key) {
    consumedPaletteKeys.delete(key);
  }
}

/**
 * 处理组件面板组件集合重置（handlePaletteComponentsReset）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function handlePaletteComponentsReset() {
  /**
   * Handle palette components reset.
   * Updates member state: consumedPaletteKeys.
   * Delegates to consumedPaletteKeys.clear.
   */
  consumedPaletteKeys.clear();
}

onMounted(() => {
  /**
   * Callback for onMounted.
   * Delegates to window.addEventListener.
   */
  window.addEventListener('gz:palette-component-created', handlePaletteComponentCreated);
  window.addEventListener('gz:palette-component-deleted', handlePaletteComponentDeleted);
  window.addEventListener('gz:palette-components-reset', handlePaletteComponentsReset);
});

onBeforeUnmount(() => {
  /**
   * Callback for onBeforeUnmount.
   * Delegates to window.removeEventListener.
   */
  window.removeEventListener('gz:palette-component-created', handlePaletteComponentCreated);
  window.removeEventListener('gz:palette-component-deleted', handlePaletteComponentDeleted);
  window.removeEventListener('gz:palette-components-reset', handlePaletteComponentsReset);
});

/**
 * 分组Dom标识（groupDomId）。
 * @param groupId 分组标识。
 * 返回路径：`g-${groupId}`。
 */
function groupDomId(groupId) {
  /**
   * Coordinate group dom id.
   * Return case: formatted text assembled from the current values.
   */
  return `g-${groupId}`;
}

/**
 * 分组Head类（groupHeadClass）。
 * @param group 分组。
 * 返回路径：`lgroup-head--${tone}`。
 */
function groupHeadClass(group) {
  /**
   * Coordinate group head class.
   * Return case: formatted text assembled from the current values.
   */
  const tone = ['fault', 'instrument', 'link'].includes(group.tone) ? group.tone : 'system';
  return `lgroup-head--${tone}`;
}

/**
 * 组件Classes（componentClasses）。
 * @param component 组件。
 * 返回字段：citem（citem）、citem-draggable（citemdraggable）、citem-fault（citem故障）、citem-scope（citem示波器）。
 */
function componentClasses(component) {
  /**
   * Coordinate component classes.
   * Return case: an object with citem, citem-draggable, citem-fault, citem-scope.
   */
  return {
    citem: true,
    'citem-draggable': true,
    'citem-fault': component.group === 'faults',
    'citem-scope': component.type === 'instrument_scope'
  };
}

/**
 * 标记类（badgeClass）。
 * @param component 组件。
 * 返回路径：[ 'citem-icon-badge', `citem-icon-badge--${component.palette?.iconClass || 'source'}` ]。
 */
function badgeClass(component) {
  /**
   * Coordinate badge class.
   * Return case: an array of 2 entries.
   */
  return [
    'citem-icon-badge',
    `citem-icon-badge--${component.palette?.iconClass || 'source'}`
  ];
}

/**
 * 标记图标（badgeIcon）。
 * @param component 组件。
 * 返回路径：component.palette?.icon || component.badge?.slice(0, 1) || component.label?.slice(0, 1) || '?'。
 */
function badgeIcon(component) {
  /**
   * Coordinate badge icon.
   * Return case: component.palette?.icon || component.badge?.slice(0, 1) || component.label?.slice(0, 1) || '?'.
   * Delegates to component.badge.slice, component.label.slice.
   */
  return component.palette?.icon || component.badge?.slice(0, 1) || component.label?.slice(0, 1) || '?';
}

/**
 * 检查Uploaded标记图标（hasUploadedBadgeIcon）。
 * @param component 组件。
 * 返回路径：Boolean(component.palette?.iconImage)。
 */
function hasUploadedBadgeIcon(component) {
  /**
   * Check for uploaded badge icon.
   * Return case: the result of Boolean.
   */
  return Boolean(component.palette?.iconImage);
}

/**
 * 标记样式（badgeStyle）。
 * @param component 组件。
 * 返回路径：component.palette?.iconColor ? { backgroundColor: component.palette.iconColor, color: '#fff', boxShadow: 'none' } : unde。
 */
function badgeStyle(component) {
  /**
   * Coordinate badge style.
   * Return case: an object with backgroundColor, color, boxShadow or the undefined value.
   */
  return component.palette?.iconColor
    ? { backgroundColor: component.palette.iconColor, color: '#fff', boxShadow: 'none' }
    : undefined;
}

/**
 * 处理组件面板Drag启动（handlePaletteDragStart）。
 * @param event 事件。
 * @param component 组件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：event.dataTransfer.effectAllowed；调用时需考虑这些状态变更。
 */
function handlePaletteDragStart(event, component) {
  /**
   * Handle palette drag start.
   * Updates member state: event.currentTarget.classList, event.dataTransfer.effectAllowed.
   * Delegates to paletteKey, event.currentTarget.classList.add, event.dataTransfer.setData.
   */
  const componentPaletteKey = paletteKey(component);
  event.currentTarget?.classList.add('citem-dragging');
  event.dataTransfer.effectAllowed = 'copy';
  event.dataTransfer.setData('text/plain', component.type);
  event.dataTransfer.setData('application/x-gz-palette-key', componentPaletteKey);
}

/**
 * 处理组件面板Drag结束（handlePaletteDragEnd）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function handlePaletteDragEnd(event) {
  /**
   * Handle palette drag end.
   * Delegates to event.currentTarget.classList.remove.
   */
  event.currentTarget?.classList.remove('citem-dragging');
}

/**
 * 连线ToolClasses（lineToolClasses）。
 * @param component 组件。
 * 返回字段：citem（citem）、citem-line-tool（citemlinetool）、citem-power（citem功率）、active（激活状态）。
 */
function lineToolClasses(component) {
  /**
   * Coordinate line tool classes.
   * Return case: an object with citem, citem-line-tool, citem-power, active.
   */
  return {
    citem: true,
    'citem-line-tool': true,
    'citem-power': false,
    active: component.lineType === 'normal'
  };
}

/**
 * 连线Swatch样式（lineSwatchStyle）。
 * @param component 组件。
 * 返回字段：width（宽度）、height（高度）、background（background）、borderRadius（borderRadius）、flexShrink（flexShrink）、border（border）。
 * 分支条件：component.lineType === 'can'；满足时进入对应处理路径。
 */
function lineSwatchStyle(component) {
  /**
   * Coordinate line swatch style.
   * Return case: an object with width, height, background, borderRadius, flexShrink, border.
   * Return case: an object with width, height, background, borderRadius, flexShrink.
   * Early exit when component.lineType === 'can': an object with width, height, background, borderRadius, flexShrink, border.
   */
  if (component.lineType === 'can') {
    return {
      width: '18px',
      height: '3px',
      background: '#8c7cf6',
      borderRadius: '1px',
      flexShrink: 0,
      border: '1px solid #8c7cf6'
    };
  }

  return {
    width: '18px',
    height: '2px',
    background: 'var(--border-dark)',
    borderRadius: '1px',
    flexShrink: 0
  };
}

/**
 * 切换分组（toggleGroup）。
 * @param groupId 分组标识。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：groupOpen[groupId]；调用时需考虑这些状态变更。
 */
function toggleGroup(groupId) {
  /**
   * Toggle group.
   * Updates member state: groupOpen[].
   */
  groupOpen[groupId] = !groupOpen[groupId];
}

/**
 * 组件面板菜单键（paletteMenuKey）。
 * @param group 分组。
 * @param section 区域。
 * 返回路径：`${group.id}:${section.id}`。
 */
function paletteMenuKey(group, section) {
  /**
   * Coordinate palette menu key.
   * Return case: formatted text assembled from the current values.
   */
  return `${group.id}:${section.id}`;
}

/**
 * 判断组件面板菜单打开（isPaletteMenuOpen）。
 * @param group 分组。
 * @param section 区域。
 * 返回路径：paletteMenuOpen[key] ?? section.defaultOpen !== false。
 */
function isPaletteMenuOpen(group, section) {
  /**
   * Determine palette menu open.
   * Return case: paletteMenuOpen[key] ?? section.defaultOpen !== false.
   * Delegates to paletteMenuKey.
   */
  const key = paletteMenuKey(group, section);
  return paletteMenuOpen[key] ?? section.defaultOpen !== false;
}

/**
 * 切换组件面板菜单（togglePaletteMenu）。
 * @param group 分组。
 * @param section 区域。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：paletteMenuOpen[key]；调用时需考虑这些状态变更。
 */
function togglePaletteMenu(group, section) {
  /**
   * Toggle palette menu.
   * Updates member state: paletteMenuOpen[].
   * Delegates to paletteMenuKey, isPaletteMenuOpen.
   */
  const key = paletteMenuKey(group, section);
  paletteMenuOpen[key] = !isPaletteMenuOpen(group, section);
}

/**
 * 处理连线ToolClick（handleLineToolClick）。
 * @param component 组件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：typeof window.setConnectionTool === 'function'；满足时进入对应处理路径。
 */
function handleLineToolClick(component) {
  /**
   * Handle line tool click.
   * Delegates to window.setConnectionTool.
   */
  if (typeof window.setConnectionTool === 'function') {
    window.setConnectionTool(component.lineType);
  }
}

</script>

<template>
  <aside class="lpanel" :class="{ 'is-collapsed': collapsed }" data-testid="left-palette">
    <div class="left-panel-control">
      <button
        type="button"
        class="left-panel-toggle"
        data-testid="left-palette-toggle"
        :aria-expanded="!collapsed"
        :aria-label="collapsed ? '展开组件库' : '收起组件库'"
        :title="collapsed ? '展开组件库' : '收起组件库'"
        @click="emit('toggle-collapse')"
      >
        <span class="left-panel-toggle__icon" aria-hidden="true">{{ collapsed ? '›' : '‹' }}</span>
      </button>
    </div>
    <div v-show="!collapsed" class="lscroll">
      <div
        v-if="discoveredCatalog.error || discoveredCatalog.errors.length"
        class="discovered-component-status"
        data-testid="discovered-component-status"
      >
        <p v-if="discoveredCatalog.error" role="status">{{ discoveredCatalog.error }}</p>
        <p v-for="error in discoveredCatalog.errors" :key="error.fileName" role="status">
          {{ error.fileName }}：{{ error.message }}
        </p>
      </div>
      <template v-for="group in paletteGroups" :key="group.id">
        <div
          class="lgroup-head"
          :class="groupHeadClass(group)"
          :data-palette-group="group.id"
          @click="toggleGroup(group.id)"
        >
          <span class="lgroup-icon">{{ group.icon }}</span>
          <span class="lgroup-label">{{ group.label }}</span>
          <span
            class="lgroup-arrow"
            :class="{ open: groupOpen[group.id] }"
            :id="`arr-${groupDomId(group.id)}`"
          >&#9654;</span>
        </div>
        <div
          v-show="groupOpen[group.id]"
          class="lgroup-body"
          :id="groupDomId(group.id)"
          :data-palette-body="group.id"
        >
          <template v-if="group.id === 'simulation' || group.id === 'electrical'">
            <section
              v-for="section in paletteMenuSectionsFor(group)"
              :key="section.id"
              class="simulation-menu-section"
              :data-simulation-menu-section="group.id === 'simulation' ? section.id : null"
              :data-electrical-menu-section="group.id === 'electrical' ? section.id : null"
            >
              <button
                type="button"
                class="simulation-menu-section__head"
                :aria-expanded="isPaletteMenuOpen(group, section)"
                @click="togglePaletteMenu(group, section)"
              >
                <span class="simulation-menu-section__icon">{{ section.icon }}</span>
                <span>{{ section.label }}</span>
                <span class="simulation-menu-section__count">{{ availablePaletteMenuCount(section) }}</span>
                <span class="simulation-menu-section__arrow" :class="{ open: isPaletteMenuOpen(group, section) }">&#9654;</span>
              </button>
              <div v-show="isPaletteMenuOpen(group, section)" class="simulation-menu-section__body">
                <template v-for="component in section.components" :key="paletteKey(component)">
                  <div
                    v-if="isPaletteComponentAvailable(component)"
                    :class="componentClasses(component)"
                    draggable="true"
                    :data-component="component.type"
                    :data-palette-key="paletteKey(component)"
                    :title="component.title"
                    @dragstart="handlePaletteDragStart($event, component)"
                    @dragend="handlePaletteDragEnd"
                  >
                    <span :class="badgeClass(component)" :style="badgeStyle(component)"><img v-if="hasUploadedBadgeIcon(component)" class="citem-icon-badge__image" :src="component.palette.iconImage" alt=""><template v-else>{{ badgeIcon(component) }}</template></span>
                    <span class="citem-label">{{ component.label }}</span>
                  </div>
                </template>
              </div>
            </section>
          </template>
          <template v-else v-for="component in group.components" :key="paletteKey(component)">
            <div
              v-if="component.paletteKind === 'line-tool'"
              :class="lineToolClasses(component)"
              :data-line-type="component.lineType"
              @click="handleLineToolClick(component)"
            >
              <div :style="lineSwatchStyle(component)"></div>
              {{ component.label }}
            </div>
            <div
              v-else-if="isPaletteComponentAvailable(component)"
              :class="componentClasses(component)"
              draggable="true"
              :data-component="component.type"
              :data-palette-key="paletteKey(component)"
              :title="component.title"
              @dragstart="handlePaletteDragStart($event, component)"
              @dragend="handlePaletteDragEnd"
            >
              <span :class="badgeClass(component)" :style="badgeStyle(component)"><img v-if="hasUploadedBadgeIcon(component)" class="citem-icon-badge__image" :src="component.palette.iconImage" alt=""><template v-else>{{ badgeIcon(component) }}</template></span>
              <span class="citem-label">{{ component.label }}</span>
            </div>
          </template>
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
/* .discovered-component-status：内边距=8px 10px。 */
.discovered-component-status { padding: 8px 10px; border-bottom: 1px solid var(--border); }
/* .discovered-component-status p：外边距=6px 0 0；字号=12px。 */
.discovered-component-status p { margin: 6px 0 0; font-size: 12px; overflow-wrap: anywhere; }
</style>
