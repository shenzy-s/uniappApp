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
      loading-more-no-more-text="没有更多流程定义了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">流程定义</text>
              <text class="page-subtitle">同步电脑端消息管理流程定义，维护流程编码、类型、状态和审批节点配置</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索流程编码/名称"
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

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view
                v-for="item in quickStatusOptions"
                :key="item.value"
                :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'"
                @click="selectStatus(item.value)"
              >
                <text class="status-tab-text">{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">流程定义列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="list" size="32" color="#94a3b8" />
        <text class="empty-title">暂无流程定义</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="process-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="process-card" @click="openDetail(item)">
          <view class="process-head">
            <button :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="process-icon">
              <text>流</text>
            </view>
            <view class="process-main">
              <text class="process-title">{{ displayText(item.processCode, '未维护编码') }}</text>
              <text class="process-subtitle">{{ displayText(item.processName, '未命名流程') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ processTypeText(item.processType, item.processCode) }}</text>
              <text class="metric-label">流程类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">v{{ displayText(item.version, '1') }}</text>
              <text class="metric-label">版本</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.createdAt) }}</text>
              <text class="metric-label">创建时间</text>
            </view>
          </view>

          <view v-if="item.description" class="desc-box">
            <text>{{ item.description }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.processName) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">节点</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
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

    <view v-if="canRemove && selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选流程定义</text>
            <text class="popup-subtitle">按流程编码、名称、类型和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">流程编码</text><uni-easyinput v-model="queryForm.processCode" placeholder="请输入流程编码" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">流程名称</text><uni-easyinput v-model="queryForm.processName" placeholder="请输入流程名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">流程类型</text><uni-data-checkbox v-model="queryForm.processType" mode="button" :localdata="processTypeOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.processName, '流程节点') }}</text>
            <text class="popup-subtitle">{{ processTypeText(detail.processType, detail.processCode) }} · 共 {{ detailNodes.length }} 个节点</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>流程编码</text><text>{{ displayText(detail.processCode) }}</text></view>
            <view class="detail-item"><text>流程名称</text><text>{{ displayText(detail.processName) }}</text></view>
            <view class="detail-item"><text>流程类型</text><text>{{ processTypeText(detail.processType, detail.processCode) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>版本</text><text>v{{ displayText(detail.version, '1') }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detail.createdAt) }}</text></view>
            <view class="detail-item wide"><text>描述</text><text>{{ displayText(detail.description, '暂无描述') }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>审批节点</text>
              <text>{{ detailNodes.length }} 个</text>
            </view>
            <view v-if="!detailNodes.length" class="empty-flow">暂无节点配置</view>
            <view v-for="(node, index) in detailNodes" :key="node.id || node.nodeId || index" class="node-line">
              <view :class="`node-dot is-${nodeTypeValue(node)}`"><text>{{ index + 1 }}</text></view>
              <view class="node-card">
                <view class="node-card-head">
                  <view>
                    <text class="node-name">{{ displayText(node.nodeName || node.node_name, nodeTypeText(node)) }}</text>
                    <text class="node-code">{{ displayText(node.nodeCode || node.node_code) }}</text>
                  </view>
                  <text class="node-type">{{ nodeTypeText(node) }}</text>
                </view>
                <view v-if="nodeTypeValue(node) === 'approval'" class="node-fields">
                  <text>审批来源：{{ approverTypeText(node) }}</text>
                  <text>{{ approverMemberLabel(node) }}：{{ approverNames(node) }}</text>
                  <text>人员选择：{{ selectionModeText(node) }}</text>
                </view>
                <text v-else class="node-desc">{{ nodeTypeValue(node) === 'start' ? '提交业务单据后自动进入审批流程' : '上一层审批完成后流程结束' }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑流程定义' : '新增流程定义' }}</text>
            <text class="popup-subtitle">维护流程基础信息和审批节点配置</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">流程编码</text><uni-easyinput v-model="form.processCode" placeholder="请输入流程编码" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">流程名称</text><uni-easyinput v-model="form.processName" placeholder="请输入流程名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">流程类型</text><uni-data-checkbox v-model="form.processType" mode="button" :localdata="processTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">描述</text><uni-easyinput v-model="form.description" type="textarea" placeholder="请输入描述" :input-border="false" :styles="inputStyles" /></view>

          <view class="node-edit-head">
            <text>审批节点配置</text>
            <button class="primary-soft-btn mini-btn" @click="addNode">添加节点</button>
          </view>
          <view v-for="(node, index) in form.nodes" :key="`edit-node-${index}`" class="edit-node-card">
            <view class="edit-node-title">
              <text>节点 {{ index + 1 }}</text>
              <button class="danger-soft-btn mini-btn" @click="removeNode(index)">删除</button>
            </view>
            <view class="field-block"><text class="label required">节点编码</text><uni-easyinput v-model="node.nodeCode" placeholder="节点编码" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">节点名称</text><uni-easyinput v-model="node.nodeName" placeholder="节点名称" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">节点类型</text><uni-data-checkbox v-model="node.nodeType" mode="button" :localdata="nodeTypeOptions" selected-color="#2f7df6" /></view>
            <view v-if="node.nodeType === 'approval'" class="field-block"><text class="label">审批来源</text><uni-data-checkbox v-model="node.approverType" mode="button" :localdata="approverTypeOptions" selected-color="#2f7df6" /></view>
            <view v-if="node.nodeType === 'approval' && node.approverType === 'role'" class="field-block"><text class="label">人员选择</text><uni-data-checkbox v-model="node.selectionMode" mode="button" :localdata="selectionModeOptions" selected-color="#2f7df6" /></view>
            <view v-if="node.nodeType === 'approval' && node.approverType === 'role'" class="field-block"><text class="label">可审批角色</text><button class="picker-btn" @click="openSelector('role', index)">{{ selectedRoleText(node) }}</button></view>
            <view v-if="node.nodeType === 'approval' && node.approverType === 'user'" class="field-block"><text class="label">固定审批人员</text><button class="picker-btn" @click="openSelector('user', index)">{{ selectedUserText(node) }}</button></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="selectorPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ selectorMode === 'role' ? '选择角色' : '选择人员' }}</text>
            <text class="popup-subtitle">支持多选，保存到当前审批节点</text>
          </view>
          <button class="popup-close" @click="selectorPopup?.close()">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="selector-scroll">
          <view v-for="item in selectorOptions" :key="item.value" :class="isSelectorPicked(item.value) ? 'selector-row active' : 'selector-row'" @click="toggleSelectorValue(item.value)">
            <text>{{ item.text }}</text>
            <uni-icons v-if="isSelectorPicked(item.value)" type="checkmarkempty" size="18" color="#2563eb" />
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="selectorPopup?.close()">取消</button>
          <button class="primary-btn action-btn" @click="confirmSelector">确定</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { processDefinitionApi } from '../api/workflow/processDefinition'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['workflow:process:list', 'workflow:process:query', 'workflow:list', 'workflow:processDefinition:list']
const canAdd = computed(() => hasAnyPermission(['workflow:process:add']))
const canEdit = computed(() => hasAnyPermission(['workflow:process:edit']))
const canRemove = computed(() => hasAnyPermission(['workflow:process:remove']))
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const selectorPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const selectedIds = ref([])
const detail = ref({})
const detailNodes = ref([])
const roles = ref([])
const users = ref([])
const selectorMode = ref('role')
const selectorNodeIndex = ref(-1)
const selectorValues = ref([])
const queryForm = reactive({ processCode: '', processName: '', processType: '', status: '' })
const form = reactive(createForm())
const toast = useToast()

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const processTypeOptions = [
  { text: '设计新模审批', value: 'design_new_model' },
  { text: '设计修改模审批', value: 'design_modify_model' }
]
const processCodeTypeMap = {
  design_new_model_approval: 'design_new_model',
  design_modify_model_approval: 'design_modify_model'
}
const statusOptions = [
  { text: '启用', value: 'active' },
  { text: '停用', value: 'inactive' }
]
const quickStatusOptions = [{ text: '全部', value: '' }, ...statusOptions]
const nodeTypeOptions = [
  { text: '开始', value: 'start' },
  { text: '审批', value: 'approval' },
  { text: '结束', value: 'end' }
]
const approverTypeOptions = [
  { text: '固定人员', value: 'user' },
  { text: '按角色', value: 'role' },
  { text: '部门主管', value: 'dept_head' }
]
const selectionModeOptions = [
  { text: '自动分配', value: 'role_auto' },
  { text: '手动选择', value: 'role_user_select' }
]

const selectableRows = computed(() => rows.value.filter((item) => item.id != null))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条流程定义`)
const filterButtonText = computed(() => filterVisible.value ? '筛选中' : '筛选')
const roleNameMap = computed(() => roles.value.reduce((map, role) => ({ ...map, [String(role.value)]: role.text }), {}))
const userNameMap = computed(() => users.value.reduce((map, user) => ({ ...map, [String(user.value)]: user.text }), {}))
const selectorOptions = computed(() => selectorMode.value === 'role' ? roles.value : users.value)

function createForm() {
  return {
    id: null,
    processCode: '',
    processName: '',
    processType: '',
    description: '',
    status: 'active',
    nodes: []
  }
}

function createNode(payload = {}) {
  return {
    nodeCode: '',
    nodeName: '',
    nodeType: 'approval',
    approverType: 'role',
    approverIds: '',
    roleIds: '',
    approverIdList: [],
    roleIdList: [],
    selectionMode: 'role_auto',
    allowSubmitterOverride: 0,
    commentRequired: 0,
    ...payload
  }
}

function normalizeRows(res) {
  const data = res?.data ?? res?.result ?? res
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.rows)) return data.rows
  if (Array.isArray(data?.list)) return data.list
  if (Array.isArray(res?.rows)) return res.rows
  return []
}

function resolveTotal(res, list) {
  const data = res?.data ?? res?.result ?? {}
  return Number((res?.total ?? data?.total ?? data?.count ?? list.length) || 0)
}

function normalizeProcess(source = {}) {
  return {
    ...source,
    id: source.id ?? source.processId ?? source.process_id,
    processCode: source.processCode ?? source.process_code ?? '',
    processName: source.processName ?? source.process_name ?? '',
    processType: normalizeProcessType(source.processType ?? source.process_type, source.processCode ?? source.process_code),
    description: source.description ?? '',
    status: source.status ?? 'active',
    version: source.version ?? 1,
    createdAt: source.createdAt ?? source.created_at ?? source.createTime ?? source.create_time ?? ''
  }
}

function normalizeProcessType(value, code) {
  const normalized = String(value ?? '').trim()
  if (processTypeOptions.some((item) => item.value === normalized)) return normalized
  return processCodeTypeMap[String(code || '').trim()] || normalized
}

function splitIdList(value) {
  if (Array.isArray(value)) return value.map((item) => Number(item)).filter(Boolean)
  return String(value || '').split(',').map((item) => Number(String(item).trim())).filter(Boolean)
}

function joinIdList(value) {
  return (value || []).filter(Boolean).join(',')
}

function normalizeNodeForForm(node = {}) {
  return {
    ...createNode(node),
    nodeCode: node.nodeCode ?? node.node_code ?? '',
    nodeName: node.nodeName ?? node.node_name ?? '',
    nodeType: node.nodeType ?? node.node_type ?? 'approval',
    approverType: node.approverType ?? node.approver_type ?? 'role',
    approverIds: node.approverIds ?? node.approver_ids ?? '',
    roleIds: node.roleIds ?? node.role_ids ?? '',
    approverIdList: splitIdList(node.approverIds ?? node.approver_ids),
    roleIdList: splitIdList(node.roleIds ?? node.role_ids),
    selectionMode: node.selectionMode ?? node.selection_mode ?? 'role_auto',
    commentRequired: Number(node.commentRequired ?? node.comment_required ?? 0)
  }
}

function normalizeNodeForSubmit(node = {}) {
  const isApproval = node.nodeType === 'approval'
  const approverType = isApproval ? node.approverType : 'user'
  return {
    ...node,
    approverType,
    approverIds: isApproval && approverType === 'user' ? joinIdList(node.approverIdList) : '',
    roleIds: isApproval && approverType === 'role' ? joinIdList(node.roleIdList) : '',
    selectionMode: isApproval && approverType === 'role' ? node.selectionMode || 'role_auto' : null,
    allowSubmitterOverride: 0,
    commentRequired: isApproval ? Number(node.commentRequired || 0) : 0
  }
}

function displayText(value, fallback = '-') {
  return value === undefined || value === null || value === '' ? fallback : String(value)
}

function textOf(options, value, fallback = '-') {
  return options.find((item) => String(item.value) === String(value))?.text || fallback
}

function processTypeText(value, code) {
  return textOf(processTypeOptions, normalizeProcessType(value, code), '通用审批')
}

function statusText(value) { return value === 'active' ? '启用' : '停用' }
function statusClass(value) { return value === 'active' ? 'tag-pill tag-success' : 'tag-pill tag-danger' }
function nodeTypeValue(node = {}) { return node.nodeType || node.node_type || 'approval' }
function nodeTypeText(node = {}) { return textOf(nodeTypeOptions, nodeTypeValue(node), '审批') }
function approverTypeValue(node = {}) { return node.approverType || node.approver_type }
function approverTypeText(node = {}) { return textOf(approverTypeOptions, approverTypeValue(node), '系统自动处理') }
function approverMemberLabel(node = {}) {
  const type = approverTypeValue(node)
  if (type === 'user') return '固定人员'
  if (type === 'role') return '可审批角色'
  return '匹配规则'
}
function namesByIds(value, map, emptyText) {
  const ids = splitIdList(value)
  if (!ids.length) return emptyText
  return ids.map((id) => map[String(id)] || `编号 ${id}`).join('、')
}
function approverNames(node = {}) {
  const type = approverTypeValue(node)
  if (type === 'user') return namesByIds(node.approverIds ?? node.approver_ids, userNameMap.value, '未选择固定人员')
  if (type === 'role') return namesByIds(node.roleIds ?? node.role_ids, roleNameMap.value, '未选择可审批角色')
  if (type === 'dept_head') return '按发起人所在部门自动匹配主管'
  return '-'
}
function selectionModeText(node = {}) {
  const mode = node.selectionMode || node.selection_mode
  if (mode === 'role_user_select') return '手动选择'
  if (mode === 'role_auto') return '自动分配'
  return '不需要选择'
}
function dateTimeText(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}
function rowKey(item, index) { return item.id || item.processCode || `process-${index}` }

function buildParams(pageNo, pageSize) {
  const params = { pageNum: pageNo, pageSize, ...queryForm }
  const keywordText = keyword.value.trim()
  if (keywordText && !params.processCode && !params.processName) {
    params.processCode = keywordText
    params.processName = keywordText
  }
  return params
}

async function queryRows(pageNo, pageSize) {
  try {
    const res = await processDefinitionApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map((item) => normalizeProcess(item))
    total.value = resolveTotal(res, list)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    if (pageNo === 1) selectedIds.value = []
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    paging.value?.completeByNoMore(list, noMore)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.error(error.message || '加载流程定义失败')
  }
}

function reload() { paging.value?.reload() }
function handleSearch() {
  queryForm.processCode = keyword.value.trim()
  queryForm.processName = ''
  reload()
}
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.processCode || queryForm.processName; closeFilter(); reload() }
function resetFilter() {
  Object.assign(queryForm, { processCode: '', processName: '', processType: '', status: '' })
  keyword.value = ''
  closeFilter()
  reload()
}
function isSelected(item) { return selectedIds.value.includes(String(item.id)) }
function toggleSelection(item) {
  if (item.id == null) return
  const id = String(item.id)
  selectedIds.value = selectedIds.value.includes(id) ? selectedIds.value.filter((itemId) => itemId !== id) : selectedIds.value.concat(id)
}
function toggleSelectAll() { selectedIds.value = allSelected.value ? [] : selectableRows.value.map((item) => String(item.id)) }
function clearSelection() { selectedIds.value = [] }

async function loadOptions() {
  try {
    const [roleRes, userRes] = await Promise.all([
      processDefinitionApi.listRoles({ pageNum: 1, pageSize: 999, status: '0' }),
      processDefinitionApi.listUsers({ pageNum: 1, pageSize: 999, status: '0' })
    ])
    roles.value = normalizeRows(roleRes).map((item) => ({ value: item.roleId ?? item.role_id, text: item.roleName ?? item.role_name })).filter((item) => item.value != null)
    users.value = normalizeRows(userRes).map((item) => {
      const value = item.userId ?? item.user_id
      const name = item.nickName || item.nick_name || item.userName || item.user_name || value
      const account = item.userName || item.user_name
      return { value, text: account && account !== name ? `${name} (${account})` : String(name || '') }
    }).filter((item) => item.value != null)
  } catch (error) {
    roles.value = []
    users.value = []
  }
}

async function openDetail(row) {
  detail.value = normalizeProcess(row)
  detailNodes.value = []
  detailPopup.value?.open()
  try {
    const res = await processDefinitionApi.get(row.id)
    const data = res?.data ?? res ?? {}
    detail.value = normalizeProcess(data.process || row)
    detailNodes.value = (data.nodes || []).map((item) => normalizeNodeForForm(item)).sort((a, b) => Number(a.nodeOrder ?? a.node_order ?? 0) - Number(b.nodeOrder ?? b.node_order ?? 0))
  } catch (error) {
    toast.error(error.message || '加载节点失败')
  }
}
function closeDetail() { detailPopup.value?.close() }
function resetFormData() { Object.assign(form, createForm()) }
function defaultNodes() {
  return [
    createNode({ nodeCode: 'START', nodeName: '开始', nodeType: 'start' }),
    createNode({ nodeCode: 'APPROVE_1', nodeName: '审批节点1', nodeType: 'approval', approverType: 'role' }),
    createNode({ nodeCode: 'END', nodeName: '结束', nodeType: 'end' })
  ].map((item) => normalizeNodeForForm(item))
}
async function openForm(row) {
  resetFormData()
  await loadOptions()
  if (row?.id) {
    try {
      const res = await processDefinitionApi.get(row.id)
      const data = res?.data ?? res ?? {}
      Object.assign(form, normalizeProcess(data.process || row))
      form.nodes = (data.nodes || []).map((item) => normalizeNodeForForm(item))
    } catch (error) {
      Object.assign(form, normalizeProcess(row))
      form.nodes = []
    }
  } else {
    form.nodes = defaultNodes()
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }
function addNode() {
  form.nodes.push(createNode({ nodeCode: `NODE_${form.nodes.length + 1}`, nodeName: `节点${form.nodes.length + 1}`, nodeType: 'approval', approverType: 'role' }))
}
function removeNode(index) { form.nodes.splice(index, 1) }
function selectedRoleText(node) { return namesByIds(node.roleIdList, roleNameMap.value, '请选择角色') }
function selectedUserText(node) { return namesByIds(node.approverIdList, userNameMap.value, '请选择人员') }
function openSelector(mode, nodeIndex) {
  selectorMode.value = mode
  selectorNodeIndex.value = nodeIndex
  const node = form.nodes[nodeIndex]
  selectorValues.value = mode === 'role' ? [...(node.roleIdList || [])] : [...(node.approverIdList || [])]
  selectorPopup.value?.open()
}
function isSelectorPicked(value) { return selectorValues.value.map(String).includes(String(value)) }
function toggleSelectorValue(value) {
  const exists = isSelectorPicked(value)
  selectorValues.value = exists ? selectorValues.value.filter((item) => String(item) !== String(value)) : selectorValues.value.concat(value)
}
function confirmSelector() {
  const node = form.nodes[selectorNodeIndex.value]
  if (!node) return
  if (selectorMode.value === 'role') node.roleIdList = selectorValues.value
  else node.approverIdList = selectorValues.value
  selectorPopup.value?.close()
}
function validateForm() {
  if (!form.processCode || !form.processCode.trim()) return '请输入流程编码'
  if (!form.processName || !form.processName.trim()) return '请输入流程名称'
  if (!form.processType) return '请选择流程类型'
  if (!form.nodes.length) return '请至少维护一个节点'
  const invalid = form.nodes.find((node) => !node.nodeCode || !node.nodeName)
  if (invalid) return '请填写完整的节点编码和节点名称'
  return ''
}
async function submitForm() {
  const message = validateForm()
  if (message) return toast.warning(message)
  saving.value = true
  try {
    const payload = {
      process: {
        id: form.id,
        processCode: form.processCode,
        processName: form.processName,
        processType: normalizeProcessType(form.processType, form.processCode),
        description: form.description,
        status: form.status
      },
      nodes: form.nodes.map((item) => normalizeNodeForSubmit(item))
    }
    if (form.id) {
      await processDefinitionApi.update(payload)
      toast.success('流程定义已更新')
    } else {
      await processDefinitionApi.create(payload)
      toast.success('流程定义已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.error(error.message || '保存失败')
  } finally {
    saving.value = false
  }
}
function confirmBatchDelete() {
  uni.showModal({
    title: '批量删除',
    content: `确认删除选中的 ${selectedIds.value.length} 条流程定义吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await processDefinitionApi.delete(selectedIds.value.join(','))
        toast.success('删除成功')
        selectedIds.value = []
        reload()
      } catch (error) {
        toast.error(error.message || '删除失败')
      }
    }
  })
}

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) {
    loadOptions()
    reload()
  }
})
onShow(() => {
  if (!initialized.value || !loaded.value) return
  reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:170rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:132rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab-text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.select-all-btn { min-width:118rpx; height:58rpx; margin:0; padding:0 18rpx; border:2rpx solid #bfdbfe; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; }
.select-all-btn text { margin-left:6rpx; font-size:24rpx; font-weight:900; }
.process-list { padding:18rpx 24rpx 0; }
.process-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.process-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.process-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.process-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.process-main { flex:1; min-width:0; }
.process-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-pill { min-width:90rpx; height:48rpx; margin-left:12rpx; padding:0 16rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.tag-pill text { font-size:22rpx; font-weight:900; }
.tag-success { background:#f0fdf4; color:#16a34a; border:2rpx solid #bbf7d0; }
.tag-danger { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.desc-box { margin-top:18rpx; padding:16rpx; border-radius:12rpx; background:#f8fafc; color:#475569; font-size:24rpx; line-height:1.45; }
.desc-box text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:calc(140rpx + env(safe-area-inset-bottom)); }
.add-fab { position:fixed; right:28rpx; bottom:calc(48rpx + env(safe-area-inset-bottom)); z-index:20; min-width:132rpx; height:76rpx; margin:0; padding:0 24rpx; border:0; border-radius:38rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 32rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; }
.add-fab text { margin-left:8rpx; color:#fff; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(34rpx + env(safe-area-inset-bottom)); z-index:21; min-height:82rpx; padding:12rpx 14rpx 12rpx 22rpx; border-radius:22rpx; background:#0f172a; box-shadow:0 18rpx 40rpx rgba(15,23,42,.25); display:flex; align-items:center; box-sizing:border-box; }
.batch-bar text { flex:1; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { height:58rpx; margin:0 0 0 12rpx; padding:0 18rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.batch-btn.ghost { background:#334155; color:#fff; border:0; }
.batch-btn.danger { background:#ef4444; color:#fff; border:0; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#ef4444; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel,.form-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll,.form-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:16rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-section-head { display:flex; align-items:center; justify-content:space-between; }
.detail-section-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-head text:last-child { color:#64748b; font-size:23rpx; }
.empty-flow { margin-top:18rpx; color:#94a3b8; font-size:24rpx; text-align:center; }
.node-line { margin-top:18rpx; display:flex; align-items:flex-start; }
.node-dot { width:48rpx; height:48rpx; margin-right:14rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; flex-shrink:0; background:#eff6ff; color:#2563eb; }
.node-dot text { font-size:22rpx; font-weight:900; }
.node-dot.is-start { background:#f0fdf4; color:#16a34a; }
.node-dot.is-end { background:#f8fafc; color:#64748b; }
.node-card { flex:1; min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.node-card-head { display:flex; align-items:flex-start; justify-content:space-between; }
.node-name { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.node-code { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.node-type { margin-left:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; flex-shrink:0; }
.node-fields text,.node-desc { display:block; margin-top:10rpx; color:#475569; font-size:23rpx; line-height:1.45; }
.node-edit-head { margin-top:26rpx; display:flex; align-items:center; justify-content:space-between; }
.node-edit-head text { color:#0f172a; font-size:28rpx; font-weight:900; }
.edit-node-card { margin-top:16rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.edit-node-title { display:flex; align-items:center; justify-content:space-between; }
.edit-node-title text { color:#0f172a; font-size:26rpx; font-weight:900; }
.picker-btn { width:100%; min-height:76rpx; margin:0; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; color:#0f172a; font-size:24rpx; font-weight:900; text-align:left; box-sizing:border-box; display:flex; align-items:center; }
.selector-panel { height:72vh; display:flex; flex-direction:column; }
.selector-scroll { flex:1; min-height:0; margin-top:18rpx; }
.selector-row { min-height:76rpx; margin-bottom:12rpx; padding:0 18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.selector-row.active { border-color:#93c5fd; background:#eff6ff; }
.selector-row text { color:#0f172a; font-size:25rpx; font-weight:900; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
