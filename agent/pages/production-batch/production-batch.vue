<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view>
          <view class="title">排产计划管理</view>
          <view class="sub">按产线、计划日期和班次编排排产计划，发布后写入数据库</view>
      </view>
      <view class="head-actions">
        <view class="gear" title="紧急插单" @tap="openEmergency">⚙</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">排产计划</view>
      <picker :range="lineLabels" @change="onPlanLineChange">
        <view class="picker">产线：{{ lineLabels[planLineIndex] || '请选择' }}<text>›</text></view>
      </picker>
      <picker :range="shiftLabels" @change="onPlanShiftChange">
        <view class="picker">班次：{{ shiftLabels[planShiftIndex] || '请选择' }}<text>›</text></view>
      </picker>
      <picker mode="date" :value="planDate" @change="onPlanDateChange">
        <view class="picker">日期：{{ planDate }}<text>›</text></view>
      </picker>
      <view class="draft-add">
        <picker class="draft-product" :range="productLabels" @change="onDraftProductChange">
          <view class="picker compact">{{ productLabels[draftProductIndex] || '选择产品' }}<text>›</text></view>
        </picker>
        <input class="quantity" v-model="draftQuantity" type="number" placeholder="数量" />
      </view>
      <view class="unit-price">单价：{{ draftProductUnitPrice }}</view>
      <button class="secondary" @tap="addDraft">加入本批次</button>

      <view v-if="drafts.length" class="draft-list">
        <view class="draft-row" v-for="item in drafts" :key="item.productId">
          <view>
            <view class="row-title">{{ productLabel(item.productId) }}</view>
            <view class="row-meta">计划数量 {{ item.quantity }}</view>
          </view>
          <view class="remove" @tap="removeDraft(item.productId)">移除</view>
        </view>
      </view>
      <view v-else class="empty">暂无待排产品</view>
      <view class="summary">产品数：{{ drafts.length }}　合计数量：{{ draftTotalQuantity }}　计件工资合计：{{ draftTotalAmount }}</view>
      <view class="form-actions">
        <button class="secondary half-button" @tap="saveDraft">保存</button>
        <button class="primary half-button" :disabled="publishing || !drafts.length" @tap="publishBatch">{{ publishing ? '正在发布' : '发布' }}</button>
      </view>
    </view>

    <view class="section">
      <view class="section-title">当前批次计划</view>
      <view class="batch-info" v-if="selectedPlanLine && selectedPlanShift">
        <text>产线：{{ lineDisplayName(selectedPlanLine) }}</text>
        <text>班次：{{ selectedPlanShift.name }}</text>
        <text>日期：{{ planDate }}</text>
      </view>
      <view v-if="!currentBatchPlans.length && !drafts.length" class="empty">该产线、日期和班次暂无已发布计划</view>
      <view v-for="plan in currentBatchPlans" :key="plan.id" class="plan-row">
        <view>
          <view class="row-title">产品编号：{{ productCode(plan.product_id) }}</view>
          <view class="row-meta">产品名称：{{ productName(plan.product_id) }}</view>
          <view class="row-meta">单价 {{ formatMoney(productUnitPrice(plan.product_id)) }} · 计划数量 {{ plan.planned_quantity || 0 }} · <text :class="['status', 'status-' + planExecutionStatus(plan)]">{{ statusLabel(plan) }}</text></view>
        </view>
        <view class="plan-end">
          <view class="progress">已完成 {{ plan.completed_quantity || 0 }}/{{ plan.planned_quantity }}</view>
          <view v-if="plan.status === 'issued'" class="stop-plan" @tap="stopPlan(plan)">停止</view>
          <view v-if="plan.status === 'stopped'" class="stop-plan" @tap="resumePlan(plan)">恢复</view>
        </view>
      </view>
      <view v-if="drafts.length" class="batch-drafts">
        <view class="row-meta">本批次待发布</view>
        <view v-for="item in drafts" :key="'draft-' + item.productId" class="plan-row">
          <view>
            <view class="row-title">产品编号：{{ productCode(item.productId) }}</view>
            <view class="row-meta">产品名称：{{ productName(item.productId) }}</view>
            <view class="row-meta">单价 {{ formatMoney(productUnitPrice(item.productId)) }} · 计划数量 {{ item.quantity }} · <text class="status status-pending">待发布</text></view>
          </view>
        </view>
      </view>
      <view v-if="nextPendingPlan" class="next-plan">下一项待生产：{{ productLabel(nextPendingPlan.product_id) }}，计划 {{ nextPendingPlan.planned_quantity || 0 }} 件</view>
    </view>

    <view v-if="emergencyVisible" class="modal-mask" @tap="closeEmergency">
      <view class="emergency-modal" @tap.stop>
        <view class="modal-head">
          <view class="section-title">紧急插单</view>
          <view class="modal-close" @tap="closeEmergency">关闭</view>
        </view>
        <view class="section-sub">紧急计划将排在当前未完成计划前列</view>
      <picker :range="lineLabels" @change="onEmergencyLineChange">
        <view class="picker">产线：{{ lineLabels[emergencyLineIndex] || '请选择' }}<text>›</text></view>
      </picker>
      <picker :range="productLabels" @change="onEmergencyProductChange">
        <view class="picker">产品：{{ productLabels[emergencyProductIndex] || '请选择' }}<text>›</text></view>
      </picker>
      <input class="input" v-model="emergencyQuantity" type="number" placeholder="紧急数量" />
      <button class="danger" :disabled="insertingEmergency" @tap="confirmEmergency">{{ insertingEmergency ? '正在插入' : '确认紧急插单' }}</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { connectBackendProductionPlans, createBackendPlan, createBackendPlanBatch, getBackendBootstrap, getBackendPlans, resumeBackendPlan, stopBackendPlan } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && (user.role === 'admin' || user.role === 'manager')))
