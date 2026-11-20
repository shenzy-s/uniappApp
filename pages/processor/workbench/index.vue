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
      <view v-if="profileReady" class="page-content">
        <view class="hero-panel">
          <view class="workbench-title-row">
            <text class="hero-title">加工方工作台</text>
          </view>
          
          <view v-if="!profile.id" class="notice-box">
            <uni-icons type="info" size="24" color="#d97706" />
            <view class="notice-main">
              <text class="notice-title">当前账号未关联加工方信息</text>
              <text class="notice-desc">绑定加工方后，会展示报价、工单、图纸和异常待办。</text>
            </view>
          </view>

          <template v-else-if="profile.id">
            <view class="processor-summary-row">
              <view class="processor-summary-main">
                <text class="summary-label">加工方</text>
                <text class="summary-name">{{ profileTitle }}</text>
              </view>
              <view :class="profile.status === 'active' ? 'status-pill active' : 'status-pill inactive'">
                <text>{{ profile.status === 'active' ? '正常' : '停用' }}</text>
              </view>
            </view>

            <view class="address-row">
              <text class="summary-label">地址</text>
              <text class="address-text">{{ profileAddress }}</text>
            </view>

            <view class="contact-row">
              <view class="contact-item">
                <uni-icons type="person" size="15" color="#64748b" />
                <text>{{ displayText(profile.contact_name || profile.contactName) }}</text>
              </view>
              <view class="contact-item">
                <uni-icons type="phone" size="15" color="#64748b" />
                <text>{{ displayText(profile.contact_phone || profile.contactPhone) }}</text>
              </view>
            </view>

            <view class="metric-grid">
              <view class="metric-card blue" @click="go('/pages/processor/inquiry/index?status=sent')">
                <text class="metric-value">{{ pendingInvitations.length }}</text>
                <text class="metric-label">待报价</text>
              </view>
              <view class="metric-card amber" @click="go('/pages/processor/order/index?stage=pending_accept')">
                <text class="metric-value">{{ pendingOrders.length }}</text>
                <text class="metric-label">待接单</text>
              </view>
              <view class="metric-card green" @click="go('/pages/processor/order/index')">
                <text class="metric-value">{{ activeOrderCount }}</text>
                <text class="metric-label">进行中</text>
              </view>
              <view class="metric-card red" @click="openChatCenter">
                <text class="metric-value">{{ recentSessions.length }}</text>
                <text class="metric-label">会话</text>
              </view>
            </view>
          </template>
        </view>

        <template v-if="profile.id">
          <view class="shortcut-panel">
            <view
              v-for="item in shortcuts"
              :key="item.path"
              class="shortcut-item"
              @click="go(item.path)"
            >
              <view class="shortcut-icon" :style="{ background: item.bg }">
                <uni-icons :type="item.icon" size="21" :color="item.color" />
              </view>
              <text class="shortcut-text">{{ item.name }}</text>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view class="section-title-wrap">
                <text class="section-title">收到的委外询价</text>
                <text class="section-count">{{ pendingInvitations.length }} 项待处理</text>
              </view>
              <view class="section-more" @click="go('/pages/processor/inquiry/index')">
                <text>全部</text>
                <uni-icons type="right" size="14" color="#2f7df6" />
              </view>
            </view>

            <view v-if="pendingInvitations.length === 0" class="empty-box">
              <uni-icons type="folder-add" size="28" color="#94a3b8" />
              <text class="empty-text">暂无待报价询价</text>
            </view>
            <view v-else class="card-list">
              <view v-for="item in pendingInvitations.slice(0, 4)" :key="item.invitation_id" class="task-card">
                <view class="task-head">
                  <view class="task-main">
                    <text class="task-title">{{ displayText(item.title) }}</text>
                    <text class="task-subtitle">{{ displayText(item.customer_name || item.order_no, '询价邀请') }}</text>
                  </view>
                  <uni-tag
                    :text="invitationStatusText(item.invitation_status)"
                    :type="item.invitation_status === 'draft_quoted' ? 'warning' : 'primary'"
                    size="small"
                    :circle="true"
                  />
                </view>
                <view class="task-meta-grid">
                  <text class="meta-text">截止 {{ formatDateText(item.deadline) }}</text>
                  <text class="meta-text">交付 {{ formatDateText(item.delivery_date) }}</text>
                </view>
                <view class="action-row">
                  <button class="primary-btn action-btn" @click="goQuote(item)">填写报价</button>
                  <button class="ghost-btn action-btn" @click="goDrawingByScope(item.scope_json)">图纸</button>
                  <button class="ghost-btn icon-action" @click="goChat(item)">
                    <uni-icons type="chatboxes" size="17" color="#334155" />
                  </button>
                </view>
              </view>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <view class="section-title-wrap">
                <text class="section-title">待接单工单</text>
                <text class="section-count">{{ pendingOrders.length }} 张等待确认</text>
              </view>
              <view class="section-more" @click="go('/pages/processor/order/index')">
                <text>全部</text>
                <uni-icons type="right" size="14" color="#2f7df6" />
              </view>
            </view>

            <view v-if="pendingOrders.length === 0" class="empty-box">
              <uni-icons type="folder-add" size="28" color="#94a3b8" />
              <text class="empty-text">暂无待接单工单</text>
            </view>
            <view v-else class="card-list">
              <view v-for="item in pendingOrders.slice(0, 4)" :key="item.id" class="task-card">
                <view class="task-head">
                  <view class="task-main">
                    <text class="task-title">{{ displayText(item.order_no) }}</text>
                    <text class="task-subtitle">{{ displayText(item.project_name) }}</text>
                  </view>
                  <uni-tag text="待接单" type="warning" size="small" :circle="true" />
                </view>
                <view class="task-meta-grid">
                  <text class="meta-text">金额 {{ formatMoney(item.unit_price) }}</text>
                  <text class="meta-text">交付 {{ formatDateText(item.delivery_date) }}</text>
                </view>
                <view class="action-row">
                  <button class="success-btn action-btn" @click="handleAccept(item)">确认接单</button>
                  <button class="danger-btn action-btn" @click="handleReject(item)">拒绝</button>
                </view>
              </view>
            </view>
          </view>

          <view v-if="acceptedOrders.length" class="section-card">
            <view class="section-head">
              <view class="section-title-wrap">
                <text class="section-title">已接单工单</text>
                <text class="section-count">{{ acceptedOrders.length }} 张工单</text>
              </view>
              <view class="section-more" @click="go('/pages/processor/order/index')">
                <text>全部</text>
                <uni-icons type="right" size="14" color="#2f7df6" />
              </view>
            </view>
            <view class="compact-list">
              <view v-for="item in acceptedOrders.slice(0, 5)" :key="item.id" class="compact-card" @click="go('/pages/processor/order/index')">
                <view class="compact-main">
                  <text class="compact-title">{{ displayText(item.order_no) }}</text>
                  <text class="compact-subtitle">{{ displayText(item.project_name) }} / {{ formatDateText(item.created_at, true) }}</text>
                </view>
                <uni-tag :text="orderStageText(item.stage)" :type="item.stage === 'delivered' ? 'success' : 'primary'" size="small" :circle="true" />
              </view>
            </view>
          </view>

          <view class="section-card last-card">
            <view class="section-head">
              <view class="section-title-wrap">
                <text class="section-title">动态提醒</text>
                <text class="section-count">消息与异常状态</text>
              </view>
            </view>

            <view class="activity-block">
              <view class="activity-head">
                <view class="activity-title-wrap">
                  <uni-icons type="chatboxes" size="18" color="#2f7df6" />
                  <text class="activity-title">最近消息</text>
                </view>
                <view class="section-more" @click="openChatCenter">
                  <text>全部</text>
                </view>
              </view>
              <view v-if="recentSessions.length === 0" class="mini-empty">
                <text>暂无消息</text>
              </view>
              <view v-else class="mini-list">
                <view v-for="item in recentSessions.slice(0, 3)" :key="item.id" class="mini-card" @click="openChatCenter(item)">
                  <text class="mini-title">{{ displayText(item.ourUserName || item.our_user_name, '我方联系人') }}</text>
                  <text class="mini-subtitle">{{ displayText(item.lastMessage || item.last_message, '暂无消息') }}</text>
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
                <uni-icons type="info" size="24" color="#94a3b8" />
                <text>暂无异常</text>
              </view>
              <view v-else class="mini-list">
                <view v-for="item in recentExceptions.slice(0, 3)" :key="item.id" class="mini-card" @click="openExceptionCenter(item)">
                  <text class="mini-title">{{ displayText(item.title) }}</text>
                  <text class="mini-subtitle">{{ exceptionStatusLabel(item.status) }} / {{ formatDateText(item.created_at, true) }}</text>
                </view>
              </view>
            </view>
          </view>
        </template>
      </view>
    </z-paging>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { processorApi } from '../api/processor/processor'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import {
  displayText,
  firstPartFromScope,
  formatDateText,
  formatMoney,
  invitationStatusText,
  orderStageText,
} from '../shared'

