<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="50"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">菜单管理</text>
              <text class="page-subtitle">同步电脑端系统管理菜单管理，维护目录、菜单、按钮和权限标识</text>
            </view>
            <view class="summary-badge">
              <text>{{ flatRows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索菜单名称/权限标识/路由"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">菜单树</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button class="expand-btn" @click="toggleExpandAll">
              <uni-icons :type="allExpanded ? 'top' : 'bottom'" size="16" color="#2563eb" />
              <text>{{ allExpanded ? '折叠' : '展开' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="list" size="32" color="#94a3b8" />
        <text class="empty-title">暂无菜单</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="menu-list">
        <view
          v-for="item in visibleRows"
          :key="item.menuId"
          class="menu-card"
          :style="{ marginLeft: `${item.level * 22}rpx` }"
        >
          <view class="menu-card-head" @click="item.hasChildren ? toggleExpand(item) : openDetail(item)">
            <button class="expand-dot" @click.stop="toggleExpand(item)">
              <uni-icons v-if="item.hasChildren" :type="isExpanded(item.menuId) ? 'bottom' : 'right'" size="16" color="#64748b" />
            </button>
            <view :class="typeBadgeClass(item.menuType)">
              <text>{{ menuTypeShortText(item.menuType) }}</text>
            </view>
            <view class="menu-main">
              <view class="menu-title-line">
                <text class="menu-title">{{ displayText(item.menuName, '未命名菜单') }}</text>
                <text :class="statusClass(item.status)">{{ statusText(item.status) }}</text>
              </view>
              <text class="menu-path">{{ displayText(item.path || item.perms || item.component, '未维护路由/权限') }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.orderNum, '0') }}</text>
              <text class="metric-label">排序</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.icon) }}</text>
              <text class="metric-label">图标</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ statusText(item.status) }}</text>
              <text class="metric-label">状态</text>
            </view>
            <view class="metric-item primary">
              <text class="metric-value">{{ item.childrenCount || 0 }}</text>
              <text class="metric-label">子项</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item info-item-long">
              <text class="info-label">路由地址</text>
              <text class="info-value">{{ displayText(item.path) }}</text>
            </view>
            <view class="info-item info-item-long">
              <text class="info-label">路由名称</text>
              <text class="info-value">{{ displayText(item.routeName) }}</text>
            </view>
            <view class="info-item info-item-long">
              <text class="info-label">组件路径</text>
              <text class="info-value">{{ displayText(item.component) }}</text>
            </view>
            <view class="info-item info-item-long">
              <text class="info-label">权限字符</text>
              <text class="info-value">{{ displayText(item.perms) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ dateTimeText(item.createTime) }}</text>
            <view class="card-actions">
              <button v-if="canEdit && item.sourceMenuId" class="ghost-btn mini-btn" @click="openForm(item)">编辑</button>
              <button v-if="canAdd && item.sourceMenuId" class="primary-soft-btn mini-btn" @click="openForm(null, item)">新增</button>
              <button v-if="canRemove && item.sourceMenuId" class="danger-btn mini-btn" @click="confirmRemove(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="18" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" :is-mask-click="true" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选菜单</text>
            <text class="popup-subtitle">按菜单名称、状态、类型快速定位</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">菜单名称</text>
          <uni-easyinput v-model="queryForm.menuName" placeholder="请输入菜单名称" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">菜单状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusFilterOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">菜单类型</text>
          <uni-data-checkbox v-model="queryForm.menuType" mode="button" :localdata="typeFilterOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">查询</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">菜单名称、显示排序和路由地址为关键字段</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label">上级菜单</text>
            <uni-data-select v-model="form.parentId" :localdata="parentOptions" placeholder="选择上级菜单" />
          </view>
          <view class="field-block">
            <text class="label required">菜单类型</text>
            <uni-data-checkbox v-model="form.menuType" mode="button" :localdata="menuTypeOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">菜单名称</text>
              <uni-easyinput v-model="form.menuName" placeholder="请输入菜单名称" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">显示排序</text>
              <uni-easyinput v-model="form.orderNum" type="number" placeholder="0" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view v-if="form.menuType !== 'F'" class="field-grid">
            <view class="field-block">
              <text class="label">菜单图标</text>
              <uni-easyinput v-model="form.icon" placeholder="如 system、user、tree" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">是否外链</text>
              <uni-data-checkbox v-model="form.isFrame" mode="button" :localdata="frameOptions" selected-color="#2f7df6" />
            </view>
          </view>
          <view v-if="form.menuType !== 'F'" class="field-block">
            <text class="label required">路由地址</text>
            <uni-easyinput v-model="form.path" placeholder="如 system/menu 或 http(s)://..." :input-border="false" :styles="inputStyles" />
          </view>
          <view v-if="form.menuType === 'C'" class="field-grid">
            <view class="field-block">
              <text class="label">路由名称</text>
              <uni-easyinput v-model="form.routeName" placeholder="如 Menu" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">组件路径</text>
              <uni-easyinput v-model="form.component" placeholder="如 system/menu/index" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view v-if="form.menuType !== 'M'" class="field-block">
            <text class="label">权限字符</text>
            <uni-easyinput v-model="form.perms" placeholder="如 system:menu:list" :input-border="false" :styles="inputStyles" />
          </view>
          <view v-if="form.menuType === 'C'" class="field-grid">
            <view class="field-block">
              <text class="label">路由参数</text>
              <uni-easyinput v-model="form.query" placeholder='如 {"id":1}' :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">是否缓存</text>
              <uni-data-checkbox v-model="form.isCache" mode="button" :localdata="cacheOptions" selected-color="#2f7df6" />
            </view>
          </view>
          <view class="field-grid">
            <view v-if="form.menuType !== 'F'" class="field-block">
              <text class="label">显示状态</text>
              <uni-data-checkbox v-model="form.visible" mode="button" :localdata="visibleOptions" selected-color="#2f7df6" />
            </view>
            <view class="field-block">
              <text class="label">菜单状态</text>
              <uni-data-checkbox v-model="form.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.menuName, '菜单详情') }}</text>
            <text class="popup-subtitle">{{ menuTypeText(detail.menuType) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view class="detail-item"><text>菜单ID</text><text>{{ displayText(detail.menuId) }}</text></view>
          <view class="detail-item"><text>上级路径</text><text>{{ displayText(detail.parentPath, '主类目') }}</text></view>
          <view class="detail-item"><text>菜单图标</text><text>{{ displayText(detail.icon) }}</text></view>
          <view class="detail-item"><text>路由地址</text><text>{{ displayText(detail.path) }}</text></view>
          <view class="detail-item"><text>路由名称</text><text>{{ displayText(detail.routeName) }}</text></view>
          <view class="detail-item"><text>组件路径</text><text>{{ displayText(detail.component) }}</text></view>
          <view class="detail-item"><text>路由参数</text><text>{{ displayText(detail.query) }}</text></view>
          <view class="detail-item"><text>权限字符</text><text>{{ displayText(detail.perms) }}</text></view>
          <view class="detail-item"><text>显示状态</text><text>{{ visibleText(detail.visible) }}</text></view>
          <view class="detail-item"><text>外链</text><text>{{ frameText(detail.isFrame) }}</text></view>
          <view class="detail-item"><text>缓存</text><text>{{ cacheText(detail.isCache) }}</text></view>
          <view class="detail-item"><text>排序</text><text>{{ displayText(detail.orderNum, '0') }}</text></view>
          <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detail.createTime) }}</text></view>
          <view class="detail-item"><text>创建人</text><text>{{ displayText(detail.createBy) }}</text></view>
          <view class="detail-item"><text>更新时间</text><text>{{ dateTimeText(detail.updateTime) }}</text></view>
          <view class="detail-item"><text>更新人</text><text>{{ displayText(detail.updateBy) }}</text></view>
          <view class="detail-item detail-item-full"><text>备注</text><text>{{ displayText(detail.remark) }}</text></view>
        </view>
        <view class="form-actions">
          <button v-if="canEdit && detail.sourceMenuId" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
          <button v-if="canAdd && detail.sourceMenuId" class="primary-soft-btn action-btn" @click="addChildFromDetail">新增子项</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { menuApi } from '../api/system/menu'
