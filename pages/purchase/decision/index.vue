<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">采购决策</text>
              <text class="page-subtitle">查看拆单组决策状态、供应商、交期和定价结果</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>决策组</text>
            </view>
          </view>
          <uni-search-bar
            v-model="moldNo"
            class="search-bar"
            radius="18"
            placeholder="搜索模具号"
            cancel-button="none"
            bg-color="#ffffff"
            @confirm="refreshList"
            @clear="refreshList"
          />
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="state-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无采购决策组</text>
        <text class="empty-desc">请调整搜索条件或下拉刷新</text>
      </view>

      <view v-else class="decision-list">
        <view v-for="(item, index) in rows" :key="item.groupId || index" class="decision-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ display(item.groupNo, '未编号决策组') }}</text>
              <text class="card-subtitle">{{ display(item.requestNo) }} · 模具 {{ display(item.moldNo) }}</text>
            </view>
            <view :class="statusClass(item.groupStatus)">
              <text>{{ display(item.decisionStatusLabel, '待决策') }}</text>
            </view>
          </view>
          <view class="supplier-line">
            <uni-icons type="person" size="17" color="#64748b" />
            <text>{{ display(item.supplierName, '尚未确定供应商') }}</text>
          </view>
          <view class="metric-grid">
            <view><text>{{ money(item.totalAmount) }}</text><text>测算金额</text></view>
            <view><text>{{ money(item.finalConfirmedPrice) }}</text><text>最终价格</text></view>
            <view><text>{{ dateText(item.deliveryDate) }}</text><text>交付日期</text></view>
          </view>
          <view class="card-foot">
            <text>{{ item.canCreateOrder ? '可生成采购订单' : display(item.orderCreateBlockReason, '查看决策详情') }}</text>
            <uni-icons type="right" size="17" color="#2563eb" />
          </view>
        </view>
      </view>
      <view class="bottom-space" />
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">采购决策详情</text>
            <text class="popup-subtitle">{{ display(detail.groupNo || activeRow.groupNo) }}</text>
          </view>
          <button class="close-btn" @click="detailPopup.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view v-if="detailLoading" class="loading-card"><uni-load-more status="loading" /></view>
        <scroll-view v-else scroll-y class="detail-scroll">
          <view class="overview-grid">
            <view><text>{{ display(detail.requestNo) }}</text><text>来源申请</text></view>
            <view><text>{{ display(detail.receiveSiteName) }}</text><text>收货点</text></view>
            <view><text>{{ number(detail.detailCount) }}</text><text>明细数</text></view>
            <view><text>{{ number(detail.totalQuantity) }}</text><text>总数量</text></view>
          </view>

          <view class="section-card">
            <text class="section-title">决策结果</text>
            <view class="info-row"><text>最终供应商</text><text>{{ display(detail.supplierName, '尚未确定') }}</text></view>
            <view class="info-row"><text>决策状态</text><text>{{ display(detail.decisionStatusLabel, '待决策') }}</text></view>
            <view class="info-row"><text>交付时间</text><text>{{ dateTime(detail.deliveryDate) }}</text></view>
            <view class="info-row"><text>测算金额</text><text>{{ money(detail.totalAmount) }}</text></view>
            <view class="info-row"><text>最终价格</text><text>{{ money(detail.finalConfirmedPrice) }}</text></view>
          </view>

          <view class="section-card">
            <text class="section-title">候选供应商</text>
            <view v-if="!candidates.length" class="inline-empty">暂无候选供应商</view>
            <view v-for="candidate in candidates" :key="candidate.partnerId" class="candidate-row">
              <view><text class="candidate-name">{{ display(candidate.partnerName) }}</text><text class="candidate-meta">排序 {{ display(candidate.rankNo) }} · {{ display(candidate.quoteStatusLabel, '未询价') }}</text></view>
              <text class="candidate-price">{{ money(candidate.price) }}</text>
            </view>
          </view>

          <view class="section-card">
            <text class="section-title">组内明细</text>
            <view v-if="!details.length" class="inline-empty">暂无组内明细</view>
            <view v-for="item in details" :key="item.requestDetailId" class="material-row">
              <text class="material-name">{{ display(item.materialName) }}</text>
              <text class="material-meta">{{ display(item.materialNo) }} · {{ display(item.specification) }}</text>
              <view><text>数量 {{ number(item.groupQuantity) }}</text><text>总价 {{ money(item.totalPrice) }}</text></view>
            </view>
          </view>
          <view class="bottom-space" />
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { purchaseDecisionApi } from '../api/purchase/decision'

