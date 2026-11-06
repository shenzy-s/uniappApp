<template>
  <view class="page">
    <view class="filter-bar">
      <view
        v-for="tab in tabs"
        :key="tab.value"
        :class="['filter-chip', activeType === tab.value ? 'filter-chip-active' : '']"
        @click="switchType(tab.value)"
      >
        <text class="filter-text">{{ tab.label }}</text>
      </view>
    </view>

    <view v-if="loading && !rows.length" class="state-card">
      <text class="state-text">加载中...</text>
    </view>
    <view v-else-if="!rows.length" class="state-card">
      <text class="state-text">暂无工艺调整记录</text>
    </view>

    <view v-for="item in rows" :key="item.id" class="record-card">
      <view class="record-head">
        <text :class="['badge', item.businessType === 'repair_modify' ? 'badge-repair' : 'badge-new']">
          {{ item.businessTypeLabel }}
        </text>
        <text class="record-time">{{ formatTime(item.adjustTime) }}</text>
      </view>

      <view class="record-line">
        <text class="who">{{ item.operator || '—' }}</text>
        <text class="plain"> 进行了 </text>
        <text class="mold">{{ item.moldNo }}</text>
        <text v-if="item.partNo" class="plain"> / </text>
        <text v-if="item.partNo" class="part">{{ item.partNo }}</text>
        <text class="plain"> 的工艺调整</text>
      </view>

      <view class="route-row">
        <text class="route-label">原工艺路线：</text>
        <text class="route-old">{{ item.oldRouteText || '—' }}</text>
      </view>
      <view class="route-row">
        <text class="route-label">现工艺路线：</text>
        <text class="route-new">{{ item.newRouteText || '—' }}</text>
      </view>
      <view v-if="item.orderNo" class="route-row">工单号：{{ item.orderNo }}</view>
      <view v-for="(change, index) in item.changes" :key="index" class="route-row">
        <text>{{ changeText(change) }}{{ change.reason ? ' · ' + change.reason : '' }}</text>
      </view>
      <view v-if="!item.changes?.length && item.reason" class="route-row">调整备注：{{ item.reason }}</view>
    </view>

    <view class="footer">
      <text v-if="loading">加载中...</text>
      <text v-else-if="rows.length && !hasMore">没有更多了</text>
      <text v-else-if="hasMore">上拉加载更多</text>
    </view>
  </view>
</template>

<script setup>
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { workReportApi } from '../api/work/workReport'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 10

const tabs = [
  { label: '全部', value: '' },
  { label: '新模', value: 'new_mold' },
  { label: '修模改模', value: 'repair_modify' },
]

const toast = useToast()
const activeType = ref('')
const rows = ref([])
const pageNum = ref(1)
const hasMore = ref(false)
const loading = ref(false)
const total = ref(0)

function formatTime(value) {
  const text = String(value || '')
  if (!text) return ''
  const date = text.slice(0, 10)
  const time = text.slice(11, 16)
  return time ? `${date} ${time}` : date
}

function changeText(change) {
  const position = change.targetIndex ? `第 ${change.targetIndex} 道` : ''
  switch (change.action) {
    case 'replace': return `将 ${change.oldProcess} 替换为 ${change.newProcess}`
    case 'insert': return `插入 ${change.newProcess}（${position}）`
    case 'delete': return `删除 ${change.oldProcess}`
    case 'move': return `将 ${change.oldProcess} 移至${position}`
    default: return '调整工序'
  }
}

async function loadPage(reset = false) {
  if (loading.value) return
  loading.value = true
  const nextPage = reset ? 1 : pageNum.value + 1
  const res = await workReportApi.fetchRouteAdjustmentHistory({
    businessType: activeType.value,
    pageNum: nextPage,
    pageSize: PAGE_SIZE,
  })
  loading.value = false
  if (res.code !== 200 || !res.data) {
    if (reset) rows.value = []
    toast.showErrorToast(res.message || '读取工艺调整历史失败')
    return
  }
  const incoming = res.data.rows || []
  rows.value = reset ? incoming : rows.value.concat(incoming)
  pageNum.value = res.data.pageNum || nextPage
  hasMore.value = Boolean(res.data.hasMore)
  total.value = res.data.total || 0
}

function switchType(value) {
  if (activeType.value === value) return
  activeType.value = value
  pageNum.value = 1
  hasMore.value = false
  loadPage(true)
}

onLoad(async () => {
  const ok = await authGuard()
  if (!ok) return
  loadPage(true)
})

onReachBottom(() => {
  if (hasMore.value && !loading.value) loadPage(false)
})

onPullDownRefresh(async () => {
  await loadPage(true)
  uni.stopPullDownRefresh()
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--app-bg);
  padding: 20rpx 24rpx 40rpx;
  box-sizing: border-box;
}
.filter-bar {
  display: flex;
  gap: 16rpx;
  padding: 8rpx 0 20rpx;
}
.filter-chip {
  min-height: 68rpx;
  padding: 0 30rpx;
  border-radius: 34rpx;
  background: var(--app-surface);
  border: 2rpx solid var(--app-border);
  display: flex;
  align-items: center;
  justify-content: center;
}
.filter-chip-active {
  background: var(--app-primary-soft);
  border-color: var(--app-primary);
}
.filter-text {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--app-text-secondary);
}
.filter-chip-active .filter-text {
  color: var(--app-primary);
}
.state-card {
  margin-top: 120rpx;
  padding: 40rpx;
  border-radius: 24rpx;
  background: var(--app-surface);
  border: 2rpx solid var(--app-border);
  display: flex;
  justify-content: center;
}
.state-text {
  font-size: 26rpx;
  color: var(--app-text-muted);
}
.record-card {
  margin-bottom: 20rpx;
  padding: 26rpx 24rpx;
  border-radius: 24rpx;
  background: var(--app-surface);
  border: 2rpx solid var(--app-border);
  box-shadow: var(--app-shadow);
}
.record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}
.badge {
  padding: 6rpx 18rpx;
  border-radius: 12rpx;
  font-size: 22rpx;
  font-weight: 600;
}
.badge-new {
  background: #eff6ff;
  color: #1d4ed8;
}
.badge-repair {
  background: #fff7ed;
  color: #c2410c;
}
.record-time {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.record-line {
  line-height: 1.7;
  font-size: 27rpx;
}
.who,
.mold,
.part {
  font-weight: 700;
  color: var(--app-text);
}
.plain {
  font-size: 27rpx;
  color: var(--app-text-secondary);
}
.route-row {
  margin-top: 12rpx;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
}
.route-label {
  font-size: 25rpx;
  color: var(--app-text-muted);
  flex-shrink: 0;
}
.route-old {
  font-size: 26rpx;
  color: #64748b;
  text-decoration: line-through;
  word-break: break-all;
}
.route-new {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--app-primary);
  word-break: break-all;
}
.footer {
  padding: 24rpx 0 10rpx;
  display: flex;
  justify-content: center;
}
.footer text {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
</style>
