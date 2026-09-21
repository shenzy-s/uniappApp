<template>
  <view class="monitor-page">
    <view class="monitor-header">
      <view>
        <text class="monitor-title">运营看板</text>
        <text class="monitor-en">OPERATIONS BOARD</text>
      </view>
      <view class="clock-block">
        <text>{{ clockText }}</text>
        <text>{{ dateText }}</text>
      </view>
      <button class="refresh-button app-refresh-button" :disabled="loading" @click="loadData">
        <uni-icons type="refresh" size="18" color="#00d4ff" />
        <text>刷新</text>
      </button>
    </view>

    <view v-if="errorMessage" class="error-banner">{{ errorMessage }}</view>

    <view class="kpi-grid">
      <view v-for="item in kpiCards" :key="item.key" :class="['kpi-card', item.tone]">
        <view class="kpi-head"><text>{{ item.label }}</text><text>{{ item.badge }}</text></view>
        <view class="kpi-number"><text>{{ numberText(item.value) }}</text><text>{{ item.unit }}</text></view>
        <view class="kpi-line"><view /></view>
      </view>
    </view>

    <view class="panel">
      <view class="panel-head">
        <view><text class="panel-title">工单产出分析</text><text class="panel-subtitle">近 7 日产出趋势与员工绩效 Top5</text></view>
        <text class="panel-tag">OUTPUT</text>
      </view>
      <view class="trend-chart">
        <view v-for="(item, index) in trendRows" :key="item.date" class="trend-column">
          <text>{{ item.value }}</text>
          <view class="trend-track"><view :style="{ height: trendHeight(item.value, index) }" /></view>
          <text>{{ item.date }}</text>
        </view>
      </view>
      <text class="section-caption">员工绩效 Top5</text>
      <view v-if="performanceRows.length" class="performance-list">
        <view v-for="(item, index) in performanceRows" :key="`${item.worker_code}-${index}`" class="performance-row">
          <text class="rank">{{ index + 1 }}</text>
          <view class="performance-main">
            <view><text>{{ displayText(item.worker_name, '未匹配人员') }}</text><text>总数 {{ quantityText(item.total_qty) }}</text></view>
            <text>设备：{{ resourceText(item.resources) }}</text>
            <text><text class="good">良品 {{ quantityText(item.good_qty) }}</text>　<text class="bad">不良 {{ quantityText(item.bad_qty) }}</text></text>
          </view>
        </view>
      </view>
      <view v-else class="empty-row">暂无员工绩效数据</view>
    </view>

    <view class="panel">
      <view class="panel-head">
        <view><text class="panel-title">生产概览</text><text class="panel-subtitle">今日投产、产出、完成与不良汇总</text></view>
        <text class="panel-tag">OVERVIEW</text>
      </view>
      <view class="summary-grid">
        <view v-for="item in productionCards" :key="item.key" :class="['summary-card', item.tone]">
          <text>{{ item.label }}</text><text>{{ numberText(item.value) }}</text><text>{{ item.badge }}</text>
        </view>
      </view>
      <text class="section-caption">最新报工记录</text>
      <scroll-view scroll-x class="table-scroll" :show-scrollbar="true">
        <view class="data-table log-table">
          <view class="table-row table-head"><text>报工创建时间</text><text>生产人员</text><text>工序</text><text>产品名称</text><text>良品</text><text>不良</text></view>
          <view v-for="(item, index) in recentLogs" :key="`${item.time}-${index}`" class="table-row">
            <text>{{ formatTime(item.time) }}</text><text>{{ displayText(item.worker) }}</text><text>{{ displayText(item.process) }}</text><text>{{ displayText(item.product) }}</text><text class="good">{{ numberText(item.good) }}</text><text class="bad">{{ numberText(item.bad) }}</text>
          </view>
        </view>
      </scroll-view>
      <view v-if="!recentLogs.length" class="empty-row">暂无报工记录</view>
    </view>

    <view class="panel order-panel">
      <view class="panel-head">
        <view><text class="panel-title">工单概览</text><text class="panel-subtitle">当前在制工单的状态与工序进度</text></view>
        <text class="panel-tag">ORDERS</text>
      </view>
      <view v-if="orders.length" class="order-list">
        <view v-for="item in orders" :key="item.reference" class="order-card" @click="openOrder(item)">
          <view class="order-head">
            <view><text class="status-dot" :class="statusTone(item)" /><text>{{ displayText(item.reference) }}</text></view>
            <text :class="['status-pill', statusTone(item)]">{{ statusLabel(item.statusText) }}</text>
          </view>
          <view class="stage-list">
            <text v-for="stage in item.stages || []" :key="`${item.reference}-${stage.code}`" :class="['stage-pill', stageTone(stage)]">
              {{ stage.code }} {{ Number(stage.pct || 0) >= 100 ? '完成' : `${Number(stage.pct || 0)}%` }}
            </text>
          </view>
          <view class="order-info">
            <view><text>产品编号</text><text>{{ displayText(item.itemCode) }}</text></view>
            <view><text>产品名称</text><text>{{ displayText(item.itemName) }}</text></view>
            <view><text>计划数</text><text>{{ numberText(item.planQty) }}</text></view>
            <view><text>实际数</text><text>{{ numberText(item.actualQty) }}</text></view>
          </view>
        </view>
      </view>
      <view v-else class="empty-row">暂无工单概览数据</view>
    </view>

    <view class="last-updated">最近更新 {{ lastUpdatedText }}</view>

    <uni-popup ref="orderPopup" type="bottom" background-color="#071936">
      <view class="detail-sheet">
        <view class="sheet-head"><text>{{ displayText(currentOrder.reference, '工单详情') }}</text><uni-icons type="closeempty" size="22" color="#9fb3d8" @click="orderPopup?.close()" /></view>
        <view class="detail-grid">
          <view><text>状态</text><text>{{ statusLabel(currentOrder.statusText) }}</text></view>
          <view><text>产品编号</text><text>{{ displayText(currentOrder.itemCode) }}</text></view>
          <view><text>产品名称</text><text>{{ displayText(currentOrder.itemName) }}</text></view>
          <view><text>规格</text><text>{{ displayText(currentOrder.spec) }}</text></view>
          <view><text>计划数</text><text>{{ numberText(currentOrder.planQty) }}</text></view>
          <view><text>实际数</text><text>{{ numberText(currentOrder.actualQty) }}</text></view>
        </view>
        <text class="section-caption">工序进度</text>
        <view class="stage-list detail-stages"><text v-for="stage in currentOrder.stages || []" :key="stage.code" :class="['stage-pill', stageTone(stage)]">{{ stage.code }} {{ Number(stage.pct || 0) }}%</text></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onHide, onLoad, onPullDownRefresh, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { productionMonitorApi } from '../api/scheduling/productionMonitor'
