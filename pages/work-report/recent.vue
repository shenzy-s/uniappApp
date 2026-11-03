<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y @scrolltolower="loadMoreReports">
    <view class="card section-card">
      <view class="section-head">
        <view>
          <text class="section-title">报工记录</text>
          <text class="section-tip">{{ totalCount > 0 ? `共 ${totalCount} 条，每页 15 条` : '分页展示报工记录' }}</text>
        </view>
      <button class="ghost-btn app-refresh-button" :disabled="loadingReports" @click="refreshReports"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ loadingReports ? '刷新中...' : '刷新' }}</text></button>
      </view>

      <view v-if="loadingReports && reportRows.length === 0" class="empty-box"><text class="empty-text">报工记录加载中...</text></view>
      <view v-else-if="reportRows.length === 0" class="empty-box"><text class="empty-text">暂无报工记录。</text></view>
      <view v-else class="report-list">
        <view v-for="(item, index) in reportRows" :key="reportKey(item, index)" class="report-card" @click="openDetail(item)">
          <view class="report-head">
            <text class="report-main">{{ `${displayText(item.partCode)} / ${displayText(item.processName)}` }}</text>
            <text class="report-time">{{ formatDateTime(item.reportTime) }}</text>
          </view>
          <view class="report-meta-row">
            <view :class="reportTypeClass(item.reportType)"><text class="tag-text">{{ reportTypeLabel(item.reportType) }}</text></view>
            <text class="report-meta">节点 {{ displayText(item.orderRef) }}</text>
            <text class="report-meta">{{ operationStatusLabel(item.operationStatus) }}</text>
            <text class="report-meta">{{ formatPercent(item.progress) }}</text>
          </view>
          <view v-if="hasText(item.remark)" class="remark-box"><text class="remark-text">{{ item.remark }}</text></view>
          <view v-if="item.images.length > 0" class="thumb-row">
            <image v-for="(imageItem, imageIndex) in item.images.slice(0, 3)" :key="imageItem.path" class="thumb-mini" :src="imageItem.url" mode="aspectFill" @click.stop="previewReportImages(item, imageIndex)" />
          </view>
        </view>
        <view class="load-status">
          <text v-if="loadingMore" class="load-status-text">加载中...</text>
          <text v-else-if="!hasMore" class="load-status-text">已加载全部 {{ totalCount }} 条</text>
          <text v-else class="load-status-text">上拉加载更多</text>
        </view>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from './constants/app'
import { workReportApi } from './api/work/workReport'
import { useToast } from './hooks/useToast'
import { authGuard } from './router/guard'
import {
  displayText,
  formatDateTime,
  formatPercent,
  hasText,
  normalizeReportRow,
  operationStatusLabel,
  reportKey,
  reportTypeClass,
  reportTypeLabel,
  saveSelectedReport
} from './shared'

const toast = useToast()
const PAGE_SIZE = 15
const reportRows = ref([])
const loadingReports = ref(false)
const loadingMore = ref(false)
const pageNum = ref(1)
const totalCount = ref(0)
const hasMore = ref(true)
const loaded = ref(false)

async function loadReports(reset = true) {
  if (loadingReports.value) return
  loadingReports.value = true
  try {
    const page = reset ? 1 : pageNum.value
    const res = await workReportApi.list(200, page, PAGE_SIZE)
    if (res.code === API_CODE_SUCCESS && res.data) {
      const payload = res.data
      const rows = (Array.isArray(payload.rows) ? payload.rows : []).map((item) => normalizeReportRow(item))
      totalCount.value = Number(payload.total ?? rows.length)
      if (reset) {
        reportRows.value = rows
        pageNum.value = 1
      } else {
        reportRows.value = reportRows.value.concat(rows)
      }
      hasMore.value = reportRows.value.length < totalCount.value
      return
    }
    if (reset) reportRows.value = []
    toast.showErrorToast(res.message || '加载工序报工记录失败')
  } catch (error) {
    if (reset) reportRows.value = []
    toast.showErrorToast(error.message || '加载工序报工记录失败')
  } finally {
    loadingReports.value = false
  }
}

