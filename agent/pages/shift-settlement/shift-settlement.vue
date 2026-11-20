<template>
  <view class="page" v-if="canAccess">
    <view class="manual-settlement-button" :class="{ disabled: !currentShift || settling }" @tap="settleCurrentShift">
      手动结算
    </view>
    <view class="section">
      <view class="report-head">
        <view class="section-title">{{ settlementTitle }}</view>
        <view class="report-head-actions">
          <picker mode="date" :value="queryDate" @change="onQueryDateChange"><view class="date-picker">{{ queryDate }}</view></picker>
          <view class="gear-button" @tap="openSettings" aria-label="每日班次设置">⚙</view>
        </view>
      </view>
      <view v-if="settlementPeriods.length" class="settlement-periods"><view v-for="period in settlementPeriods" :key="period.key">{{ period.label }}</view></view>
      <scroll-view v-if="settlementRows.length" class="report-table" scroll-x>
        <view class="report-row report-head-row"><text>产线</text><text>姓名</text><text>签到时间</text><text>签退时间</text><text>默认系数</text><text>出勤系数</text><text>完工数量</text><text>计件工资</text><text>结算时间</text><text>结算人</text></view>
        <view v-for="row in settlementRows" :key="row.shift_id + '-' + row.person_id + '-' + (row.line_id || '')" class="report-row">
          <text>{{ settlementLineLabel(row) }}</text><text>{{ settlementPersonLabel(row) }}</text><text>{{ formatDatetime(row.check_in_at) }}</text><text>{{ formatDatetime(row.check_out_at) }}</text><text>{{ formatDecimal(row.default_coefficient ?? 1) }}</text><text>{{ formatDecimal(row.coefficient) }}</text><text>{{ row.output_quantity ?? 0 }}</text><text>{{ formatMoney(row.calculated_amount) }} 元</text><text>{{ formatDatetime(row.finalizes_at) }}</text><text>{{ row.auto_settled ? '自动结算' : '手动结算' }}</text>
        </view>
      </scroll-view>
      <view v-else class="empty">{{ queryDate }} 暂无已结算班次</view>
      <view class="summary-line">
        <text>人员：{{ settlementReport.total_people_count || 0 }}</text>
        <text>总产量：{{ settlementReport.total_output_quantity || 0 }} 件</text>
        <text>计件总额：{{ formatMoney(settlementReport.total_calculated_amount) }} 元</text>
      </view>
      <view v-if="exceptionReports.length" class="exception-panel">
        <view class="exception-title">异常上报</view>
        <view v-for="item in exceptionReports" :key="item.id" class="exception-item">
          <view><text class="exception-label">单据号：</text>{{ item.document_no || '--' }}</view>
          <view><text class="exception-label">异常上报内容：</text>{{ item.remark || '未填写异常上报内容' }}</view>
          <view class="exception-meta">
            <text>录入人：{{ item.created_by_name || '系统' }}</text>
            <text>录入时间：{{ formatMinuteDatetime(item.reported_at || item.created_at) }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
  <view v-else class="empty-page">暂无权限</view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendShifts, closeBackendShift, getBackendPayrollReport, getBackendExceptionReports } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'manager', 'system_admin', 'planner'].includes(user.role)))
const shifts = ref([])
const settlementReport = ref({ rows: [], shifts: [], total_people_count: 0, total_output_quantity: 0, total_calculated_amount: '0' })
const queryDate = ref(formatDate(new Date()))
const loadingReport = ref(false)
const settling = ref(false)
const exceptionReports = ref([])
const settlementRows = computed(() => settlementReport.value.rows || [])
const currentShift = computed(() => shifts.value.find((shift) => shift.is_open && shift.status === 'active') || null)
const settlementTitle = computed(() => {
  const names = [...new Set((settlementReport.value.shifts || []).map((shift) => String(shift.shift_name || '').trim()).filter(Boolean))]
  return names.length ? `${names.join('、')}结算` : '班次结算'
})
const settlementPeriods = computed(() => {
  const seen = new Set()
  return (settlementReport.value.shifts || []).flatMap((shift) => {
    const key = `${shift.shift_id}-${shift.work_date || queryDate.value}`
    if (seen.has(key) || !shift.opened_at || !shift.finalizes_at) return []
    seen.add(key)
    const start = formatDatetime(shift.opened_at).slice(0, 16)
    const end = formatDatetime(shift.finalizes_at).slice(0, 16)
    const endLabel = start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end
    return [{ key, label: `班次结算时间：${start} - ${endLabel}` }]
  })
})

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadData()
})

async function loadData() {
  try {
    shifts.value = (await getBackendShifts()) || []
    await loadSettlementReport()
  } catch (error) {
    uni.showToast({ title: error.message || '班次数据加载失败', icon: 'none' })
  }
}