import { authGuard } from '../router/guard'

const loading = ref(false)
const initialized = ref(false)
const data = ref({})
const errorMessage = ref('')
const currentTime = ref(new Date())
const lastUpdated = ref(null)
const orderPopup = ref(null)
const currentOrder = reactive({})
let timer = null
let dataTimer = null

const kpi = computed(() => data.value.kpi || {})
const recentLogs = computed(() => Array.isArray(data.value.recentLogs) ? data.value.recentLogs : [])
const performanceRows = computed(() => Array.isArray(data.value.performanceTop) ? data.value.performanceTop : [])
const orders = computed(() => Array.isArray(data.value.orders) ? data.value.orders : [])
const trendRows = computed(() => {
  const dates = data.value.outputTrend?.dates || []
  const values = data.value.outputTrend?.values || []
  return dates.map((date, index) => ({ date, value: Number(values[index] || 0) }))
})
const kpiCards = computed(() => [
  { key: 'order', label: '在制工单数', value: kpi.value.orderCount, unit: '单', badge: 'MO', tone: 'cyan' },
  { key: 'op', label: '在制工序计划数', value: kpi.value.opPlanCount, unit: '项', badge: 'OP', tone: 'blue' },
  { key: 'taskPlan', label: '在制任务计划数', value: kpi.value.taskPlanCount, unit: '项', badge: 'TP', tone: 'green' },
  { key: 'task', label: '在制任务数', value: kpi.value.taskCount, unit: '项', badge: 'TASK', tone: 'orange' },
])
const productionCards = computed(() => [
  { key: 'start', label: '今日投产工单数', value: kpi.value.todayStart, badge: 'START', tone: 'green' },
  { key: 'output', label: '今日工单产出数', value: kpi.value.todayOutput, badge: 'OUTPUT', tone: 'blue' },
  { key: 'done', label: '今日完成任务数', value: kpi.value.todayDone, badge: 'DONE', tone: 'cyan' },
  { key: 'bad', label: '今日不良品数', value: kpi.value.todayBad, badge: 'DEFECT', tone: 'red' },
])
const clockText = computed(() => formatClock(currentTime.value))
const dateText = computed(() => `${currentTime.value.getFullYear()}/${pad(currentTime.value.getMonth() + 1)}/${pad(currentTime.value.getDate())}`)
const lastUpdatedText = computed(() => lastUpdated.value ? formatClock(lastUpdated.value) : '-')

