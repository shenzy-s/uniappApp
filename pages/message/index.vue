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
      loading-more-no-more-text="没有更多消息"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">消息中心</text>
              <text class="page-subtitle">同步电脑端消息管理消息中心，查看业务通知、审批消息和异常提醒</text>
            </view>
            <view class="summary-badge">
              <text>{{ summary.unread }}</text>
              <text>未读</text>
            </view>
          </view>

          <view class="summary-grid">
            <view
              v-for="item in summaryChips"
              :key="item.key"
              :class="isSummaryActive(item) ? 'summary-chip active' : 'summary-chip'"
              @click="applyQuickFilter(item.filter)"
            >
              <text>{{ item.label }}</text>
              <text>{{ item.value }}</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索标题/单号/模块/操作人"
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

          <scroll-view scroll-x class="read-tabs" :show-scrollbar="false">
            <view class="read-tabs-inner">
              <view
                v-for="item in readStatusOptions"
                :key="item.value"
                :class="queryForm.readStatus === item.value ? 'read-tab active' : 'read-tab'"
                @click="selectReadStatus(item.value)"
              >
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">消息列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="summary.unread > 0" class="read-all-btn" @click="confirmReadAll">
              <text>全部已读</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="chat" size="34" color="#94a3b8" />
        <text class="empty-title">暂无消息</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="message-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="message-card" @click="openDetail(item)">
          <view class="message-head">
            <view :class="messageIconClass(item)">
              <text>{{ messageIconText(item) }}</text>
            </view>
            <view class="message-main">
              <view class="title-row">
                <text class="message-title">{{ displayText(item.title || item.contentPreview || item.content, '系统消息') }}</text>
                <view v-if="item.supportsRead !== false" :class="item.readFlag ? 'read-pill' : 'read-pill unread'">
                  <text>{{ item.readFlag ? '已读' : '未读' }}</text>
                </view>
              </view>
              <text class="message-subtitle">{{ displayModuleName(item) }} · {{ displayOperationType(item) }}</text>
            </view>
          </view>

          <view class="message-content">
            <text>{{ displayText(item.contentPreview || item.content || item.businessNo, '暂无消息内容') }}</text>
          </view>

          <view class="meta-grid">
            <view class="meta-item">
              <text>业务单号</text>
              <text>{{ displayText(item.businessNo) }}</text>
            </view>
            <view class="meta-item">
              <text>操作人员</text>
              <text>{{ displayOperatorName(item) }}</text>
            </view>
            <view class="meta-item">
              <text>操作时间</text>
              <text>{{ dateTimeText(item.createTime) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ messageTypeText(item.messageType) }} · {{ operationStatusText(item) }}</text>
            <view class="card-actions">
              <button v-if="item.supportsRead !== false && !item.readFlag" class="primary-soft-btn mini-btn" @click.stop="markRead(item)">已读</button>
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canDelete(item)" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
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
            <text class="popup-title">筛选消息</text>
            <text class="popup-subtitle">按关键词、消息类型和阅读状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">关键词</text>
          <uni-easyinput v-model="queryForm.keyword" placeholder="标题/单号/模块/操作人" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">消息类型</text>
          <uni-data-checkbox v-model="queryForm.messageType" mode="button" :localdata="messageTypeOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">阅读状态</text>
          <uni-data-checkbox v-model="queryForm.readStatus" mode="button" :localdata="readStatusOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.title, '消息详情') }}</text>
            <text class="popup-subtitle">{{ displayModuleName(detail) }} · {{ dateTimeText(detail.createTime) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-tags">
            <text :class="messageTypeClass(detail.messageType)">{{ messageTypeText(detail.messageType) }}</text>
            <text :class="detail.readFlag ? 'detail-tag muted' : 'detail-tag danger'">{{ detail.readFlag ? '已读' : '未读' }}</text>
            <text class="detail-tag">{{ operationStatusText(detail) }}</text>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>业务模块</text><text>{{ displayModuleName(detail) }}</text></view>
            <view class="detail-item"><text>操作类型</text><text>{{ displayOperationType(detail) }}</text></view>
            <view class="detail-item"><text>操作人员</text><text>{{ displayOperatorName(detail) }}</text></view>
            <view class="detail-item"><text>业务单号</text><text>{{ displayText(detail.businessNo) }}</text></view>
          </view>

          <view class="detail-section">
            <text class="detail-section-title">消息内容</text>
            <text class="detail-content">{{ plainContent(detail.content || detail.contentPreview) }}</text>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="isRepairMessage" class="primary-soft-btn action-btn" @click="openRepairMessage">查看整修单</button>
          <button v-if="detail.supportsRead !== false && !detail.readFlag" class="primary-soft-btn action-btn" @click="markRead(detail, true)">标记已读</button>
          <button v-if="canDelete(detail)" class="danger-soft-btn action-btn" @click="confirmDelete(detail, true)">删除</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { messageApi } from './api/system/message'
import { authGuard, hasAnyPermission } from './router/guard'
import { useToast } from './hooks/useToast'
import { REPAIR_ENTRY_TYPE, resolveRepairMobilePath } from '../../utils/repairNavigation'

const ACCESS_PERMISSIONS = ['system:message:list', 'system:message:query', 'system:notice:list', 'workflow:list']
const DELETE_PERMISSIONS = ['system:message:remove', '*:*:*']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const detail = ref({})
const summary = reactive({ all: 0, unread: 0, approval: 0, business: 0, abnormal: 0, announcement: 0 })
const queryForm = reactive({ keyword: '', messageType: '', readStatus: 'all' })
const toast = useToast()

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const readStatusOptions = [
  { text: '全部', value: 'all' },
  { text: '未读', value: 'unread' },
  { text: '已读', value: 'read' }
]
const messageTypeOptions = [
  { text: '全部', value: '' },
  { text: '审批', value: 'approval' },
  { text: '业务', value: 'business' },
  { text: '异常', value: 'abnormal' },
  { text: '公告', value: 'announcement' },
  { text: '系统', value: 'system' }
]
const messageTypeMap = messageTypeOptions.reduce((result, item) => {
  if (item.value) result[item.value] = item.text
  return result
}, {})

const summaryChips = computed(() => [
  { key: 'all', label: '全部', value: summary.all, filter: { readStatus: 'all', messageType: '' } },
  { key: 'unread', label: '未读', value: summary.unread, filter: { readStatus: 'unread', messageType: '' } },
  { key: 'approval', label: '审批', value: summary.approval, filter: { readStatus: 'all', messageType: 'approval' } },
  { key: 'business', label: '业务', value: summary.business, filter: { readStatus: 'all', messageType: 'business' } },
  { key: 'abnormal', label: '异常', value: summary.abnormal, filter: { readStatus: 'all', messageType: 'abnormal' } },
  { key: 'announcement', label: '公告', value: summary.announcement, filter: { readStatus: 'all', messageType: 'announcement' } }
])
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条消息`)
const isRepairMessage = computed(() => {
  const source = detail.value
  const nested = source.payload || source.businessData || source.business_data || {}
  return [REPAIR_ENTRY_TYPE.QUALITY, REPAIR_ENTRY_TYPE.STANDARD].includes(
    String(source.businessType ?? source.business_type ?? source.bizType ?? source.biz_type ?? nested.businessType ?? nested.business_type ?? '')
  )
})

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
    readStatus: queryForm.readStatus,
    messageType: queryForm.messageType
  }
  const word = (queryForm.keyword || keyword.value || '').trim()
  if (word) params.keyword = word
  return params
}

async function queryRows(pageNo, pageSize) {
  try {
    const res = await messageApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeMessage)
    total.value = resolveTotal(res, list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    if (paging.value?.completeByNoMore) {
      paging.value.completeByNoMore(list, noMore)
    } else {
      rows.value = pageNo === 1 ? list : rows.value.concat(list)
    }
    if (pageNo === 1) refreshSummary()
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载消息中心失败')
  }
}

function normalizeMessage(row = {}) {
  return {
    ...row,
    messageId: row.messageId ?? row.noticeId ?? row.id,
    messageSource: row.messageSource || 'notice',
    readFlag: row.readFlag === true || row.readFlag === 1 || row.readFlag === '1',
    supportsRead: row.supportsRead !== false,
    title: row.title || row.noticeTitle || row.messageTitle,
    createTime: row.createTime || row.createdAt || row.create_at
  }
}

async function refreshSummary() {
  try {
    const [allRes, unreadRes, approvalRes, businessRes, abnormalRes, announcementRes] = await Promise.all([
      messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'all' }),
      messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'unread' }),
      messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'all', messageType: 'approval' }),
      messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'all', messageType: 'business' }),
      messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'all', messageType: 'abnormal' }),
      messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'all', messageType: 'announcement' })
    ])
    summary.all = resolveTotal(allRes, [])
    summary.unread = resolveTotal(unreadRes, [])
    summary.approval = resolveTotal(approvalRes, [])
    summary.business = resolveTotal(businessRes, [])
    summary.abnormal = resolveTotal(abnormalRes, [])
    summary.announcement = resolveTotal(announcementRes, [])
  } catch (error) {
    summary.all = total.value
  }
}

function reload() {
  paging.value?.reload()
}

function handleSearch() {
  queryForm.keyword = keyword.value.trim()
  reload()
}

function selectReadStatus(value) {
  queryForm.readStatus = value
  reload()
}

function applyQuickFilter(filter = {}) {
  queryForm.readStatus = filter.readStatus || 'all'
  queryForm.messageType = filter.messageType || ''
  reload()
}

function isSummaryActive(item) {
  return queryForm.readStatus === item.filter.readStatus && queryForm.messageType === item.filter.messageType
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
  queryForm.messageType = ''
  queryForm.readStatus = 'all'
  keyword.value = ''
  closeFilter()
  reload()
}

async function openDetail(row) {
  const item = normalizeMessage(row)
  detail.value = item
  detailPopup.value?.open()
  try {
    const res = await messageApi.detail({ messageSource: item.messageSource || 'notice', messageId: item.messageId })
    detail.value = normalizeMessage(res?.data || item)
    if (detail.value.supportsRead !== false && !detail.value.readFlag) await markRead(detail.value, true)
  } catch (error) {
    toast.showErrorToast(error.message || '加载消息详情失败')
  }
}

function openRepairMessage() {
  const source = detail.value
  const nested = source.payload || source.businessData || source.business_data || {}
  const target = resolveRepairMobilePath({
    path: source.path || source.routePath || source.route_path || nested.path || nested.routePath || nested.route_path || '/abnormal/repair',
    query: source.query || source.routeQuery || source.route_query || nested.query || nested.routeQuery || nested.route_query,
    data: nested,
    businessType: source.businessType ?? source.business_type ?? source.bizType ?? source.biz_type,
    flowType: source.flowType ?? source.flow_type,
    repairId: source.repairId ?? source.repair_order_id ?? source.repairOrderId,
    repairNo: source.repairNo ?? source.repair_no ?? source.businessNo ?? source.business_no,
    exceptionId: source.exceptionId ?? source.exception_id,
    autoOpen: 1,
    from: 'message-center',
  })
  closeDetail()
  uni.navigateTo({ url: target.url })
}

function closeDetail() {
  detailPopup.value?.close()
}

async function markRead(row, silent = false) {
  if (!row?.messageId || row.readFlag || row.supportsRead === false) return
  try {
    await messageApi.markRead({ messageSource: row.messageSource || 'notice', messageId: row.messageId })
    row.readFlag = true
    const target = rows.value.find((item) => String(item.messageId) === String(row.messageId) && item.messageSource === row.messageSource)
    if (target) target.readFlag = true
    if (detail.value?.messageId === row.messageId) detail.value = { ...detail.value, readFlag: true }
    if (!silent) toast.showSuccessToast('已标记为已读')
    refreshSummary()
  } catch (error) {
    toast.showErrorToast(error.message || '标记已读失败')
  }
}

function confirmReadAll() {
  uni.showModal({
    title: '全部已读',
    content: '确认将所有消息标记为已读吗？',
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await messageApi.markAllRead()
        toast.showSuccessToast('已全部标记为已读')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '全部已读失败')
      }
    }
  })
}

function canDelete(row = {}) {
  return hasAnyPermission(DELETE_PERMISSIONS) && row.messageSource === 'notice' && !!row.messageId
}

function confirmDelete(row, closeAfterDelete = false) {
  uni.showModal({
    title: '删除消息',
    content: '确认删除这条消息吗？删除后不可恢复。',
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await messageApi.hardDelete(String(row.messageId))
        toast.showSuccessToast('删除成功')
        if (closeAfterDelete) closeDetail()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除消息失败')
      }
    }
  })
}

function displayText(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function dateTimeText(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 16 ? text.slice(0, 16) : text
}

function displayModuleName(row = {}) {
  if (row.moduleName) return row.moduleName
  if (row.messageSource === 'todo') return '审批待办'
  if (row.messageType === 'announcement') return '系统公告'
  if (row.messageType === 'abnormal') return '异常处理'
  if (row.messageType === 'approval') return '审批消息'
  if (row.messageType === 'business') return '业务消息'
  return '系统通知'
}

function displayOperationType(row = {}) {
  return row.operationTypeLabel || row.messageTypeLabel || '通知'
}

function displayOperatorName(row = {}) {
  return row.operatorName || row.createBy || '系统'
}

function messageTypeText(value) {
  return messageTypeMap[value] || '系统'
}

function operationStatusText(row = {}) {
  if (row.operationStatusLabel) return row.operationStatusLabel
  if (row.supportsRead === false) return '待处理'
  return row.readFlag ? '已读' : '未读'
}

function messageIconText(row = {}) {
  return { approval: '审', business: '业', abnormal: '异', announcement: '告', system: '系' }[row.messageType] || '消'
}

function messageIconClass(row = {}) {
  return `message-icon is-${row.messageType || 'system'}`
}

function messageTypeClass(value) {
  return `detail-tag is-${value || 'system'}`
}

function plainContent(value) {
  const text = displayText(value, '暂无内容')
  return text.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')
}

function rowKey(item, index) {
  return `${item.messageSource || 'notice'}-${item.messageId || index}-${item.operationType || 'default'}`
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
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#fff7ed; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#ea580c; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#ea580c; font-size:24rpx; font-weight:800; }
.summary-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.summary-chip { min-height:82rpx; margin:0 10rpx 10rpx 0; padding:14rpx 16rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.summary-chip:nth-child(3n) { margin-right:0; }
.summary-chip.active { background:#eff6ff; border-color:#93c5fd; }
.summary-chip text:first-child { color:#475569; font-size:23rpx; font-weight:900; }
.summary-chip text:last-child { color:#2563eb; font-size:30rpx; font-weight:900; }
.query-toolbar { margin-top:12rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.read-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.read-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.read-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.read-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.read-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.read-all-btn { min-width:132rpx; height:58rpx; margin:0; padding:0 18rpx; border:2rpx solid #bfdbfe; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; }
.read-all-btn text { font-size:24rpx; font-weight:900; }
.message-list { padding:18rpx 24rpx 0; }
.message-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.message-head { display:flex; align-items:flex-start; }
.message-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; background:#eff6ff; }
.message-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.message-icon.is-approval { background:#fff7ed; }
.message-icon.is-approval text { color:#ea580c; }
.message-icon.is-business { background:#ecfeff; }
.message-icon.is-business text { color:#0891b2; }
.message-icon.is-abnormal { background:#fef2f2; }
.message-icon.is-abnormal text { color:#dc2626; }
.message-icon.is-announcement { background:#f0fdf4; }
.message-icon.is-announcement text { color:#16a34a; }
.message-main { flex:1; min-width:0; }
.title-row { display:flex; align-items:flex-start; }
.message-title { flex:1; min-width:0; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.message-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.read-pill { min-width:70rpx; height:42rpx; margin-left:12rpx; padding:0 12rpx; border-radius:21rpx; background:#f8fafc; color:#64748b; border:2rpx solid #e2e8f0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.read-pill.unread { background:#fff1f2; color:#e11d48; border-color:#fecdd3; }
.read-pill text { font-size:21rpx; font-weight:900; }
.message-content { margin-top:16rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.message-content text { display:block; color:#475569; font-size:24rpx; line-height:1.5; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.meta-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.meta-item { min-height:92rpx; margin-right:10rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.meta-item:last-child { margin-right:0; }
.meta-item text:first-child { display:block; color:#64748b; font-size:21rpx; }
.meta-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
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
.detail-tags { display:flex; align-items:center; flex-wrap:wrap; }
.detail-tag { margin:0 10rpx 10rpx 0; padding:8rpx 16rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.detail-tag.is-approval { background:#fff7ed; color:#ea580c; }
.detail-tag.is-business { background:#ecfeff; color:#0891b2; }
.detail-tag.is-abnormal { background:#fef2f2; color:#dc2626; }
.detail-tag.is-announcement { background:#f0fdf4; color:#16a34a; }
.detail-tag.danger { background:#fff1f2; color:#e11d48; }
.detail-tag.muted { background:#f8fafc; color:#64748b; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:16rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-section-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-content { display:block; margin-top:12rpx; color:#475569; font-size:25rpx; line-height:1.65; word-break:break-all; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
