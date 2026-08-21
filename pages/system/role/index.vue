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
      :default-page-size="20"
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
              <text class="page-title">角色管理</text>
              <text class="page-subtitle">同步电脑端系统管理角色管理，维护角色、权限字符、菜单权限和数据范围</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>个</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索角色名称/权限字符"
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
              <text class="section-title">角色列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canRemove && selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="staff" size="32" color="#94a3b8" />
        <text class="empty-title">暂无角色</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="role-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="role-card" @click="openDetail(item)">
          <view class="role-head">
            <button v-if="canRemove && !isAdminRole(item)" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="role-main">
              <text class="role-title">{{ displayText(item.roleName, '未命名角色') }}</text>
              <text class="role-subtitle">{{ displayText(item.roleKey) }} · 顺序 {{ displayText(item.roleSort, '0') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.roleId) }}</text>
              <text class="metric-label">角色编号</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dataScopeText(item.dataScope) }}</text>
              <text class="metric-label">数据范围</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.createTime) }}</text>
              <text class="metric-label">创建时间</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">菜单联动</text>
              <text class="info-value">{{ boolText(item.menuCheckStrictly) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">部门联动</text>
              <text class="info-value">{{ boolText(item.deptCheckStrictly) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">备注</text>
              <text class="info-value">{{ displayText(item.remark, '暂无备注') }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.updateBy || item.createBy, '暂无维护人') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canEdit && !isAdminRole(item)" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canEdit && !isAdminRole(item)" class="primary-soft-btn mini-btn" @click.stop="confirmStatusChange(item)">{{ item.status === '0' ? '停用' : '启用' }}</button>
              <button v-if="canEdit && !isAdminRole(item)" class="warning-btn mini-btn" @click.stop="openDataScope(item)">数据</button>
              <button v-if="canRemove && !isAdminRole(item)" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选角色</text>
            <text class="popup-subtitle">按角色名称、权限字符和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">角色名称</text><uni-easyinput v-model="queryForm.roleName" placeholder="请输入角色名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">权限字符</text><uni-easyinput v-model="queryForm.roleKey" placeholder="请输入权限字符" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.roleName, '角色详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.roleKey) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.roleName) }}</text>
              <text class="overview-desc">{{ dataScopeText(detail.dataScope) }} · 顺序 {{ displayText(detail.roleSort, '0') }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>角色编号</text><text>{{ displayText(detail.roleId) }}</text></view>
            <view class="detail-item"><text>角色名称</text><text>{{ displayText(detail.roleName) }}</text></view>
            <view class="detail-item"><text>权限字符</text><text>{{ displayText(detail.roleKey) }}</text></view>
            <view class="detail-item"><text>显示顺序</text><text>{{ displayText(detail.roleSort, '0') }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>数据范围</text><text>{{ dataScopeText(detail.dataScope) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detail.createTime) }}</text></view>
            <view class="detail-item"><text>更新时间</text><text>{{ dateTimeText(detail.updateTime) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit && !isAdminRole(detail)" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">角色名称、权限字符和显示顺序为必填</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">角色名称</text><uni-easyinput v-model="form.roleName" placeholder="请输入角色名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">权限字符</text><uni-easyinput v-model="form.roleKey" placeholder="例如 admin、warehouse_user" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">显示顺序</text><uni-easyinput v-model="form.roleSort" type="number" placeholder="0" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" /></view>
          </view>
          <view class="field-block"><text class="label">菜单权限</text></view>
          <view class="tree-tools">
            <button class="ghost-btn tree-btn" @click="toggleAllMenusExpand">{{ allMenusExpanded ? '折叠' : '展开' }}</button>
            <button class="ghost-btn tree-btn" @click="selectAllMenus">全选</button>
            <button class="ghost-btn tree-btn" @click="clearMenus">清空</button>
          </view>
          <view class="tree-summary">
            <text>已选 {{ checkedMenuCount }} / {{ flatMenuOptions.length }}</text>
            <text>{{ menuViewMode === 'selected' ? '仅看已选' : '全部菜单' }}</text>
          </view>
          <view class="menu-filter">
            <uni-easyinput v-model="menuKeyword" placeholder="搜索菜单名称或上级路径" :input-border="false" :styles="inputStyles" />
            <button :class="menuViewMode === 'selected' ? 'menu-filter-btn active' : 'menu-filter-btn'" @click="toggleMenuViewMode">
              <uni-icons type="checkmarkempty" size="16" :color="menuViewMode === 'selected' ? '#2563eb' : '#64748b'" />
              <text>已选</text>
            </button>
          </view>
          <scroll-view scroll-y class="tree-scroll menu-tree">
            <view v-if="!visibleMenuNodes.length" class="tree-empty">
              <text>没有匹配的菜单权限</text>
            </view>
            <view
              v-for="menu in visibleMenuNodes"
              :key="menu.id"
              :class="menuRowClass(menu)"
              :style="{ marginLeft: `${menu.level * 24}rpx` }"
            >
              <button class="tree-expand" @click="toggleMenuExpand(menu)">
                <uni-icons v-if="menu.hasChildren" :type="isMenuExpanded(menu.id) ? 'bottom' : 'right'" size="15" color="#64748b" />
              </button>
              <button :class="menuCheckClass(menu)" @click="toggleMenu(menu)">
                <uni-icons v-if="isMenuChecked(menu.id)" type="checkmarkempty" size="15" color="#ffffff" />
                <text v-else-if="isMenuHalfChecked(menu)" class="half-mark"></text>
              </button>
              <button class="tree-label" @click="menu.hasChildren ? toggleMenuExpand(menu) : toggleMenu(menu)">
                <view class="tree-label-main">
                  <text>{{ menu.label }}</text>
                  <text :class="menu.hasChildren ? 'tree-node-type group' : 'tree-node-type'">{{ menu.hasChildren ? `${menu.childIds.length}项` : '权限项' }}</text>
                </view>
                <text class="tree-path">{{ menu.pathLabel }}</text>
              </button>
            </view>
          </scroll-view>
          <view class="selected-preview">
            <view class="selected-preview-head">
              <text>已选预览</text>
              <text v-if="selectedMenuOverflow > 0">另有 {{ selectedMenuOverflow }} 项</text>
            </view>
            <view v-if="selectedMenuPreview.length" class="selected-chip-wrap">
              <button v-for="menu in selectedMenuPreview" :key="`selected-${menu.id}`" class="selected-chip" @click="removeMenu(menu)">
                <text>{{ menu.label }}</text>
                <uni-icons type="clear" size="14" color="#64748b" />
              </button>
            </view>
            <view v-else class="selected-empty">
              <text>暂未选择菜单权限</text>
            </view>
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="dataScopePopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">数据权限</text>
            <text class="popup-subtitle">{{ dataScopeForm.roleName || '-' }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeDataScope">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label">权限范围</text><uni-data-checkbox v-model="dataScopeForm.dataScope" mode="button" :localdata="dataScopeOptions" selected-color="#2f7df6" /></view>
          <view v-if="dataScopeForm.dataScope === '2'" class="field-block"><text class="label">部门权限</text></view>
          <view v-if="dataScopeForm.dataScope === '2'" class="tree-tools">
            <button class="ghost-btn tree-btn" @click="selectAllDepts">全选</button>
            <button class="ghost-btn tree-btn" @click="clearDepts">清空</button>
          </view>
          <scroll-view v-if="dataScopeForm.dataScope === '2'" scroll-y class="tree-scroll">
            <button v-for="dept in flatDeptOptions" :key="dept.id" :class="dataScopeForm.deptIds.includes(dept.id) ? 'tree-row active' : 'tree-row'" :style="{ paddingLeft: `${20 + dept.level * 28}rpx` }" @click="toggleDept(dept.id)">
              <uni-icons v-if="dataScopeForm.deptIds.includes(dept.id)" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ dept.label }}</text>
            </button>
          </scroll-view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeDataScope">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitDataScope">保存</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="center" background-color="transparent">
      <view class="confirm-dialog">
        <text class="confirm-title">{{ confirmState.title }}</text>
        <text class="confirm-desc">{{ confirmState.desc }}</text>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" @click="closeConfirm">取消</button>
          <button class="confirm-danger-btn" @click="submitConfirm">确认</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { roleApi } from '../api/system/role'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['system:role:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const dataScopePopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const detail = ref({})
const editingId = ref(null)
const menuOptions = ref([])
const deptOptions = ref([])
const expandedMenuIds = ref([])
const menuKeyword = ref('')
const menuViewMode = ref('all')
const confirmState = reactive({ title: '', desc: '', action: null })
const queryForm = reactive({ roleName: '', roleKey: '', status: '' })
const form = reactive(defaultForm())
const dataScopeForm = reactive(defaultDataScopeForm())

const statusOptions = [
  { text: '全部', value: '' },
  { text: '正常', value: '0' },
  { text: '停用', value: '1' },
]
const formStatusOptions = statusOptions.filter((item) => item.value !== '')
const dataScopeOptions = [
  { text: '全部数据权限', value: '1' },
  { text: '自定数据权限', value: '2' },
  { text: '本部门数据权限', value: '3' },
  { text: '本部门及以下', value: '4' },
  { text: '仅本人数据权限', value: '5' },
]
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }

const canAdd = computed(() => hasAnyPermission(['system:role:add']))
const canEdit = computed(() => hasAnyPermission(['system:role:edit']))
const canRemove = computed(() => hasAnyPermission(['system:role:remove']))
const formTitle = computed(() => editingId.value ? '编辑角色' : '新增角色')
const selectableRows = computed(() => rows.value.filter((item) => item?.roleId && !isAdminRole(item)))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(item.roleId)))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个角色`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const flatMenuOptions = computed(() => flattenTree(menuOptions.value))
const visibleMenuNodes = computed(() => {
  const text = trimText(menuKeyword.value).toLowerCase()
  return flatMenuOptions.value.filter((item) => {
    const matchesKeyword = !text || item.searchText.includes(text)
    const matchesSelected = menuViewMode.value !== 'selected' || isMenuRelatedSelected(item)
    const matchesExpand = text || menuViewMode.value === 'selected' || item.parentIds.every((id) => isMenuExpanded(id))
    return matchesKeyword && matchesSelected && matchesExpand
  })
})
const checkedMenuCount = computed(() => form.menuIds.length)
const selectedTopMenus = computed(() => {
  const selected = checkedIdSet()
  return flatMenuOptions.value.filter((item) => selected.has(String(item.id)) && !item.parentIds.some((id) => selected.has(String(id))))
})
const selectedMenuPreview = computed(() => selectedTopMenus.value.slice(0, 8))
const selectedMenuOverflow = computed(() => Math.max(0, selectedTopMenus.value.length - selectedMenuPreview.value.length))
const allMenusExpanded = computed(() => {
  const expandableIds = flatMenuOptions.value.filter((item) => item.hasChildren).map((item) => item.id)
  return expandableIds.length > 0 && expandableIds.every((id) => isMenuExpanded(id))
})
const flatDeptOptions = computed(() => flattenTree(deptOptions.value))

function defaultForm() {
  return {
    roleId: undefined,
    roleName: '',
    roleKey: '',
    roleSort: 0,
    status: '0',
    menuIds: [],
    deptIds: [],
    menuCheckStrictly: true,
    deptCheckStrictly: true,
    dataScope: '1',
    remark: '',
  }
}
function defaultDataScopeForm() {
  return { roleId: undefined, roleName: '', roleKey: '', dataScope: '1', deptIds: [], deptCheckStrictly: true }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateTimeText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function statusText(value) { return String(value) === '0' ? '正常' : String(value) === '1' ? '停用' : displayText(value) }
function statusClass(value) { return String(value) === '0' ? 'status-pill status-success' : 'status-pill status-warning' }
function overviewClass(value) { return String(value) === '0' ? 'overview-card status-success' : 'overview-card status-warning' }
function boolText(value) { return value === true || value === 1 || value === '1' ? '是' : '否' }
function isAdminRole(item = {}) { return Number(item.roleId) === 1 || item.admin === true }
function rowKey(item, index) { return item.roleId || item.roleKey || String(index) }
function dataScopeText(value) {
  return dataScopeOptions.find((item) => item.value === String(value))?.text || displayText(value)
}
function normalizeRole(row = {}) {
  return {
    ...row,
    roleId: row.roleId ?? row.role_id,
    roleName: row.roleName ?? row.role_name,
    roleKey: row.roleKey ?? row.role_key,
    roleSort: row.roleSort ?? row.role_sort ?? 0,
    dataScope: String(row.dataScope ?? row.data_scope ?? '1'),
    menuCheckStrictly: row.menuCheckStrictly ?? row.menu_check_strictly,
    deptCheckStrictly: row.deptCheckStrictly ?? row.dept_check_strictly,
    status: String(row.status ?? '0'),
    createBy: row.createBy ?? row.create_by,
    createTime: row.createTime ?? row.create_time,
    updateBy: row.updateBy ?? row.update_by,
    updateTime: row.updateTime ?? row.update_time,
    remark: row.remark,
    admin: row.admin,
  }
}
function flattenTree(list = [], level = 0, parentIds = [], parentLabels = []) {
  return (Array.isArray(list) ? list : []).flatMap((item) => {
    const children = Array.isArray(item.children) ? item.children : []
    const label = item.label || item.menuName || item.deptName || item.name || ''
    const pathLabels = [...parentLabels, label].filter(Boolean)
    const childLabels = collectTreeLabels(children)
    const node = {
      id: item.id,
      label,
      level,
      parentIds,
      pathLabels,
      pathLabel: parentLabels.length ? parentLabels.join(' / ') : '根级菜单',
      hasChildren: children.length > 0,
      childIds: collectTreeIds(children),
      childLabels,
      searchText: [...pathLabels, ...childLabels].join(' ').toLowerCase(),
    }
    return [node, ...flattenTree(children, level + 1, [...parentIds, item.id], pathLabels)]
  }).filter((item) => item.id !== undefined && item.id !== null)
}
function collectTreeIds(list = []) {
  return (Array.isArray(list) ? list : []).flatMap((item) => [
    item.id,
    ...collectTreeIds(item.children || []),
  ]).filter((id) => id !== undefined && id !== null)
}
function collectTreeLabels(list = []) {
  return (Array.isArray(list) ? list : []).flatMap((item) => [
    item.label || item.menuName || item.deptName || item.name || '',
    ...collectTreeLabels(item.children || []),
  ]).filter(Boolean)
}
function sameId(left, right) {
  return String(left) === String(right)
}
function hasId(list = [], id) {
  return list.some((item) => sameId(item, id))
}
function uniqueIds(list = []) {
  const seen = new Set()
  return list.filter((id) => {
    const key = String(id)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
function checkedIdSet() {
  return new Set((form.menuIds || []).map((id) => String(id)))
}
function normalizeMenuSelection(baseIds = form.menuIds) {
  const selected = new Set((baseIds || []).map((id) => String(id)))
  const nodes = flatMenuOptions.value.slice().sort((a, b) => b.level - a.level)
  nodes.forEach((node) => {
    if (!node.hasChildren) return
    const allChildrenSelected = node.childIds.length > 0 && node.childIds.every((id) => selected.has(String(id)))
    if (allChildrenSelected) selected.add(String(node.id))
    else selected.delete(String(node.id))
  })
  const idByKey = new Map(flatMenuOptions.value.map((item) => [String(item.id), item.id]))
  return Array.from(selected).map((id) => idByKey.get(id)).filter((id) => id !== undefined)
}
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^[a-zA-Z0-9:_-]+$/.test(text)) query.roleKey = text
    else query.roleName = text
  }
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await roleApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载角色列表失败')
      toast.showErrorToast(response.message || '加载角色列表失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRole)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载角色列表失败')
    toast.showErrorToast(error?.message || '加载角色列表失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  selectedIds.value = selectedIds.value.filter((id) => list.some((item) => item.roleId === id))
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) { rows.value = []; total.value = 0; pagingRows.value = []; paging.value?.completeByError?.(message) }
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() { keyword.value = ''; Object.assign(queryForm, { roleName: '', roleKey: '', status: '' }); closeFilter(); refreshList() }
function isSelected(item = {}) { return selectedIds.value.includes(item.roleId) }
function toggleSelection(item = {}) { if (!item.roleId || isAdminRole(item)) return; selectedIds.value = isSelected(item) ? selectedIds.value.filter((id) => id !== item.roleId) : [...selectedIds.value, item.roleId] }
function toggleSelectAll() { const ids = selectableRows.value.map((item) => item.roleId); selectedIds.value = allSelected.value ? selectedIds.value.filter((id) => !ids.includes(id)) : Array.from(new Set([...selectedIds.value, ...ids])) }
function clearSelection() { selectedIds.value = [] }
function openDetail(row = {}) { detail.value = normalizeRole(row); detailPopup.value?.open?.('bottom') }
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function editFromDetail() { const row = detail.value; closeDetail(); openForm(row) }
function resetForm() { Object.assign(form, defaultForm()) }
async function loadMenuTree(roleId) {
  const response = roleId ? await roleApi.roleMenuTree(roleId) : await roleApi.menuTree()
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载菜单权限失败')
    return []
  }
  const checkedKeys = response.checkedKeys || []
  menuOptions.value = response.menus || response.data || []
  const checkedParentIds = flatMenuOptions.value
    .filter((item) => hasId(checkedKeys, item.id))
    .flatMap((item) => item.parentIds)
  expandedMenuIds.value = uniqueIds([
    ...flatMenuOptions.value.filter((item) => item.level === 0).map((item) => item.id),
    ...checkedParentIds,
  ])
  return checkedKeys
}
async function openForm(row) {
  resetForm()
  editingId.value = row?.roleId || null
  const checkedKeys = await loadMenuTree(editingId.value)
  if (editingId.value) {
    const response = await roleApi.detail(editingId.value)
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '加载角色详情失败'); return }
    Object.assign(form, { ...defaultForm(), ...normalizeRole(response.data || row), menuIds: checkedKeys || [] })
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!submitting.value) formPopup.value?.close?.() }
function isMenuExpanded(id) {
  return hasId(expandedMenuIds.value, id)
}
function toggleMenuExpand(menu = {}) {
  if (!menu.hasChildren) return
  expandedMenuIds.value = isMenuExpanded(menu.id)
    ? expandedMenuIds.value.filter((id) => !sameId(id, menu.id))
    : uniqueIds([...expandedMenuIds.value, menu.id])
}
function toggleAllMenusExpand() {
  expandedMenuIds.value = allMenusExpanded.value
    ? []
    : flatMenuOptions.value.filter((item) => item.hasChildren).map((item) => item.id)
}
function isMenuChecked(id) {
  return hasId(form.menuIds, id)
}
function isMenuFullyChecked(menu = {}) {
  const selected = checkedIdSet()
  if (menu.hasChildren) {
    return selected.has(String(menu.id)) && menu.childIds.every((id) => selected.has(String(id)))
  }
  return selected.has(String(menu.id))
}
function isMenuHalfChecked(menu = {}) {
  if (!menu.hasChildren || isMenuFullyChecked(menu)) return false
  const selected = checkedIdSet()
  return menu.childIds.some((id) => selected.has(String(id)))
}
function isMenuRelatedSelected(menu = {}) {
  const selected = checkedIdSet()
  return isMenuFullyChecked(menu) ||
    isMenuHalfChecked(menu) ||
    menu.parentIds.some((id) => selected.has(String(id))) ||
    menu.childIds.some((id) => selected.has(String(id)))
}
function menuRowClass(menu = {}) {
  if (isMenuFullyChecked(menu)) return 'tree-row active'
  if (isMenuHalfChecked(menu)) return 'tree-row half'
  return 'tree-row'
}
function menuCheckClass(menu = {}) {
  if (isMenuFullyChecked(menu)) return 'tree-check checked'
  if (isMenuHalfChecked(menu)) return 'tree-check half'
  return 'tree-check'
}
function toggleMenu(menu = {}) {
  const ids = [menu.id, ...menu.childIds]
  const shouldSelect = !isMenuFullyChecked(menu)
  const nextIds = shouldSelect
    ? uniqueIds([...form.menuIds, ...ids])
    : form.menuIds.filter((id) => !ids.some((target) => sameId(target, id)))
  form.menuIds = normalizeMenuSelection(nextIds)
  if (shouldSelect && menu.hasChildren && !isMenuExpanded(menu.id)) {
    expandedMenuIds.value = uniqueIds([...expandedMenuIds.value, menu.id])
  }
}
function removeMenu(menu = {}) {
  const ids = [menu.id, ...menu.childIds]
  form.menuIds = normalizeMenuSelection(form.menuIds.filter((id) => !ids.some((target) => sameId(target, id))))
}
function toggleMenuViewMode() {
  menuViewMode.value = menuViewMode.value === 'selected' ? 'all' : 'selected'
}
function selectAllMenus() { form.menuIds = normalizeMenuSelection(flatMenuOptions.value.map((item) => item.id)) }
function clearMenus() { form.menuIds = [] }
function getMenuSubmitIds() {
  const halfParentIds = flatMenuOptions.value
    .filter((item) => isMenuHalfChecked(item))
    .map((item) => item.id)
  return uniqueIds([...form.menuIds, ...halfParentIds])
}
function buildPayload() {
  return {
    ...form,
    roleId: editingId.value || form.roleId,
    roleSort: Number(form.roleSort) || 0,
    menuIds: getMenuSubmitIds(),
    deptIds: Array.isArray(form.deptIds) ? form.deptIds : [],
  }
}
async function submitForm() {
  if (!hasText(form.roleName) || !hasText(form.roleKey)) { toast.showToast('请填写角色名称和权限字符'); return }
  submitting.value = true
  try {
    const response = editingId.value ? await roleApi.update(buildPayload()) : await roleApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '保存角色失败'); return }
    toast.showSuccessToast(editingId.value ? '角色已修改' : '角色已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
async function openDataScope(row = {}) {
  const role = normalizeRole(row)
  Object.assign(dataScopeForm, { ...defaultDataScopeForm(), ...role, deptIds: [] })
  const response = await roleApi.deptTree(role.roleId)
  if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '加载数据权限失败'); return }
  deptOptions.value = response.depts || []
  dataScopeForm.deptIds = response.checkedKeys || []
  dataScopePopup.value?.open?.('bottom')
}
function closeDataScope() { if (!submitting.value) dataScopePopup.value?.close?.() }
function toggleDept(id) { dataScopeForm.deptIds = dataScopeForm.deptIds.includes(id) ? dataScopeForm.deptIds.filter((item) => item !== id) : [...dataScopeForm.deptIds, id] }
function selectAllDepts() { dataScopeForm.deptIds = flatDeptOptions.value.map((item) => item.id) }
function clearDepts() { dataScopeForm.deptIds = [] }
async function submitDataScope() {
  if (!dataScopeForm.roleId) return
  submitting.value = true
  try {
    const response = await roleApi.dataScope({ ...dataScopeForm, deptIds: dataScopeForm.dataScope === '2' ? dataScopeForm.deptIds : [] })
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '保存数据权限失败'); return }
    toast.showSuccessToast('数据权限已保存')
    dataScopePopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
function openConfirm(title, desc, action) { confirmState.title = title; confirmState.desc = desc; confirmState.action = action; confirmPopup.value?.open?.('center') }
function closeConfirm() { confirmPopup.value?.close?.(); confirmState.action = null }
async function submitConfirm() { const action = confirmState.action; if (!action || submitting.value) return; submitting.value = true; try { await action(); closeConfirm() } finally { submitting.value = false } }
function confirmDelete(item = {}) {
  if (!item.roleId || isAdminRole(item)) return
  openConfirm('删除角色', `确认删除“${displayText(item.roleName)}”吗？删除后不可恢复。`, async () => {
    const response = await roleApi.remove(String(item.roleId))
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '删除角色失败'); return }
    toast.showSuccessToast('角色已删除')
    selectedIds.value = selectedIds.value.filter((id) => id !== item.roleId)
    refreshList()
  })
}
function confirmBatchDelete() {
  if (!selectedIds.value.length) { toast.showToast('请先选择角色'); return }
  const ids = selectedIds.value.slice()
  openConfirm('批量删除角色', `确认删除已选 ${ids.length} 个角色吗？删除后不可恢复。`, async () => {
    const response = await roleApi.remove(ids.join(','))
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '批量删除失败'); return }
    toast.showSuccessToast('已批量删除')
    clearSelection()
    refreshList()
  })
}
function confirmStatusChange(item = {}) {
  if (!item.roleId || isAdminRole(item)) return
  const nextStatus = item.status === '0' ? '1' : '0'
  const actionText = nextStatus === '0' ? '启用' : '停用'
  openConfirm(`${actionText}角色`, `确认要${actionText}“${displayText(item.roleName)}”吗？`, async () => {
    const response = await roleApi.changeStatus(item.roleId, nextStatus)
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || `${actionText}角色失败`); return }
    toast.showSuccessToast(`${actionText}成功`)
    item.status = nextStatus
  })
}
async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  refreshList()
}
onLoad(initPage)
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.role-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.role-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.role-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions,.tree-tools { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn,.tree-row,.tree-expand,.tree-check,.tree-label,.menu-filter-btn,.selected-chip,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.role-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.role-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.role-card { padding:22rpx; }
.role-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.role-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:4rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:140rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.warning-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:112rpx; height:58rpx; border-radius:16rpx; font-size:23rpx; font-weight:900; color:#fff; }
.batch-btn.ghost { background:rgba(255,255,255,.14); }
.batch-btn.danger { background:#dc2626; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.detail-scroll,.form-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { display:block; font-size:31rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.tree-tools { gap:12rpx; margin-bottom:12rpx; }
.tree-btn { flex:1; height:58rpx; font-size:23rpx; }
.tree-summary { display:flex; align-items:center; justify-content:space-between; gap:12rpx; padding:0 4rpx 10rpx; color:#64748b; font-size:22rpx; font-weight:800; }
.tree-summary text:first-child { color:#2563eb; }
.menu-filter { display:flex; align-items:center; gap:12rpx; margin-bottom:12rpx; }
.menu-filter :deep(.uni-easyinput__content) { min-height:68rpx; border-radius:18rpx; }
.menu-filter-btn { flex-shrink:0; width:116rpx; height:68rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#fff; color:#64748b; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:23rpx; font-weight:900; box-sizing:border-box; }
.menu-filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.tree-scroll { max-height:470rpx; padding:12rpx; border:2rpx solid #e2e8f0; border-radius:20rpx; overflow:hidden; background:#f8fafc; box-sizing:border-box; }
.menu-tree { background:#f8fafc; }
.tree-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; font-weight:800; }
.tree-row { width:auto; min-height:86rpx; margin-bottom:10rpx; padding:10rpx 14rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; color:#0f172a; font-size:24rpx; font-weight:800; text-align:left; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; box-shadow:0 6rpx 14rpx rgba(15,23,42,.035); }
.tree-row.active { background:#eff6ff; border-color:#93c5fd; color:#1d4ed8; }
.tree-row.half { background:#fffbeb; border-color:#fde68a; color:#92400e; }
.tree-expand { flex-shrink:0; width:40rpx; height:56rpx; border-radius:14rpx; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.tree-check { flex-shrink:0; width:34rpx; height:34rpx; min-height:0; border-radius:9rpx; border:2rpx solid #bfdbfe; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.tree-check.checked { background:#2563eb; border-color:#2563eb; }
.tree-check.half { background:#fef3c7; border-color:#f59e0b; }
.half-mark { width:16rpx; height:4rpx; border-radius:999rpx; background:#f59e0b; }
.tree-label { flex:1; min-width:0; min-height:64rpx; background:transparent; color:inherit; font-size:24rpx; font-weight:800; text-align:left; display:flex; flex-direction:column; justify-content:center; align-items:flex-start; }
.tree-label-main { width:100%; display:flex; align-items:center; gap:10rpx; }
.tree-label-main text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tree-node-type { flex-shrink:0; padding:0 10rpx; border-radius:999rpx; background:#eef2f7; color:#64748b; font-size:20rpx; line-height:32rpx; font-weight:900; }
.tree-node-type.group { background:#dbeafe; color:#2563eb; }
.tree-path { display:block; max-width:100%; margin-top:6rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selected-preview { margin-top:14rpx; padding:16rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.selected-preview-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.selected-preview-head text:last-child { flex-shrink:0; color:#64748b; font-size:21rpx; }
.selected-chip-wrap { display:flex; flex-wrap:wrap; gap:10rpx; margin-top:12rpx; }
.selected-chip { max-width:100%; min-height:54rpx; padding:0 14rpx; border-radius:999rpx; background:#fff; border:2rpx solid #cbd5e1; color:#334155; display:flex; align-items:center; justify-content:center; gap:8rpx; box-sizing:border-box; }
.selected-chip text { min-width:0; max-width:430rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:22rpx; font-weight:900; }
.selected-empty { min-height:58rpx; margin-top:10rpx; border-radius:16rpx; background:#fff; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:22rpx; font-weight:800; }
.confirm-dialog { width:620rpx; padding:34rpx 30rpx 26rpx; border-radius:24rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; font-weight:900; color:#0f172a; text-align:center; }
.confirm-desc { display:block; margin-top:18rpx; font-size:25rpx; line-height:1.5; color:#475569; text-align:center; }
.confirm-actions { gap:16rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; font-size:26rpx; font-weight:900; }
.confirm-cancel-btn { background:#f8fafc; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