const lines = ref([])
const shifts = ref([])
const products = ref([])
const plans = ref([])
const planLineIndex = ref(0)
const planShiftIndex = ref(0)
const draftProductIndex = ref(0)
const emergencyLineIndex = ref(0)
const emergencyProductIndex = ref(0)
const planDate = ref(localDate())
const draftQuantity = ref('')
const emergencyQuantity = ref('')
const emergencyVisible = ref(false)
const drafts = ref([])
const publishing = ref(false)
const insertingEmergency = ref(false)
let closeProductionPlanSocket = null

const lineLabels = computed(() => lines.value.map((item) => lineDisplayName(item)))
const shiftLabels = computed(() => shifts.value.map((item) => item.name))
const productLabels = computed(() => products.value.map((item) => item.code + ' ' + item.name))
const selectedPlanLine = computed(() => lines.value[planLineIndex.value] || null)
const selectedPlanShift = computed(() => shifts.value[planShiftIndex.value] || null)
const selectedEmergencyLine = computed(() => lines.value[emergencyLineIndex.value] || null)
const selectedEmergencyProduct = computed(() => products.value[emergencyProductIndex.value] || null)
const currentBatchPlans = computed(() => latestBatchPlans(selectedPlanLine.value, planDate.value, selectedPlanShift.value && selectedPlanShift.value.id))
const nextPendingPlan = computed(() => currentBatchPlans.value.find((plan) => (
  String(plan.status || '').toLowerCase() === 'issued' && !planCompleted(plan)
)) || null)
const selectedDraftProduct = computed(() => products.value[draftProductIndex.value] || null)
const draftProductUnitPrice = computed(() => formatMoney(selectedDraftProduct.value && (selectedDraftProduct.value.labor_piece_rate || selectedDraftProduct.value.piece_price)))
const draftTotalQuantity = computed(() => drafts.value.reduce((total, item) => total + Number(item.quantity || 0), 0))
const draftTotalAmount = computed(() => formatMoney(drafts.value.reduce((total, item) => total + Number(item.quantity || 0) * productUnitPrice(item.productId), 0)))
const selectedBatchLabel = computed(() => {
  const line = selectedPlanLine.value
  const shift = selectedPlanShift.value
  return line && shift ? lineDisplayName(line) + ' · ' + planDate.value + ' · ' + shift.name : '请选择产线和班次'
})

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadData()
  connectProductionPlanUpdates()
})

