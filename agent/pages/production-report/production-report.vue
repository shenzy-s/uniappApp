<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view>
        <view class="title">产量报表</view>
        <view class="sub">按产线、产品汇总实时产量与不良品</view>
      </view>
      <view class="head-actions">
        <view class="action" @tap="exportReport">{{ exporting ? '导出中' : '导出' }}</view>
        <view class="action" @tap="loadReport">刷新</view>
      </view>
    </view>

    <view class="section filters">
      <picker :range="scopeLabels" @change="onScopeChange">
        <view class="picker">范围：{{ scopeLabels[scopeIndex] }}<text>›</text></view>
      </picker>
      <picker :range="lineLabels" @change="onLineChange">
        <view class="picker">产线：{{ lineLabels[lineIndex] }}<text>›</text></view>
      </picker>
      <picker v-if="selectedScope === 'day'" mode="date" :value="workDate" @change="onDateChange">
        <view class="picker">日期：{{ workDate }}<text>›</text></view>
      </picker>
    </view>

    <view class="summary">
      <view class="summary-item">
        <view class="summary-value">{{ report.total_quantity || 0 }}</view>
        <view class="summary-label">总产量</view>
      </view>
      <view class="summary-item">
        <view class="summary-value defect">{{ report.total_open_defect_quantity || 0 }}</view>
        <view class="summary-label">待处理不良</view>
      </view>
      <view class="summary-item">
        <view class="summary-value money">{{ money(report.total_estimated_piece_amount) }}</view>
        <view class="summary-label">预估计件额</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">产线总产量</view>
      <view v-if="loading" class="empty">正在加载报表...</view>
      <view v-else-if="!(report.rows || []).length" class="empty">暂无产量数据</view>
      <view v-for="row in report.rows || []" :key="row.line_id" class="row">
        <view class="row-main">
          <view class="row-title">{{ row.line_code }} {{ row.line_name }}</view>
          <view class="row-meta">待处理不良 {{ row.open_defect_quantity || 0 }} · 当前 {{ row.active_product_code || '未开工' }}</view>
        </view>
        <view class="row-value">{{ row.quantity || 0 }} 件</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">产品明细</view>
      <view v-if="!(report.product_rows || []).length" class="empty">暂无产品产量明细</view>
      <view v-for="(row, index) in report.product_rows || []" :key="row.line_id + '-' + row.product_id + '-' + index" class="row">
        <view class="row-main">
          <view class="row-title">{{ row.product_name }}</view>
          <view class="row-meta">{{ row.line_code }} {{ row.line_name }} · {{ row.product_code || '未关联产品编码' }}</view>
        </view>
        <view class="row-value">{{ row.quantity || 0 }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  downloadBackendReport,
  getBackendBootstrap,
  getBackendProductionReport
} from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && (user.role === 'admin' || user.role === 'manager')))
const lines = ref([])
const scopeValues = ['latest_shift', 'day', 'all_time']
const scopeLabels = ['最近生产日', '指定日期', '全部时间']
const scopeIndex = ref(0)
const lineIndex = ref(0)
const workDate = ref(localDate())
const loading = ref(false)
const exporting = ref(false)
const report = ref({ rows: [], product_rows: [], total_quantity: 0, total_open_defect_quantity: 0, total_estimated_piece_amount: 0 })

const selectedScope = computed(() => scopeValues[scopeIndex.value])
const lineLabels = computed(() => ['全部产线'].concat(lines.value.map((item) => item.code + ' ' + item.name)))

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  try {
    const bootstrap = await getBackendBootstrap()
    lines.value = bootstrap.lines || []
  } catch (error) {
    uni.showToast({ title: error.message || '产线数据加载失败', icon: 'none' })
  }
  await loadReport()
})

function localDate() {
  const now = new Date()
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
}

function currentFilters() {
  const line = lines.value[lineIndex.value - 1]
  return {
    scope: selectedScope.value,
    lineId: line && line.id,
    workDate: selectedScope.value === 'day' ? workDate.value : null
  }
}

function onScopeChange(event) { scopeIndex.value = Number(event.detail.value); loadReport() }
function onLineChange(event) { lineIndex.value = Number(event.detail.value); loadReport() }
function onDateChange(event) { workDate.value = event.detail.value; loadReport() }
function money(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

async function loadReport() {
  if (!canAccess.value) return
  loading.value = true
  try {
    report.value = await getBackendProductionReport(currentFilters())
  } catch (error) {
    report.value = { rows: [], product_rows: [], total_quantity: 0, total_open_defect_quantity: 0, total_estimated_piece_amount: 0 }
    uni.showToast({ title: error.message || '产量报表加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function openExportFile(tempFilePath) {
  return new Promise((resolve, reject) => {
    uni.saveFile({
      tempFilePath,
      success: (saved) => uni.openDocument({ filePath: saved.savedFilePath || tempFilePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject }),
      fail: () => uni.openDocument({ filePath: tempFilePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
    })
  })
}

async function exportReport() {
  if (exporting.value) return
  exporting.value = true
  uni.showLoading({ title: '正在生成报表' })
  try {
    const filePath = await downloadBackendReport('production', currentFilters())
    await openExportFile(filePath)
  } catch (error) {
    uni.showToast({ title: error.message || '报表导出失败', icon: 'none' })
  } finally {
    exporting.value = false
    uni.hideLoading()
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { display: flex; align-items: flex-start; justify-content: space-between; margin: 4rpx 4rpx 20rpx; }
.head-actions { display: flex; gap: 8rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; }
.action { padding: 10rpx; color: #4d6bfe; font-size: 25rpx; }
.section, .summary { margin-bottom: 18rpx; border-radius: 12rpx; background: #fff; }
.section { padding: 24rpx; }
.filters { padding-bottom: 12rpx; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.picker { display: flex; align-items: center; justify-content: space-between; height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.picker text { color: #aab1ba; font-size: 34rpx; }
.summary { display: flex; padding: 20rpx 8rpx; }
.summary-item { flex: 1; min-width: 0; padding: 0 12rpx; text-align: center; border-right: 1rpx solid #f0f1f3; }
.summary-item:last-child { border-right: 0; }
.summary-value { overflow: hidden; color: #1f2329; font-size: 31rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.summary-label { margin-top: 8rpx; color: #8c959f; font-size: 20rpx; }
.defect { color: #d66a31; }
.money { color: #c94242; }
.row { display: flex; align-items: center; justify-content: space-between; padding: 18rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.row:last-child { border-bottom: 0; }
.row-main { min-width: 0; flex: 1; }
.row-title { overflow: hidden; color: #1f2329; font-size: 26rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.row-meta { margin-top: 6rpx; color: #8c959f; font-size: 21rpx; }
.row-value { margin-left: 18rpx; color: #1f2329; font-size: 28rpx; font-weight: 700; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
</style>
