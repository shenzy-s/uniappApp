<template>
  <view class="page">
    <workbench-reminder />
    <scroll-view scroll-y class="page-scroll">
      <view class="hero-card">
        <text class="hero-title">修改发货单</text>
        <text class="hero-desc">提交后由供应商确认，确认期间该发货单不能入库</text>
      </view>

      <view class="form-card">
        <view class="field-block">
          <text class="label required">供应商</text>
          <view class="picker-box" @click="openSupplierPicker">
            <text class="picker-text">{{ textOf(form.partnerName, '请选择供应商') }}</text>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </view>
        </view>

        <view class="field-block">
          <text class="label required">可修改发货单</text>
          <view class="picker-box" @click="openDeliveryPicker">
            <text class="picker-text">{{ textOf(form.deliveryNo, '请选择发货单') }}</text>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </view>
        </view>

        <view class="field-block">
          <text class="label">物流单号</text>
          <uni-easyinput v-model="form.logisticsNo" placeholder="请输入物流单号" :input-border="false" :styles="inputStyles" />
        </view>

        <view class="field-block">
          <text class="label">预计到货日期</text>
          <uni-easyinput v-model="form.expectedArrivalTime" placeholder="YYYY-MM-DD" :input-border="false" :styles="inputStyles" />
        </view>

        <view class="field-block">
          <text class="label required">修改原因</text>
          <uni-easyinput
            v-model="form.changeReason"
            type="textarea"
            :maxlength="500"
            placeholder="请填写修改原因"
            :input-border="false"
            :styles="inputStyles"
          />
        </view>
      </view>

      <view class="section-head">
        <text class="section-title">发货明细</text>
        <text class="section-tip">{{ details.length ? `共 ${details.length} 条，可修改数量和备注` : '请选择发货单' }}</text>
      </view>

      <view v-if="loading" class="state-card"><text>正在加载...</text></view>
      <view v-else-if="!details.length" class="state-card empty">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text>暂无发货明细</text>
      </view>
      <view v-else class="detail-list">
        <view v-for="item in details" :key="item.id" class="detail-card">
          <view class="detail-head">
            <view class="detail-main">
              <text class="detail-title">{{ textOf(item.materialName || item.materialNo) }}</text>
              <text class="detail-sub">{{ [item.materialNo, item.specification, item.unit].filter(has).join(' / ') || '-' }}</text>
            </view>
            <uni-tag :text="`原 ${numText(item.originalQty, 3)}`" type="default" size="small" :circle="true" />
          </view>
          <view class="field-block compact">
            <text class="label required">修改后发货数量</text>
            <uni-easyinput v-model="item.deliveryQtyText" type="digit" placeholder="请输入数量" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block compact">
            <text class="label">明细备注</text>
            <uni-easyinput v-model="item.remark" placeholder="可选" :input-border="false" :styles="inputStyles" />
          </view>
        </view>
      </view>
      <view class="bottom-space" />
    </scroll-view>

    <view class="submit-bar">
      <button class="submit-btn" :disabled="submitting" @click="submitModify">
        {{ submitting ? '提交中...' : '提交修改申请' }}
      </button>
    </view>

    <uni-popup ref="supplierPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view><text class="popup-title">选择供应商</text><text class="popup-subtitle">选择后加载可修改发货单</text></view>
          <button class="popup-close" @click="supplierPopup?.close?.()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <uni-search-bar v-model="supplierKeyword" radius="18" placeholder="搜索供应商" cancel-button="none" @confirm="searchSuppliers" @clear="searchSuppliers" />
        <scroll-view scroll-y class="option-list">
          <view v-for="item in filteredSuppliers" :key="item.id" class="option-card" @click="selectSupplier(item)">
            <view><text class="option-title">{{ textOf(item.partnerName) }}</text><text class="option-sub">{{ textOf(item.partnerCode, '供应商') }}</text></view>
            <uni-icons type="right" size="18" color="#94a3b8" />
          </view>
          <view v-if="!filteredSuppliers.length" class="state-card empty"><text>暂无供应商</text></view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="deliveryPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view><text class="popup-title">选择发货单</text><text class="popup-subtitle">仅显示允许发起修改的发货单</text></view>
          <button class="popup-close" @click="deliveryPopup?.close?.()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="option-list">
          <view v-for="item in deliveryOptions" :key="item.id" class="option-card" @click="selectDelivery(item)">
            <view><text class="option-title">{{ textOf(item.deliveryNo) }}</text><text class="option-sub">{{ textOf(item.purchaseOrderNo || item.orderNo, '采购发货单') }}</text></view>
            <uni-icons type="right" size="18" color="#94a3b8" />
          </view>
          <view v-if="!deliveryOptions.length" class="state-card empty"><text>暂无可修改发货单</text></view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from './constants/app'