import { buildNavigationMenuTree, navigationCatalogItems } from '../api/system/menuNavigationProjection'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'

const paging = ref(null)
const filterPopup = ref(null)
const formPopup = ref(null)
const detailPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const navigationItems = ref([])
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const expandedIds = ref([])
const editingId = ref(null)
const detail = ref({})
const toast = useToast()

const queryForm = reactive({ menuName: '', status: '', menuType: '' })
const form = reactive(defaultForm())

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [{ text: '正常', value: '0' }, { text: '停用', value: '1' }]
const statusFilterOptions = [{ text: '全部', value: '' }, ...statusOptions]
const visibleOptions = [{ text: '显示', value: '0' }, { text: '隐藏', value: '1' }]
const menuTypeOptions = [{ text: '目录', value: 'M' }, { text: '菜单', value: 'C' }, { text: '按钮', value: 'F' }]
const typeFilterOptions = [{ text: '全部', value: '' }, ...menuTypeOptions]
const frameOptions = [{ text: '是', value: 0 }, { text: '否', value: 1 }]
const cacheOptions = [{ text: '缓存', value: 0 }, { text: '不缓存', value: 1 }]

const canAdd = computed(() => hasAnyPermission(['system:menu:add']))
const canEdit = computed(() => hasAnyPermission(['system:menu:edit']))
const canRemove = computed(() => hasAnyPermission(['system:menu:remove']))
const formTitle = computed(() => editingId.value ? '编辑菜单' : '新增菜单')
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const rawMenuTree = computed(() => buildTree(rows.value))
const menuTree = computed(() => navigationItems.value.length
  ? buildNavigationMenuTree(navigationItems.value, rows.value)
  : rawMenuTree.value)
