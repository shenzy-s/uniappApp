<template>
  <view class="page">
    <view class="top-panel">
      <view class="summary-card">
        <view>
          <text class="page-title">询价管理</text>
          <text class="page-subtitle">委外管理中的询价单、报价状态和项目报价入口</text>
        </view>
        <button class="refresh-btn" :disabled="loading" @click="loadRows">
          <uni-icons type="refresh" size="16" color="#334155" />
          <text>刷新</text>
        </button>
      </view>

      <view class="search-card">
        <view class="search-box">
          <uni-icons type="search" size="18" color="#2563eb" />
          <input
            v-model="keyword"
            class="search-input"
            confirm-type="search"
            placeholder="按项目、模号、询价单搜索"
            placeholder-class="placeholder"
            @confirm="handleSearch"
          />
        </view>
        <button class="search-btn" @click="handleSearch">查询</button>
      </view>

      <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
        <view class="status-tabs-inner">
          <view v-for="item in statusOptions" :key="item.value" :class="status === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
            <text>{{ item.label }}</text>
            <text class="status-count">{{ statusCount(item.value) }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <view v-if="loading" class="state-card">
      <uni-icons type="spinner-cycle" size="28" color="#94a3b8" />
      <text>正在加载询价单...</text>
    </view>

    <view v-else-if="errorText" class="state-card danger">
      <uni-icons type="info" size="28" color="#ef4444" />
      <text>{{ errorText }}</text>
      <button class="retry-btn" @click="loadRows">重试</button>
    </view>

    <view v-else-if="filteredRows.length === 0" class="state-card">
      <uni-icons type="folder" size="30" color="#94a3b8" />
      <text class="empty-title">暂无询价单</text>
      <text class="empty-desc">当前条件下没有匹配的委外询价记录。</text>
    </view>

    <view v-else class="inquiry-list">
      <view v-for="(item, index) in filteredRows" :key="rowKey(item, index)" class="inquiry-card">
        <view class="card-head">
          <view class="card-main">
            <text class="card-title">{{ titleText(item) }}</text>
            <text class="card-subtitle">{{ subtitleText(item) }}</text>
          </view>
          <view :class="['status-pill', statusClass(item)]">
            <text>{{ inquiryStatusText(item) }}</text>
          </view>
        </view>

        <view class="info-grid">
          <view class="info-item">
            <text class="info-label">项目</text>
            <text class="info-value">{{ displayText(projectNoOf(item)) }}</text>
          </view>
          <view class="info-item">
            <text class="info-label">报价</text>
            <text class="info-value">{{ quoteCountText(item) }}</text>
          </view>
          <view class="info-item">
            <text class="info-label">发起时间</text>
            <text class="info-value">{{ dateText(firstText(item.created_at, item.createdAt, item.inquiry_date, item.inquiryDate)) }}</text>
          </view>
          <view class="info-item">
            <text class="info-label">截止</text>
            <text class="info-value">{{ dateText(firstText(item.deadline, item.deadline_time, item.deadlineTime)) }}</text>
          </view>
        </view>

        <view class="card-actions">
          <button class="ghost-btn" @click="openProject(item)">查看项目</button>
          <button class="primary-btn" @click="openQuotation(item)">查看报价</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { entrustWorkbenchApi } from '@/api/entrust/workbench'

const keyword = ref('')
const routeProjectNo = ref('')
const status = ref('')
const rows = ref([])
const loading = ref(false)
const errorText = ref('')

const statusOptions = [
  { label: '全部', value: '' },
  { label: '已发送', value: 'sent' },
  { label: '已报价', value: 'quoted' },
  { label: '已定标', value: 'awarded' },
  { label: '已关闭', value: 'closed' }
]

const filteredRows = computed(() => {
  const key = String(keyword.value || routeProjectNo.value || '').trim().toLowerCase()
  return rows.value.filter((item) => {
    if (status.value && String(firstText(item.status, item.inquiry_status, item.inquiryStatus)).toLowerCase() !== status.value) return false
    if (!key) return true
    return JSON.stringify(item).toLowerCase().includes(key)
  })
})

onLoad((options = {}) => {
  routeProjectNo.value = firstText(options.projectNo, options.project_no, options.project, options.keyword)
  keyword.value = firstText(options.keyword, routeProjectNo.value)
  status.value = firstText(options.status)
  loadRows()
})

async function loadRows() {
  loading.value = true
  errorText.value = ''
  try {
    const search = String(keyword.value || routeProjectNo.value || '').trim()
    const res = await entrustWorkbenchApi.listInquiries({
      page_num: 1,
      page_size: 100,
      keyword: search,
      projectNo: routeProjectNo.value || search,
      project_no: routeProjectNo.value || search
    })
    rows.value = pickRows(res)
  } catch (error) {
    rows.value = []
    errorText.value = error?.message || '加载委外询价失败'
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  loadRows()
}

function selectStatus(value) {
  status.value = value
}

function openProject(item) {
  const projectNo = projectNoOf(item)
  const url = projectNo
    ? `/pages/entrust/project/index?projectNo=${encodeURIComponent(projectNo)}&keyword=${encodeURIComponent(projectNo)}`
    : '/pages/entrust/project/index'
  uni.navigateTo({ url })
}

function openQuotation(item) {
  const projectNo = projectNoOf(item)
  const url = projectNo
    ? `/pages/entrust/quotation/index?projectNo=${encodeURIComponent(projectNo)}&keyword=${encodeURIComponent(projectNo)}`
    : '/pages/entrust/quotation/index'
  uni.navigateTo({ url })
}

function statusCount(value) {
  if (!value) return rows.value.length
  return rows.value.filter((item) => String(firstText(item.status, item.inquiry_status, item.inquiryStatus)).toLowerCase() === value).length
}

function pickRows(res) {
  const data = res?.data ?? res
  const source = Array.isArray(data) ? data
    : Array.isArray(data?.rows) ? data.rows
      : Array.isArray(data?.list) ? data.list
        : Array.isArray(data?.items) ? data.items
          : Array.isArray(data?.records) ? data.records
            : Array.isArray(data?.content) ? data.content
              : Array.isArray(res?.rows) ? res.rows
                : []
  return source.map((item) => (item && typeof item === 'object' ? item : { title: String(item || '') }))
}

function rowKey(item, index) {
  return firstText(item.id, item.inquiry_id, item.inquiryId, item.project_id, item.projectId, projectNoOf(item), index)
}

function projectNoOf(item = {}) {
  const text = firstText(item.projectNo, item.project_no, item.project, item.order_no, item.orderNo, item.title, item.name)
  const match = String(text || JSON.stringify(item)).match(/\bE\d{2}-\d{4}\b/i)
  return firstText(text?.match?.(/\bE\d{2}-\d{4}\b/i)?.[0], match?.[0], text)
}

function titleText(item = {}) {
  const projectNo = projectNoOf(item)
  return firstText(item.title, item.inquiry_title, item.inquiryTitle, item.name, projectNo, '委外询价')
}

function subtitleText(item = {}) {
  return firstText(item.supplier_name, item.supplierName, item.customer_name, item.customerName, item.order_no, item.orderNo, item.remark, '询价记录')
}

function quoteCountText(item = {}) {
  const count = firstText(item.quote_count, item.quoteCount, item.quotation_count, item.quotationCount, item.quoted_count, item.quotedCount)
  return count === '' ? '-' : `${count} 条`
}

function inquiryStatusText(item = {}) {
  const value = String(firstText(item.status, item.inquiry_status, item.inquiryStatus)).toLowerCase()
  const map = { draft: '草稿', sent: '已发送', quoted: '已报价', awarded: '已定标', closed: '已关闭' }
  return map[value] || displayText(firstText(item.status_text, item.statusText, item.status), '处理中')
}

function statusClass(item = {}) {
  const value = String(firstText(item.status, item.inquiry_status, item.inquiryStatus)).toLowerCase()
  if (value === 'quoted') return 'success'
  if (value === 'awarded') return 'primary'
  if (value === 'closed') return 'muted'
  return 'warning'
}

function dateText(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}

function displayText(value, fallback = '-') {
  const text = firstText(value)
  return text === '' ? fallback : text
}

function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f7fb;
  padding: 20rpx;
  box-sizing: border-box;
}

.top-panel {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 18rpx;
}

.summary-card,
.search-card,
.inquiry-card,
.state-card {
  background: #ffffff;
  border: 1rpx solid #d8e2ef;
  border-radius: 12rpx;
  box-shadow: 0 10rpx 26rpx rgba(15, 23, 42, 0.04);
}

.summary-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 24rpx;
}