import { materialIOApi } from './api/warehouse/materialIO'
import { useToast } from './hooks/useToast'
import { authGuard } from './router/guard'

const toast = useToast()
const supplierPopup = ref(null)
const deliveryPopup = ref(null)
const suppliers = ref([])
const deliveryOptions = ref([])
const details = ref([])
const supplierKeyword = ref('')
const loading = ref(false)
const submitting = ref(false)
const form = reactive({
  partnerId: null,
  partnerName: '',
  deliveryId: null,
  deliveryNo: '',
  logisticsNo: '',
  expectedArrivalTime: '',
  originalLogisticsNo: '',
  originalExpectedArrivalTime: '',
  changeReason: ''
})
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', borderRadius: '16rpx', color: '#0f172a' }
const filteredSuppliers = computed(() => {
  const keyword = trim(supplierKeyword.value).toLowerCase()
  if (!keyword) return suppliers.value
  return suppliers.value.filter((item) => [item.partnerName, item.partnerCode].some((value) => trim(value).toLowerCase().includes(keyword)))
})

function trim(value) { return value == null ? '' : String(value).trim() }
function has(value) { return trim(value).length > 0 }
function textOf(value, fallback = '-') { return has(value) ? trim(value) : fallback }
function numberOf(value) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : 0 }
function numText(value, precision = 2) { return numberOf(value).toFixed(precision).replace(/\.?0+$/, '') || '0' }
function normalizeSupplier(item = {}) {
  return { id: item.id, partnerName: item.partnerName ?? item.partner_name ?? '', partnerCode: item.partnerCode ?? item.partner_code ?? '' }
}
function normalizeDelivery(item = {}) {
  return { ...item, id: item.id, deliveryNo: item.deliveryNo ?? item.delivery_no ?? '', purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no ?? '' }
}
function normalizeDetail(item = {}) {
  const quantity = numberOf(item.deliveryQty ?? item.delivery_qty)
  return {
    id: item.id,
    materialNo: item.materialNo ?? item.material_no ?? '',
    materialName: item.materialName ?? item.material_name ?? '',
    specification: item.specification ?? '',
    unit: item.unit ?? '',
    originalQty: quantity,
    originalRemark: item.remark ?? '',
    deliveryQtyText: numText(quantity, 3),
    remark: item.remark ?? ''
  }
}

function openSupplierPicker() {
  supplierKeyword.value = ''
  supplierPopup.value?.open?.('bottom')
}
async function searchSuppliers() { await loadSuppliers(supplierKeyword.value) }
async function selectSupplier(item) {
  form.partnerId = item.id
  form.partnerName = item.partnerName
  form.deliveryId = null
  form.deliveryNo = ''
  deliveryOptions.value = []
  details.value = []
  supplierPopup.value?.close?.()
  await loadDeliveries(true)
}
async function openDeliveryPicker() {
  if (!form.partnerId) return toast.showToast('请先选择供应商')
  if (!deliveryOptions.value.length) await loadDeliveries(false)
  deliveryPopup.value?.open?.('bottom')
}
async function selectDelivery(item) {
  form.deliveryId = item.id
  form.deliveryNo = item.deliveryNo
  deliveryPopup.value?.close?.()
  await loadPreview(item.id)
}
async function loadSuppliers(keyword = '') {
  const res = await materialIOApi.listProcureSuppliers(keyword, 1000)
  if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '加载供应商失败')
  suppliers.value = (res.data || []).map(normalizeSupplier)
}
async function loadDeliveries(showTips = false) {
  if (!form.partnerId) return
  const res = await materialIOApi.listModifiableSupplierDeliveries(form.partnerId)
  if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '加载可修改发货单失败')
  deliveryOptions.value = (res.data || []).map(normalizeDelivery)
  if (showTips && !deliveryOptions.value.length) toast.showToast('该供应商暂无可修改发货单')
}
async function loadPreview(deliveryId) {
  loading.value = true
  try {
    const res = await materialIOApi.getSupplierDeliveryModifyPreview(deliveryId)
    if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '加载发货单失败')
    const data = res.data || {}
    form.deliveryNo = data.deliveryNo ?? data.delivery_no ?? form.deliveryNo
    form.logisticsNo = data.logisticsNo ?? data.logistics_no ?? ''
    form.expectedArrivalTime = trim(data.expectedArrivalTime ?? data.expected_arrival_time).slice(0, 10)
    form.originalLogisticsNo = form.logisticsNo
    form.originalExpectedArrivalTime = form.expectedArrivalTime
    details.value = (data.detailList ?? data.detail_list ?? []).map(normalizeDetail)
  } finally {
    loading.value = false
  }
}
function validate() {
  if (!form.partnerId) return toast.showToast('请选择供应商'), false
  if (!form.deliveryId) return toast.showToast('请选择发货单'), false
  if (!trim(form.changeReason)) return toast.showToast('请填写修改原因'), false
  if (!details.value.length) return toast.showToast('该发货单缺少明细'), false
  const invalid = details.value.find((item) => !trim(item.deliveryQtyText) || Number(item.deliveryQtyText) < 0 || !Number.isFinite(Number(item.deliveryQtyText)))
  if (invalid) return toast.showToast(`请检查 ${textOf(invalid.materialName || invalid.materialNo)} 的发货数量`), false
  const detailChanged = details.value.some((item) => numberOf(item.deliveryQtyText) !== numberOf(item.originalQty) || trim(item.remark) !== trim(item.originalRemark))
  const headerChanged = trim(form.logisticsNo) !== trim(form.originalLogisticsNo) || trim(form.expectedArrivalTime) !== trim(form.originalExpectedArrivalTime)
  if (!detailChanged && !headerChanged) return toast.showToast('请至少修改一项发货单内容'), false
  return true
}
function submitModify() {
  if (!validate()) return
  uni.showModal({
    title: '提交修改申请',
    content: '提交后需要供应商确认，确认期间该发货单不能入库。是否提交？',
    confirmText: '确认提交',
    success: async ({ confirm }) => {
      if (!confirm) return
      submitting.value = true
      try {
        const res = await materialIOApi.submitSupplierDeliveryModify(form.deliveryId, {
          logisticsNo: trim(form.logisticsNo) || null,
          expectedArrivalTime: trim(form.expectedArrivalTime) || null,
          changeReason: trim(form.changeReason),
          detailList: details.value.map((item) => ({ id: item.id, deliveryQty: numberOf(item.deliveryQtyText), remark: trim(item.remark) || null }))
        })
        if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '提交修改申请失败')
        toast.showSuccessToast(res.message || '已提交发货单修改申请，等待供应商确认')
        setTimeout(() => uni.navigateBack(), 500)
      } finally {
        submitting.value = false
      }
    }
  })
}