const toast = useToast()
const paging = ref(null)
const pagingRows = ref([])
const loading = ref(false)
const initialized = ref(false)
const profileReady = ref(false)
const profile = ref({})
const orders = ref([])
const invitations = ref([])
const recentSessions = ref([])
const recentExceptions = ref([])

const shortcuts = [
  { name: '报价', icon: 'compose', path: '/pages/processor/inquiry/index', bg: '#eef4ff', color: '#2f7df6' },
  { name: '工单', icon: 'list', path: '/pages/processor/order/index', bg: '#eaf7ef', color: '#18a058' },
  { name: '收货', icon: 'download', path: '/pages/processor/material-receipt/index', bg: '#fff3e8', color: '#ff8f1f' },
  { name: '进度', icon: 'paperplane', path: '/pages/processor/progress/index', bg: '#eef2ff', color: '#6267f2' },
  { name: '发货', icon: 'upload', path: '/pages/processor/product-ship/index', bg: '#e8f7ff', color: '#2f7df6' },
  { name: '图纸', icon: 'folder-add', path: '/pages/processor/drawing/index', bg: '#fff1f0', color: '#ef5350' },
]

const profileTitle = computed(() => displayText(profile.value.name, '加工方工作台'))
const profileAddress = computed(() => {
  const region = [profile.value.province, profile.value.city, profile.value.district].filter(Boolean).join(' ')
  return displayText([region, profile.value.address].filter(Boolean).join(' '), '未维护地址')
})
const pendingInvitations = computed(() =>
  invitations.value.filter((item) => ['sent', 'draft_quoted'].includes(item.invitation_status))
)
const pendingOrders = computed(() =>
  orders.value.filter((item) => item.status !== 'rejected' && item.stage === 'pending_accept')
)
const acceptedOrders = computed(() =>
  orders.value.filter((item) => item.status === 'open' && item.stage !== 'pending_accept')
)
const firstShowHandled = ref(false)
const activeOrderCount = computed(() =>
  orders.value.filter((item) => item.status === 'open' && !['pending_accept', 'delivered'].includes(item.stage)).length
)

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

