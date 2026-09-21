<template>
  <view class="screen">
    <view class="command-header">
      <view class="system-mark" aria-hidden="true">
        <view />
        <view />
        <view />
      </view>
      <view class="brand-copy">
        <text class="dashboard-title">{{ dashboardTitle }}</text>
        <text class="dashboard-subtitle">MULTI-MOLD COLLABORATION CONTROL CENTER</text>
      </view>
      <button class="header-btn app-refresh-button" :disabled="loading" @click="loadDashboard(true)"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
    </view>

    <scroll-view scroll-y class="screen-scroll" refresher-enabled :refresher-triggered="refreshing" @refresherrefresh="handlePullRefresh">
      <view class="overview-strip">
        <view class="metric-card">
          <text>{{ metricLabels.molds }}</text>
          <view><text class="strong">{{ molds.length }}</text><text>套</text></view>
        </view>
        <view class="metric-card">
          <text>{{ metricLabels.active }}</text>
          <view><text class="strong">{{ activeOrders.length }}</text><text>单</text></view>
        </view>
        <view class="metric-card">
          <text>{{ metricLabels.attention }}</text>
          <view><text class="strong">{{ attentionCount }}</text><text>单</text></view>
        </view>
        <view class="metric-card">
          <text>{{ metricLabels.partners }}</text>
          <view><text class="strong">{{ supplierCount }}</text><text>家</text></view>
        </view>
      </view>

      <view class="filter-console">
        <view class="search-field">
          <text>模具检索</text>
          <input v-model.trim="filters.query" placeholder="模具号 / 名称 / 项目号" confirm-type="search" />
        </view>
        <view class="select-row">
          <picker :value="categoryIndex" :range="categoryOptions" range-key="label" @change="changeCategory">
            <view class="select-field"><text>业务域</text><text class="strong">{{ selectedCategoryLabel }}</text></view>
          </picker>
          <picker :value="riskIndex" :range="riskOptions" range-key="label" @change="changeRisk">
            <view class="select-field"><text>风险状态</text><text class="strong">{{ selectedRiskLabel }}</text></view>
          </picker>
          <picker :value="sortIndex" :range="sortOptions" range-key="label" @change="changeSort">
            <view class="select-field"><text>排序</text><text class="strong">{{ selectedSortLabel }}</text></view>
          </picker>
        </view>
        <view class="filter-actions">
          <button class="tech-btn" @click="resetFilters">重置</button>
          <button class="tech-btn primary" :disabled="loading" @click="loadDashboard(true)">同步数据</button>
        </view>
      </view>

      <view class="wall-heading">
        <view class="signal-line" />
        <view class="heading-copy">
          <text class="wall-title">多模具状态舱</text>
          <text class="scope-desc">{{ scopeDescription }}</text>
        </view>
        <view class="online-pill"><view />{{ loading ? '同步中' : '在线' }}</view>
      </view>

      <view v-if="overdueApprovals.length" class="approval-panel">
        <view class="approval-head">
            <view><text>审批逾期</text><text class="strong">{{ overdueApprovals.length }}</text></view>
          <button @click="approvalCollapsed = !approvalCollapsed">{{ approvalCollapsed ? '展开' : '收起' }}</button>
        </view>
        <view v-if="!approvalCollapsed" class="approval-list">
          <view v-for="approval in overdueApprovals.slice(0, 5)" :key="approval.id" class="approval-item">
            <view>
              <text class="approval-no">{{ approval.businessNo || '审批任务' }}</text>
              <text class="approval-title">{{ approval.subject || '-' }}</text>
              <text class="approval-meta">{{ approval.step || '-' }} · {{ approval.approver || '-' }}</text>
            </view>
            <view class="approval-action">
              <text>+{{ approval.overdueHours || 0 }}h</text>
              <button v-if="approval.canRemind" :disabled="remindingId === approval.id" @click="remindApproval(approval)">催办</button>
            </view>
          </view>
        </view>
      </view>

      <view v-if="loading && !molds.length" class="state-panel">
        <text>正在同步 ERP 看板数据</text>
      </view>

      <view v-else-if="filteredMolds.length" class="mold-wall">
        <view
          v-for="mold in filteredMolds"
          :key="mold.moldNo"
          :class="['mold-pod', { 'has-risk': moldRisk(mold) }]"
          @click="openMold(mold)"
        >
          <view class="pod-head">
            <view class="pod-index">{{ moldIndex(mold.moldNo) }}</view>
            <view class="pod-identity">
              <view class="pod-title-line">
                <text class="pod-title">{{ mold.moldNo || '-' }}</text>
                <text class="stage-tag">{{ mold.stage || '待开始' }}</text>
              </view>
              <text class="pod-subtitle">{{ mold.name || '-' }} · {{ mold.projectNo || '未绑定项目' }}</text>
            </view>
            <view class="pod-progress">
              <text>{{ moldProgress(mold.moldNo) }}%</text>
              <view><view :style="{ width: `${moldProgress(mold.moldNo)}%` }" /></view>
            </view>
          </view>

          <view class="pod-deadline">
            <view><text>计划模具交期</text><text class="strong">{{ shortDate(mold.planDeliveryDate) }}</text></view>
            <text class="deadline-arrow">→</text>
            <view :class="{ abnormal: deliveryDelay(mold) > 0 }">
              <text>预计模具交期</text>
              <text class="strong">{{ shortDate(mold.forecastDeliveryDate) }}</text>
              <em>{{ deliveryLabel(mold) }}</em>
            </view>
          </view>

          <view class="pod-tracks">
            <view
              v-for="category in visibleCategories"
              :key="category.id"
              :class="['proc-track', category.color, { abnormal: categorySummary(mold.moldNo, category.id).abnormal }]"
            >
              <view class="track-kind">
                <text>{{ category.title }}</text>
                <text>{{ categorySummary(mold.moldNo, category.id).completed }}/{{ categorySummary(mold.moldNo, category.id).orders.length }} 完成</text>
              </view>
              <template v-if="categorySummary(mold.moldNo, category.id).keyOrder">
                <view class="track-main">
                  <text>{{ categorySummary(mold.moldNo, category.id).keyOrder.supplier || '-' }}</text>
                  <text>{{ categorySummary(mold.moldNo, category.id).keyOrder.orderNo || '-' }}</text>
                </view>
                <view class="track-meta">
                  <view>
                    <text>{{ categoryStartLabel(category.id) }}</text>
                    <text class="strong">{{ categoryStartValue(categorySummary(mold.moldNo, category.id).keyOrder, category.id) }}</text>
                  </view>
                  <view>
                    <text>{{ categoryTargetLabel(category.id) }}</text>
                    <text class="strong" :class="{ 'risk-text': isAbnormal(categorySummary(mold.moldNo, category.id).keyOrder) }">
                      {{ categoryTargetValue(categorySummary(mold.moldNo, category.id).keyOrder, category.id) }}
                    </text>
                  </view>
                  <view class="track-progress">
                    <text>{{ categorySummary(mold.moldNo, category.id).progress }}%</text>
                    <view><view :style="{ width: `${categorySummary(mold.moldNo, category.id).progress}%` }" /></view>
                  </view>
                </view>
              </template>
              <view v-else class="track-empty">暂无授权范围内单据</view>
            </view>
            <view v-if="!visibleCategories.length" class="scope-empty">当前岗位仅可查看模具基础信息</view>
          </view>
        </view>
      </view>

      <view v-else class="state-panel">
        <text>{{ scope.hasBusinessDataAccess === false ? '当前岗位未配置业务数据域' : '没有符合条件的模具' }}</text>
        <text>{{ scope.hasBusinessDataAccess === false ? '页面可访问，业务数据依 ERP 角色权限隔离' : '请调整检索或筛选条件' }}</text>
      </view>

      <view class="footer-line">
        <text>共 {{ filteredMolds.length }} 套 · 最后更新 {{ formatDateTime(data.updatedAt) }}</text>
      </view>
    </scroll-view>

    <view v-if="selectedMold" class="modal-backdrop" @click="closeMold">
      <view class="mold-modal" @click.stop>
        <view class="modal-head">
          <view>
            <text>{{ selectedMold.projectNo || '未绑定项目' }} · {{ selectedMold.stage || '待开始' }} · 计划 {{ selectedMold.planDeliveryDate || '-' }}</text>
            <text class="strong">{{ selectedMold.moldNo }} · {{ selectedMold.name || '-' }}</text>
          </view>
          <button @click="closeMold">×</button>
        </view>
        <view class="modal-summary">
          <view><text>总体进度</text><text class="strong">{{ moldProgress(selectedMold.moldNo) }}%</text></view>
          <view><text>授权单据</text><text class="strong">{{ ordersFor(selectedMold.moldNo).length }}</text></view>
          <view><text>偏离计划</text><text class="strong" :class="{ 'risk-text': moldRisk(selectedMold) }">{{ ordersFor(selectedMold.moldNo).filter(isAbnormal).length }}</text></view>
        </view>
        <scroll-view scroll-y class="modal-scroll">
          <view v-for="category in visibleCategories" :key="category.id" :class="['modal-category', category.color]">
            <view class="modal-category-head">
              <text>{{ category.title }}</text>
              <text class="strong">{{ categorySummary(selectedMold.moldNo, category.id).progress }}%</text>
            </view>
            <view
              v-for="order in ordersFor(selectedMold.moldNo, category.id)"
              :key="order.id"
              :class="['modal-order', { abnormal: isAbnormal(order) }]"
            >
              <view class="modal-order-title">
                <text>{{ order.orderNo || '-' }}</text>
                <text>{{ order.item || '-' }} · {{ order.specification || '-' }}</text>
              </view>
              <view class="order-grid">
                <view><text>{{ category.id === 'quality' ? '送检单位' : '协同单位' }}</text><text class="strong">{{ order.supplier || '-' }}</text></view>
                <view><text>{{ categoryStartLabel(category.id) }}</text><text class="strong">{{ categoryStartValue(order, category.id, false) }}</text></view>
                <view><text>计划</text><text class="strong">{{ order.plannedDate || '-' }}</text></view>
                <view><text>{{ categoryTargetLabel(category.id) }}</text><text class="strong" :class="{ 'risk-text': isAbnormal(order) }">{{ categoryTargetValue(order, category.id, false) }}</text></view>
                <view><text>状态</text><text class="strong">{{ order.status || '-' }}</text></view>
              </view>
              <button v-if="order.route" class="source-link" @click="openSource(order)">查看 ERP 原单</button>
            </view>
            <view v-if="!ordersFor(selectedMold.moldNo, category.id).length" class="modal-empty">暂无单据</view>
          </view>
          <view v-if="!visibleCategories.length" class="modal-empty">当前岗位仅可查看模具基础信息</view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { onLoad, onPullDownRefresh, onUnload } from '@dcloudio/uni-app'