onLoad(async () => {
  const passed = await authGuard(['material:inbound:modifyDelivery'])
  if (!passed) return
  await loadSuppliers()
})
</script>

<style scoped>
.page { min-height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); background: #f4f7fb; }
.page-scroll { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; padding-bottom:env(safe-area-inset-bottom); box-sizing:border-box; }
.hero-card, .form-card, .detail-card, .state-card { margin: 20rpx 24rpx 0; padding: 24rpx; background: #fff; border: 2rpx solid #dbe5f1; border-radius: 20rpx; box-sizing: border-box; }
.hero-title, .section-title, .popup-title { display: block; color: #0f172a; font-size: 32rpx; font-weight: 800; }
.hero-desc, .section-tip, .popup-subtitle, .detail-sub, .option-sub { display: block; margin-top: 8rpx; color: #64748b; font-size: 23rpx; line-height: 1.45; }
.field-block + .field-block { margin-top: 22rpx; }
.field-block.compact { margin-top: 18rpx; }
.label { display: block; margin-bottom: 10rpx; color: #334155; font-size: 25rpx; font-weight: 700; }
.label.required::before { content: '*'; margin-right: 4rpx; color: #ef4444; }
.picker-box { min-height: 84rpx; padding: 0 20rpx; border: 2rpx solid #dbe5f1; border-radius: 16rpx; background: #f8fafc; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; }
.picker-text { color: #0f172a; font-size: 27rpx; }
.section-head { margin: 24rpx 26rpx 0; }
.detail-list { padding-bottom: 4rpx; }
.detail-head, .popup-head, .option-card { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.detail-main { flex: 1; min-width: 0; }
.detail-title, .option-title { display: block; color: #0f172a; font-size: 28rpx; font-weight: 750; }
.state-card { color: #64748b; text-align: center; }
.state-card.empty { display: flex; flex-direction: column; align-items: center; gap: 10rpx; }
.bottom-space { height: 150rpx; }
.submit-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); background: rgba(255,255,255,.96); border-top: 2rpx solid #e2e8f0; }
.submit-btn { height: 88rpx; margin: 0; border: 0; border-radius: 18rpx; background: #2f7df6; color: #fff; font-size: 28rpx; font-weight: 800; line-height: 88rpx; }
.submit-btn::after, .popup-close::after { border: 0; }
.submit-btn[disabled] { opacity: .6; }
.popup-panel { height: 72vh; padding: 24rpx; border-radius: 28rpx 28rpx 0 0; box-sizing: border-box; }
.popup-head { align-items: center; }
.popup-close { width: 64rpx; height: 64rpx; margin: 0; padding: 0; border: 0; background: transparent; line-height: 64rpx; }
.option-list { height: calc(72vh - 180rpx); }
.option-card { align-items: center; margin-top: 14rpx; padding: 22rpx; border: 2rpx solid #dbe5f1; border-radius: 18rpx; background: #fff; }
</style>