function go(path) {
  uni.navigateTo({ url: path })
}

function goQuote(item) {
  uni.navigateTo({ url: `/pages/processor/inquiry/index?invitationId=${encodeURIComponent(item.invitation_id)}&action=quote` })
}

function goDrawingByScope(scope) {
  const part = firstPartFromScope(scope || [])
  uni.navigateTo({ url: `/pages/processor/drawing/index?moldCode=${encodeURIComponent(part.moldCode)}&partCode=${encodeURIComponent(part.partCode)}` })
}

function goChat(item) {
  const sessionId = item?.session_id || item?.chat_session_id
  openChatCenter(sessionId ? { id: sessionId } : null)
}

function openChatCenter(item = null) {
  const sessionId = item?.id || item?.session_id
  const query = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ''
  go(`/pages/entrust/chat/index${query}`)
}

function openExceptionCenter(item = null) {
  const exceptionId = item?.id || item?.exception_id
  const query = exceptionId ? `?exceptionId=${encodeURIComponent(exceptionId)}` : ''
  go(`/pages/entrust/exception/index${query}`)
}

function exceptionStatusLabel(status) {
  return { open: '待处理', processing: '处理中', resolved: '已解决' }[status] || displayText(status)
}

async function loadData() {
  loading.value = true
  try {
    const [profileRes, orderRes, invitationRes, sessionRes, exceptionRes] = await Promise.all([
      processorApi.getProfile(),
      processorApi.listOrders(),
      processorApi.listInvitations(),
      processorApi.listChatSessions(),
      processorApi.listExceptions({ page_num: 1, page_size: 5 }),
    ])
    if (profileRes.code === API_CODE_SUCCESS) profile.value = profileRes.data || {}
    if (orderRes.code === API_CODE_SUCCESS) orders.value = orderRes.data || []
    if (invitationRes.code === API_CODE_SUCCESS) invitations.value = invitationRes.data || []
    if (sessionRes.code === API_CODE_SUCCESS) recentSessions.value = (sessionRes.data || []).slice(0, 5)
    if (exceptionRes.code === API_CODE_SUCCESS) recentExceptions.value = (exceptionRes.rows || exceptionRes.data || []).slice(0, 5)
    completePaging(true)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载工作台失败')
    completePaging(false)
  } finally {
    profileReady.value = true
    loading.value = false
  }
}