function pad(value) { return String(value).padStart(2, '0') }
function formatClock(value) { const d = new Date(value); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` }
function displayText(value, fallback = '-') { const text = String(value ?? '').trim(); return text || fallback }
function numberText(value) { const number = Number(value || 0); return Number.isInteger(number) ? String(number) : number.toFixed(2) }
function quantityText(value) { return numberText(value) }
function resourceText(value) { return Array.isArray(value) && value.filter(Boolean).length ? value.filter(Boolean).join('、') : '-' }
function formatTime(value) { return value ? String(value).replace('T', ' ').replace(/\.\d+$/, '').slice(5, 19) : '-' }
function statusLabel(value) { return { scheduled: 'scheduled', running: 'running', completed: 'completed', pending: 'pending' }[value] || displayText(value) }
function statusTone(item) { return String(item.statusClass || '').includes('running') ? 'running' : String(item.statusClass || '').includes('done') ? 'done' : 'wait' }
function stageTone(stage) { const value = Number(stage.pct || 0); return value >= 100 ? 'done' : value > 0 ? 'running' : 'wait' }
function trendHeight(value, index) { const max = Math.max(...trendRows.value.map((item) => item.value), 1); return `${value ? Math.max(10, Math.round(value / max * 100)) : (index % 2 ? 2 : 1)}%` }

async function loadData() {
  if (loading.value) return
  loading.value = true
  const response = await productionMonitorApi.data()
  if (response.code === API_CODE_SUCCESS) {
    data.value = response.data || {}
    errorMessage.value = ''
    lastUpdated.value = new Date()
  } else {
    errorMessage.value = response.msg || '运营看板加载失败'
  }
  loading.value = false
}

function openOrder(item) { Object.keys(currentOrder).forEach((key) => delete currentOrder[key]); Object.assign(currentOrder, item || {}); orderPopup.value?.open() }
function startTimer() { if (timer) return; timer = setInterval(() => { currentTime.value = new Date() }, 1000) }
function startPolling() { if (dataTimer) return; dataTimer = setInterval(loadData, 30000) }
function stopTimers() { if (timer) clearInterval(timer); if (dataTimer) clearInterval(dataTimer); timer = null; dataTimer = null }

onLoad(async () => { initialized.value = await authGuard(); if (initialized.value) { startTimer(); startPolling(); await loadData() } })
onShow(() => { if (initialized.value) { startTimer(); startPolling() } })
onHide(stopTimers)
onUnload(stopTimers)
onPullDownRefresh(async () => { await loadData(); uni.stopPullDownRefresh() })
</script>

<style scoped>
.monitor-page{min-height:100vh;padding:22rpx;box-sizing:border-box;background:#04122a;color:#e6f1ff}.monitor-header{display:flex;align-items:center;justify-content:space-between;gap:14rpx;padding:18rpx 4rpx;border-bottom:2rpx solid rgba(0,212,255,.22)}.monitor-title{display:block;color:#dff7ff;font-size:34rpx;font-weight:900}.monitor-en{display:block;margin-top:5rpx;color:#00d4ff;font-size:16rpx;letter-spacing:4rpx}.clock-block{text-align:center}.clock-block text{display:block}.clock-block text:first-child{color:#00d4ff;font-size:30rpx;font-weight:800}.clock-block text:last-child{margin-top:4rpx;color:#9fb3d8;font-size:18rpx}.refresh-button{width:62rpx;height:62rpx;margin:0;padding:0;border:2rpx solid rgba(0,212,255,.3);border-radius:10rpx;background:#0b2248;display:flex;align-items:center;justify-content:center}.error-banner{margin-top:16rpx;padding:14rpx;border:2rpx solid rgba(255,77,109,.45);border-radius:10rpx;background:rgba(255,77,109,.12);color:#ff6b86;font-size:22rpx}.kpi-grid{display:grid;grid-template-columns:1fr 1fr;gap:14rpx;margin-top:18rpx}.kpi-card,.panel{border:2rpx solid rgba(64,158,255,.2);border-radius:12rpx;background:#0a2045;box-shadow:inset 0 0 32rpx rgba(0,212,255,.035)}.kpi-card{padding:18rpx}.kpi-head{display:flex;justify-content:space-between;color:#9fb3d8;font-size:21rpx}.kpi-head text:last-child{padding:3rpx 8rpx;border-radius:5rpx;background:rgba(0,212,255,.15);color:#00d4ff;font-size:16rpx}.kpi-number{margin-top:14rpx}.kpi-number text:first-child{font-size:40rpx;font-weight:900}.kpi-number text:last-child{margin-left:7rpx;color:#6c84a8;font-size:19rpx}.kpi-line{height:5rpx;margin-top:16rpx;border-radius:4rpx;background:rgba(255,255,255,.06);overflow:hidden}.kpi-line view{width:70%;height:100%;background:#00d4ff}.kpi-card.green .kpi-line view{background:#2ad97f}.kpi-card.orange .kpi-line view{background:#ffb547}.panel{margin-top:18rpx;padding:20rpx}.panel-head{display:flex;align-items:flex-start;justify-content:space-between;padding-bottom:16rpx;border-bottom:2rpx dashed rgba(159,179,216,.15)}.panel-title,.panel-subtitle{display:block}.panel-title{font-size:26rpx;font-weight:900}.panel-title:before{content:'';display:inline-block;width:5rpx;height:20rpx;margin-right:9rpx;border-radius:4rpx;background:#00d4ff;box-shadow:0 0 10rpx #00d4ff}.panel-subtitle{margin-top:6rpx;color:#6c84a8;font-size:19rpx}.panel-tag{padding:4rpx 10rpx;border:2rpx solid #00d4ff;border-radius:5rpx;color:#00d4ff;font-size:15rpx;letter-spacing:2rpx}.trend-chart{height:210rpx;margin-top:18rpx;display:grid;grid-template-columns:repeat(7,1fr);gap:8rpx}.trend-column{min-width:0;display:flex;align-items:center;flex-direction:column;color:#6c84a8;font-size:17rpx}.trend-track{flex:1;width:14rpx;margin:8rpx 0;display:flex;align-items:flex-end;border-radius:8rpx;background:rgba(255,255,255,.04);overflow:hidden}.trend-track view{width:100%;min-height:2rpx;background:#00d4ff;box-shadow:0 0 10rpx #00d4ff}.section-caption{display:block;margin:18rpx 0 12rpx;color:#9fb3d8;font-size:22rpx;font-weight:800}.performance-list{display:flex;flex-direction:column;gap:10rpx}.performance-row{display:flex;gap:12rpx;padding:14rpx;border:2rpx solid rgba(64,158,255,.16);border-radius:10rpx;background:rgba(20,40,78,.45)}.rank{width:45rpx;height:45rpx;flex:none;border-radius:9rpx;background:rgba(255,181,71,.2);color:#ffb547;line-height:45rpx;text-align:center;font-weight:900}.performance-main{flex:1;min-width:0}.performance-main view{display:flex;justify-content:space-between;font-size:22rpx;font-weight:800}.performance-main view text:last-child{color:#00d4ff}.performance-main>text{display:block;margin-top:5rpx;color:#6c84a8;font-size:18rpx}.good{color:#2ad97f!important}.bad{color:#ff4d6d!important}.summary-grid{display:grid;grid-template-columns:1fr 1fr;gap:12rpx;margin-top:18rpx}.summary-card{position:relative;padding:16rpx;border:2rpx solid rgba(64,158,255,.18);border-radius:10rpx;background:rgba(20,40,78,.5);overflow:hidden}.summary-card text{display:block}.summary-card text:first-child{color:#6c84a8;font-size:19rpx}.summary-card text:nth-child(2){margin-top:10rpx;color:#00d4ff;font-size:34rpx;font-weight:900}.summary-card.green text:nth-child(2){color:#2ad97f}.summary-card.red text:nth-child(2){color:#ff4d6d}.summary-card text:last-child{position:absolute;right:8rpx;bottom:7rpx;color:#6c84a8;font-size:14rpx;letter-spacing:2rpx}.table-scroll{width:100%}.data-table{min-width:1050rpx}.table-row{display:grid;grid-template-columns:220rpx 130rpx 110rpx 1fr 80rpx 80rpx;min-height:62rpx;align-items:center;border-bottom:2rpx solid rgba(159,179,216,.16);font-size:19rpx}.table-row text{padding:0 8rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.table-head{min-height:58rpx;background:rgba(20,40,78,.65);color:#9fb3d8;font-weight:800}.order-list{display:flex;flex-direction:column;gap:12rpx;margin-top:16rpx}.order-card{padding:16rpx;border-bottom:2rpx dashed rgba(159,179,216,.18);background:rgba(7,25,54,.35)}.order-head{display:flex;align-items:center;justify-content:space-between}.order-head>view{display:flex;align-items:center;gap:10rpx;font-size:23rpx;font-weight:900}.status-dot{display:inline-block;width:12rpx;height:12rpx;border-radius:50%}.status-dot.wait{background:#ffb547}.status-dot.running{background:#2ad97f}.status-dot.done{background:#4096ff}.status-pill{padding:5rpx 10rpx;border:2rpx solid;border-radius:6rpx;font-size:18rpx}.status-pill.wait{color:#ffb547}.status-pill.running{color:#2ad97f}.status-pill.done{color:#4096ff}.stage-list{display:flex;flex-wrap:wrap;gap:7rpx;margin-top:12rpx}.stage-pill{padding:5rpx 9rpx;border:2rpx solid;border-radius:999rpx;font-size:17rpx}.stage-pill.wait{color:#6c84a8}.stage-pill.running{color:#00d4ff}.stage-pill.done{color:#2ad97f}.order-info{display:grid;grid-template-columns:1fr 1fr;gap:10rpx;margin-top:14rpx}.order-info view{min-width:0}.order-info text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.order-info text:first-child{color:#6c84a8;font-size:17rpx}.order-info text:last-child{margin-top:4rpx;font-size:21rpx;font-weight:700}.empty-row{padding:38rpx 0;color:#6c84a8;text-align:center;font-size:21rpx}.last-updated{padding:20rpx 0 8rpx;color:#6c84a8;text-align:center;font-size:18rpx}.detail-sheet{max-height:75vh;padding:24rpx;color:#e6f1ff;overflow-y:auto}.sheet-head{display:flex;justify-content:space-between;padding-bottom:18rpx;border-bottom:2rpx solid rgba(159,179,216,.2);font-size:28rpx;font-weight:900}.detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:12rpx;margin-top:18rpx}.detail-grid view{padding:14rpx;border:2rpx solid rgba(64,158,255,.18);border-radius:10rpx;background:#0a2045}.detail-grid text{display:block}.detail-grid text:first-child{color:#6c84a8;font-size:19rpx}.detail-grid text:last-child{margin-top:6rpx;font-size:22rpx;font-weight:800}.detail-stages{padding-bottom:20rpx}
</style>
