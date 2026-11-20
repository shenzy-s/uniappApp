<template>
  <view v-if="canAccess" class="page">
    <view class="panel filter-panel">
      <view class="filter-grid">
        <view class="filter-field"><text class="filter-label">日期</text><picker mode="date" :value="selectedDate" @change="onDateChange"><view class="filter-picker"><text>{{ selectedDate || '选择日期' }}</text><text>⌄</text></view></picker></view>
        <view class="filter-field"><text class="filter-label">产线</text><picker :range="lineLabels" :value="lineIndex" @change="onLineChange"><view class="filter-picker"><text>{{ selectedLine ? selectedLine.name : '请选择产线' }}</text><text>⌄</text></view></picker></view>
      </view>
      <text v-if="savedOrderNumber" class="saved-order">已保存调整单 {{ savedOrderNumber }}</text>
    </view>
    <view v-if="locked && !loading" class="readonly-box">{{ lockReason || '该日期的调整单仅支持查看' }}</view>
    <view v-if="errorMessage" class="error-box">{{ errorMessage }}</view>

    <view class="section-title">未修改产品</view>
    <view v-if="rows.length" class="product-list">
      <view v-for="row in rows" :key="row.is_unassigned ? 'unassigned' : row.product_code" class="product-card" :class="{ adjusted: row.adjusted }">
        <view class="product-card-head"><view class="product-identity"><text class="product-code">{{ row.product_code || '未录入产品编号' }}</text><text class="product-name">{{ row.product_name || (row.is_unassigned ? '计数时未扫码的生产数量' : '未录入产品名称') }}</text></view><view class="quantity-block"><text>生产数量</text><text class="quantity-value">{{ row.quantity }}</text></view></view>
        <view v-if="row.is_unassigned && !row.product_code" class="form-row"><text class="field-label">产品编号</text><view class="product-code-entry" :class="{ disabled: locked || assigningUnassignedCode }" @tap="openUnassignedProductCode(row)">{{ row.product_code || '点击选择产品编号' }}<text class="picker-arrow">⌄</text></view></view>
        <template v-if="!row.is_unassigned || row.product_code">
          <view class="form-row"><text class="field-label">数量调整</text><input class="field-input" type="number" min="1" placeholder="输入数量" :disabled="locked" :value="row.adjustment_quantity || ''" @input="onQuantityInput(row, $event)" /></view>
          <view class="form-row"><text class="field-label">调整方向</text><view class="direction-group"><view class="direction-button increase" :class="{ selected: row.adjusted && row.direction === 'increase', disabled: locked }" @tap="markAdjustment(row, 'increase')">调增</view><view class="direction-button decrease" :class="{ selected: row.adjusted && row.direction === 'decrease', disabled: locked }" @tap="markAdjustment(row, 'decrease')">调减</view></view></view>
          <view class="form-row"><text class="field-label">修正数量</text><text class="corrected-value">{{ correctedQuantity(row) }}</text></view>
          <view class="form-row"><text class="field-label">备注</text><input v-if="row.adjusted" class="field-input" placeholder="填写备注" :disabled="locked" :value="row.note" @input="onNoteInput(row, $event)" /><text v-else class="note-placeholder">确认调整后填写</text></view>
          <view v-if="row.adjusted && !locked" class="card-actions"><button class="small-button cancel" :disabled="savingCodes.includes(rowKey(row))" @tap="cancelDraft(row)">取消</button><button class="small-button save" :disabled="savingCodes.includes(rowKey(row))" @tap="saveProduct(row)">{{ savingCodes.includes(rowKey(row)) ? '保存中' : '保存' }}</button></view>
        </template>
      </view>
    </view>
    <view v-else class="panel empty-row">{{ loading ? '正在读取产线产品计数…' : '当前产线暂无未修改产品' }}</view>

    <view class="section-title">已修改产品</view>
    <view v-if="savedAdjustments.length" class="saved-list">
      <view v-for="item in savedAdjustments" :key="item.event_id" class="saved-card">
        <view class="saved-card-head"><view class="saved-identity"><text class="saved-field-label">调整单编号</text><text class="adjustment-number">{{ item.adjustment_id || '—' }}</text></view><view class="saved-identity saved-identity-right"><text class="saved-field-label">产品编码</text><text class="saved-product-code">{{ item.product_code }}</text></view></view>
        <view class="saved-detail-grid">
          <view class="saved-detail"><text>修正前数量</text><text class="saved-field-value">{{ item.original_quantity == null ? '—' : item.original_quantity }}</text></view>
          <view class="saved-detail"><text>修正后数量</text><text class="saved-field-value corrected-value">{{ item.corrected_quantity == null ? '—' : item.corrected_quantity }}</text></view>
          <view class="saved-detail full"><text>备注</text><text class="saved-field-value">{{ item.note || '—' }}</text></view>
          <view class="saved-detail"><text>修正时间</text><text class="saved-field-value">{{ formatDateTime(item.corrected_at) }}</text></view>
          <view class="saved-detail"><text>录入人员</text><text class="saved-field-value">{{ item.operator_name || '—' }}</text></view>
        </view>
        <view v-if="!locked" class="card-actions"><button class="small-button cancel-revision" :disabled="cancellingIds.includes(item.event_id)" @tap="cancelSaved(item)">{{ cancellingIds.includes(item.event_id) ? '处理中' : '取消修正' }}</button></view>
      </view>
    </view>
    <view v-else class="panel empty-row">{{ loading ? '正在读取已修改产品…' : '暂无已修改产品' }}</view>

    <view v-if="productCodeModalVisible" class="modal-mask">
      <view class="product-code-modal">
        <text class="modal-title">补录产品编码</text>
        <text class="modal-description">可输入产品编号或名称筛选，也可直接从下拉列表选择</text>
        <text class="modal-field-label">产品编码</text>
        <view v-if="productOptions.length" class="product-combobox">
          <input v-model="productKeyword" class="product-code-input" placeholder="输入或选择产品编号" @focus="productDropdownVisible = true" @input="productDropdownVisible = true" />
          <scroll-view v-if="productDropdownVisible" class="product-dropdown" scroll-y>
            <view v-for="product in filteredProductOptions" :key="productCodeOf(product)" class="product-option" @tap="selectProductOption(product)">{{ productOptionLabel(product) }}</view>
            <view v-if="!filteredProductOptions.length" class="product-option empty-option">没有匹配的产品</view>
          </scroll-view>
        </view>
        <view v-else class="product-code-picker unavailable">{{ productPickerLoading ? '正在加载产品列表…' : (productPickerError || '暂无可选产品编码') }}</view>
        <view class="modal-actions">
          <button class="modal-button cancel" :disabled="assigningUnassignedCode" @tap="closeProductCodeModal">取消</button>
          <button class="modal-button confirm" :disabled="assigningUnassignedCode || productPickerLoading || !productOptions.length" @tap="confirmUnassignedProductCode">{{ assigningUnassignedCode ? '提交中…' : '确定' }}</button>
        </view>
      </view>
    </view>
  </view>
  <view v-else class="forbidden">当前账号没有调整单权限</view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  assignBackendUnassignedProductCode,
  cancelBackendProductionAdjustment,
  getBackendLines,
  getBackendProducts,
  getBackendProductionAdjustmentOptions,
  submitBackendProductionAdjustments
} from '../../api/agentback'