import { partStatusApi } from '../api/partStatus/query'
import { useToast } from '../hooks/useToast'

const toast = useToast()
const loading = ref(false)
const refreshing = ref(false)
const clock = ref('--')
const data = ref({ updatedAt: null, scope: {}, molds: [], orders: [], approvals: [] })
const selectedMold = ref(null)
const approvalCollapsed = ref(false)
const remindingId = ref('')
const filters = reactive({ query: '', category: 'all', risk: 'all', sort: 'risk' })
let clockTimer = 0
let refreshTimer = 0

const scope = computed(() => data.value.scope || {})
const categories = computed(() => (Array.isArray(scope.value.categories) ? scope.value.categories : []))
const qualityOnly = computed(() => categories.value.length === 1 && categories.value[0]?.id === 'quality')
const categoryOptions = computed(() => [{ id: 'all', label: '全部授权域' }, ...categories.value.map((item) => ({ id: item.id, label: item.title || item.id, ...item }))])
const riskOptions = [
  { id: 'all', label: '全部状态' },
  { id: 'abnormal', label: '存在异常' },
  { id: 'normal', label: '正常推进' },
]
const sortOptions = [
  { id: 'risk', label: '风险优先' },
  { id: 'delivery', label: '交期优先' },
  { id: 'progress', label: '进度优先' },
  { id: 'number', label: '模具号' },
]
const categoryIndex = computed(() => Math.max(0, categoryOptions.value.findIndex((item) => item.id === filters.category)))
const riskIndex = computed(() => Math.max(0, riskOptions.findIndex((item) => item.id === filters.risk)))
const sortIndex = computed(() => Math.max(0, sortOptions.findIndex((item) => item.id === filters.sort)))
const selectedCategoryLabel = computed(() => categoryOptions.value[categoryIndex.value]?.label || '全部授权域')
const selectedRiskLabel = computed(() => riskOptions[riskIndex.value]?.label || '全部状态')
const selectedSortLabel = computed(() => sortOptions[sortIndex.value]?.label || '风险优先')
const visibleCategories = computed(() => filters.category === 'all' ? categories.value : categories.value.filter((item) => item.id === filters.category))
const molds = computed(() => (Array.isArray(data.value.molds) ? data.value.molds : []))
const orders = computed(() => (Array.isArray(data.value.orders) ? data.value.orders : []))
const overdueApprovals = computed(() => (Array.isArray(data.value.approvals) ? data.value.approvals.filter((item) => item.status === 'overdue') : []))
const activeOrders = computed(() => orders.value.filter((order) => !isComplete(order.status)))
const supplierCount = computed(() => new Set(orders.value.map((order) => order.supplier).filter((value) => value && value !== '-')).size)
const dueSoonCount = computed(() => {
  const start = startOfDay(new Date())
  const end = new Date(start)
  end.setDate(end.getDate() + 7)
  return activeOrders.value.filter((order) => {
    const target = parseDate(order.expectedDate || order.plannedDate)
    return target && target >= start && target <= end
  }).length
})
const attentionCount = computed(() => qualityOnly.value ? orders.value.filter(isAbnormal).length : dueSoonCount.value)
const metricLabels = computed(() => qualityOnly.value
  ? { molds: '涉及模具', active: '待处理质检', attention: '质量异常', partners: '送检单位' }
  : { molds: '在制模具', active: '进行中单据', attention: '七日内到期', partners: '协同单位' })