async function loadSettlementReport() {
  if (loadingReport.value) return
  loadingReport.value = true
  try {
    const [report, exceptions] = await Promise.all([getBackendPayrollReport({ scope: 'day', workDate: queryDate.value }), getBackendExceptionReports(queryDate.value, 'reported').catch(() => [])])
    settlementReport.value = report || { rows: [], shifts: [], total_people_count: 0, total_output_quantity: 0, total_calculated_amount: '0' }
    exceptionReports.value = Array.isArray(exceptions) ? exceptions : []
  } catch (error) {
    settlementReport.value = { rows: [], shifts: [], total_people_count: 0, total_output_quantity: 0, total_calculated_amount: '0' }
    exceptionReports.value = []
    uni.showToast({ title: error.message || '班次结算查询失败', icon: 'none' })
  } finally {
    loadingReport.value = false
  }
}

async function settleCurrentShift() {
  const shift = currentShift.value
  if (!shift || settling.value) {
    if (!shift) uni.showToast({ title: '暂无使用中的班次', icon: 'none' })
    return
  }
  settling.value = true
  try {
    const result = await closeBackendShift(shift.id)
    queryDate.value = result.work_date || queryDate.value
    uni.showToast({ title: `班次已结算，产量 ${result.total_output_quantity || 0} 件`, icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '班次结算失败', icon: 'none' })
  } finally {
    settling.value = false
  }
}

function openSettings() { uni.navigateTo({ url: '/agent/pages/shift-settings/shift-settings' }) }
function formatDate(value) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}` }
function onQueryDateChange(event) { queryDate.value = event.detail.value; loadSettlementReport() }
function formatDatetime(value) { if (!value) return '--'; return String(value).replace('T', ' ').replace(/([+-]\d{2}:\d{2}|Z)$/, '').slice(0, 19) }
function formatMinuteDatetime(value) { return formatDatetime(value).slice(0, 16) }
function settlementLineLabel(row) {
  const value = String(row && (row.line_code || row.line_name) || '').trim()
  const match = value.toUpperCase().match(/^(?:LINE-)?([ABC])$/) || value.toUpperCase().match(/^产线([ABC])$/) || value.toUpperCase().match(/^([ABC])产线$/)
  return match ? `${match[1]}产线` : (value || '--')
}
function settlementPersonLabel(row) { return String(row && row.account || '').trim() || String(row && row.person_name || '').trim() || '--' }
function formatMoney(value) { const number = Number(value || 0); return Number.isFinite(number) ? number.toFixed(2) : '0.00' }
function formatDecimal(value) { const number = Number(value || 0); return Number.isFinite(number) ? number.toFixed(1) : '0.0' }
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; }
.section { background: #fff; border-radius: 14rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; }
.manual-settlement-button { width: 100%; height: 76rpx; line-height: 76rpx; margin-bottom: 18rpx; border-radius: 12rpx; background: #1f2329; color: #fff; text-align: center; font-size: 28rpx; font-weight: 600; }
.manual-settlement-button.disabled { opacity: .5; pointer-events: none; }
.report-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.report-head-actions { display: flex; align-items: center; gap: 10rpx; flex-shrink: 0; }
.date-picker { padding: 10rpx 12rpx; border-radius: 8rpx; background: #f5f6f8; color: #4d6bfe; font-size: 21rpx; }
.gear-button { width: 58rpx; height: 58rpx; line-height: 58rpx; text-align: center; border-radius: 50%; background: #1f2329; color: #fff; font-size: 34rpx; }
.summary-line { display: flex; flex-wrap: wrap; gap: 26rpx; margin-top: 18rpx; padding-top: 16rpx; border-top: 1rpx solid #edf0f2; color: #56616f; font-size: 22rpx; }
.settlement-periods { margin-top: 16rpx; color: #56616f; font-size: 22rpx; line-height: 1.6; }
.report-table { width: 100%; margin-top: 18rpx; border: 1rpx solid #e5e7eb; border-radius: 8rpx; }
.report-row { display: grid; grid-template-columns: 92rpx 130rpx 172rpx 172rpx 100rpx 100rpx 110rpx 130rpx 172rpx 110rpx; min-width: 1388rpx; border-bottom: 1rpx solid #f0f1f3; }
.report-row:last-child { border-bottom: 0; }
.report-row text { min-width: 0; box-sizing: border-box; padding: 14rpx 8rpx; color: #4b535c; font-size: 21rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.report-head-row text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.empty, .empty-page { color: #9aa0a6; font-size: 25rpx; padding: 24rpx 0; text-align: center; }
.exception-panel { margin-top: 18rpx; padding: 18rpx; border-radius: 9rpx; background: #fff7e6; color: #7a4d13; }
.exception-title { margin-bottom: 10rpx; font-size: 25rpx; font-weight: 700; }
.exception-item { padding: 12rpx 0; border-top: 1rpx solid #f1dfc4; font-size: 22rpx; line-height: 1.5; overflow-wrap: anywhere; word-break: break-word; }
.exception-label { color: #56616f; font-weight: 600; }
.exception-meta { display: flex; flex-wrap: wrap; gap: 8rpx 28rpx; margin-top: 6rpx; color: #7b684d; }
</style>