initUserStore()
const user = ref(getCurrentUser())
const lines = ref([])
const rows = ref([])
const savedAdjustments = ref([])
const lineIndex = ref(0)
const loading = ref(false)
const locked = ref(false)
const lockReason = ref('')
const shiftId = ref(null)
const workDate = ref(null)
const selectedDate = ref('')
const errorMessage = ref('')
const savingCodes = ref([])
const cancellingIds = ref([])
const assigningUnassignedCode = ref(false)
const productOptions = ref([])
const productCodeModalVisible = ref(false)
const productPickerLoading = ref(false)
const productPickerError = ref('')
const selectedProductOptionIndex = ref(0)
const productKeyword = ref('')
const productDropdownVisible = ref(false)
const pendingUnassignedRow = ref(null)
let lineRowsRequestId = 0
const canAccess = computed(() => !!(user.value && ['admin', 'administrator', 'system_admin', 'manager'].includes(user.value.role)))
const lineLabels = computed(() => lines.value.map((line) => line.name || line.code || '产线'))
const productOptionLabels = computed(() => productOptions.value.map((product) => {
  const code = String(product.code || product.product_code || '').trim()
  const name = String(product.name || product.product_name || '').trim()
  return name ? `${code} - ${name}` : code
}))
const selectedProductOptionLabel = computed(() => productOptionLabels.value[selectedProductOptionIndex.value] || '')
const filteredProductOptions = computed(() => {
  const keyword = String(productKeyword.value || '').trim().toLowerCase()
  if (!keyword) return productOptions.value
  return productOptions.value.filter((product) => productOptionLabel(product).toLowerCase().includes(keyword))
})
const selectedLine = computed(() => lines.value[lineIndex.value] || null)
const savedOrderNumber = computed(() => savedAdjustments.value.find((item) => item.adjustment_id)?.adjustment_id || '')