.page-title {
  display: block;
  color: #061a38;
  font-size: 36rpx;
  font-weight: 800;
}

.page-subtitle {
  display: block;
  margin-top: 8rpx;
  color: #64748b;
  font-size: 24rpx;
}

.refresh-btn,
.search-btn,
.ghost-btn,
.primary-btn,
.retry-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  height: 64rpx;
  margin: 0;
  padding: 0 22rpx;
  border-radius: 10rpx;
  font-size: 24rpx;
  line-height: 1;
}

.refresh-btn,
.ghost-btn,
.retry-btn {
  color: #334155;
  background: #ffffff;
  border: 1rpx solid #cbd8e6;
}

.search-card {
  display: flex;
  gap: 12rpx;
  padding: 14rpx;
}

.search-box {
  min-width: 0;
  flex: 1;
  height: 64rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 0 18rpx;
  border: 1rpx solid #d8e2ef;
  border-radius: 10rpx;
  background: #ffffff;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 60rpx;
  color: #061a38;
  font-size: 26rpx;
}

.placeholder {
  color: #94a3b8;
}

.search-btn,
.primary-btn {
  color: #ffffff;
  background: #2f7d63;
  border: 1rpx solid #2f7d63;
}

.status-tabs {
  width: 100%;
  white-space: nowrap;
}