onHide(disconnectProductionPlanUpdates)
onUnload(disconnectProductionPlanUpdates)

function localDate() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return now.getFullYear() + '-' + month + '-' + day
}

function batchLineCode(line) {
  const raw = String((line && line.code) || '').toUpperCase().trim()
  if (raw === 'L1') return 'A'
  if (raw === 'L2') return 'B'
  if (raw === 'L3') return 'C'
  const matched = raw.match(/(?:LINE[-_])?([ABC])$/)
  if (matched) return matched[1]
  return raw || 'LINE' + ((line && line.id) || '')
}

function lineDisplayName(line) {
  const code = String((line && line.code) || '').toUpperCase().trim()
  const match = code.match(/(?:LINE[-_])?([ABC])$/)
  if (match) return `${match[1]}产线`
  return String((line && line.name) || '').trim() || code || '未命名产线'
}

function batchPrefix(line, date) {
  return 'SIMPLAN|' + batchLineCode(line) + '|' + date + '|'
}

function batchPrefixes(line, date) {
  const code = batchLineCode(line)
  const prefixes = [batchPrefix(line, date)]
  if (/^[ABC]$/.test(code)) prefixes.push('SIMPLAN|LINE-' + code + '|' + date + '|')
  return prefixes
}

function planMatchesBatch(plan, line, date) {
  const externalId = String((plan && plan.external_id) || '')
  if (batchPrefixes(line, date).some((prefix) => externalId.startsWith(prefix))) return true
  const planNoPrefix = 'SIMPLAN-' + batchLineCode(line) + '-' + String(date || '').replace(/-/g, '') + '-'
  return String((plan && plan.plan_no) || '').startsWith(planNoPrefix)
}

function sortPlans(rows) {
  return rows.slice().sort((left, right) => {
    const leftPlanNo = String(left.plan_no || '')
    const rightPlanNo = String(right.plan_no || '')
    const leftEmergency = leftPlanNo.includes('-E') || /^E\d+-/.test(leftPlanNo)
    const rightEmergency = rightPlanNo.includes('-E') || /^E\d+-/.test(rightPlanNo)
    if (leftEmergency !== rightEmergency) return leftEmergency ? -1 : 1
    const planOrder = String(left.plan_no || '').localeCompare(String(right.plan_no || ''))
    return planOrder || Number(left.id || 0) - Number(right.id || 0)
  })
}

function productUnitPrice(productId) {
  const product = products.value.find((item) => Number(item.id) === Number(productId))
  return product ? Number(product.labor_piece_rate || product.piece_price || 0) : 0
}

function formatMoney(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(4) : '0.0000'
}

function planCompleted(plan) {
  return String(plan.status || '').toLowerCase() === 'completed'
    || (Number(plan.planned_quantity || 0) > 0 && Number(plan.completed_quantity || 0) >= Number(plan.planned_quantity || 0))
}

function latestBatchPlans(line, date, shiftId) {
  if (!line || !shiftId) return []
  return sortPlans(plans.value.filter((plan) => {
    return Number(plan.shift_id) === Number(shiftId)
      && String(plan.due_date || '').slice(0, 10) === date
      && String(plan.status || '').toLowerCase() !== 'completed'
      && planMatchesBatch(plan, line, date)
  }))
}

async function loadData() {
  try {
    const [bootstrap, planList] = await Promise.all([getBackendBootstrap(), getBackendPlans()])
    lines.value = (bootstrap.lines || []).filter((item) => item.status !== 'inactive')
    shifts.value = bootstrap.shifts || []
    products.value = (bootstrap.products || []).filter((item) => item.status !== 'inactive')
    plans.value = planList || []
    normalizeIndexes()
  } catch (error) {
    uni.showToast({ title: error.message || '排产数据加载失败', icon: 'none' })
  }
}