function codeOf(line) {
  return String(line && line.code || '').replace(/^LINE-/i, '').toUpperCase()
}

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).replace('T', ' ').slice(0, 16)
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function loadRows() {
  user.value = getCurrentUser()
  if (!canAccess.value) return
  loading.value = true
  errorMessage.value = ''
  try {
    const list = await getBackendLines()
    const previous = codeOf(selectedLine.value)
    lines.value = (list || []).filter((line) => line.status === 'active')
    const previousIndex = lines.value.findIndex((line) => codeOf(line) === previous)
    const defaultIndex = lines.value.findIndex((line) => codeOf(line) === 'A')
    lineIndex.value = previousIndex >= 0 ? previousIndex : (defaultIndex >= 0 ? defaultIndex : 0)
    await loadLineRows()
  } catch (error) {
    rows.value = []
    savedAdjustments.value = []
    errorMessage.value = error.message || '调整单数据读取失败'
  } finally {
    loading.value = false
  }
}

async function loadLineRows() {
  if (!selectedLine.value) return
  const requestId = ++lineRowsRequestId
  loading.value = true
  locked.value = true
  lockReason.value = ''
  errorMessage.value = ''
  try {
    const result = await getBackendProductionAdjustmentOptions(selectedLine.value.id, selectedDate.value)
    if (requestId !== lineRowsRequestId) return
    locked.value = !!result.locked
    lockReason.value = result.lock_reason || ''
    shiftId.value = result.shift_id
    workDate.value = result.work_date
    selectedDate.value = result.work_date || selectedDate.value
    savedAdjustments.value = Array.isArray(result.saved_adjustments) ? result.saved_adjustments : []
    const savedCodes = new Set(savedAdjustments.value
      .filter((item) => !item.is_unassigned)
      .map((item) => String(item.product_code || '')))
    rows.value = (result.products || [])
      .filter((item) => item.is_unassigned || !savedCodes.has(String(item.product_code || '')))
      .map((item) => ({
        product_code: item.product_code,
        product_name: item.product_name || '',
        quantity: Number(item.quantity || 0),
        is_unassigned: !!item.is_unassigned,
        adjustment_quantity: 0,
        confirmed_quantity: 0,
        direction: '',
        note: '',
        adjusted: false
      }))
  } catch (error) {
    if (requestId !== lineRowsRequestId) return
    rows.value = []
    savedAdjustments.value = []
    errorMessage.value = error.message || '产线计数读取失败'
    lockReason.value = '数据读取失败，当前不可编辑'
  } finally {
    if (requestId === lineRowsRequestId) loading.value = false
  }
}

function onLineChange(event) {
  lineIndex.value = Number(event.detail.value) || 0
  void loadLineRows()
}

function onDateChange(event) {
  selectedDate.value = String(event.detail.value || '')
  void loadLineRows()
}

function onQuantityInput(row, event) {
  row.adjustment_quantity = Math.max(0, Math.floor(Number(event.detail.value || 0)))
  if (row.adjusted && row.adjustment_quantity !== row.confirmed_quantity) {
    row.confirmed_quantity = 0
    row.note = ''
    row.adjusted = false
  }
  if (!row.adjustment_quantity) row.direction = ''
}

function rowKey(row) {
  const code = String(row?.product_code || '')
  return row?.is_unassigned ? 'unassigned:' + code : code
}