const flatRows = computed(() => flattenTree(menuTree.value))
const rawFlatRows = computed(() => flattenTree(rawMenuTree.value))
const visibleRows = computed(() => flatRows.value.filter((item) => {
  const text = trimText(keyword.value).toLowerCase()
  const menuName = trimText(queryForm.menuName).toLowerCase()
  const status = trimText(queryForm.status)
  const menuType = trimText(queryForm.menuType)
  const matchesText = !text || item.searchText.includes(text)
  const matchesName = !menuName || trimText(item.menuName).toLowerCase().includes(menuName)
  const matchesStatus = !status || String(item.status) === status
  const matchesType = !menuType || item.menuType === menuType
  const matchesExpand = text || item.parentIds.every((id) => isExpanded(id))
  return matchesText && matchesName && matchesStatus && matchesType && matchesExpand
}))
const showEmpty = computed(() => loaded.value && !loading.value && visibleRows.value.length === 0)
const listTipText = computed(() => `网页目录 ${flatRows.value.length} 项，ERP 源数据 ${rows.value.length} 项，当前显示 ${visibleRows.value.length} 项`)
const allExpanded = computed(() => {
  const ids = flatRows.value.filter((item) => item.hasChildren).map((item) => item.menuId)
  return ids.length > 0 && ids.every((id) => isExpanded(id))
})
const parentOptions = computed(() => [
  { text: '主类目', value: 0 },
  ...rawFlatRows.value
    .filter((item) => !editingId.value || item.menuId !== editingId.value)
    .map((item) => ({ text: `${'　'.repeat(item.level)}${item.menuName}`, value: item.menuId })),
])