async function refreshPlans() {
  try {
    plans.value = await getBackendPlans()
  } catch (error) {
    console.warn('[production-plans] refresh failed', error)
  }
}

function connectProductionPlanUpdates() {
  if (closeProductionPlanSocket) return
  closeProductionPlanSocket = connectBackendProductionPlans(() => {
    void refreshPlans()
  })
}

function disconnectProductionPlanUpdates() {
  if (!closeProductionPlanSocket) return
  closeProductionPlanSocket()
  closeProductionPlanSocket = null
}

function normalizeIndexes() {
  const lastLine = Math.max(lines.value.length - 1, 0)
  const lastShift = Math.max(shifts.value.length - 1, 0)
  const lastProduct = Math.max(products.value.length - 1, 0)
  planLineIndex.value = Math.min(planLineIndex.value, lastLine)
  emergencyLineIndex.value = Math.min(emergencyLineIndex.value, lastLine)
  planShiftIndex.value = Math.min(planShiftIndex.value, lastShift)
  draftProductIndex.value = Math.min(draftProductIndex.value, lastProduct)
  emergencyProductIndex.value = Math.min(emergencyProductIndex.value, lastProduct)
}

function onPlanLineChange(event) { planLineIndex.value = Number(event.detail.value) }
function onPlanShiftChange(event) { planShiftIndex.value = Number(event.detail.value) }
function onPlanDateChange(event) { planDate.value = event.detail.value }
function onDraftProductChange(event) { draftProductIndex.value = Number(event.detail.value) }
function onEmergencyLineChange(event) { emergencyLineIndex.value = Number(event.detail.value) }
function onEmergencyProductChange(event) { emergencyProductIndex.value = Number(event.detail.value) }

function productLabel(productId) {
  const product = products.value.find((item) => Number(item.id) === Number(productId))
  return product ? product.code + ' ' + product.name : '未知产品'
}

function productCode(productId) {
  const product = products.value.find((item) => Number(item.id) === Number(productId))
  return product ? product.code : '未知产品'
}

function productName(productId) {
  const product = products.value.find((item) => Number(item.id) === Number(productId))
  return product ? product.name : '--'
}

function validPositiveInteger(value) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : null
}

function addDraft() {
  const product = products.value[draftProductIndex.value]
  const quantity = validPositiveInteger(draftQuantity.value)
  if (!product || !quantity) return uni.showToast({ title: '请选择产品并填写正整数数量', icon: 'none' })
  const existing = drafts.value.find((item) => Number(item.productId) === Number(product.id))
  if (existing) existing.quantity += quantity
  else drafts.value.push({ productId: product.id, quantity })
  draftQuantity.value = ''
}

function removeDraft(productId) {
  drafts.value = drafts.value.filter((item) => Number(item.productId) !== Number(productId))
}

function saveDraft() {
  uni.showToast({ title: '草稿已保存在当前页面', icon: 'none' })
}

function openEmergency() {
  emergencyVisible.value = true
  void loadData()
}

function closeEmergency() {
  emergencyVisible.value = false
}

async function publishBatch() {
  const line = selectedPlanLine.value
  const shift = selectedPlanShift.value
  if (!line || !shift || !drafts.value.length) return uni.showToast({ title: '请选择产线、班次并添加产品', icon: 'none' })
  if (planDate.value < localDate()) return uni.showToast({ title: '不能发布过去日期的计划', icon: 'none' })
  const stamp = String(Date.now()).slice(-8)
  const lineCode = batchLineCode(line)
  const externalId = batchPrefix(line, planDate.value) + stamp + '|SHIFT' + shift.id
  const dateNoDash = planDate.value.replace(/-/g, '')
  const payload = drafts.value.map((item, index) => ({
    plan_no: 'SIMPLAN-' + lineCode + '-' + dateNoDash + '-' + stamp + '-' + String(index + 1).padStart(2, '0'),
    product_id: item.productId,
    shift_id: shift.id,
    planned_quantity: item.quantity,
    due_date: planDate.value,
    external_id: externalId
  }))
  publishing.value = true
  try {
    await createBackendPlanBatch(payload)
    drafts.value = []
    uni.showToast({ title: '批量计划已发布', icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '批量排产失败', icon: 'none' })
  } finally {
    publishing.value = false
  }
}

