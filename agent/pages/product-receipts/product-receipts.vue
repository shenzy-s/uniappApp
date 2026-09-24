<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view>
        <view class="title">产品入库</view>
        <view class="sub">选择已完工未入库数量，确认后生成本地入库草稿</view>
      </view>
      <view class="refresh" @tap="loadPending">刷新</view>
    </view>

    <view class="notice">U9 对接暂未启用，本次操作只生成本地入库单，后续可按正常入库单和备损件入库单分别对接。</view>

    <view class="section filters">
      <picker mode="date" :value="workDate" @change="onDateChange">
        <view class="picker">完工日期：{{ workDate }} <text>›</text></view>
      </picker>
    </view>

    <view class="section">
      <view class="section-head">
        <view class="section-title">已完工未入库</view>
        <view class="section-note">{{ pending.length }} 条</view>
      </view>
      <view v-if="loading" class="empty">正在读取完工信息...</view>
      <view v-else-if="!pending.length" class="empty">暂无已完工未入库信息</view>
      <view v-for="item in pending" :key="item.plan_id" class="pending-row" :class="{ selected: item.selected }">
        <view class="row-top">
          <view class="check" :class="{ checked: item.selected }" @tap="toggleItem(item)">{{ item.selected ? '✓' : '' }}</view>
          <view class="row-main" @tap="toggleItem(item)">
            <view class="row-title">{{ item.plan_no }} · {{ item.product_code }}</view>
            <view class="row-meta">{{ item.product_name }} · {{ item.line_code }} {{ item.line_name }}</view>
            <view class="row-meta">完工 {{ item.completed_quantity }} · 已入库 {{ item.generated_quantity }} · 可入库 {{ item.available_quantity }}</view>
          </view>
        </view>
        <view class="quantity-row">
          <view class="quantity-label">确认入库数量</view>
          <input class="quantity-input" v-model="item.requestedQuantity" type="number" @tap.stop />
          <view class="quantity-limit">最多 {{ item.available_quantity }}</view>
        </view>
        <view v-if="item.selected && validQuantity(item)" class="split-hint">
          正常入库 {{ normalQuantity(item) }} · 备损件入库 {{ spareQuantity(item) }}
        </view>
      </view>
      <button class="primary" :disabled="submitting || !selectedItems.length" @tap="confirmGenerate">{{ submitting ? '正在生成' : '确认生成入库单' }}</button>
    </view>

    <view v-if="createdReceipts.length" class="section">
      <view class="section-head">
        <view class="section-title">本次生成结果</view>
        <view class="section-note">待对接 U9</view>
      </view>
      <view v-for="receipt in createdReceipts" :key="receipt.id" class="receipt-row">
        <view class="row-main">
          <view class="row-title">{{ receipt.normal_quantity > 0 ? '正常入库单' : '备损件入库单' }} · {{ receipt.receipt_no }}</view>
          <view class="row-meta">{{ receipt.plan_no }} · {{ receipt.product_code }} {{ receipt.product_name }}</view>
        </view>
        <view class="receipt-quantity">{{ receipt.normal_quantity + receipt.spare_quantity }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendPendingWarehouseReceipts, generateBackendWarehouseReceipts } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager'].includes(user.role)))
const workDate = ref(localDate())
const pending = ref([])
const createdReceipts = ref([])
const loading = ref(false)
const submitting = ref(false)
const selectedItems = computed(() => pending.value.filter((item) => item.selected))

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadPending()
})

function localDate() {
  const now = new Date()
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0')
}