const ACCESS_PERMISSIONS = ['purchase:workbench:list', 'ai:procurementConversation:purchaseUser']
const toast = useToast()
const paging = ref(null)
const detailPopup = ref(null)
const rows = ref([])
const moldNo = ref('')
const total = ref(0)
const loaded = ref(false)
const detailLoading = ref(false)
const activeRow = reactive({})
const detail = reactive({})
const candidates = computed(() => detail.candidates || [])
const details = computed(() => detail.details || [])

function display(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function number(value) {
  const valueNumber = Number(value || 0)
  return Number.isInteger(valueNumber) ? String(valueNumber) : valueNumber.toFixed(3).replace(/\.?0+$/, '')
}

function money(value) {
  if (value === null || value === undefined || value === '') return '-'
  const valueNumber = Number(value)
  return Number.isFinite(valueNumber) ? `¥${valueNumber.toFixed(2)}` : '-'
}

function dateText(value) {
  const text = display(value, '')
  return text ? text.replace('T', ' ').slice(0, 10) : '-'
}

function dateTime(value) {
  const text = display(value, '')
  return text ? text.replace('T', ' ').slice(0, 16) : '-'
}

function statusClass(status) {
  if (['completed', 'ordered', 'decision_completed'].includes(status)) return 'status-pill success'
  if (['pending_pricing', 'pending_confirmation'].includes(status)) return 'status-pill warning'
  return 'status-pill primary'
}

async function queryRows(pageNo, pageSize) {
  const response = await purchaseDecisionApi.listGroups({ moldNo: moldNo.value, pageNum: pageNo, pageSize })
  loaded.value = true
  if (response.code !== API_CODE_SUCCESS) {
    paging.value?.complete(false)
    toast.showErrorToast(response.message)
    return
  }
  const data = Array.isArray(response.data) ? response.data : (response.data?.rows || response.rows || [])
  total.value = Number(response.total ?? response.data?.total ?? data.length)
  paging.value?.complete(data)
}

function refreshList() {
  paging.value?.reload()
}

async function openDetail(row) {
  Object.assign(activeRow, row)
  Object.keys(detail).forEach((key) => delete detail[key])
  detailLoading.value = true
  detailPopup.value?.open()
  const response = await purchaseDecisionApi.getDetail(row.groupId)
  detailLoading.value = false
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message)
    return
  }
  Object.assign(detail, response.data || {})
}

onLoad(() => {
  if (!authGuard(ACCESS_PERMISSIONS)) return
  setTimeout(refreshList, 0)
})
</script>