const dashboardTitle = computed(() => {
  const ids = new Set(categories.value.map((item) => item.id))
  if (qualityOnly.value) return '多模具品质检验看板'
  if (scope.value.unrestricted) return '多模具全业务协同看板'
  if (ids.size === 1 && ids.has('warehouse')) return '多模具仓储协同看板'
  if ([...ids].some((id) => ['material', 'hardware', 'outsource'].includes(id))) return '多模具采购与委外协同看板'
  return '多模具协同看板'
})
const scopeDescription = computed(() => {
  if (!categories.value.length) return '页面全员可见，业务数据按 ERP 角色与责任域隔离'
  return `当前仅展示${categories.value.map((item) => item.title).join('、')}授权数据，状态以 ERP 为准`
})
const filteredMolds = computed(() => {
  const query = filters.query.toLowerCase()
  const values = molds.value.filter((mold) => {
    const queryOk = !query || `${mold.moldNo || ''} ${mold.name || ''} ${mold.projectNo || ''}`.toLowerCase().includes(query)
    const moldOrders = ordersFor(mold.moldNo, filters.category === 'all' ? undefined : filters.category)
    const categoryOk = filters.category === 'all' || moldOrders.length > 0
    const abnormal = moldRisk(mold)
    const riskOk = filters.risk === 'all' || (filters.risk === 'abnormal' && abnormal) || (filters.risk === 'normal' && !abnormal)
    return queryOk && categoryOk && riskOk
  })
  return values.sort((left, right) => {
    if (filters.sort === 'delivery') return String(left.planDeliveryDate || '9999').localeCompare(String(right.planDeliveryDate || '9999'))
    if (filters.sort === 'progress') return moldProgress(left.moldNo) - moldProgress(right.moldNo)
    if (filters.sort === 'number') return String(left.moldNo || '').localeCompare(String(right.moldNo || ''))
    return Number(moldRisk(right)) - Number(moldRisk(left)) || String(left.planDeliveryDate || '9999').localeCompare(String(right.planDeliveryDate || '9999'))
  })
})