function emergencyBatch(line) {
  const groups = {}
  plans.value.filter((plan) => {
    return plan.due_date === localDate() && planMatchesBatch(plan, line, localDate())
  }).forEach((plan) => {
    const key = String(plan.external_id)
    if (!groups[key]) groups[key] = []
    groups[key].push(plan)
  })
  const latestKey = Object.keys(groups).sort().pop()
  return latestKey ? sortPlans(groups[latestKey]) : []
}

function confirmEmergency() {
  const line = selectedEmergencyLine.value
  const product = selectedEmergencyProduct.value
  const quantity = validPositiveInteger(emergencyQuantity.value)
  const batch = emergencyBatch(line)
  if (!line || !product || !quantity) return uni.showToast({ title: '请选择产线、产品并填写正整数数量', icon: 'none' })
  const currentIndex = batch.findIndex((plan) => plan.status === 'issued' && !planCompleted(plan))
  if (!batch.length || currentIndex < 0) return uni.showToast({ title: '该产线今天没有可插入的未完成批次', icon: 'none' })
  const current = batch[currentIndex]
  uni.showModal({
    title: '确认紧急插单',
    content: '将紧急计划排在当前计划「' + current.plan_no + '」前列，数量 ' + quantity + '。',
    success: async (result) => {
      if (!result.confirm) return
      await insertEmergency(batch, current, product, quantity)
    }
  })
}

function planExecutionStatus(plan) {
  const executionStatus = String((plan && plan.execution_status) || '').toLowerCase()
  if (executionStatus) return executionStatus
  const status = String((plan && plan.status) || '').toLowerCase()
  if (status === 'completed') return 'completed'
  if (status === 'stopped') return 'stopped'
  return 'pending'
}

function statusLabel(plan) {
  return {
    pending: '待排产',
    in_progress: '排产中',
    completed: '排产完成',
    stopped: '已停止'
  }[planExecutionStatus(plan)] || '待排产'
}

function stopPlan(plan) {
  uni.showModal({
    title: '停止生产计划',
    content: '确认停止计划「' + plan.plan_no + '」？停止后不能继续报工。',
    success: async (result) => {
      if (!result.confirm) return
      try {
        await stopBackendPlan(plan.id)
        uni.showToast({ title: '计划已停止', icon: 'success' })
        await loadData()
      } catch (error) {
        uni.showToast({ title: error.message || '停止计划失败', icon: 'none' })
      }
    }
  })
}

function resumePlan(plan) {
  uni.showModal({
    title: '恢复生产计划',
    content: '确认恢复计划 ' + plan.plan_no + ' 吗？',
    success: async (result) => {
      if (!result.confirm) return
      try {
        await resumeBackendPlan(plan.id)
        uni.showToast({ title: '计划已恢复', icon: 'success' })
        await loadData()
      } catch (error) {
        uni.showToast({ title: error.message || '恢复计划失败', icon: 'none' })
      }
    }
  })
}

