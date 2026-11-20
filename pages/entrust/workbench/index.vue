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
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      @query="queryWorkbench"
    >
      <view v-if="initialized" class="page-content">
        <view class="hero-panel">
          <view class="hero-main">
            <text class="hero-kicker">{{ greeting }}</text>
            <text class="hero-title">委外工作台</text>
            <text class="hero-desc">同步电脑端委外工作台，集中查看报价、项目、会话和异常待办</text>
          </view>
          <view class="hero-badge">
            <text class="badge-value">{{ totalPending }}</text>
            <text class="badge-label">待处理</text>
          </view>
        </view>

        <view class="metric-grid">
          <view class="metric-card blue" @click="openInquiryList('pending_order')">
            <text class="metric-value">{{ newQuotes }}</text>
            <text class="metric-label">收到新报价</text>
          </view>
          <view class="metric-card slate" @click="openInquiryList()">
            <text class="metric-value">{{ myInquiries }}</text>
            <text class="metric-label">我发出的询价</text>
          </view>
          <view class="metric-card green" @click="openProjectList">
            <text class="metric-value">{{ myProjects }}</text>
            <text class="metric-label">我负责的项目</text>
          </view>
          <view class="metric-card violet" @click="openChatCenter">
            <text class="metric-value">{{ chatSessionCount }}</text>
            <text class="metric-label">会话</text>
          </view>
          <view class="metric-card amber" @click="openExceptionCenter()">
            <text class="metric-value">{{ pendingExceptions }}</text>
            <text class="metric-label">待处理异常</text>
          </view>
        </view>

        <view class="shortcut-panel">
          <view v-for="item in shortcuts" :key="item.path" class="shortcut-item" @click="go(item.path)">
            <view class="shortcut-icon" :style="{ background: item.bg }">
              <uni-icons :type="item.icon" size="21" :color="item.color" />
            </view>
            <text class="shortcut-text">{{ item.name }}</text>
          </view>
        </view>

        <view class="section-card">
          <view class="section-head">
            <view class="section-title-wrap">
              <text class="section-title">最新报价</text>
              <text class="section-count">{{ newQuotes }} 条报价动态</text>
            </view>
            <view class="section-more" @click="openInquiryList('pending_order')">
              <text>全部</text>
              <uni-icons type="right" size="14" color="#2f7df6" />
            </view>
          </view>

          <view v-if="quotedInquiries.length === 0" class="empty-box">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text class="empty-text">暂无新报价</text>
          </view>
          <view v-else class="card-list">
            <view v-for="item in quotedInquiries.slice(0, 5)" :key="rowKey(item)" class="task-card" @click="openInquiryList('pending_order')">
              <view class="task-head">
                <view class="task-main">
                  <text class="task-title">{{ displayText(item.title || item.inquiry_title || item.project_name) }}</text>
                  <text class="task-subtitle">{{ displayText(item.order_no || item.project_no || item.created_by_name, '委外询价') }}</text>
                </view>
                <view class="soft-tag success">有报价</view>
              </view>
              <view class="task-meta-grid">
                <text class="meta-text">状态 {{ inquiryStatusText(item.status) }}</text>
                <text class="meta-text">更新 {{ formatDateText(item.updated_at || item.created_at) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view class="section-card">
          <view class="section-head">
            <view class="section-title-wrap">
              <text class="section-title">我负责的项目</text>
              <text class="section-count">{{ myProjects }} 个委外项目</text>
            </view>
            <view class="section-more" @click="openProjectList">
              <text>全部</text>
              <uni-icons type="right" size="14" color="#2f7df6" />
            </view>
          </view>

          <view v-if="myProjectList.length === 0" class="empty-box">
            <uni-icons type="folder-add" size="28" color="#94a3b8" />
            <text class="empty-text">暂无负责项目</text>
          </view>
          <view v-else class="card-list">
            <view v-for="item in myProjectList.slice(0, 5)" :key="rowKey(item)" class="project-card" @click="openProjectList">
              <view class="project-icon"><text>{{ firstText(item.name || item.project_name || item.project_no) }}</text></view>
              <view class="project-main">
                <text class="project-title">{{ displayText(item.name || item.project_name || item.project_no) }}</text>
                <text class="project-subtitle">{{ displayText(item.customer || item.customer_name || item.project_no, '委外项目') }}</text>
              </view>
              <view class="soft-tag">{{ projectStatusText(item.status) }}</view>
            </view>
          </view>
        </view>

        <view class="section-card last-card">
          <view class="section-head">
            <view class="section-title-wrap">
              <text class="section-title">动态中心</text>
              <text class="section-count">会话与异常同步电脑端工作台</text>
            </view>
          </view>

          <view class="activity-block">
            <view class="activity-head">
              <view class="activity-title-wrap">
                <uni-icons type="chatboxes" size="18" color="#2f7df6" />
                <text class="activity-title">最近会话</text>
              </view>
              <view class="section-more" @click="openChatCenter">
                <text>全部</text>
              </view>
            </view>
            <view v-if="recentSessions.length === 0" class="mini-empty">
              <text>暂无会话</text>
            </view>
            <view v-else class="mini-list">
              <view v-for="item in recentSessions.slice(0, 4)" :key="rowKey(item)" class="mini-card" @click="openChatCenter(item)">
                <text class="mini-title">{{ displayText(item.supplierName || item.supplier_name || item.ourUserName || item.our_user_name, '委外会话') }}</text>
                <text class="mini-subtitle">{{ displayText(item.lastMessage || item.last_message, '暂无最新消息') }}</text>
              </view>
            </view>
          </view>

          <view class="activity-block">
            <view class="activity-head">
              <view class="activity-title-wrap">
                <uni-icons type="info" size="18" color="#dc2626" />
                <text class="activity-title">最近异常</text>
              </view>
              <view class="section-more" @click="openExceptionCenter">
                <text>全部</text>
              </view>
            </view>
            <view v-if="recentExceptions.length === 0" class="mini-empty">
              <text>暂无异常</text>
            </view>
            <view v-else class="mini-list">
              <view v-for="item in recentExceptions.slice(0, 4)" :key="rowKey(item)" class="mini-card warning" @click="openExceptionCenter(item)">
                <text class="mini-title">{{ displayText(item.title || item.exception_title) }}</text>
                <text class="mini-subtitle">{{ exceptionStatusText(item.status) }} / {{ formatDateText(item.created_at) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </z-paging>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { entrustWorkbenchApi } from '../api/entrust/workbench'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['entrust:dashboard:view']
const toast = useToast()
const paging = ref(null)
const pagingRows = ref([])
const initialized = ref(false)
const firstShowHandled = ref(false)

const newQuotes = ref(0)
const myInquiries = ref(0)
const myProjects = ref(0)
const chatSessionCount = ref(0)
const pendingExceptions = ref(0)
const quotedInquiries = ref([])
const myProjectList = ref([])
const recentSessions = ref([])
const recentExceptions = ref([])

const shortcuts = [
  { name: '项目管理', icon: 'list', path: '/pages/entrust/project/index', bg: '#eef4ff', color: '#2f7df6' },
  { name: '分类映射', icon: 'settings', path: '/pages/entrust/categoryMapping/index', bg: '#f3efff', color: '#7c3aed' },
  { name: '加工方', icon: 'person', path: '/pages/processor/workbench/index', bg: '#eaf7ef', color: '#18a058' },
  { name: '异常中心', icon: 'info', path: '/pages/exception/center/index', bg: '#fff1f0', color: '#ef5350' },
]

const totalPending = computed(() => Number(newQuotes.value || 0) + Number(pendingExceptions.value || 0))
const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '凌晨好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

function completePaging(success = true) {
  if (!paging.value) return
  if (success && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore([], true)
    return
  }
  if (success && typeof paging.value.complete === 'function') {
    paging.value.complete([])
    return
  }
  if (!success && typeof paging.value.completeByError === 'function') {
    paging.value.completeByError('加载失败')
  }
}

function pickRows(res) {
  if (!res) return { rows: [], total: 0 }
  const rows = Array.isArray(res.rows)
    ? res.rows
    : Array.isArray(res.data?.rows)
      ? res.data.rows
      : Array.isArray(res.data)
        ? res.data
        : []
  const total = Number(res.total ?? res.data?.total ?? rows.length) || 0
  return { rows, total }
}

function pickData(res) {
  if (!res) return []
  if (Array.isArray(res.data)) return res.data
  if (Array.isArray(res.rows)) return res.rows
  return []
}

async function safeLoad(loader, fallback) {
  try {
    return await loader()
  } catch (error) {
    return fallback
  }
}

async function loadData() {
  const [projectRes, quoteRes, inquiryRes, sessionRes, openExceptionRes, processingExceptionRes, exceptionListRes] = await Promise.all([
    safeLoad(() => entrustWorkbenchApi.listProjects({ page_num: 1, page_size: 10 }), null),
    safeLoad(() => entrustWorkbenchApi.listInquiries({ status: 'sent', page_num: 1, page_size: 10 }), null),
    safeLoad(() => entrustWorkbenchApi.listInquiries({ page_num: 1, page_size: 1 }), null),
    safeLoad(() => entrustWorkbenchApi.listChatSessions(), null),
    safeLoad(() => entrustWorkbenchApi.listExceptions({ status: 'open', page_num: 1, page_size: 1 }), null),
    safeLoad(() => entrustWorkbenchApi.listExceptions({ status: 'processing', page_num: 1, page_size: 1 }), null),
    safeLoad(() => entrustWorkbenchApi.listExceptions({ page_num: 1, page_size: 5 }), null),
  ])

  const projects = pickRows(projectRes)
  myProjects.value = projects.total
  myProjectList.value = projects.rows.slice(0, 5)

  const quotes = pickRows(quoteRes)
  newQuotes.value = quotes.total
  quotedInquiries.value = quotes.rows.slice(0, 5)

  myInquiries.value = pickRows(inquiryRes).total

  const sessions = pickData(sessionRes)
  chatSessionCount.value = sessions.length
  recentSessions.value = sessions.slice(0, 5)

  pendingExceptions.value = pickRows(openExceptionRes).total + pickRows(processingExceptionRes).total
  recentExceptions.value = pickRows(exceptionListRes).rows.slice(0, 5)
}

async function queryWorkbench() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  try {
    await loadData()
    completePaging(true)
  } catch (error) {
    toast.error(error.message || '加载委外工作台失败')
    completePaging(false)
  }
}

function reload() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  queryWorkbench()
}

function go(path) {
  uni.navigateTo({ url: path })
}

function openProjectList() {
  go('/pages/entrust/project/index')
}

function openInquiryList(orderState = '') {
  const query = orderState ? `?orderState=${encodeURIComponent(orderState)}` : ''
  go(`/pages/entrust/inquiry/index${query}`)
}

function openChatCenter(item = null) {
  const sessionId = item?.id || item?.session_id
  const query = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''
  go(`/pages/entrust/chat/index${query}`)
}

function openExceptionCenter(item = null) {
  const id = item?.id || item?.exception_id
  const query = id ? `?exceptionId=${encodeURIComponent(id)}` : ''
  uni.navigateTo({ url: `/pages/entrust/exception/index${query}` })
}

function displayText(value, fallback = '-') {
  if (value === undefined || value === null) return fallback
  const text = String(value).trim()
  return text.length ? text : fallback
}

function firstText(value) {
  const text = displayText(value, '委')
  return text.substring(0, 1)
}

function rowKey(item) {
  return item?.id || item?.inquiry_id || item?.project_id || item?.session_id || item?.exception_id || JSON.stringify(item)
}

function formatDateText(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').substring(0, 16)
}

function inquiryStatusText(status) {
  return { draft: '草稿', sent: '已发送', quoted: '已报价', awarded: '已定标', closed: '已关闭' }[status] || displayText(status)
}

function projectStatusText(status) {
  return {
    drafted: '草稿',
    pending_approval: '待审批',
    approved: '已审批',
    confirmed: '已确认',
    in_progress: '进行中',
    completed: '已完成',
    rejected: '已驳回'
  }[status] || displayText(status, '项目')
}

function exceptionStatusText(status) {
  return { open: '待处理', processing: '处理中', resolved: '已解决' }[status] || displayText(status)
}

onLoad(async () => {
  const passed = await authGuard(ACCESS_PERMISSIONS)
  if (!passed) return
  initialized.value = true
  nextTick(reload)
})

onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  reload()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}

.page-paging {
  height: 100%;
}

.page-content {
  padding: 20rpx 24rpx calc(48rpx + env(safe-area-inset-bottom));
}

.hero-panel,
.shortcut-panel,
.section-card {
  background: #ffffff;
  border: 2rpx solid #e6ebf2;
  border-radius: 16rpx;
  box-shadow: 0 10rpx 26rpx rgba(15, 23, 42, 0.06);
}

.hero-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 28rpx 24rpx;
  margin-bottom: 18rpx;
}