function openUnassignedProductCode(row) {
  if (!row.is_unassigned || row.product_code || locked.value || assigningUnassignedCode.value || !selectedLine.value) return
  pendingUnassignedRow.value = row
  productCodeModalVisible.value = true
  productPickerLoading.value = true
  productPickerError.value = ''
  productOptions.value = []
  selectedProductOptionIndex.value = 0
  productKeyword.value = ''
  productDropdownVisible.value = true
  void loadProductOptions()
}

async function loadProductOptions() {
  try {
    const products = await getBackendProducts()
    const seen = new Set()
    productOptions.value = (Array.isArray(products) ? products : []).filter((product) => {
      const code = String(product && (product.code || product.product_code) || '').trim()
      if (!code || seen.has(code)) return false
      seen.add(code)
      return true
    })
    if (!productOptions.value.length) productPickerError.value = '系统中暂无已录入的产品编码'
  } catch (error) {
    productOptions.value = []
    productPickerError.value = error.message || '产品列表加载失败，请稍后重试'
  } finally {
    productPickerLoading.value = false
  }
}

function onProductOptionChange(event) {
  const index = Number(event.detail.value)
  if (Number.isInteger(index) && index >= 0 && index < productOptions.value.length) {
    selectedProductOptionIndex.value = index
  }
}

function productCodeOf(product) {
  return String(product && (product.code || product.product_code) || '').trim()
}

function productOptionLabel(product) {
  const code = productCodeOf(product)
  const name = String(product && (product.name || product.product_name) || '').trim()
  return name ? `${code} - ${name}` : code
}

function selectProductOption(product) {
  const index = productOptions.value.indexOf(product)
  if (index >= 0) selectedProductOptionIndex.value = index
  productKeyword.value = productCodeOf(product)
  productDropdownVisible.value = false
}

function closeProductCodeModal() {
  if (assigningUnassignedCode.value) return
  productCodeModalVisible.value = false
  pendingUnassignedRow.value = null
}

async function confirmUnassignedProductCode() {
  const typedCode = String(productKeyword.value || '').trim()
  const product = typedCode
    ? productOptions.value.find((item) => productCodeOf(item).toLowerCase() === typedCode.toLowerCase())
    : productOptions.value[selectedProductOptionIndex.value]
  const productCode = String(product && (product.code || product.product_code) || '').trim()
  if (typedCode && !product) return uni.showToast({ title: '请选择下拉列表中的产品编号', icon: 'none' })
  if (!productCode || !pendingUnassignedRow.value || locked.value || !selectedLine.value || assigningUnassignedCode.value) return
  assigningUnassignedCode.value = true
  errorMessage.value = ''
  try {
    await assignBackendUnassignedProductCode({
      lineId: selectedLine.value.id,
      shiftId: shiftId.value,
      workDate: workDate.value,
      productCode
    })
    productCodeModalVisible.value = false
    pendingUnassignedRow.value = null
    uni.showToast({ title: '已补录产品编号', icon: 'success' })
    await loadLineRows()
  } catch (error) {
    errorMessage.value = error.message || '产品编号补录失败'
  } finally {
    assigningUnassignedCode.value = false
  }
}

function onNoteInput(row, event) {
  row.note = String(event.detail.value || '')
}

function markAdjustment(row, direction) {
  if (locked.value) return
  const amount = Math.floor(Number(row.adjustment_quantity || 0))
  if (!amount) return uni.showToast({ title: '请先输入大于0的数量', icon: 'none' })
  if (direction === 'decrease' && amount > row.quantity) return uni.showToast({ title: '调减不能超过当前产量', icon: 'none' })
  row.direction = direction
  row.confirmed_quantity = amount
  row.adjusted = true
}

function correctedQuantity(row) {
  if (!row.adjusted) return '—'
  const amount = Math.max(0, Math.floor(Number(row.adjustment_quantity || 0)))
  return row.direction === 'decrease' ? Math.max(0, row.quantity - amount) : row.quantity + amount
}

function cancelDraft(row) {
  row.adjustment_quantity = 0
  row.confirmed_quantity = 0
  row.direction = ''
  row.note = ''
  row.adjusted = false
}