watch(dashboardTitle, (title) => {
  uni.setNavigationBarTitle({ title })
})

function ordersFor(moldNo, category) {
  return orders.value.filter((order) => order.moldNo === moldNo && (!category || order.category === category))
}

function isComplete(status) {
  return ['已到货', '已完成', '已验收', '已入库', '合格入库', '部分合格', '拒收退货', '已拒收', '已退货'].includes(String(status || ''))
}

function isAbnormal(order) {
  return Boolean(order?.exception || compareDate(order?.expectedDate, order?.plannedDate) > 0 || compareDate(order?.committedDate, order?.plannedDate) > 0)
}

function categorySummary(moldNo, category) {
  const categoryOrders = ordersFor(moldNo, category)
  const progress = categoryOrders.length ? Math.round(categoryOrders.reduce((sum, order) => sum + Number(order.progress || 0), 0) / categoryOrders.length) : 0
  const keyOrder = [...categoryOrders].sort((left, right) => Number(isAbnormal(right)) - Number(isAbnormal(left)) || Number(isComplete(left.status)) - Number(isComplete(right.status)) || String(left.plannedDate || '9999').localeCompare(String(right.plannedDate || '9999')))[0]
  return { orders: categoryOrders, progress, keyOrder, abnormal: categoryOrders.some(isAbnormal), completed: categoryOrders.filter((order) => isComplete(order.status)).length }
}

function moldProgress(moldNo) {
  const moldOrders = ordersFor(moldNo, filters.category === 'all' ? undefined : filters.category)
  return moldOrders.length ? Math.round(moldOrders.reduce((sum, order) => sum + Number(order.progress || 0), 0) / moldOrders.length) : 0
}

function moldRisk(mold) {
  return mold?.risk === 'exception' || compareDate(mold?.forecastDeliveryDate, mold?.planDeliveryDate) > 0 || ordersFor(mold?.moldNo).some(isAbnormal)
}

function moldIndex(moldNo) {
  const value = String(moldNo || '').split('-').filter(Boolean).pop() || '--'
  return value.slice(-5)
}

function startOfDay(value) {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  return date
}

