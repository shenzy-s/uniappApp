<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多申请"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">我的申请</text>
              <text class="page-subtitle">同步电脑端消息管理我的申请，查看流程进度、审批结果和撤销待审批申请</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索标题/单号/流程"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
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
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">申请列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="paperplane" size="34" color="#94a3b8" />
        <text class="empty-title">暂无申请</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="application-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="application-card" @click="openDetail(item)">
          <view class="application-head">
            <view class="application-icon">
              <text>申</text>
            </view>
            <view class="application-main">
              <text class="application-title">{{ displayText(item.displayTitle || item.title || item.processName, '流程申请') }}</text>
              <text class="application-subtitle">{{ businessTypeText(item.businessType) }} · {{ displayText(item.businessNo, '暂无单号') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.currentNodeName, '-') }}</text>
              <text class="metric-label">当前节点</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.startTime) }}</text>
              <text class="metric-label">发起时间</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.endTime) }}</text>
              <text class="metric-label">结束时间</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.processName, '点击查看审批进度') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="item.status === 'pending'" class="danger-soft-btn mini-btn" @click.stop="confirmCancel(item)">撤销</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选申请</text>
            <text class="popup-subtitle">按业务类型、审批状态和关键词筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">关键词</text>
          <uni-easyinput v-model="queryForm.keyword" placeholder="标题/业务单号/流程名称" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">业务类型</text>
          <uni-data-checkbox v-model="queryForm.businessType" mode="button" :localdata="businessTypeOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">审批状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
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
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ businessTypeText(detailInstance.businessType) }} · {{ displayText(detailInstance.businessNo || currentRow.businessNo) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>流程名称</text><text>{{ displayText(detailInstance.processName || currentRow.processName) }}</text></view>
            <view class="detail-item"><text>当前节点</text><text>{{ displayText(detailInstance.currentNodeName || currentRow.currentNodeName) }}</text></view>
            <view class="detail-item"><text>发起人</text><text>{{ displayText(detailInstance.initiatorName || currentRow.initiatorName) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detailInstance.status || currentRow.status) }}</text></view>
            <view class="detail-item"><text>发起时间</text><text>{{ dateTimeText(detailInstance.startTime || currentRow.startTime) }}</text></view>
            <view class="detail-item"><text>结束时间</text><text>{{ dateTimeText(detailInstance.endTime || currentRow.endTime) }}</text></view>
            <view class="detail-item wide"><text>申请标题</text><text>{{ displayText(detailInstance.title || currentRow.displayTitle || currentRow.title) }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>审批流程</text>
              <text>{{ timelineNodes.length }} 个节点</text>
            </view>
            <view v-if="!timelineNodes.length" class="empty-flow">暂无流程节点</view>
            <view v-for="(node, index) in timelineNodes" :key="node.key || index" :class="['flow-row', flowClass(node)]">
              <view class="flow-rail">
                <view class="flow-dot"><text>{{ index + 1 }}</text></view>
              </view>
              <view class="flow-card">
                <view class="flow-head">
                  <text class="flow-title">{{ displayText(node.nodeName || node.node_name, '流程节点') }}</text>
                  <text class="flow-status">{{ nodeStatusText(node.status) }}</text>
                </view>
                <text class="flow-people">{{ peopleText(node) }}</text>
                <text v-if="node.actionComment || node.action_comment" class="flow-comment">{{ node.actionComment || node.action_comment }}</text>
              </view>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>审批记录</text>
              <text>{{ records.length }} 条</text>
            </view>
            <view v-if="!records.length" class="empty-flow">暂无审批记录</view>
            <view v-for="record in records" :key="record.id || `${record.nodeName}-${record.actionTime}`" class="record-row">
              <text class="record-title">{{ displayText(record.nodeName, '审批节点') }} · {{ actionText(record.action) }}</text>
              <text class="record-subtitle">{{ displayText(record.approverName, '-') }} · {{ dateTimeText(record.actionTime) }}</text>
              <text v-if="record.comment" class="record-comment">{{ record.comment }}</text>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="currentRow.status === 'pending'" class="danger-soft-btn action-btn" @click="confirmCancel(currentRow, true)">撤销申请</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { workflowApplicationApi } from '../api/workflow/application'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['workflow:application:list', 'workflow:myApplication:list', 'workflow:list', 'workflow:process:query']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const currentRow = ref({})
const detailData = ref({})
const queryForm = reactive({ keyword: '', businessType: '', status: '' })
const toast = useToast()

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const businessTypeOptions = [
  { text: '全部', value: '' },
  { text: '设计订单', value: 'design_order' },
  { text: '采购申请', value: 'purchase_request' },
  { text: '交期变更', value: 'delivery_change' },
  { text: '设变申请', value: 'design_change' }
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '审批中', value: 'pending' },
  { text: '已通过', value: 'approved' },
  { text: '已驳回', value: 'rejected' },
  { text: '已撤销', value: 'cancelled' }
]
const quickStatusOptions = statusOptions
const businessTypeMap = businessTypeOptions.reduce((result, item) => {
  if (item.value) result[item.value] = item.text
  return result
}, {})

const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张申请`)
const detailInstance = computed(() => detailData.value.instance || detailData.value.processInstance || {})
const timelineNodes = computed(() => detailData.value.nodes || detailData.value.nodeList || [])
const records = computed(() => detailData.value.records || detailData.value.recordList || [])
const detailTitle = computed(() => displayText(detailInstance.value.title || currentRow.value.displayTitle || currentRow.value.title, '申请详情'))

function normalizeRows(res) {
  const source = res?.rows ?? res?.data?.rows ?? res?.data?.list ?? res?.data ?? []
  if (Array.isArray(source)) return source
  if (Array.isArray(source?.records)) return source.records
  if (Array.isArray(source?.list)) return source.list
  return []
}

function resolveTotal(res, list) {
  return Number(res?.total ?? res?.data?.total ?? res?.data?.count ?? list.length) || 0
}

function buildParams(pageNo, pageSize) {
  const params = {
    pageNum: pageNo,
    pageSize,
    businessType: queryForm.businessType,
    status: queryForm.status
  }
  const word = (queryForm.keyword || keyword.value || '').trim()
  if (word) {
    params.keyword = word
    params.searchValue = word
  }
  return params
}

async function queryRows(pageNo, pageSize) {
  try {
    const res = await workflowApplicationApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeApplication)
    total.value = resolveTotal(res, list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    if (paging.value?.completeByNoMore) {
      paging.value.completeByNoMore(list, noMore)
    } else {
      rows.value = pageNo === 1 ? list : rows.value.concat(list)
    }
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载我的申请失败')
  }
}

function normalizeApplication(row = {}) {
  const id = row.id ?? row.instanceId ?? row.instance_id
  return {
    ...row,
    id,
    instanceId: id,
    businessNo: row.businessNo ?? row.business_no,
    businessType: row.businessType ?? row.business_type,
    currentNodeName: row.currentNodeName ?? row.current_node_name,
    displayTitle: formatApplicationTitle(row.title)
  }
}

function formatApplicationTitle(title) {
  const text = displayText(title, '')
  if (!text) return '-'
  const mappings = [
    { pattern: /^(.+?)\s+design upload purchase request$/i, suffix: '设计上传采购申请' },
    { pattern: /^(.+?)\s+design change purchase request$/i, suffix: '设变采购申请' }
  ]
  const matched = mappings.find((item) => item.pattern.test(text))
  if (!matched) return text
  return text.replace(matched.pattern, `$1 ${matched.suffix}`)
}

function reload() {
  paging.value?.reload()
}

function handleSearch() {
  queryForm.keyword = keyword.value.trim()
  reload()
}

function selectStatus(value) {
  queryForm.status = value
  reload()
}

function openFilter() {
  queryForm.keyword = keyword.value
  filterPopup.value?.open()
}

function closeFilter() {
  filterPopup.value?.close()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event.show)
}

function confirmFilter() {
  keyword.value = queryForm.keyword.trim()
  closeFilter()
  reload()
}

function resetFilter() {
  queryForm.keyword = ''
  queryForm.businessType = ''
  queryForm.status = ''
  keyword.value = ''
  closeFilter()
  reload()
}

async function openDetail(row) {
  const item = normalizeApplication(row)
  currentRow.value = item
  detailData.value = { instance: item, nodes: [], records: [] }
  detailPopup.value?.open()
  if (!item.instanceId) return
  try {
    const res = await workflowApplicationApi.detail(item.instanceId)
    detailData.value = res?.data || res || detailData.value
  } catch (error) {
    toast.showErrorToast(error.message || '加载申请详情失败')
  }
}

function closeDetail() {
  detailPopup.value?.close()
}

function confirmCancel(row, closeAfterCancel = false) {
  if (!row?.instanceId && !row?.id) return toast.showToast('未获取到申请 ID')
  uni.showModal({
    title: '撤销申请',
    content: '确认撤销这条审批申请吗？',
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await workflowApplicationApi.cancel(row.instanceId || row.id)
        toast.showSuccessToast('撤销成功')
        if (closeAfterCancel) closeDetail()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '撤销申请失败')
      }
    }
  })
}

function businessTypeText(value) {
  return businessTypeMap[value] || value || '流程申请'
}

function statusText(status = '') {
  const labels = {
    pending: '审批中',
    approved: '已通过',
    rejected: '已驳回',
    cancelled: '已撤销'
  }
  return labels[status] || status || '-'
}

function statusClass(status = '') {
  if (status === 'approved') return 'status-pill success'
  if (status === 'rejected') return 'status-pill danger'
  if (status === 'cancelled') return 'status-pill muted'
  return 'status-pill warning'
}

function dateTimeText(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 16 ? text.slice(0, 16) : text
}

function displayText(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function rowKey(item, index) {
  return item.id || item.instanceId || `${item.businessNo || 'application'}-${index}`
}

function nodeStatusText(status = '') {
  const labels = {
    waiting: '待流转',
    pending: '待审批',
    approved: '已通过',
    rejected: '已驳回',
    completed: '已完成'
  }
  return labels[status] || status || '待处理'
}

function flowClass(node = {}) {
  if (node.status === 'approved' || node.status === 'completed') return 'is-done'
  if (node.status === 'rejected') return 'is-danger'
  if (node.status === 'pending') return 'is-current'
  return ''
}

function peopleText(node = {}) {
  const people = node.pendingUsers || node.pending_users || node.approverUsers || node.approver_users || []
  const names = Array.isArray(people) ? people.map((item) => {
    if (typeof item === 'string') return item
    return item.nickName || item.nick_name || item.userName || item.user_name || item.assigneeName || item.assignee_name
  }).filter(Boolean) : []
  const actionUser = node.actionUserName || node.action_user_name
  if (actionUser) names.unshift(actionUser)
  return names.length ? names.join('、') : '暂无处理人'
}

function actionText(action = '') {
  const labels = {
    submit: '提交',
    approve: '通过',
    reject: '驳回',
    cancel: '撤销',
    transfer: '转交'
  }
  return labels[action] || action || '-'
}

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) reload()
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
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#f0fdf4; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#16a34a; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#16a34a; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.application-list { padding:18rpx 24rpx 0; }
.application-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.application-head { display:flex; align-items:center; }
.application-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#f0fdf4; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.application-icon text { color:#16a34a; font-size:25rpx; font-weight:900; }
.application-main { flex:1; min-width:0; }
.application-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.application-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:96rpx; height:48rpx; margin-left:12rpx; padding:0 16rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill.muted { border-color:#e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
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
.flow-row { margin-top:18rpx; display:flex; align-items:flex-start; }
.flow-rail { width:52rpx; flex-shrink:0; display:flex; justify-content:center; }
.flow-dot { width:42rpx; height:42rpx; border-radius:50%; background:#e2e8f0; color:#64748b; display:flex; align-items:center; justify-content:center; }
.flow-dot text { font-size:21rpx; font-weight:900; }
.flow-card { flex:1; min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.flow-row.is-done .flow-dot { background:#dcfce7; color:#16a34a; }
.flow-row.is-current .flow-dot { background:#dbeafe; color:#2563eb; }
.flow-row.is-danger .flow-dot { background:#fee2e2; color:#dc2626; }
.flow-head { display:flex; align-items:flex-start; justify-content:space-between; }
.flow-title { color:#0f172a; font-size:26rpx; font-weight:900; }
.flow-status { margin-left:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; flex-shrink:0; }
.flow-people,.flow-comment { display:block; margin-top:10rpx; color:#475569; font-size:23rpx; line-height:1.45; }
.record-row { margin-top:14rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.record-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.record-subtitle,.record-comment { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