async function saveProduct(row) {
  const key = rowKey(row)
  if (!selectedLine.value || !row.adjusted || row.confirmed_quantity !== row.adjustment_quantity || locked.value || savingCodes.value.includes(key)) return
  savingCodes.value = savingCodes.value.concat(key)
  errorMessage.value = ''
  try {
    await submitBackendProductionAdjustments({
      lineId: selectedLine.value.id,
      shiftId: shiftId.value,
      workDate: workDate.value,
      adjustments: [{ productCode: row.product_code, isUnassigned: row.is_unassigned, quantity: row.adjustment_quantity, direction: row.direction, note: row.note }]
    })
    uni.showToast({ title: '调整已保存', icon: 'success' })
    await loadLineRows()
  } catch (error) {
    errorMessage.value = error.message || '调整单保存失败'
  } finally {
    savingCodes.value = savingCodes.value.filter((code) => code !== key)
  }
}

async function cancelSaved(item) {
  if (!item || item.event_id == null || locked.value || cancellingIds.value.includes(item.event_id)) return
  cancellingIds.value = cancellingIds.value.concat(item.event_id)
  errorMessage.value = ''
  try {
    await cancelBackendProductionAdjustment(item.event_id)
    uni.showToast({ title: '已取消修正', icon: 'success' })
    await loadLineRows()
  } catch (error) {
    errorMessage.value = error.message || '取消修正失败'
  } finally {
    cancellingIds.value = cancellingIds.value.filter((id) => id !== item.event_id)
  }
}

onShow(() => { void loadRows() })
</script>

