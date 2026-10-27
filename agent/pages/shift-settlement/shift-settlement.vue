<template>
  <view class="page" v-if="canAccess">
    <view v-if="showSettings" class="section settings-panel">
      <view class="section-title">每日班次设置</view>
      <view class="automation-row">
        <text>结算截止延长（分钟）</text>
        <input v-model="automationDelay" type="number" min="0" max="1440" />
        <view class="small-btn dark" :class="{ disabled: savingAutomation }" @tap="saveAutomationDelay">保存</view>
      </view>
      <view class="shift-row" v-for="shift in shifts" :key="shift.id">
        <view class="shift-summary">
          <view class="shift-name">{{ shift.name }}</view>
          <view class="shift-meta">每日 {{ shift.starts_at }} - {{ shift.ends_at }}</view>
          <view class="shift-meta">{{ shift.is_open ? '使用中' : '未使用' }} · {{ shift.status === 'active' ? '已启用' : '已停用' }}</view>
        </view>
        <view class="shift-actions">
          <view class="small-btn" @tap="editShift(shift)">编辑</view>
          <view class="small-btn dark" :class="{ disabled: shift.status !== 'active' }" @tap="settleShift(shift)">手动结算</view>
          <view
            class="small-btn"
            :class="{ dark: !shift.is_open, disabled: shift.status !== 'active' }"
            @tap="setShiftOpen(shift)"
          >{{ shift.is_open ? '停止使用' : '设为使用中' }}</view>
          <view class="small-btn" @tap="toggleShiftStatus(shift)">{{ shift.status === 'active' ? '停用' : '启用' }}</view>
        </view>
      </view>
      <view v-if="!shifts.length" class="empty">暂无班次</view>
      <view class="new-shift">
        <button class="primary" @tap="createShift">新增班次</button>
      </view>
    </view>

    <view class="section">
      <view class="report-head">
        <view class="section-title">班次结算报表</view>
        <view class="report-head-actions">
          <picker mode="date" :value="queryDate" @change="onQueryDateChange">
            <view class="date-picker">{{ queryDate }}</view>
          </picker>
          <view class="gear-button" @tap="toggleSettings" aria-label="每日班次设置">⚙</view>
        </view>
      </view>
      <view class="report-filters">
        <view class="small-btn" @tap="setQueryDate(-1)">昨天</view>
        <view class="small-btn" @tap="setQueryDate(0)">今天</view>
        <view class="small-btn dark" :class="{ disabled: loadingReport }" @tap="loadSettlementReport">查询</view>
      </view>

      <view class="summary-grid">
        <view><text>结算班次</text><strong>{{ settlementReport.total_shift_count || 0 }}</strong></view>
        <view><text>人员记录</text><strong>{{ settlementReport.total_people_count || 0 }}</strong></view>
        <view><text>总产量</text><strong>{{ settlementReport.total_output_quantity || 0 }} 件</strong></view>
        <view><text>计件总额</text><strong>{{ formatMoney(settlementReport.total_calculated_amount) }} 元</strong></view>
      </view>

      <view v-if="settlementPeriods.length" class="settlement-periods">
        <view v-for="period in settlementPeriods" :key="period.key">{{ period.label }}</view>
      </view>

      <scroll-view v-if="settlementRows.length" class="report-table" scroll-x>
        <view class="report-row report-head-row">
          <text>产线</text><text>姓名</text><text>角色</text><text>签到时间</text><text>签退时间</text><text>默认系数</text><text>出勤系数</text><text>完工数量</text><text>计件工资</text><text>结算时间</text><text>结算人</text>
        </view>
        <view v-for="row in settlementRows" :key="row.shift_id + '-' + row.person_id + '-' + (row.line_id || '')" class="report-row">
          <text>{{ settlementLineLabel(row) }}</text>
          <text>{{ settlementPersonLabel(row) }}</text>
          <text>{{ settlementRoleLabel(row.role) }}</text>
          <text>{{ formatDatetime(row.check_in_at) }}</text>
          <text>{{ formatDatetime(row.check_out_at) }}</text>
          <text>{{ formatDecimal(row.default_coefficient ?? 1) }}</text>
          <text>{{ formatDecimal(row.coefficient) }}</text>
          <text>{{ row.output_quantity ?? 0 }}</text>
          <text>{{ formatMoney(row.calculated_amount) }} 元</text>
          <text>{{ formatDatetime(row.finalizes_at) }}</text>
          <text>{{ row.auto_settled ? '自动结算' : '手动结算' }}</text>
        </view>
      </scroll-view>
      <view v-else class="empty">{{ queryDate }} 暂无已结算班次</view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getBackendShifts,
  createBackendShift,
  updateBackendShift,
  closeBackendShift,
  getBackendPayrollReport,
  getBackendShiftAutomation,
  updateBackendShiftAutomation
} from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'manager', 'system_admin', 'planner'].includes(user.role)))
const shifts = ref([])
const settlementReport = ref({ rows: [], total_shift_count: 0, total_people_count: 0, total_output_quantity: 0, total_calculated_amount: '0' })
const queryDate = ref(formatDate(new Date()))
const showSettings = ref(false)
const loadingReport = ref(false)
const automationDelay = ref('120')
const savingAutomation = ref(false)
const settlementRows = computed(() => settlementReport.value.rows || [])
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
    const [shiftRows, automation] = await Promise.all([getBackendShifts(), getBackendShiftAutomation()])
    shifts.value = shiftRows || []
    automationDelay.value = String(automation.auto_settlement_delay_minutes ?? 120)
    await loadSettlementReport()
  } catch (error) {
    uni.showToast({ title: error.message || '班次数据加载失败', icon: 'none' })
  }
}