async function insertEmergency(batch, current, product, quantity) {
  insertingEmergency.value = true
  try {
    const stamp = String(Date.now()).slice(-8)
    const rawPlanNo = String(current.plan_no || '')
    const basePlanNo = rawPlanNo.includes('-E') ? rawPlanNo.slice(0, rawPlanNo.indexOf('-E')) : rawPlanNo
    const lineCode = batchLineCode(selectedEmergencyLine.value)
    const fallbackPlanNo = 'SIMPLAN-' + lineCode + '-' + localDate().replace(/-/g, '') + '-' + stamp + '-E'
    const planNo = basePlanNo && ('E' + stamp + '-' + basePlanNo).length <= 80 ? 'E' + stamp + '-' + basePlanNo : fallbackPlanNo
    await createBackendPlan({
      plan_no: planNo,
      product_id: product.id,
      shift_id: current.shift_id,
      planned_quantity: quantity,
      due_date: localDate(),
      external_id: current.external_id
    })
    emergencyQuantity.value = ''
    emergencyVisible.value = false
    uni.showToast({ title: '紧急订单已插入', icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '紧急插单失败', icon: 'none' })
  } finally {
    insertingEmergency.value = false
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { display: flex; align-items: flex-start; justify-content: space-between; margin: 4rpx 4rpx 20rpx; }
.head-actions { display: flex; align-items: center; gap: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub, .section-sub { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; line-height: 1.45; }
.gear { width: 54rpx; height: 54rpx; line-height: 54rpx; color: #1f2329; font-size: 38rpx; text-align: center; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.section-sub { margin: -8rpx 0 16rpx; }
.picker, .input { height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.picker { display: flex; align-items: center; justify-content: space-between; }
.picker text { color: #aab1ba; font-size: 34rpx; }
.draft-add { display: flex; gap: 12rpx; }
.draft-product { flex: 1; min-width: 0; }
.compact { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.quantity { width: 180rpx; height: 76rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.unit-price { margin: -2rpx 0 12rpx; color: #66707a; font-size: 22rpx; }
.summary { margin: 18rpx 0 8rpx; color: #4e5969; font-size: 22rpx; line-height: 1.5; }
.form-actions { display: flex; gap: 12rpx; }
.half-button { flex: 1; }
.secondary, .primary, .danger { width: 100%; height: 74rpx; line-height: 74rpx; border: 0; border-radius: 10rpx; font-size: 26rpx; }
.secondary { margin: 2rpx 0 6rpx; background: #edf1ff; color: #3c5ee8; }
.primary { margin-top: 16rpx; background: #1f2329; color: #fff; }
.danger { background: #c94242; color: #fff; }
.secondary::after, .primary::after, .danger::after { border: 0; }
.primary[disabled], .danger[disabled] { opacity: .45; }
.draft-list { margin-top: 8rpx; }
.batch-drafts { margin-top: 14rpx; padding-top: 10rpx; border-top: 1rpx solid #f0f1f3; }
.draft-row, .plan-row { display: flex; align-items: center; justify-content: space-between; padding: 18rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.draft-row:last-child, .plan-row:last-child { border-bottom: 0; }
.row-title { max-width: 490rpx; overflow: hidden; color: #1f2329; font-size: 25rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.row-meta { margin-top: 6rpx; color: #8c959f; font-size: 22rpx; }
.batch-info { display: flex; flex-wrap: wrap; gap: 8rpx 18rpx; margin: -8rpx 0 10rpx; color: #8c959f; font-size: 22rpx; }
.next-plan { margin-top: 14rpx; padding: 14rpx; border-radius: 8rpx; background: #edf1ff; color: #3c5ee8; font-size: 22rpx; line-height: 1.45; }
.remove { padding: 10rpx; color: #c94242; font-size: 23rpx; }
.progress { color: #4d6bfe; font-size: 24rpx; }
.plan-end { display: flex; align-items: center; gap: 14rpx; }
.status-issued { color: #4d6bfe; }
.status-pending { color: #b7791f; }
.status-completed { color: #2d9b63; }
.status-stopped { color: #c94242; }
.stop-plan { padding: 10rpx 14rpx; border-radius: 8rpx; background: #fff0f0; color: #c94242; font-size: 22rpx; }
.empty { padding: 24rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
.modal-mask { position: fixed; z-index: 20; top: 0; right: 0; bottom: 0; left: 0; display: flex; align-items: center; justify-content: center; padding: 30rpx; background: rgba(0, 0, 0, .45); }
.emergency-modal { width: 100%; padding: 26rpx; border-radius: 14rpx; background: #fff; box-sizing: border-box; }
.modal-head { display: flex; align-items: center; justify-content: space-between; }
.modal-head .section-title { margin-bottom: 0; }
.modal-close { padding: 10rpx 0 10rpx 20rpx; color: #4d6bfe; font-size: 24rpx; }
</style>