<style>
.page{min-height:100vh;padding:20rpx 18rpx 56rpx;box-sizing:border-box;background:#f5f6f8;color:#1f2329}.panel,.product-card,.saved-card{box-sizing:border-box;border-radius:12rpx;background:#fff;box-shadow:0 4rpx 16rpx rgba(31,35,41,.05)}.filter-panel{margin-bottom:16rpx;padding:20rpx}.filter-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16rpx}.filter-field{min-width:0}.filter-label{display:block;margin-bottom:8rpx;color:#697586;font-size:22rpx}.filter-picker{display:flex;height:66rpx;box-sizing:border-box;align-items:center;justify-content:space-between;padding:0 16rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;color:#2f54eb;font-size:25rpx}.saved-order{display:block;margin-top:16rpx;color:#697586;font-size:22rpx}.readonly-box,.error-box{margin-bottom:16rpx;padding:16rpx 18rpx;border-radius:10rpx;font-size:23rpx;line-height:1.5}.readonly-box{color:#8a5a00;background:#fff7e6}.error-box{color:#cf1322;background:#fff1f0}.section-title{margin:20rpx 4rpx 10rpx;font-size:28rpx;font-weight:700}.product-list,.saved-list{display:grid;gap:14rpx}.product-card,.saved-card{padding:20rpx;overflow:hidden}.product-card.adjusted{background:#f7fbff}.product-card-head,.saved-card-head{display:flex;min-width:0;align-items:flex-start;justify-content:space-between;gap:16rpx;padding-bottom:16rpx;border-bottom:1rpx solid #edf0f3}.product-identity{min-width:0;flex:1}.saved-identity{min-width:0;flex:1}.saved-identity-right{text-align:right}.saved-field-label{display:block;margin-bottom:5rpx;color:#8a949e;font-size:20rpx}.product-code,.adjustment-number{display:block;color:#182230;font-size:28rpx;font-weight:700;word-break:break-all}.product-name{display:block;margin-top:5rpx;color:#8a949e;font-size:21rpx;line-height:1.4;word-break:break-all}.quantity-block{flex:0 0 130rpx;text-align:right}.quantity-block text,.saved-detail>text{display:block;color:#8a949e;font-size:20rpx}
.quantity-value{display:block;margin-top:5rpx;color:#182230;font-size:30rpx;font-weight:700}.form-row{display:grid;grid-template-columns:150rpx minmax(0,1fr);min-height:72rpx;align-items:center;gap:12rpx;border-bottom:1rpx solid #f1f3f5}.field-label{color:#697586;font-size:23rpx}.field-input{width:100%;height:58rpx;box-sizing:border-box;padding:0 14rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;background:#fff;font-size:24rpx}.product-code-entry{min-height:58rpx;display:flex;align-items:center;box-sizing:border-box;padding:0 14rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;color:#1677ff;background:#fff;font-size:24rpx}.product-code-entry.disabled{color:#697586;background:#f7f8fa}.direction-group{display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.direction-button{display:flex;height:54rpx;align-items:center;justify-content:center;border-radius:8rpx;color:#3563d9;background:#f0f5ff;font-size:23rpx}.direction-button.decrease{color:#d46b08;background:#fff4e8}.direction-button.selected{color:#fff;background:#1677ff}.direction-button.disabled{opacity:.45}.corrected-value{color:#1677ff;font-size:25rpx;font-weight:700;word-break:break-all}.note-placeholder{color:#9aa3ad;font-size:22rpx}.card-actions{display:flex;justify-content:flex-end;gap:12rpx;padding-top:16rpx}.small-button{min-width:124rpx;margin:0;padding:10rpx 18rpx;line-height:1.4;border:1rpx solid #d8e0ed;border-radius:8rpx;background:#fff;color:#31527d;font-size:22rpx}.small-button.save{border-color:#91caff;color:#1677ff}.small-button.cancel,.small-button.cancel-revision{color:#d4380d}.small-button[disabled]{opacity:.45}.saved-product-code{max-width:100%;color:#31527d;font-size:25rpx;font-weight:600;text-align:right;word-break:break-all}.saved-detail-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18rpx}.saved-detail{min-width:0;padding:15rpx 0;border-bottom:1rpx solid #f1f3f5}.saved-detail.full{grid-column:1/-1}
.saved-field-value{display:block;margin-top:6rpx;color:#27313b;font-size:22rpx;line-height:1.45;font-weight:500;word-break:break-all}.empty-row{width:100%;padding:56rpx 20rpx;color:#9aa3ad;text-align:center;font-size:24rpx}.forbidden{padding:100rpx 30rpx;text-align:center;color:#8a949e;font-size:28rpx}
.product-code-entry{justify-content:space-between}.picker-arrow{margin-left:12rpx;color:#8a949e;font-size:24rpx}.modal-mask{position:fixed;z-index:999;inset:0;display:flex;align-items:center;justify-content:center;padding:40rpx;background:rgba(0,0,0,.42)}.product-code-modal{width:100%;max-width:620rpx;box-sizing:border-box;padding:34rpx 30rpx 24rpx;border-radius:14rpx;background:#fff;box-shadow:0 12rpx 40rpx rgba(0,0,0,.18)}.modal-title{display:block;color:#1f2329;font-size:30rpx;font-weight:700}.modal-description{display:block;margin-top:10rpx;color:#8a949e;font-size:21rpx}.modal-field-label{display:block;margin-top:28rpx;margin-bottom:10rpx;color:#697586;font-size:22rpx}.product-code-picker{min-height:64rpx;display:flex;align-items:center;justify-content:space-between;box-sizing:border-box;padding:0 16rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;color:#253248;background:#fff;font-size:23rpx}.product-code-picker.unavailable{color:#9aa3ad}.modal-actions{display:flex;justify-content:flex-end;gap:14rpx;margin-top:30rpx}.modal-button{min-width:112rpx;margin:0;padding:10rpx 18rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;background:#fff;color:#52627a;font-size:22rpx;line-height:1.5}.modal-button.confirm{border-color:#1677ff;background:#1677ff;color:#fff}.modal-button[disabled]{opacity:.45}
</style>

<style>
.product-combobox{position:relative}.product-code-input{width:100%;height:64rpx;box-sizing:border-box;padding:0 16rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;background:#fff;color:#253248;font-size:23rpx}.product-dropdown{position:absolute;z-index:4;top:70rpx;left:0;right:0;max-height:300rpx;border:1rpx solid #d8e0ed;border-radius:8rpx;background:#fff;box-shadow:0 10rpx 24rpx rgba(0,0,0,.12)}.product-option{box-sizing:border-box;padding:16rpx;border-bottom:1rpx solid #edf0f3;color:#253248;font-size:22rpx;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}.product-option:last-child{border-bottom:0}.empty-option{color:#9aa3ad;text-align:center}
</style>
