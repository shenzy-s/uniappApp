<template>
  <view class="page" v-if="canAccess">
    <view class="head">
      <view>
        <view class="title">生产计划</view>
        <view class="sub">计划、产量和产线运行统一使用后端数据</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">新建生产计划</view>
      <input class="input" v-model="planForm.planNo" placeholder="计划单号" />
      <picker :range="productLabels" @change="onPlanProductChange">
        <view class="picker"><text class="picker-label">产品：{{ selectedPlanProductLabel }}</text><text class="picker-arrow">›</text></view>
      </picker>
      <view class="two-fields">
        <input class="input half" v-model="planForm.quantity" type="number" placeholder="计划数量" />
        <input class="input half" v-model="planForm.dueDate" type="text" placeholder="交期 YYYY-MM-DD" />
      </view>
      <button class="primary" @tap="createPlan">创建计划</button>
    </view>

    <view class="section">
      <view class="section-title">启动生产运行</view>
      <picker :range="lineLabels" @change="onRunLineChange">
        <view class="picker"><text class="picker-label">产线：{{ selectedRunLineLabel }}</text><text class="picker-arrow">›</text></view>
      </picker>
      <picker :range="productLabels" @change="onRunProductChange">
        <view class="picker"><text class="picker-label">产品：{{ selectedRunProductLabel }}</text><text class="picker-arrow">›</text></view>
      </picker>
      <picker :range="shiftLabels" @change="onRunShiftChange">
        <view class="picker"><text class="picker-label">班次：{{ selectedRunShiftLabel }}</text><text class="picker-arrow">›</text></view>
      </picker>
      <picker :range="planLabels" @change="onRunPlanChange">
        <view class="picker"><text class="picker-label">关联计划：{{ selectedRunPlanLabel }}</text><text class="picker-arrow">›</text></view>
      </picker>
      <input class="input" v-model="runForm.targetQuantity" type="number" placeholder="目标数量，可不填" />
      <button class="primary" @tap="createRun">开始生产</button>
    </view>

    <view class="section">
      <view class="section-title">产线状态</view>
      <view v-if="!lineStates.length" class="empty">暂无产线状态</view>
      <view class="line-row" v-for="state in lineStates" :key="state.line_id">
        <view class="line-main">
          <view class="line-name">{{ state.line_name || state.line_code }}</view>
          <ExpandableText class="line-meta" :value="`${state.product_name || '未开始'} · ${stateShiftLabel(state)}`" />
          <ExpandableText class="line-meta" :value="`产量 ${state.actual_quantity || 0}${state.target_quantity ? ` / ${state.target_quantity}` : ''} · 不良品 ${state.open_defect_quantity || 0}`" />
        </view>
        <view class="line-actions" v-if="state.run_id">
          <view class="small-btn" @tap="countOne(state)">+1</view>
          <view class="small-btn dark" @tap="stopRun(state)">停止</view>
        </view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">计划列表</view>
      <view v-if="!plans.length" class="empty">暂无生产计划</view>
      <view class="plan-row" v-for="plan in plans" :key="plan.id">
        <view class="plan-main">
          <view class="plan-no">{{ plan.plan_no }}</view>
          <ExpandableText class="line-meta" :value="`${productName(plan.product_id)} · ${planShiftLabel(plan)} · 交期 ${plan.due_date || '未设置'}`" />
        </view>
        <view class="plan-status">{{ planStatus(plan.status) }}<text>{{ plan.completed_quantity || 0 }}/{{ plan.planned_quantity }}</text></view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import ExpandableText from '../../components/ExpandableText.vue'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getBackendBootstrap,
  getBackendProducts,
  getBackendPlans,
  createBackendPlan,
  createBackendRun,
  countBackendProduction,
  stopBackendRun
} from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'manager', 'planner'].includes(user.role)))
const lines = ref([])
const products = ref([])
const shifts = ref([])
const plans = ref([])
const lineStates = ref([])
const planProductIndex = ref(0)
const runLineIndex = ref(0)
const runProductIndex = ref(0)
const runShiftIndex = ref(0)
const runPlanIndex = ref(0)
const planForm = ref({ planNo: '', quantity: '', dueDate: '' })
const runForm = ref({ targetQuantity: '' })