.hero-main {
  flex: 1;
  min-width: 0;
}

.hero-kicker {
  display: block;
  font-size: 23rpx;
  line-height: 1.3;
  color: #64748b;
  margin-bottom: 8rpx;
}

.hero-title {
  display: block;
  font-size: 38rpx;
  line-height: 1.22;
  font-weight: 800;
  color: #0f172a;
}

.hero-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.55;
  color: #64748b;
}

.hero-badge {
  flex: 0 0 116rpx;
  height: 116rpx;
  border-radius: 18rpx;
  background: #eef4ff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.badge-value {
  font-size: 38rpx;
  line-height: 1;
  font-weight: 800;
  color: #2563eb;
}

.badge-label {
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #2563eb;
  font-weight: 700;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
  margin-bottom: 18rpx;
}

.metric-card {
  min-height: 132rpx;
  border-radius: 16rpx;
  border: 2rpx solid #e6ebf2;
  background: #ffffff;
  padding: 18rpx 20rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.metric-card.amber {
  grid-column: span 2;
}

.metric-value {
  display: block;
  font-size: 42rpx;
  line-height: 1.1;
  font-weight: 800;
}

.metric-label {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #64748b;
}

.metric-card.blue .metric-value { color: #2563eb; }
.metric-card.slate .metric-value { color: #475569; }
.metric-card.green .metric-value { color: #16a34a; }
.metric-card.violet .metric-value { color: #7c3aed; }
.metric-card.amber .metric-value { color: #f59e0b; }

.shortcut-panel {
  padding: 22rpx 14rpx;
  margin-bottom: 18rpx;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.shortcut-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.shortcut-icon {
  width: 64rpx;
  height: 64rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.shortcut-text {
  margin-top: 10rpx;
  font-size: 23rpx;
  line-height: 1.25;
  color: #334155;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.section-card {
  padding: 22rpx;
  margin-bottom: 18rpx;
}

.last-card {
  margin-bottom: 0;
}

.section-head,
.task-head,
.project-card,
.activity-head,
.section-more {
  display: flex;
  align-items: center;
}

.section-head,
.task-head,
.project-card,
.activity-head {
  justify-content: space-between;
  gap: 16rpx;
}

.section-title-wrap,
.task-main,
.project-main {
  flex: 1;
  min-width: 0;
}

.section-title {
  display: block;
  font-size: 31rpx;
  line-height: 1.2;
  font-weight: 800;
  color: #0f172a;
}

.section-count {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #64748b;
}

.section-more {
  gap: 4rpx;
  font-size: 24rpx;
  color: #2f7df6;
  font-weight: 700;
}

.card-list,
.mini-list {
  margin-top: 18rpx;
}

.task-card,
.project-card,
.mini-card,
.empty-box {
  border-radius: 14rpx;
  border: 2rpx solid #e6ebf2;
  background: #ffffff;
}

.task-card {
  padding: 20rpx;
  margin-bottom: 14rpx;
}

.task-title,
.project-title,
.mini-title {
  display: block;
  font-size: 28rpx;
  line-height: 1.35;
  color: #0f172a;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-subtitle,
.project-subtitle,
.mini-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.35;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-meta-grid {
  margin-top: 16rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.meta-text {
  min-width: 0;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  font-size: 22rpx;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.soft-tag {
  flex: 0 0 auto;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  background: #f1f5f9;
  color: #475569;
  font-size: 22rpx;
  font-weight: 700;
}

.soft-tag.success {
  background: #ecfdf5;
  color: #16a34a;
}

.project-card {
  padding: 18rpx;
  margin-bottom: 14rpx;
}

.project-icon {
  width: 62rpx;
  height: 62rpx;
  border-radius: 18rpx;
  background: #eef4ff;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #2563eb;
  font-size: 28rpx;
  font-weight: 800;
}

.activity-block {
  margin-top: 22rpx;
}

.activity-title-wrap {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.activity-title {
  font-size: 28rpx;
  font-weight: 800;
  color: #0f172a;
}

.mini-card {
  padding: 18rpx;
  margin-bottom: 12rpx;
  background: #f8fafc;
}

.mini-card.warning {
  background: #fff7ed;
  border-color: #fed7aa;
}

.empty-box,
.mini-empty {
  margin-top: 18rpx;
  min-height: 156rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  color: #94a3b8;
  font-size: 24rpx;
}

.empty-text {
  color: #64748b;
  font-size: 24rpx;
}

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