async function loadPending() {
  loading.value = true
  try {
    const rows = await getBackendPendingWarehouseReceipts({ workDate: workDate.value })
    pending.value = (rows || []).map((item) => ({ ...item, selected: false, requestedQuantity: item.available_quantity }))
  } catch (error) {
    pending.value = []
    uni.showToast({ title: error.message || '完工入库信息加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function onDateChange(event) {
  workDate.value = event.detail.value
  createdReceipts.value = []
  void loadPending()
}

function toggleItem(item) { item.selected = !item.selected }
function quantity(item) { return Number(item.requestedQuantity) }
function validQuantity(item) { return Number.isInteger(quantity(item)) && quantity(item) > 0 && quantity(item) <= Number(item.available_quantity) }
function normalQuantity(item) { return Math.min(quantity(item), Number(item.normal_available_quantity || 0)) }
function spareQuantity(item) { return Math.max(quantity(item) - normalQuantity(item), 0) }

function confirmGenerate() {
  if (selectedItems.value.some((item) => !validQuantity(item))) return uni.showToast({ title: '请填写不超过可入库数量的正整数', icon: 'none' })
  const total = selectedItems.value.reduce((sum, item) => sum + quantity(item), 0)
  uni.showModal({
    title: '确认生成入库单',
    content: '共确认 ' + selectedItems.value.length + ' 条完工信息，入库数量 ' + total + '。超出计划数量的部分将生成备损件入库单。',
    success: async (result) => {
      if (!result.confirm) return
      submitting.value = true
      try {
        const response = await generateBackendWarehouseReceipts({
          work_date: workDate.value,
          items: selectedItems.value.map((item) => ({ plan_id: item.plan_id, quantity: quantity(item), qualified: true }))
        })
        createdReceipts.value = response.receipts || []
        uni.showToast({ title: '本地入库单已生成', icon: 'success' })
        await loadPending()
      } catch (error) {
        uni.showToast({ title: error.message || '入库单生成失败', icon: 'none' })
      } finally {
        submitting.value = false
      }
    }
  })
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { display: flex; align-items: flex-start; justify-content: space-between; margin: 4rpx 4rpx 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; }
.refresh { padding: 10rpx; color: #4d6bfe; font-size: 25rpx; }
.notice { margin-bottom: 18rpx; padding: 18rpx 20rpx; border-left: 6rpx solid #4d6bfe; background: #edf1ff; color: #46536a; font-size: 23rpx; line-height: 1.5; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.section-note { color: #8c959f; font-size: 22rpx; }
.picker { height: 76rpx; line-height: 76rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #4b535c; font-size: 25rpx; }
.picker text { float: right; color: #aab1ba; font-size: 34rpx; }
.pending-row, .receipt-row { padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.pending-row:last-of-type, .receipt-row:last-child { border-bottom: 0; }
.pending-row.selected { background: #fafbff; }
.row-top { display: flex; align-items: flex-start; }
.check { width: 40rpx; height: 40rpx; line-height: 40rpx; margin: 2rpx 16rpx 0 0; border: 2rpx solid #b7bec8; border-radius: 6rpx; color: #fff; font-size: 28rpx; text-align: center; box-sizing: border-box; }
.check.checked { border-color: #1f2329; background: #1f2329; }
.row-main { min-width: 0; flex: 1; }
.row-title { overflow: hidden; color: #1f2329; font-size: 26rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.row-meta { margin-top: 7rpx; overflow: hidden; color: #8c959f; font-size: 22rpx; text-overflow: ellipsis; white-space: nowrap; }
.quantity-row { display: flex; align-items: center; margin: 16rpx 0 0 56rpx; }
.quantity-label { color: #66707a; font-size: 23rpx; }
.quantity-input { width: 150rpx; height: 60rpx; margin-left: auto; padding: 0 14rpx; box-sizing: border-box; border-radius: 8rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; text-align: right; }
.quantity-limit { width: 130rpx; margin-left: 12rpx; color: #8c959f; font-size: 21rpx; text-align: right; }
.split-hint { margin: 10rpx 0 0 56rpx; color: #4d6bfe; font-size: 22rpx; }
.receipt-row { display: flex; align-items: center; justify-content: space-between; }
.receipt-quantity { margin-left: 16rpx; color: #1f2329; font-size: 28rpx; font-weight: 600; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
.primary { width: 100%; height: 76rpx; margin-top: 18rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