const productLabels = computed(() => products.value.map((item) => item.code + ' ' + item.name))
const lineLabels = computed(() => lines.value.map((item) => lineDisplayName(item)))
const shiftLabels = computed(() => shifts.value.map((item) => shiftLabel(item)))
const planLabels = computed(() => ['不关联计划'].concat(plans.value.map((item) => item.plan_no)))
const selectedPlanProductLabel = computed(() => productLabels.value[planProductIndex.value] || '请选择产品')
const selectedRunProductLabel = computed(() => productLabels.value[runProductIndex.value] || '请选择产品')
const selectedRunLineLabel = computed(() => lineLabels.value[runLineIndex.value] || '请选择产线')
const selectedRunShiftLabel = computed(() => shiftLabels.value[runShiftIndex.value] || '不指定班次')
const selectedRunPlanLabel = computed(() => planLabels.value[runPlanIndex.value] || '不关联计划')

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadData()
})

async function loadData() {
  if (!canAccess.value) return
  try {
    const [bootstrap, productList, planList] = await Promise.all([
      getBackendBootstrap(),
      getBackendProducts(),
      getBackendPlans()
    ])
    lines.value = bootstrap.lines || []
    shifts.value = bootstrap.shifts || []
    lineStates.value = bootstrap.line_states || []
    products.value = productList || []
    plans.value = planList || []
    normalizeIndexes()
  } catch (error) {
    uni.showToast({ title: error.message || '生产数据加载失败', icon: 'none' })
  }
}

function normalizeIndexes() {
  planProductIndex.value = Math.min(planProductIndex.value, Math.max(products.value.length - 1, 0))
  runProductIndex.value = Math.min(runProductIndex.value, Math.max(products.value.length - 1, 0))
  runLineIndex.value = Math.min(runLineIndex.value, Math.max(lines.value.length - 1, 0))
  runShiftIndex.value = Math.min(runShiftIndex.value, Math.max(shifts.value.length - 1, 0))
  runPlanIndex.value = Math.min(runPlanIndex.value, Math.max(plans.value.length, 0))
}

function onPlanProductChange(event) { planProductIndex.value = Number(event.detail.value) }
function onRunLineChange(event) { runLineIndex.value = Number(event.detail.value) }
function onRunProductChange(event) { runProductIndex.value = Number(event.detail.value) }
function onRunShiftChange(event) { runShiftIndex.value = Number(event.detail.value) }
function onRunPlanChange(event) { runPlanIndex.value = Number(event.detail.value) }

function lineDisplayName(line) {
  const code = String((line && line.code) || '').toUpperCase().trim()
  const match = code.match(/(?:LINE[-_])?([ABC])$/)
  if (match) return `${match[1]}产线`
  return String((line && line.name) || '').trim() || code || '未命名产线'
}

function shiftLabel(shift) {
  if (!shift) return '未指定班次'
  const name = String(shift.name || '未指定班次').trim() || '未指定班次'
  const starts = String(shift.starts_at || '').slice(0, 5)
  const ends = String(shift.ends_at || '').slice(0, 5)
  return starts && ends ? name + ' · ' + starts + '-' + ends : name
}

function stateShiftLabel(state) {
  const name = String(state?.shift_name || '').trim()
  const starts = String(state?.shift_starts_at || '').slice(11, 16) || String(state?.shift_starts_at || '').slice(0, 5)
  const ends = String(state?.shift_ends_at || '').slice(11, 16) || String(state?.shift_ends_at || '').slice(0, 5)
  if (name && starts && ends) return name + ' · ' + starts + '-' + ends
  return name || '未排班'
}

function planShiftLabel(plan) {
  const snapshot = String(plan?.external_id || '').match(/(?:^|\|)SHIFTTIME(\d{4})(\d{4})(?:\||$)/i)
  if (snapshot) return `${snapshot[1].slice(0, 2)}:${snapshot[1].slice(2)}-${snapshot[2].slice(0, 2)}:${snapshot[2].slice(2)}`
  const shift = shifts.value.find((item) => Number(item.id) === Number(plan?.shift_id))
  return shift ? shiftLabel(shift) : '未指定班次'
}