function parseDate(value) {
  if (!value) return null
  const date = new Date(String(value).includes('T') ? value : `${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function compareDate(left, right) {
  const leftDate = parseDate(left)
  const rightDate = parseDate(right)
  if (!leftDate || !rightDate) return 0
  return Math.round((leftDate - rightDate) / 86400000)
}

function deliveryDelay(mold) {
  return compareDate(mold?.forecastDeliveryDate, mold?.planDeliveryDate)
}

function deliveryLabel(mold) {
  const delay = deliveryDelay(mold)
  if (!mold?.forecastDeliveryDate || !mold?.planDeliveryDate) return '待更新'
  if (delay > 0) return `+${delay}天`
  if (delay < 0) return `${delay}天`
  return '按期'
}

function shortDate(value) {
  if (!value) return '--'
  const text = String(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text.slice(5).replace('-', '/') : text
}

function shortDateTime(value) {
  if (!value) return '--'
  return String(value).replace('T', ' ').slice(5, 16).replace('-', '/')
}

function categoryStartLabel(category) {
  if (category === 'quality') return '领取'
  if (category === 'warehouse') return '验收'
  return '接单'
}

function categoryTargetLabel(category) {
  if (category === 'quality') return '质检结论'
  if (category === 'warehouse') return '入库'
  return '交期'
}

function categoryStartValue(order, category, compact = true) {
  if (category === 'quality' && !order?.acceptedAt) return '待领取'
  return compact ? shortDateTime(order?.acceptedAt) : formatDateTime(order?.acceptedAt)
}

function categoryTargetValue(order, category, compact = true) {
  if (category === 'quality') return order?.status || '-'
  const value = order?.expectedDate || order?.committedDate
  return compact ? shortDate(value) : (value || '-')
}

function formatDateTime(value) {
  if (!value) return '--'
  return String(value).replace('T', ' ').slice(0, 19)
}

function updateClock() {
  clock.value = new Date().toLocaleString('zh-CN', { hour12: false })
}

function resetFilters() {
  filters.query = ''
  filters.category = 'all'
  filters.risk = 'all'
  filters.sort = 'risk'
}

function changeCategory(event) {
  filters.category = categoryOptions.value[Number(event.detail.value)]?.id || 'all'
}

function changeRisk(event) {
  filters.risk = riskOptions[Number(event.detail.value)]?.id || 'all'
}

function changeSort(event) {
  filters.sort = sortOptions[Number(event.detail.value)]?.id || 'risk'
}

function openMold(mold) {
  selectedMold.value = mold
}

function closeMold() {
  selectedMold.value = null
}

function openSource(order) {
  toast.showToast(order?.route ? '移动端暂未适配 ERP 原单跳转' : '暂无原单地址')
}

async function remindApproval(approval) {
  if (!approval?.id) return
  remindingId.value = approval.id
  try {
    await partStatusApi.remindDashboardApproval(approval.id)
    toast.showSuccessToast('催办消息已发送')
  } catch (error) {
    toast.showErrorToast(error.message || '催办失败')
  } finally {
    remindingId.value = ''
  }
}

async function loadDashboard(showSuccess = false) {
  if (loading.value) return
  loading.value = true
  try {
    const response = await partStatusApi.dashboard()
    data.value = response.data || { scope: {}, molds: [], orders: [], approvals: [] }
    if (!categoryOptions.value.some((item) => item.id === filters.category)) filters.category = 'all'
    if (showSuccess) toast.showSuccessToast('看板数据已刷新')
  } catch (error) {
    toast.showErrorToast(error.message || '加载多模具协同看板失败')
  } finally {
    loading.value = false
    refreshing.value = false
    uni.stopPullDownRefresh()
  }
}

function handlePullRefresh() {
  refreshing.value = true
  loadDashboard(false)
}

onPullDownRefresh(() => {
  handlePullRefresh()
})

onLoad(() => {
  uni.setNavigationBarTitle({ title: '多模具协同看板' })
  updateClock()
  clockTimer = setInterval(updateClock, 1000)
  refreshTimer = setInterval(() => loadDashboard(false), 60000)
  loadDashboard(false)
})

onUnload(() => {
  clearInterval(clockTimer)
  clearInterval(refreshTimer)
})
</script>

<style scoped>
.strong { font-weight: 700; }
.screen {
  min-height: 100vh;
  color: #edf9ff;
  background:
    radial-gradient(circle at 50% -16%, rgba(24, 115, 170, .24), transparent 42%),
    repeating-linear-gradient(0deg, transparent 0 39px, rgba(34, 219, 255, .025) 39px 40px),
    repeating-linear-gradient(90deg, transparent 0 39px, rgba(34, 219, 255, .025) 39px 40px),
    #020712;
}

.command-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  min-height: 112rpx;
  padding: 18rpx 22rpx;
  border-bottom: 2rpx solid #1f6687;
  background: linear-gradient(90deg, rgba(4, 14, 26, .98), rgba(8, 31, 51, .98), rgba(4, 14, 26, .98));
  box-shadow: 0 16rpx 42rpx rgba(0, 0, 0, .3);
}

.system-mark {
  position: relative;
  width: 64rpx;
  height: 64rpx;
  margin-right: 18rpx;
  border: 2rpx solid #22dbff;
  background: rgba(34, 219, 255, .07);
  box-shadow: 0 0 24rpx rgba(34, 219, 255, .18), inset 0 0 18rpx rgba(34, 219, 255, .08);
}

.system-mark view {
  position: absolute;
  left: 14rpx;
  height: 4rpx;
  background: #22dbff;
  box-shadow: 0 0 10rpx #22dbff;
}

.system-mark view:nth-child(1) { top: 16rpx; width: 28rpx; }
.system-mark view:nth-child(2) { top: 28rpx; width: 18rpx; }
.system-mark view:nth-child(3) { top: 40rpx; width: 24rpx; }

.brand-copy {
  flex: 1;
  min-width: 0;
}

.dashboard-title {
  display: block;
  overflow: hidden;
  color: #f4fbff;
  font-size: 32rpx;
  font-weight: 900;
  line-height: 40rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dashboard-subtitle {
  display: block;
  margin-top: 5rpx;
  overflow: hidden;
  color: #6f9bb3;
  font-size: 18rpx;
  letter-spacing: 1rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-btn,
.tech-btn,
.approval-head button,
.approval-action button,
.source-link,
.modal-head button {
  margin: 0;
  border: 2rpx solid #25536d;
  color: #d4e8f1;
  background: rgba(10, 35, 55, .78);
  font-size: 22rpx;
}

.header-btn {
  flex: 0 0 auto;
  width: 92rpx;
  height: 58rpx;
}

.screen-scroll {
  height: calc(100vh - 112rpx);
}

.overview-strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  padding: 16rpx 18rpx 0;
}

.metric-card {
  min-height: 112rpx;
  padding: 18rpx 20rpx;
  border: 2rpx solid #17425e;
  background: linear-gradient(135deg, rgba(6, 22, 37, .97), rgba(8, 34, 54, .94));
}

.metric-card > text {
  display: block;
  color: #8aabbd;
  font-size: 22rpx;
}

.metric-card view {
  display: flex;
  align-items: flex-end;
  margin-top: 8rpx;
}

.metric-card .strong {
  color: #22dbff;
  font-size: 48rpx;
  line-height: 52rpx;
  font-weight: 900;
}

.metric-card view text {
  margin-left: 10rpx;
  margin-bottom: 6rpx;
  color: #6f91a4;
  font-size: 20rpx;
}

.filter-console {
  margin: 14rpx 18rpx 0;
  padding: 16rpx;
  border: 2rpx solid #17425e;
  background: rgba(6, 22, 37, .92);
}

.search-field > text,
.select-field > text {
  display: block;
  margin-bottom: 8rpx;
  color: #7399ae;
  font-size: 22rpx;
}

.search-field input,
.select-field {
  height: 66rpx;
  padding: 0 18rpx;
  border: 2rpx solid #1c4c68;
  color: #def6ff;
  background: #061521;
  font-size: 24rpx;
}

.search-field input {
  width: 100%;
}

.select-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 14rpx;
}

.select-field {
  height: auto;
  min-height: 92rpx;
  padding: 12rpx 14rpx;
}

.select-field .strong {
  display: block;
  overflow: hidden;
  color: #eefbff;
  font-size: 23rpx;
  line-height: 30rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filter-actions {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 12rpx;
  margin-top: 14rpx;
}

.tech-btn {
  height: 64rpx;
}

.tech-btn.primary {
  border-color: #2c8fb2;
  color: #f6fdff;
  background: rgba(23, 91, 122, .75);
}

.wall-heading {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 22rpx 20rpx 12rpx;
}

.signal-line {
  flex: 0 0 auto;
  width: 6rpx;
  height: 60rpx;
  background: #22dbff;
  box-shadow: 0 0 16rpx #22dbff;
}

.heading-copy {
  flex: 1;
  min-width: 0;
}

.wall-title {
  display: block;
  font-size: 32rpx;
  font-weight: 900;
}

.scope-desc {
  display: block;
  margin-top: 4rpx;
  overflow: hidden;
  color: #6c91a5;
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.online-pill {
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex: 0 0 auto;
  color: #9adbcf;
  font-size: 21rpx;
}

.online-pill view {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #23d3a0;
  box-shadow: 0 0 14rpx #23d3a0;
}

.approval-panel {
  margin: 0 18rpx 14rpx;
  border: 2rpx solid rgba(255, 80, 103, .5);
  background: rgba(37, 16, 31, .78);
}

.approval-head,
.approval-item,
.pod-title-line,
.track-meta,
.modal-head,
.modal-category-head,
.modal-order-title {
  display: flex;
  align-items: center;
}

.approval-head {
  justify-content: space-between;
  min-height: 72rpx;
  padding: 0 16rpx;
  border-bottom: 2rpx solid rgba(255, 80, 103, .2);
}

.approval-head view {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.approval-head text {
  color: #ffdce1;
  font-size: 25rpx;
  font-weight: 900;
}

.approval-head .strong {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42rpx;
  height: 42rpx;
  border-radius: 50%;
  color: #fff;
  background: #ff5067;
  font-size: 21rpx;
}

.approval-head button {
  width: 84rpx;
  height: 48rpx;
  color: #ffb3be;
}

.approval-item {
  justify-content: space-between;
  gap: 14rpx;
  padding: 16rpx;
  border-top: 2rpx solid rgba(255, 255, 255, .05);
}

.approval-item > view:first-child {
  flex: 1;
  min-width: 0;
}

.approval-no,
.approval-title,
.approval-meta {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.approval-no {
  color: #ff8fa0;
  font-size: 21rpx;
}

.approval-title {
  margin-top: 4rpx;
  color: #f2e5e9;
  font-size: 24rpx;
  font-weight: 800;
}

.approval-meta {
  margin-top: 4rpx;
  color: #a88f97;
  font-size: 20rpx;
}

.approval-action {
  display: grid;
  justify-items: end;
  gap: 8rpx;
}

.approval-action text {
  color: #ff5067;
  font-size: 23rpx;
  font-weight: 900;
}

.approval-action button {
  width: 82rpx;
  height: 46rpx;
  color: #ffb6c0;
}

.mold-wall {
  padding: 0 18rpx 28rpx;
}

.mold-pod {
  position: relative;
  margin-bottom: 16rpx;
  overflow: hidden;
  border: 2rpx solid #22658a;
  background: linear-gradient(145deg, rgba(7, 27, 45, .98), rgba(4, 17, 31, .98));
  box-shadow: inset 0 2rpx 0 rgba(89, 200, 255, .05), 0 10rpx 24rpx rgba(0, 0, 0, .22);
}

.mold-pod.has-risk {
  border-color: #6d3248;
}

.pod-head {
  display: grid;
  grid-template-columns: 76rpx minmax(0, 1fr) 110rpx;
  align-items: center;
  gap: 14rpx;
  min-height: 100rpx;
  padding: 14rpx 16rpx;
  border-bottom: 2rpx solid #164058;
  background: linear-gradient(90deg, rgba(11, 39, 61, .88), rgba(7, 27, 45, .6));
}

.pod-index {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 70rpx;
  height: 70rpx;
  border: 2rpx solid #297396;
  color: #22dbff;
  background: rgba(34, 219, 255, .06);
  font-size: 21rpx;
  font-weight: 900;
}

.pod-identity {
  min-width: 0;
}

.pod-title-line {
  min-width: 0;
  gap: 10rpx;
}

.pod-title {
  overflow: hidden;
  color: #eaf8ff;
  font-size: 32rpx;
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stage-tag {
  flex: 0 0 auto;
  padding: 5rpx 10rpx;
  border: 2rpx solid #225f7c;
  color: #91d7ef;
  background: rgba(25, 80, 107, .22);
  font-size: 20rpx;
}

.pod-subtitle {
  display: block;
  overflow: hidden;
  margin-top: 6rpx;
  color: #8ba6b4;
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pod-progress {
  min-width: 0;
  text-align: right;
}

.pod-progress text {
  color: #22dbff;
  font-size: 32rpx;
  font-weight: 900;
}

.pod-progress > view,
.track-progress > view {
  overflow: hidden;
  background: #15374a;
}

.pod-progress > view {
  height: 5rpx;
  margin-top: 6rpx;
}

.pod-progress > view view,
.track-progress > view view {
  height: 100%;
  background: linear-gradient(90deg, #3789ff, #22dbff);
  box-shadow: 0 0 10rpx #22dbff;
}

.pod-deadline {
  display: grid;
  grid-template-columns: 1fr 36rpx 1fr;
  align-items: center;
  min-height: 76rpx;
  padding: 10rpx 16rpx;
  border-bottom: 2rpx solid #12384e;
  background: rgba(5, 22, 36, .65);
}

.pod-deadline > view {
  min-width: 0;
}

.pod-deadline > view:last-child {
  text-align: right;
}

.pod-deadline text {
  display: block;
  color: #7195a8;
  font-size: 19rpx;
}

.pod-deadline .strong {
  display: inline-block;
  margin-top: 4rpx;
  color: #e7f5fa;
  font-size: 25rpx;
}

.pod-deadline em {
  margin-left: 8rpx;
  color: #23d3a0;
  font-size: 20rpx;
  font-style: normal;
}

.deadline-arrow {
  color: #3c7088 !important;
  font-size: 28rpx !important;
  text-align: center;
}

.pod-deadline .abnormal .strong,
.pod-deadline .abnormal em {
  color: #ff5067;
}

.pod-tracks {
  display: grid;
  gap: 8rpx;
  padding: 12rpx;
}

.proc-track {
  min-width: 0;
  overflow: hidden;
  border: 2rpx solid rgba(35, 177, 210, .28);
  border-left: 5rpx solid #22dbff;
  background: linear-gradient(90deg, rgba(8, 69, 78, .33), rgba(6, 25, 39, .82));
}

.proc-track.blue { border-color: rgba(55, 137, 255, .3); border-left-color: #3789ff; background: linear-gradient(90deg, rgba(24, 59, 105, .34), rgba(6, 25, 39, .82)); }
.proc-track.violet { border-color: rgba(152, 118, 255, .3); border-left-color: #9876ff; background: linear-gradient(90deg, rgba(63, 39, 104, .35), rgba(6, 25, 39, .82)); }
.proc-track.green { border-color: rgba(35, 211, 160, .3); border-left-color: #23d3a0; background: linear-gradient(90deg, rgba(18, 87, 69, .35), rgba(6, 25, 39, .82)); }
.proc-track.amber { border-color: rgba(255, 191, 71, .34); border-left-color: #ffbf47; background: linear-gradient(90deg, rgba(98, 67, 15, .38), rgba(6, 25, 39, .82)); }
.proc-track.abnormal { border-color: rgba(255, 80, 103, .52); border-left-color: #ff5067; background: linear-gradient(90deg, rgba(81, 20, 36, .55), rgba(10, 24, 38, .86)); }

.track-kind {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 58rpx;
  padding: 0 14rpx;
  border-bottom: 2rpx solid rgba(255, 255, 255, .07);
}

.track-kind text:first-child {
  color: #22dbff;
  font-size: 26rpx;
  font-weight: 900;
}

.track-kind text:last-child {
  color: #789bad;
  font-size: 20rpx;
}

.blue .track-kind text:first-child { color: #62a1ff; }
.violet .track-kind text:first-child { color: #af97ff; }
.green .track-kind text:first-child { color: #23d3a0; }
.amber .track-kind text:first-child { color: #ffbf47; }
.abnormal .track-kind text:first-child { color: #ff5067; }

.track-main {
  min-width: 0;
  padding: 12rpx 14rpx 4rpx;
}

.track-main text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-main text:first-child {
  color: #ddecf2;
  font-size: 25rpx;
  font-weight: 800;
}

.track-main text:last-child {
  margin-top: 4rpx;
  color: #7899aa;
  font-size: 20rpx;
}

.track-meta {
  gap: 10rpx;
  padding: 8rpx 14rpx 14rpx;
}

.track-meta > view {
  flex: 1;
  min-width: 0;
}

.track-meta text {
  display: block;
  color: #789bad;
  font-size: 19rpx;
}

.track-meta .strong {
  display: block;
  overflow: hidden;
  margin-top: 4rpx;
  color: #bfd2da;
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.track-progress {
  text-align: right;
}

.track-progress > text {
  color: #22dbff;
  font-size: 23rpx;
  font-weight: 900;
}

.track-progress > view {
  height: 4rpx;
  margin-top: 5rpx;
}

.track-empty,
.scope-empty,
.modal-empty {
  padding: 22rpx;
  color: #63879a;
  font-size: 22rpx;
  text-align: center;
}

.risk-text {
  color: #ff5067 !important;
  font-weight: 900 !important;
}

.state-panel {
  display: grid;
  gap: 10rpx;
  margin: 0 18rpx;
  padding: 80rpx 24rpx;
  border: 2rpx dashed #20455c;
  color: #86a6b8;
  background: rgba(6, 22, 37, .6);
  text-align: center;
}

.state-panel text:first-child {
  color: #c8e4ef;
  font-size: 28rpx;
  font-weight: 900;
}

.footer-line {
  padding: 0 20rpx 32rpx;
  color: #688da0;
  font-size: 20rpx;
  text-align: right;
}

.modal-backdrop {
  position: fixed;
  z-index: 40;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: rgba(0, 5, 11, .76);
}

.mold-modal {
  width: 100%;
  max-height: 91vh;
  overflow: hidden;
  border-top: 2rpx solid #276987;
  background: linear-gradient(145deg, rgba(8, 29, 46, .99), rgba(4, 16, 28, .99));
  box-shadow: 0 -20rpx 80rpx rgba(0, 0, 0, .55), 0 0 42rpx rgba(34, 219, 255, .08);
}

.modal-head {
  justify-content: space-between;
  gap: 18rpx;
  min-height: 112rpx;
  padding: 18rpx 22rpx;
  border-bottom: 2rpx solid #1a526d;
  background: rgba(7, 27, 43, .97);
}

.modal-head > view {
  flex: 1;
  min-width: 0;
}

.modal-head text,
.modal-order-title text:last-child {
  display: block;
  overflow: hidden;
  color: #779bad;
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modal-head .strong {
  display: block;
  overflow: hidden;
  margin-top: 6rpx;
  color: #f3fbff;
  font-size: 31rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modal-head button {
  width: 62rpx;
  height: 62rpx;
  color: #a9c6d4;
  font-size: 42rpx;
}

.modal-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2rpx;
  padding: 16rpx 18rpx 0;
}

.modal-summary view {
  min-width: 0;
  padding: 16rpx;
  border: 2rpx solid #153c52;
  background: rgba(8, 31, 48, .7);
}

.modal-summary text {
  display: block;
  color: #779bad;
  font-size: 20rpx;
}

.modal-summary .strong {
  display: block;
  margin-top: 6rpx;
  color: #22dbff;
  font-size: 34rpx;
}

.modal-scroll {
  max-height: calc(91vh - 226rpx);
  padding-bottom: env(safe-area-inset-bottom);
}

.modal-category {
  margin: 16rpx 18rpx;
  border: 2rpx solid #19445c;
  background: rgba(6, 24, 38, .78);
}

.modal-category-head {
  justify-content: space-between;
  min-height: 70rpx;
  padding: 0 16rpx;
  border-bottom: 2rpx solid #153c51;
}

.modal-category-head text {
  font-size: 26rpx;
  font-weight: 900;
}

.modal-category-head .strong {
  color: #22dbff;
  font-size: 29rpx;
}

.modal-order {
  margin: 12rpx;
  padding: 14rpx;
  border: 2rpx solid #174159;
  border-left: 5rpx solid #22dbff;
  background: #071d2e;
}

.modal-order.abnormal {
  border-color: #6c2d3e;
  border-left-color: #ff5067;
  background: linear-gradient(90deg, rgba(75, 18, 32, .43), rgba(8, 27, 42, .9));
}

.modal-order-title {
  align-items: flex-start;
  justify-content: space-between;
  gap: 14rpx;
}

.modal-order-title text:first-child {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #e4f3f9;
  font-size: 25rpx;
  font-weight: 900;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.modal-order-title text:last-child {
  flex: 1.2;
  text-align: right;
}

.order-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 14rpx;
}

.order-grid view {
  min-width: 0;
  padding: 12rpx;
  background: rgba(255, 255, 255, .035);
}

.order-grid text {
  display: block;
  color: #66899c;
  font-size: 19rpx;
}

.order-grid .strong {
  display: block;
  overflow: hidden;
  margin-top: 5rpx;
  color: #bdd1da;
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.source-link {
  width: 100%;
  height: 58rpx;
  margin-top: 12rpx;
  color: #9fdcf0;
}

button::after {
  border: 0;
}

button[disabled] {
  opacity: .55;
}
</style>