function defaultForm() {
  return {
    menuId: undefined,
    parentId: 0,
    menuName: '',
    routeName: '',
    icon: '',
    menuType: 'M',
    orderNum: 0,
    isFrame: 1,
    isCache: 0,
    visible: '0',
    status: '0',
    path: '',
    component: '',
    perms: '',
    query: '',
  }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateTimeText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function sameId(left, right) { return String(left) === String(right) }
function isExpanded(id) { return expandedIds.value.some((item) => sameId(item, id)) }
function uniqueIds(list = []) {
  const seen = new Set()
  return list.filter((id) => {
    const key = String(id)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
function normalizeMenu(row = {}) {
  const menuId = row.menuId ?? row.menu_id ?? row.id
  const synthetic = String(menuId || '').startsWith('nav:')
  return {
    ...row,
    menuId,
    sourceMenuId: row.sourceMenuId ?? row.source_menu_id ?? (synthetic ? null : menuId),
    navigationOnly: row.navigationOnly ?? row.navigation_only ?? synthetic,
    parentId: row.parentId ?? row.parent_id ?? 0,
    menuName: row.menuName ?? row.menu_name ?? row.label ?? row.name,
    routeName: row.routeName ?? row.route_name,
    menuType: row.menuType ?? row.menu_type ?? 'M',
    orderNum: row.orderNum ?? row.order_num ?? 0,
    isFrame: Number(row.isFrame ?? row.is_frame ?? 1),
    isCache: Number(row.isCache ?? row.is_cache ?? 0),
    visible: String(row.visible ?? '0'),
    status: String(row.status ?? '0'),
    path: row.path,
    component: row.component,
    perms: row.perms,
    icon: row.icon,
    query: row.query,
    createTime: row.createTime ?? row.create_time,
    updateTime: row.updateTime ?? row.update_time,
    createBy: row.createBy ?? row.create_by,
    updateBy: row.updateBy ?? row.update_by,
    remark: row.remark,
  }
}
function collectMenuRows(list = [], fallbackParentId = 0) {
  return (Array.isArray(list) ? list : []).flatMap((row) => {
    const menuId = row.menuId ?? row.menu_id ?? row.id
    const parentId = row.parentId ?? row.parent_id ?? fallbackParentId
    const children = Array.isArray(row.children) ? row.children : []
    const node = { ...row, parentId, parent_id: parentId, children: [] }
    return [node, ...collectMenuRows(children, menuId ?? parentId)]
  })
}
function normalizeMenuRows(list = []) {
  const map = new Map()
  collectMenuRows(list).forEach((row) => {
    const normalized = normalizeMenu(row)
    if (normalized.menuId == null) return
    map.set(String(normalized.menuId), normalized)
  })
  return Array.from(map.values())
}
function buildTree(list = []) {
  const normalized = (Array.isArray(list) ? list : []).map(normalizeMenu)
  const map = new Map(normalized.map((item) => [String(item.menuId), { ...item, children: [] }]))
  const roots = []
  normalized.forEach((item) => {
    const node = map.get(String(item.menuId))
    const parent = map.get(String(item.parentId))
    if (parent && !sameId(parent.menuId, node.menuId)) parent.children.push(node)
    else roots.push(node)
  })
  const sortTree = (nodes = []) => nodes
    .sort((a, b) => Number(a.orderNum || 0) - Number(b.orderNum || 0))
    .map((item) => ({ ...item, children: sortTree(item.children) }))
  return sortTree(roots)
}
function flattenTree(list = [], level = 0, parentIds = [], parentLabels = []) {
  return (Array.isArray(list) ? list : []).flatMap((item) => {
    const children = Array.isArray(item.children) ? item.children : []
    const pathLabels = [...parentLabels, item.menuName].filter(Boolean)
    const node = {
      ...item,
      level,
      parentIds,
      parentPath: parentLabels.length ? parentLabels.join(' / ') : '主类目',
      hasChildren: children.length > 0,
      childrenCount: children.length,
      searchText: [
        ...pathLabels,
        item.path,
        item.component,
        item.perms,
        item.routeName,
      ].filter(Boolean).join(' ').toLowerCase(),
    }
    return [node, ...flattenTree(children, level + 1, [...parentIds, item.menuId], pathLabels)]
  })
}
function buildQuery() {
  const query = {}
  const text = trimText(keyword.value)
  if (text) {
    query.menuName = text
  }
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) query[key] = queryForm[key]
  })
  return query
}
async function queryRows() {
  if (!initialized.value) { completePaging([]); return }
  loading.value = true
  try {
    const [response, catalogResponse] = await Promise.all([
      menuApi.list(),
      menuApi.navigationCatalog()
    ])
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载菜单列表失败')
      toast.showErrorToast(response.message || '加载菜单列表失败')
      return
    }
    const sourceRows = Array.isArray(response.rows) ? response.rows : response.data
    rows.value = normalizeMenuRows(sourceRows)
    navigationItems.value = catalogResponse.code === API_CODE_SUCCESS
      ? navigationCatalogItems(catalogResponse)
      : []
    loaded.value = true
    expandRootNodes()
    completePaging(visibleRows.value)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载菜单列表失败')
    toast.showErrorToast(error?.message || '加载菜单列表失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list) {
  pagingRows.value = list
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(list, true); return }
  paging.value?.completeByTotal?.(list, list.length)
}
function completePagingError(message) {
  rows.value = []
  pagingRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() {
  if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows())
}
function handleSearch() { refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { menuName: '', status: '', menuType: '' })
  closeFilter()
  refreshList()
}
function expandRootNodes() {
  const rootIds = flatRows.value.filter((item) => item.level <= 1 && item.hasChildren).map((item) => item.menuId)
  expandedIds.value = uniqueIds([...expandedIds.value, ...rootIds])
}
function toggleExpand(item = {}) {
  if (!item.hasChildren) return
  expandedIds.value = isExpanded(item.menuId)
    ? expandedIds.value.filter((id) => !sameId(id, item.menuId))
    : uniqueIds([...expandedIds.value, item.menuId])
}
function toggleExpandAll() {
  expandedIds.value = allExpanded.value
    ? []
    : flatRows.value.filter((item) => item.hasChildren).map((item) => item.menuId)
  completePaging(visibleRows.value)
}
function resetForm() {
  Object.assign(form, defaultForm())
}
async function openForm(row = null, parent = null) {
  resetForm()
  const rowMenuId = row?.sourceMenuId || null
  const parentMenuId = parent?.sourceMenuId || null
  editingId.value = rowMenuId
  if (parentMenuId) form.parentId = parentMenuId
  if (rowMenuId) {
    const response = await menuApi.detail(rowMenuId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载菜单详情失败')
      return
    }
    const source = response.data && typeof response.data === 'object' ? response.data : row
    Object.assign(form, defaultForm(), normalizeMenu(source))
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() {
  if (!submitting.value) formPopup.value?.close?.()
}
function openDetail(row = {}) {
  detail.value = normalizeMenu(row)
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}
function addChildFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(null, row)
}
function validateForm() {
  if (!hasText(form.menuName)) { toast.showToast('请输入菜单名称'); return false }
  if (!hasText(form.orderNum)) { toast.showToast('请输入显示排序'); return false }
  if (form.menuType !== 'F' && !hasText(form.path)) { toast.showToast('请输入路由地址'); return false }
  if (editingId.value && sameId(form.parentId, editingId.value)) { toast.showToast('上级菜单不能选择自己'); return false }
  return true
}
function buildPayload() {
  const payload = {
    ...form,
    menuId: editingId.value || form.menuId,
    parentId: Number(form.parentId) || 0,
    orderNum: Number(form.orderNum) || 0,
    isFrame: Number(form.isFrame),
    isCache: Number(form.isCache),
    visible: String(form.visible ?? '0'),
    status: String(form.status ?? '0'),
  }
  if (payload.menuType === 'F') {
    payload.icon = ''
    payload.path = ''
    payload.component = ''
    payload.query = ''
    payload.isFrame = 1
    payload.isCache = 1
    payload.visible = '0'
  }
  if (payload.menuType === 'M') {
    payload.component = ''
    payload.perms = ''
    payload.query = ''
  }
  return payload
}
async function submitForm() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const response = editingId.value ? await menuApi.update(buildPayload()) : await menuApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '保存菜单失败'); return }
    toast.showSuccessToast(editingId.value ? '菜单已修改' : '菜单已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
function confirmRemove(row = {}) {
  const menuId = row.sourceMenuId
  if (!menuId) return
  uni.showModal({
    title: '删除菜单',
    content: `确认删除“${displayText(row.menuName, '该菜单')}”？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      const response = await menuApi.remove(menuId)
      if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '删除菜单失败'); return }
      toast.showSuccessToast('菜单已删除')
      refreshList()
    },
  })
}
function statusText(value) { return String(value) === '0' ? '正常' : String(value) === '1' ? '停用' : displayText(value) }
function visibleText(value) { return String(value) === '0' ? '显示' : String(value) === '1' ? '隐藏' : displayText(value) }
function frameText(value) { return Number(value) === 0 ? '是' : Number(value) === 1 ? '否' : displayText(value) }
function cacheText(value) { return Number(value) === 0 ? '缓存' : Number(value) === 1 ? '不缓存' : displayText(value) }
function menuTypeText(value) {
  if (value === 'M') return '目录'
  if (value === 'C') return '菜单'
  if (value === 'F') return '按钮'
  return displayText(value)
}
function menuTypeShortText(value) {
  if (value === 'M') return '目'
  if (value === 'C') return '菜'
  if (value === 'F') return '钮'
  return '-'
}
function typeBadgeClass(value) {
  if (value === 'M') return 'type-badge type-dir'
  if (value === 'C') return 'type-badge type-menu'
  return 'type-badge type-button'
}
function statusClass(value) {
  return String(value) === '0' ? 'status-pill status-success' : 'status-pill status-warning'
}

onLoad(async () => {
  initialized.value = await authGuard(['system:menu:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.menu-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.menu-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#ecfeff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#0891b2; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.menu-card-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.expand-btn,.expand-dot,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn,.expand-btn { height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn { width:148rpx; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.expand-btn { min-width:132rpx; height:68rpx; color:#2563eb; border-color:#bfdbfe; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.menu-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.menu-card { padding:20rpx; }
.menu-card-head { align-items:center; gap:12rpx; }
.expand-dot { flex-shrink:0; width:44rpx; height:58rpx; border-radius:16rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.type-badge { flex-shrink:0; width:54rpx; height:54rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:24rpx; font-weight:900; }
.type-dir { background:#ecfeff; color:#0891b2; }
.type-menu { background:#eff6ff; color:#2563eb; }
.type-button { background:#fff7ed; color:#f97316; }
.menu-title-line { display:flex; align-items:center; gap:12rpx; min-width:0; }
.menu-title { flex:1; min-width:0; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; white-space:normal; }
.menu-path { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.4; word-break:break-all; white-space:normal; }
.status-pill { flex-shrink:0; max-width:120rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; font-size:21rpx; font-weight:900; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.metric-grid { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-item-long { grid-column:1 / -1; }
.info-item { min-width:0; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.45; color:#334155; word-break:break-all; overflow:visible; white-space:normal; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title,.popup-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#0891b2; color:#fff; box-shadow:0 16rpx 34rpx rgba(8,145,178,.26); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.form-scroll { max-height:66vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item-full { grid-column:1 / -1; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