.status-tabs-inner {
  display: flex;
  gap: 12rpx;
  padding-bottom: 2rpx;
}

.status-tab {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  height: 58rpx;
  padding: 0 22rpx;
  border: 1rpx solid #d8e2ef;
  border-radius: 999rpx;
  color: #475569;
  background: #ffffff;
  font-size: 24rpx;
}

.status-tab.active {
  border-color: #8bb8ff;
  color: #0f4fbf;
  background: #eaf2ff;
  font-weight: 700;
}

.status-count {
  color: #94a3b8;
}

.state-card {
  min-height: 220rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 34rpx;
  color: #64748b;
  font-size: 26rpx;
}

.state-card.danger {
  color: #ef4444;
  border-color: #fecaca;
  background: #fff7f7;
}

.empty-title {
  color: #061a38;
  font-weight: 700;
}

.empty-desc {
  color: #64748b;
  font-size: 24rpx;
}

.inquiry-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.inquiry-card {
  padding: 22rpx;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.card-main {
  min-width: 0;
  flex: 1;
}

.card-title {
  display: block;
  color: #061a38;
  font-size: 30rpx;
  font-weight: 800;
  word-break: break-all;
}

.card-subtitle {
  display: block;
  margin-top: 8rpx;
  color: #64748b;
  font-size: 24rpx;
  word-break: break-all;
}

.status-pill {
  flex-shrink: 0;
  padding: 8rpx 14rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 700;
}

.status-pill.warning {
  color: #b45309;
  background: #fff7ed;
}

.status-pill.success {
  color: #047857;
  background: #ecfdf5;
}

.status-pill.primary {
  color: #1d4ed8;
  background: #eff6ff;
}

.status-pill.muted {
  color: #64748b;
  background: #f1f5f9;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 18rpx;
}

.info-item {
  min-width: 0;
  padding: 14rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 10rpx;
  background: #f8fafc;
}

.info-label,
.info-value {
  display: block;
}

.info-label {
  color: #64748b;
  font-size: 22rpx;
}

.info-value {
  margin-top: 6rpx;
  color: #061a38;
  font-size: 24rpx;
  font-weight: 700;
  word-break: break-all;
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 18rpx;
}
</style>