async function loadMoreReports() {
  if (loadingMore.value || loadingReports.value || !hasMore.value) return
  loadingMore.value = true
  try {
    pageNum.value += 1
    await loadReports(false)
  } finally {
    loadingMore.value = false
  }
}

function refreshReports() {
  loadReports(true)
}

function openDetail(item) {
  saveSelectedReport(item)
  uni.navigateTo({ url: '/pages/work-report/detail' })
}

function previewReportImages(item, index) {
  const urls = item.images.map((imageItem) => imageItem.url)
  uni.previewImage({ current: urls[index], urls })
}

onLoad(async () => {
  const ok = await authGuard(['production:workReport:list', 'work:report:list'])
  if (!ok) return
  await loadReports(true)
  loaded.value = true
})

onShow(() => {
  if (loaded.value) loadReports(true)
})
</script>

<style scoped>
.page { min-height: 100vh; background: var(--app-bg); padding: 20rpx 0 40rpx; }
.page-head,.card { margin: 0 24rpx 20rpx; }
.page-head { padding: 12rpx 6rpx 4rpx; }
.page-title { display: block; font-size: 38rpx; font-weight: 700; color: var(--app-text); }
.page-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text-muted); }
.card { background: var(--app-surface); border-radius: 28rpx; border: 2rpx solid var(--app-border); box-shadow: var(--app-shadow); }
.section-card { padding: 28rpx 24rpx; }
.section-head,.report-head,.report-meta-row { display: flex; }
.section-head,.report-head { justify-content: space-between; align-items: center; }
.section-head { margin-bottom: 24rpx; gap: 16rpx; }
.section-title { display: block; font-size: 31rpx; font-weight: 700; color: var(--app-text); }
.section-tip { display: block; margin-top: 8rpx; font-size: 22rpx; color: var(--app-text-muted); }
.ghost-btn { min-height: 76rpx; padding: 0 22rpx; border-radius: 18rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; background: var(--app-surface-soft); color: var(--app-text-secondary); border: 2rpx solid var(--app-border); }
.empty-box { padding: 22rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); }
.empty-text,.report-time,.report-meta { color: var(--app-text-muted); }
.report-list { display: flex; flex-direction: column; gap: 12rpx; }
.load-status { padding: 20rpx 0 4rpx; text-align: center; }
.load-status-text { font-size: 22rpx; color: var(--app-text-muted); }
.report-card { background: var(--app-surface-soft); border: 2rpx solid var(--app-border); border-radius: 20rpx; padding: 20rpx; }
.report-main { flex: 1; min-width: 0; font-size: 26rpx; font-weight: 600; color: var(--app-text); }
.report-time { margin-left: 16rpx; font-size: 22rpx; }
.report-meta-row { flex-wrap: wrap; gap: 10rpx; margin-top: 14rpx; align-items: center; }
.report-meta { font-size: 22rpx; }
.tag { min-width: 92rpx; min-height: 46rpx; padding: 0 16rpx; border-radius: 999rpx; display: flex; align-items: center; justify-content: center; }
.tag-primary { background: var(--app-primary-soft); }
.tag-warning { background: var(--app-warning-soft); }
.tag-success { background: var(--app-success-soft); }
.tag-muted { background: var(--app-surface-soft); }
.tag-text { font-size: 22rpx; font-weight: 600; color: var(--app-text-secondary); }
.remark-box { margin-top: 16rpx; padding: 16rpx 18rpx; border-radius: 16rpx; background: #fff; }
.remark-text { font-size: 24rpx; line-height: 1.7; color: var(--app-text-secondary); }
.thumb-row { display: flex; gap: 12rpx; margin-top: 16rpx; }
.thumb-mini { width: 104rpx; height: 104rpx; border-radius: 14rpx; }


/* #ifdef APP-PLUS */
.section-head {
  gap: 0;
}

.section-head > * + * {
  margin-left: 16rpx;
}

.report-list {
  gap: 0;
}

.report-list > * + * {
  margin-top: 12rpx;
}

.report-meta-row {
  gap: 0;
}

.report-meta-row > * {
  margin-right: 10rpx;
}

.report-meta-row > * {
  margin-bottom: 10rpx;
}

.thumb-row {
  gap: 0;
}

.thumb-row > * + * {
  margin-left: 12rpx;
}
/* #endif */
</style>
