<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view>
        <view class="title">工资报表</view>
        <view class="sub">汇总后端已结算的员工计件工资</view>
      </view>
      <view class="head-actions">
        <view class="refresh" @tap="exportReport">{{ exporting ? '导出中' : '导出' }}</view>
        <view class="refresh" @tap="loadReport">刷新</view>
      </view>
    </view>

    <view class="section filters">
      <picker :range="scopeLabels" @change="onScopeChange">
        <view class="picker">范围：{{ scopeLabels[scopeIndex] }}<text>›</text></view>
      </picker>
      <picker :range="lineLabels" @change="onLineChange">
        <view class="picker">产线：{{ lineLabels[lineIndex] }}<text>›</text></view>
      </picker>
      <picker v-if="selectedScope !== 'latest_shift'" mode="date" :value="workDate" @change="onDateChange">
        <view class="picker">日期：{{ workDate }}<text>›</text></view>
      </picker>
    </view>

    <view class="summary">
      <view class="summary-item">
        <view class="summary-value">{{ report.total_people_count || 0 }}</view>
        <view class="summary-label">计薪人员</view>
      </view>
      <view class="summary-item">
        <view class="summary-value">{{ report.total_output_quantity || 0 }}</view>
        <view class="summary-label">总产量</view>
      </view>
      <view class="summary-item amount">
        <view class="summary-value">{{ money(report.total_calculated_amount) }}</view>
        <view class="summary-label">工资合计（元）</view>
      </view>
    </view>

    <view class="section" v-if="selectedScope === 'day' && (report.line_summaries || []).length">
      <view class="section-title">产线工资汇总</view>
      <view v-for="line in report.line_summaries || []" :key="line.line_id" class="shift-row">
        <view>
          <view class="row-title">{{ line.line_name || line.line_code }}</view>
          <view class="row-meta">件数 {{ line.output_quantity || 0 }} · {{ line.allocation_count || 0 }} 人</view>
        </view>
        <view class="money">{{ money(line.total_piece_amount) }}</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">班次汇总</view>
      <view v-if="!(report.shifts || []).length" class="empty">暂无班次结算数据</view>
      <view v-for="shift in report.shifts || []" :key="shift.shift_id" class="shift-row">
        <view>
          <view class="row-title">{{ shift.shift_name }}</view>
          <view class="row-meta">产量 {{ shift.output_quantity || 0 }} · {{ shift.allocation_count || 0 }} 人</view>
        </view>
        <view class="money">{{ money(shift.total_piece_amount) }}</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">人员明细</view>
      <view v-if="loading" class="empty">正在加载报表...</view>
      <view v-else-if="!(report.rows || []).length" class="empty">暂无工资明细</view>
      <view v-for="row in report.rows || []" :key="row.shift_id + '-' + row.person_id + '-' + (row.line_id || '')" class="person-row">
        <view class="person-main">
          <view class="row-title">{{ row.person_name }}</view>
          <view class="row-meta">{{ row.line_name || row.line_code || '未分配产线' }} · {{ row.shift_name }}</view>
          <view class="row-meta">产量 {{ row.output_quantity || 0 }} · 系数 {{ row.coefficient }}</view>
        </view>
        <view class="money">{{ money(row.calculated_amount) }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { downloadBackendReport, getBackendBootstrap, getBackendPayrollReport } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && (user.role === 'admin' || user.role === 'manager')))
const lines = ref([])
const scopeValues = ['latest_shift', 'day', 'all_time']
const scopeLabels = ['最近班次', '指定日期', '全部时间']
const scopeIndex = ref(1)
const lineIndex = ref(0)
const workDate = ref(localDate())
const loading = ref(false)
const exporting = ref(false)
const report = ref({ rows: [], line_summaries: [], shifts: [], total_people_count: 0, total_output_quantity: 0, total_calculated_amount: 0 })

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

function onScopeChange(event) {
  scopeIndex.value = Number(event.detail.value)
  loadReport()
}

function onLineChange(event) {
  lineIndex.value = Number(event.detail.value)
  loadReport()
}

function onDateChange(event) {
  workDate.value = event.detail.value
  loadReport()
}

function money(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

async function loadReport() {
  if (!canAccess.value) return
  loading.value = true
  try {
    const line = lines.value[lineIndex.value - 1]
    report.value = await getBackendPayrollReport({
      scope: selectedScope.value,
      lineId: line && line.id,
      workDate: selectedScope.value === 'day' ? workDate.value : null
    })
  } catch (error) {
    report.value = { rows: [], line_summaries: [], shifts: [], total_people_count: 0, total_output_quantity: 0, total_calculated_amount: 0 }
    uni.showToast({ title: error.message || '工资报表加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function currentFilters() {
  const line = lines.value[lineIndex.value - 1]
  return {
    scope: selectedScope.value,
    lineId: line && line.id,
    workDate: selectedScope.value === 'day' ? workDate.value : null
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
    const filePath = await downloadBackendReport('payroll', currentFilters())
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
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; }
.head-actions { display: flex; gap: 8rpx; }
.refresh { padding: 10rpx; color: #4d6bfe; font-size: 25rpx; }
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
.amount .summary-value, .money { color: #c94242; }
.shift-row, .person-row { display: flex; align-items: center; justify-content: space-between; padding: 18rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.shift-row:last-child, .person-row:last-child { border-bottom: 0; }
.person-main { min-width: 0; flex: 1; }
.row-title { overflow: hidden; color: #1f2329; font-size: 26rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.row-meta { margin-top: 6rpx; color: #8c959f; font-size: 21rpx; }
.money { margin-left: 18rpx; font-size: 27rpx; font-weight: 700; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
</style>