async function loadSettlementReport() {
  if (loadingReport.value) return
  loadingReport.value = true
  try {
    settlementReport.value = await getBackendPayrollReport({ scope: 'day', workDate: queryDate.value })
      || { rows: [], total_shift_count: 0, total_people_count: 0, total_output_quantity: 0, total_calculated_amount: '0' }
  } catch (error) {
    settlementReport.value = { rows: [], total_shift_count: 0, total_people_count: 0, total_output_quantity: 0, total_calculated_amount: '0' }
    uni.showToast({ title: error.message || '班次结算查询失败', icon: 'none' })
  } finally {
    loadingReport.value = false
  }
}

async function settleShift(shift) {
  if (shift.status !== 'active') return
  try {
    const result = await closeBackendShift(shift.id)
    queryDate.value = result.work_date || queryDate.value
    uni.showToast({ title: `班次已结算，产量 ${result.total_output_quantity || 0} 件`, icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '班次结算失败', icon: 'none' })
  }
}

function toggleSettings() { showSettings.value = !showSettings.value }

async function saveAutomationDelay() {
  const minutes = Number(automationDelay.value)
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
    return uni.showToast({ title: '结算截止延长需为 0-1440 分钟', icon: 'none' })
  }
  savingAutomation.value = true
  try {
    const result = await updateBackendShiftAutomation({ auto_settlement_delay_minutes: minutes })
    automationDelay.value = String(result.auto_settlement_delay_minutes)
    uni.showToast({ title: '结算截止时间已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '结算截止时间保存失败', icon: 'none' })
  } finally {
    savingAutomation.value = false
  }
}

function formatDate(value) {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function onQueryDateChange(event) {
  queryDate.value = event.detail.value
  loadSettlementReport()
}

function setQueryDate(daysAgo) {
  const value = new Date()
  value.setDate(value.getDate() + daysAgo)
  queryDate.value = formatDate(value)
  loadSettlementReport()
}

function formatDatetime(value) {
  if (!value) return '--'
  // API timestamps are ISO values with an explicit offset. Keep the
  // timestamp's own timezone instead of letting the device timezone move it
  // to another work date.
  const text = String(value)
  return text.replace('T', ' ').replace(/([+-]\d{2}:\d{2}|Z)$/, '').slice(0, 19)
}

function settlementLineLabel(row) {
  const value = String(row && (row.line_code || row.line_name) || '').trim()
  const match = value.toUpperCase().match(/^(?:LINE-)?([ABC])$/)
    || value.toUpperCase().match(/^产线([ABC])$/)
    || value.toUpperCase().match(/^([ABC])产线$/)
  return match ? `${match[1]}产线` : (value || '--')
}

function settlementPersonLabel(row) {
  const account = String(row && row.account || '').trim()
  const name = String(row && row.person_name || '').trim()
  return account || name || '--'
}

function settlementRoleLabel(role) {
  return { employee: '员工', manager: '管理员', planner: '计划调度员', system_admin: '系统管理员' }[role] || role || '--'
}

function formatMoney(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

function formatDecimal(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(1) : '0.0'
}

function createShift() {
  uni.showModal({
    title: '新增班次',
    editable: true,
    placeholderText: '班次名称|开始时间|结束时间',
    success: async (result) => {
      if (!result.confirm || !result.content) return
      const values = result.content.split('|').map((item) => item.trim())
      if (values.length !== 3 || !values[0] || !values[1] || !values[2] || values[1] === values[2]) return uni.showToast({ title: '格式应为 名称|开始时间|结束时间', icon: 'none' })
      try {
        await createBackendShift({ name: values[0], starts_at: values[1], ends_at: values[2], status: 'active', is_open: !shifts.value.some((item) => item.is_open) })
        await loadData()
        uni.showToast({ title: '班次已新增', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: error.message || '新增班次失败', icon: 'none' })
      }
    }
  })
}

function editShift(shift) {
  uni.showModal({
    title: '编辑班次',
    editable: true,
    placeholderText: '班次名称|开始时间|结束时间',
    content: `${shift.name}|${shift.starts_at}|${shift.ends_at}`,
    success: async (result) => {
      if (!result.confirm || !result.content) return
      const values = result.content.split('|').map((item) => item.trim())
      if (values.length !== 3 || !values[0] || !values[1] || !values[2] || values[1] === values[2]) return uni.showToast({ title: '格式应为 名称|开始时间|结束时间', icon: 'none' })
      try {
        await updateBackendShift(shift.id, { name: values[0], starts_at: values[1], ends_at: values[2] })
        await loadData()
      } catch (error) {
        uni.showToast({ title: error.message || '编辑失败', icon: 'none' })
      }
    }
  })
}

async function setShiftOpen(shift) {
  if (shift.status !== 'active') return uni.showToast({ title: '停用班次不能设为使用中', icon: 'none' })
  try {
    await updateBackendShift(shift.id, { is_open: !shift.is_open })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '使用状态更新失败', icon: 'none' })
  }
}

async function toggleShiftStatus(shift) {
  try {
    await updateBackendShift(shift.id, { status: shift.status === 'active' ? 'disabled' : 'active' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '状态更新失败', icon: 'none' })
  }
}
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.gear-button { width: 58rpx; height: 58rpx; line-height: 58rpx; text-align: center; border-radius: 50%; background: #1f2329; color: #fff; font-size: 34rpx; }
.section { background: #fff; border-radius: 14rpx; padding: 24rpx; margin-bottom: 18rpx; }
.settings-panel { margin-bottom: 18rpx; }
.automation-row { display: flex; align-items: center; gap: 10rpx; margin: 18rpx 0; padding: 14rpx 0; border-bottom: 1rpx solid #edf0f2; color: #4e5969; font-size: 21rpx; }
.automation-row input { width: 100rpx; height: 54rpx; padding: 0 10rpx; box-sizing: border-box; border-radius: 8rpx; background: #f4f6f8; color: #1f2329; text-align: center; }
.cancel-settlement { color: #c24136; background: #fff1ef; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; }
.report-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.report-head-actions { display: flex; align-items: center; gap: 10rpx; flex-shrink: 0; }
.range-note { margin-top: 8rpx; color: #8c959f; font-size: 21rpx; }
.date-picker { padding: 10rpx 12rpx; border-radius: 8rpx; background: #f5f6f8; color: #4d6bfe; font-size: 21rpx; }
.report-filters { display: flex; justify-content: flex-end; gap: 10rpx; margin-top: 18rpx; }
.small-btn { min-width: 76rpx; height: 52rpx; line-height: 52rpx; padding: 0 10rpx; text-align: center; border-radius: 8rpx; background: #edf1ff; color: #4d6bfe; font-size: 21rpx; box-sizing: border-box; }
.small-btn.dark { background: #1f2329; color: #fff; }
.small-btn.disabled { opacity: .5; pointer-events: none; }
.summary-grid { display: flex; gap: 10rpx; margin-top: 20rpx; }
.summary-grid view { flex: 1; min-width: 0; padding: 16rpx 12rpx; border-radius: 8rpx; background: #f7f8fa; }
.summary-grid text, .summary-grid strong { display: block; }
.summary-grid text { color: #8c959f; font-size: 21rpx; }
.summary-grid strong { margin-top: 8rpx; color: #1f2329; font-size: 25rpx; white-space: nowrap; }
.settlement-periods { margin-top: 16rpx; color: #56616f; font-size: 22rpx; line-height: 1.6; }
.report-table { width: 100%; margin-top: 18rpx; border: 1rpx solid #e5e7eb; border-radius: 8rpx; }
.report-row { display: grid; grid-template-columns: 110rpx 220rpx 110rpx 190rpx 190rpx 110rpx 110rpx 120rpx 140rpx 190rpx 140rpx; min-width: 1770rpx; border-bottom: 1rpx solid #f0f1f3; }
.report-row:last-child { border-bottom: 0; }
.report-row text { min-width: 0; box-sizing: border-box; padding: 14rpx 10rpx; color: #4b535c; font-size: 21rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; line-height: 1.35; }
.report-head-row text { color: #1f2329; background: #f7f8fa; font-weight: 600; }
.empty { color: #9aa0a6; font-size: 25rpx; padding: 24rpx 0; text-align: center; }
.shift-row { display: flex; justify-content: space-between; align-items: center; padding: 18rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.shift-row:last-of-type { border-bottom: 0; }
.shift-summary { min-width: 0; flex: 1; }
.shift-name { color: #1f2329; font-size: 28rpx; font-weight: 600; }
.shift-meta { color: #8c959f; font-size: 22rpx; margin-top: 7rpx; white-space: normal; overflow: visible; overflow-wrap: anywhere; word-break: break-word; }
.shift-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8rpx; margin-left: 12rpx; max-width: 300rpx; }
.new-shift { margin-top: 20rpx; padding-top: 16rpx; border-top: 1rpx solid #f0f1f3; }
.primary { width: 100%; height: 70rpx; line-height: 70rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 26rpx; margin-top: 14rpx; }
.primary::after { border: 0; }
</style>

<style>
/* 班次结算页不显示标题下的辅助说明。 */
.head .sub,
.range-note { display: none; }
</style>