async function queryWorkbench() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  await loadData()
}

function refreshData() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  loadData()
}

async function handleAccept(order) {
  const res = await processorApi.acceptOrder(order.id)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '接单失败')
    return
  }
  toast.showSuccessToast('已确认接单')
  refreshData()
}

async function chooseOrderRejectReason() {
  const response = await processorApi.listOrderRejectReasons()
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载拒单原因失败')
    return null
  }
  const options = (Array.isArray(response.data) ? response.data : [])
    .map((item) => ({ code: String(item?.code || '').trim(), label: String(item?.label || '').trim() }))
    .filter((item) => item.code && item.label)
  if (!options.length) {
    toast.showErrorToast('暂无可用拒单原因，请联系管理员配置')
    return null
  }
  const selectedIndex = await new Promise((resolve) => {
    uni.showActionSheet({
      itemList: options.map((item) => item.label),
      success: (result) => resolve(result.tapIndex),
      fail: () => resolve(-1),
    })
  })
  return selectedIndex >= 0 ? options[selectedIndex] : null
}

async function handleReject(order) {
  const reason = await chooseOrderRejectReason()
  if (!reason) return
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '拒绝接单',
      content: `确认拒绝 ${displayText(order.order_no)} 吗？\n原因：${reason.label}`,
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed) return
  const res = await processorApi.rejectOrder(order.id, reason.code)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '拒绝失败')
    return
  }
  toast.showSuccessToast('已拒绝')
  refreshData()
}

async function initPage() {
  const passed = await authGuard(['entrust:processor:view'], ['processor'])
  if (!passed) return
  initialized.value = true
  nextTick(refreshData)
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  refreshData()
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
  padding: 20rpx 24rpx 44rpx;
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
  padding: 28rpx 24rpx 24rpx;
  margin-bottom: 18rpx;
}

.workbench-title-row,
.processor-summary-row,
.section-head,
.task-head,
.compact-card,
.contact-row,
.action-row,
.metric-grid,
.section-more {
  display: flex;
  align-items: center;
}

.processor-summary-row,
.section-head,
.task-head,
.compact-card {
  justify-content: space-between;
  gap: 16rpx;
}

.processor-summary-main,
.task-main,
.compact-main,
.section-title-wrap,
.notice-main {
  flex: 1;
  min-width: 0;
}

.hero-title {
  display: block;
  font-size: 38rpx;
  line-height: 1.25;
  font-weight: 800;
  color: #162033;
}

.workbench-title-row {
  align-items: flex-start;
}

.processor-summary-row {
  margin-top: 20rpx;
  min-height: 82rpx;
  padding: 18rpx 0;
  border-top: 2rpx solid #eef2f7;
  border-bottom: 2rpx solid #eef2f7;
}

.summary-label {
  display: block;
  font-size: 22rpx;
  line-height: 1.2;
  color: #94a3b8;
}

.summary-name {
  display: block;
  margin-top: 8rpx;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #162033;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-pill {
  flex-shrink: 0;
  min-width: 88rpx;
  height: 44rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.status-pill text {
  font-size: 22rpx;
  font-weight: 700;
}

.status-pill.active {
  background: #eaf7ef;
}

.status-pill.active text {
  color: #18a058;
}

.status-pill.inactive {
  background: #fff1f0;
}

.status-pill.inactive text {
  color: #dc2626;
}

.notice-box {
  margin-top: 22rpx;
  padding: 22rpx;
  border-radius: 14rpx;
  background: #fff7ed;
  display: flex;
  align-items: flex-start;
}

.notice-main {
  margin-left: 14rpx;
}

.notice-title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  color: #9a3412;
}

.notice-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #b45309;
}

.contact-row {
  margin-top: 16rpx;
  gap: 14rpx;
}

.address-row {
  margin-top: 16rpx;
}

.address-text {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.45;
  color: #334155;
  word-break: break-all;
}

.contact-item {
  flex: 1;
  min-width: 0;
  height: 58rpx;
  padding: 0 16rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
}

.contact-item text {
  margin-left: 8rpx;
  font-size: 24rpx;
  color: #334155;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
  margin-top: 18rpx;
}

.metric-card {
  min-width: 0;
  min-height: 128rpx;
  padding: 20rpx;
  border-radius: 14rpx;
  border: 2rpx solid #e6ebf2;
  background: #f8fafc;
}