async function createPlan() {
  const form = planForm.value
  const quantity = Number(form.quantity)
  const product = products.value[planProductIndex.value]
  if (!form.planNo.trim() || !product || !Number.isInteger(quantity) || quantity <= 0) {
    return uni.showToast({ title: '请填写计划单号、产品和计划数量', icon: 'none' })
  }
  try {
    await createBackendPlan({
      plan_no: form.planNo.trim(),
      product_id: product.id,
      planned_quantity: quantity,
      due_date: form.dueDate.trim() || null
    })
    planForm.value = { planNo: '', quantity: '', dueDate: '' }
    uni.showToast({ title: '计划已创建', icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '创建计划失败', icon: 'none' })
  }
}

async function createRun() {
  const line = lines.value[runLineIndex.value]
  const product = products.value[runProductIndex.value]
  if (!line || !product) return uni.showToast({ title: '请先配置产线和产品', icon: 'none' })
  const data = { line_id: line.id, product_id: product.id }
  const shift = shifts.value[runShiftIndex.value]
  if (shift) data.shift_id = shift.id
  if (runPlanIndex.value > 0 && plans.value[runPlanIndex.value - 1]) data.plan_id = plans.value[runPlanIndex.value - 1].id
  const target = Number(runForm.value.targetQuantity)
  if (Number.isInteger(target) && target > 0) data.target_quantity = target
  try {
    await createBackendRun(data)
    runForm.value.targetQuantity = ''
    uni.showToast({ title: '生产已开始', icon: 'success' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '启动生产失败', icon: 'none' })
  }
}

async function countOne(state) {
  try {
    await countBackendProduction({ line_id: state.line_id, run_id: state.run_id, quantity: 1, source: 'miniapp' })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '计数失败', icon: 'none' })
  }
}

async function stopRun(state) {
  uni.showModal({
    title: '停止生产',
    content: '确认停止' + (state.line_name || '') + '当前生产运行？',
    success: async (result) => {
      if (!result.confirm) return
      try {
        await stopBackendRun(state.run_id)
        await loadData()
      } catch (error) {
        uni.showToast({ title: error.message || '停止失败', icon: 'none' })
      }
    }
  })
}

function productName(id) {
  const item = products.value.find((product) => product.id === id)
  return item ? item.code + ' ' + item.name : '未知产品'
}

function planStatus(status) {
  return { issued: '进行中', completed: '已完成', stopped: '已停止' }[status] || status
}
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.section { background: #fff; border-radius: 14rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; margin-bottom: 18rpx; }
.input, .picker { min-height: 76rpx; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 26rpx; padding: 0 20rpx; box-sizing: border-box; margin-bottom: 12rpx; }
.input { height: 76rpx; line-height: 76rpx; }
.picker { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; color: #4b535c; }
.picker-label { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.35; }
.picker-arrow { flex: 0 0 auto; color: #aab1ba; font-size: 34rpx; line-height: 1; }
.two-fields { display: flex; gap: 12rpx; }
.half { flex: 1; min-width: 0; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; margin-top: 4rpx; }
.primary::after { border: 0; }
.empty { color: #9aa0a6; font-size: 25rpx; padding: 20rpx 0; text-align: center; }
.line-row, .plan-row { display: flex; justify-content: space-between; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.line-row:last-child, .plan-row:last-child { border-bottom: 0; }
.line-main, .plan-main { min-width: 0; flex: 1; }
.line-name, .plan-no { color: #1f2329; font-size: 28rpx; font-weight: 600; }
.line-meta { color: #8c959f; font-size: 22rpx; margin-top: 7rpx; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.line-actions { display: flex; gap: 10rpx; margin-left: 14rpx; }
.small-btn { min-width: 66rpx; height: 54rpx; line-height: 54rpx; text-align: center; border-radius: 8rpx; background: #edf1ff; color: #4d6bfe; font-size: 23rpx; }
.small-btn.dark { background: #1f2329; color: #fff; }
.plan-status { color: #4d6bfe; font-size: 23rpx; text-align: right; margin-left: 14rpx; }
.plan-status text { display: block; color: #8c959f; margin-top: 8rpx; }
@media (max-width: 480px) {
  .page { padding-left: 16rpx; padding-right: 16rpx; }
  .section { padding: 20rpx; }
  .two-fields { display: block; }
  .half { width: 100%; }
}
</style>