<style lang="scss" scoped>
.page { height: 100vh; background: #f4f7fb; color: #172033; }
.page-paging { height: 100%; }
.top-panel { padding: 24rpx 24rpx 10rpx; }
.summary-card { display: flex; align-items: center; justify-content: space-between; padding: 28rpx; background: #fff; border-radius: 16rpx; box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, .06); }
.summary-main { display: flex; flex-direction: column; min-width: 0; }
.page-title { font-size: 36rpx; font-weight: 700; }
.page-subtitle { margin-top: 8rpx; color: #64748b; font-size: 24rpx; }
.summary-badge { flex: 0 0 112rpx; height: 96rpx; margin-left: 20rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fff7ed; border-radius: 12rpx; color: #c2410c; }
.summary-badge text:first-child { font-size: 34rpx; font-weight: 700; }
.summary-badge text:last-child { font-size: 21rpx; }
.search-bar { margin-top: 14rpx; }
.decision-list { padding: 6rpx 24rpx 0; }
.decision-card, .state-card { margin-bottom: 20rpx; padding: 26rpx; background: #fff; border-radius: 16rpx; box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, .05); }
.card-head, .popup-head, .candidate-row { display: flex; justify-content: space-between; align-items: flex-start; }
.card-main { min-width: 0; display: flex; flex-direction: column; }
.card-title { font-size: 30rpx; font-weight: 700; }
.card-subtitle, .candidate-meta, .material-meta { margin-top: 8rpx; color: #64748b; font-size: 23rpx; }
.status-pill { flex-shrink: 0; margin-left: 16rpx; padding: 7rpx 14rpx; border-radius: 8rpx; font-size: 22rpx; background: #eff6ff; color: #2563eb; }
.status-pill.success { background: #ecfdf5; color: #16a34a; }
.status-pill.warning { background: #fff7ed; color: #d97706; }
.supplier-line { display: flex; align-items: center; gap: 8rpx; margin-top: 24rpx; color: #475569; font-size: 25rpx; }
.metric-grid, .overview-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12rpx; margin-top: 22rpx; }
.metric-grid view, .overview-grid view { min-width: 0; padding: 18rpx 10rpx; text-align: center; background: #f8fafc; border-radius: 10rpx; }
.metric-grid text, .overview-grid text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.metric-grid text:first-child, .overview-grid text:first-child { font-weight: 700; font-size: 25rpx; }
.metric-grid text:last-child, .overview-grid text:last-child { margin-top: 5rpx; color: #94a3b8; font-size: 21rpx; }
.card-foot { display: flex; justify-content: flex-end; align-items: center; gap: 6rpx; margin-top: 20rpx; color: #2563eb; font-size: 23rpx; }
.state-card { margin: 20rpx 24rpx; display: flex; flex-direction: column; align-items: center; color: #64748b; }
.empty-title { margin-top: 12rpx; font-weight: 600; }.empty-desc { margin-top: 8rpx; font-size: 23rpx; }
.detail-panel { height: 84vh; border-radius: 24rpx 24rpx 0 0; overflow: hidden; }
.popup-head { padding: 26rpx 28rpx; border-bottom: 1rpx solid #e2e8f0; }
.popup-title, .popup-subtitle { display: block; }.popup-title { font-size: 32rpx; font-weight: 700; }.popup-subtitle { margin-top: 5rpx; color: #64748b; font-size: 23rpx; }
.close-btn { width: 64rpx; height: 64rpx; padding: 0; line-height: 64rpx; background: transparent; }.close-btn::after { border: 0; }
.detail-scroll { height: calc(84vh - 118rpx); background: #f4f7fb; }
.overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 24rpx; }
.section-card { margin: 0 24rpx 20rpx; padding: 26rpx; background: #fff; border-radius: 14rpx; }
.section-title { display: block; margin-bottom: 16rpx; font-size: 28rpx; font-weight: 700; }
.info-row { display: flex; justify-content: space-between; gap: 24rpx; padding: 15rpx 0; border-bottom: 1rpx solid #f1f5f9; font-size: 24rpx; }.info-row text:first-child { color: #64748b; }.info-row text:last-child { text-align: right; }
.candidate-row { padding: 18rpx 0; border-bottom: 1rpx solid #f1f5f9; }.candidate-name { display: block; font-size: 25rpx; font-weight: 600; }.candidate-price { color: #d97706; font-weight: 700; }
.material-row { padding: 18rpx 0; border-bottom: 1rpx solid #f1f5f9; }.material-name, .material-meta { display: block; }.material-name { font-weight: 600; }.material-row view { display: flex; justify-content: space-between; margin-top: 12rpx; color: #475569; font-size: 23rpx; }
.inline-empty, .loading-card { padding: 34rpx 0; text-align: center; color: #94a3b8; font-size: 24rpx; }.bottom-space { height: 40rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