.metric-value {
  display: block;
  font-size: 42rpx;
  line-height: 1;
  font-weight: 800;
}

.metric-card.blue .metric-value {
  color: #2f7df6;
}

.metric-card.amber .metric-value {
  color: #d97706;
}

.metric-card.green .metric-value {
  color: #18a058;
}

.metric-card.red .metric-value {
  color: #dc2626;
}

.metric-label {
  display: block;
  margin-top: 12rpx;
  font-size: 23rpx;
  color: #64748b;
}

.shortcut-panel {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
  padding: 20rpx;
  margin-bottom: 18rpx;
}

.shortcut-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.shortcut-icon {
  width: 72rpx;
  height: 72rpx;
  border-radius: 14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.shortcut-text {
  margin-top: 9rpx;
  font-size: 22rpx;
  color: #334155;
  line-height: 1.2;
}

.section-card {
  padding: 24rpx;
  margin-bottom: 18rpx;
}

.last-card {
  margin-bottom: 0;
}

.section-title {
  display: block;
  font-size: 29rpx;
  line-height: 1.25;
  font-weight: 800;
  color: #162033;
}

.section-count {
  display: block;
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #94a3b8;
}

.section-more {
  flex-shrink: 0;
  height: 48rpx;
  color: #2f7df6;
  font-size: 24rpx;
}

.section-head.small .section-title {
  font-size: 27rpx;
}

.empty-box,
.mini-empty {
  margin-top: 18rpx;
  min-height: 138rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  border: 2rpx dashed #dbe3ee;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.empty-text,
.mini-empty text {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #94a3b8;
}

.card-list,
.compact-list,
.mini-list {
  margin-top: 18rpx;
}

.task-card,
.compact-card,
.mini-card {
  border-radius: 14rpx;
  background: #f8fafc;
  border: 2rpx solid #e6ebf2;
}

.task-card {
  padding: 20rpx;
}

.task-card + .task-card,
.compact-card + .compact-card,
.mini-card + .mini-card {
  margin-top: 14rpx;
}

.task-title,
.compact-title,
.mini-title {
  display: block;
  font-size: 27rpx;
  line-height: 1.35;
  font-weight: 700;
  color: #162033;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-subtitle,
.compact-subtitle,
.mini-subtitle,
.meta-text {
  display: block;
  margin-top: 7rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}

.action-row {
  gap: 12rpx;
  margin-top: 18rpx;
}

.primary-btn,
.success-btn,
.danger-btn,
.ghost-btn,
.icon-action {
  height: 66rpx;
  min-height: 0;
  margin: 0;
  border: none;
  border-radius: 12rpx;
  font-size: 24rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.primary-btn {
  background: #2f7df6;
  color: #ffffff;
}

.success-btn {
  background: #18a058;
  color: #ffffff;
}

.danger-btn {
  background: #dc2626;
  color: #ffffff;
}

.ghost-btn,
.icon-action {
  background: #ffffff;
  color: #334155;
  border: 2rpx solid #dbe3ee;
}

.action-btn {
  flex: 1;
  min-width: 0;
}

.icon-action {
  width: 76rpx;
  padding: 0;
}

.compact-card {
  padding: 18rpx;
}

.activity-block {
  margin-top: 22rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid #edf2f7;
}

.activity-block:first-of-type {
  border-top: none;
  padding-top: 0;
}

.activity-head,
.activity-title-wrap {
  display: flex;
  align-items: center;
}

.activity-head {
  justify-content: space-between;
  gap: 16rpx;
}

.activity-title-wrap {
  min-width: 0;
}

.activity-title {
  margin-left: 8rpx;
  font-size: 26rpx;
  font-weight: 700;
  color: #334155;
}

.mini-empty {
  min-height: 116rpx;
}

.mini-card {
  padding: 16rpx;
}

button::after {
  border: none;
}

/* #ifdef APP-PLUS */
.contact-row,
.action-row,
.task-meta-grid,
.metric-grid,
.shortcut-panel {
  gap: 0;
}

.contact-row > * + *,
.action-row > * + *,
.task-meta-grid > * + *,
.metric-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 14rpx;
}

.metric-grid > *:nth-child(n + 3) {
  margin-top: 14rpx;
}

.shortcut-panel > *:not(:nth-child(3n + 1)) {
  margin-left: 16rpx;
}

.shortcut-panel > *:nth-child(n + 4) {
  margin-top: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
