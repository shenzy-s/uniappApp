<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y>
    <view class="page-head">
      <text class="page-title">选择物料</text>
    </view>

    <view class="card section-card">
      <view class="section-head">
        <view>
          <text class="section-title">物料列表</text>
        </view>
      </view>

      <view class="search-row">
        <input
          v-model="materialKeyword"
          class="input"
          placeholder="输入编号、名称、规格"
          placeholder-class="placeholder"
          confirm-type="search"
          @confirm="loadMaterials"
        />
      </view>

      <view class="action-row">
        <button class="ghost-btn action-btn" @click="resetMaterialSearch">全部物料</button>
        <button class="primary-btn action-btn" :disabled="loadingMaterials" @click="loadMaterials">
          {{ loadingMaterials ? '加载中...' : '搜索' }}
        </button>
      </view>

      <view v-if="!loadingMaterials && materialRows.length === 0" class="empty-box">
        <text class="empty-text">暂无可选物料</text>
      </view>

      <view v-else class="option-list">
        <view
          v-for="(item, index) in materialRows"
          :key="materialKey(item, index)"
          class="option-card"
          @click="openQuantityDialog(item)"
        >
          <view class="option-head">
            <view class="option-main">
              <text class="option-title">{{ textOf(item.materialName) }}</text>
              <text class="option-desc">{{ textOf(item.materialNo) }} / {{ textOf(item.specification) }}</text>
            </view>
            <text class="option-action">添加</text>
          </view>
          <view class="option-meta-row">
            <text class="option-meta">库存 {{ numText(item.stockQuantity, 3) }} {{ textOf(item.unit, '') }}</text>
            <text class="option-meta">单价 {{ money(item.unitPrice) }}</text>
          </view>
        </view>
      </view>
    </view>

    <view v-if="quantityDialogVisible" class="modal-overlay" @click.self="closeQuantityDialog">
      <view class="modal-box">
        <view class="modal-head">
          <view class="modal-main">
            <text class="modal-title">{{ textOf(selectedMaterial?.materialName) }}</text>
          </view>
          <text class="modal-close" @click="closeQuantityDialog">×</text>
        </view>

        <view class="modal-content">
          <view class="field-block">
            <text class="label">入库数量</text>
            <input
              v-model="quantityText"
              class="input"
              type="digit"
              focus
              placeholder="请输入数量"
              placeholder-class="placeholder"
            />
          </view>
        </view>

        <view class="modal-actions">
          <button class="ghost-btn action-btn" @click="closeQuantityDialog">取消</button>
          <button class="primary-btn action-btn" @click="confirmSelection">确定</button>
        </view>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from './constants/app'
import { materialIOApi } from './api/warehouse/materialIO'
import { useToast } from './hooks/useToast'
import { authGuard } from './router/guard'
import { useMaterialInboundDraftStore } from './store/index'

const toast = useToast()
const materialKeyword = ref('')
const materialRows = ref([])
const loadingMaterials = ref(false)
const quantityDialogVisible = ref(false)
const selectedMaterial = ref(null)
const quantityText = ref('')
const { inboundDetails, upsertInboundDetail } = useMaterialInboundDraftStore()

function trim(value) {
  return value == null ? '' : String(value).trim()
}

function has(value) {
  return trim(value).length > 0
}

function textOf(value, fallback = '-') {
  return has(value) ? trim(value) : fallback
}

function num(value) {
  const parsed = Number(value ?? 0)
  return Number.isNaN(parsed) ? 0 : parsed
}

function numInput(value) {
  const text = trim(value)
  if (!text) return null
  const parsed = Number(text)
  return Number.isNaN(parsed) ? null : parsed
}

function numText(value, precision = 2) {
  return num(value).toFixed(precision).replace(/\.?0+$/, '') || '0'
}

function money(value) {
  return `CNY ${numText(value, 2)}`
}

function materialKey(item, index) {
  return `${item.id || index}-${item.materialNo || 'm'}`
}

async function loadMaterials() {
  loadingMaterials.value = true
  try {
    const res = await materialIOApi.listMaterials(materialKeyword.value, 100)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载物料失败')
      return
    }
    materialRows.value = Array.isArray(res.data) ? res.data : []
  } finally {
    loadingMaterials.value = false
  }
}

function resetMaterialSearch() {
  materialKeyword.value = ''
  loadMaterials()
}

function openQuantityDialog(item) {
  selectedMaterial.value = item
  const existing = inboundDetails.value.find((detail) => String(detail.materialId) === String(item.id))
  quantityText.value = existing?.quantityText || ''
  quantityDialogVisible.value = true
}

function closeQuantityDialog() {
  quantityDialogVisible.value = false
  selectedMaterial.value = null
  quantityText.value = ''
}

function confirmSelection() {
  const quantity = numInput(quantityText.value)
  if (quantity == null || quantity <= 0) {
    toast.showToast('请输入正确的入库数量')
    return
  }

  const material = selectedMaterial.value
  upsertInboundDetail({
    key: `in-${material.id}-${Date.now()}`,
    materialId: material.id,
    materialNo: material.materialNo,
    materialName: material.materialName,
    specification: material.specification,
    supplierName: material.supplierName || '',
    quantityText: String(quantity),
    unitPriceText: numText(material.unitPrice, 2),
    remark: '',
  })
  closeQuantityDialog()
  uni.navigateBack()
}

onLoad(async () => {
  const passed = await authGuard(['material:inbound:add', 'material:inbound:list', 'supplier:purchaseOrder:list', 'supplier:inbound:list'])
  if (!passed) return
  await loadMaterials()
})
</script>

<style scoped>
.page {
  min-height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--app-bg);
  padding: 20rpx 0 40rpx;
}

.page-head,
.card {
  margin: 0 24rpx 20rpx;
}

.page-head {
  padding: 12rpx 6rpx 4rpx;
}

.page-title {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
  color: var(--app-text);
}

.option-desc,
.option-meta,
.empty-text {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--app-text-muted);
}

.card {
  padding: 28rpx 24rpx;
  background: var(--app-surface);
  border-radius: 28rpx;
  border: 2rpx solid var(--app-border);
  box-shadow: var(--app-shadow);
}

.section-head,
.option-head,
.option-meta-row,
.action-row,
.modal-head,
.modal-actions {
  display: flex;
}

.section-head,
.option-head,
.modal-head,
.modal-actions {
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.section-head {
  margin-bottom: 24rpx;
}

.section-title,
.option-title,
.modal-title {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--app-text);
}

.search-row {
  margin-bottom: 16rpx;
}

.action-row {
  gap: 16rpx;
}

.action-btn {
  flex: 1;
}

.input {
  width: 100%;
  min-height: 84rpx;
  padding: 0 22rpx;
  display: flex;
  align-items: center;
  border-radius: 18rpx;
  border: 2rpx solid var(--app-border);
  background: var(--app-surface-soft);
  box-sizing: border-box;
  color: var(--app-text);
  font-size: 28rpx;
}

.placeholder {
  color: var(--app-text-muted);
}

.ghost-btn,
.primary-btn {
  min-height: 76rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 600;
  border: none;
}

.ghost-btn {
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border: 2rpx solid var(--app-border);
}

.primary-btn {
  background: var(--app-primary);
  color: #fff;
}

.empty-box,
.option-card {
  padding: 20rpx;
  border-radius: 20rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}

.option-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin-top: 16rpx;
}

.option-main {
  flex: 1;
  min-width: 0;
}

.option-action {
  min-width: 92rpx;
  height: 46rpx;
  padding: 0 14rpx;
  border-radius: 999rpx;
  background: var(--app-primary-soft);
  color: var(--app-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  font-weight: 600;
}

.option-meta-row {
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 10rpx;
}

.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(15, 23, 42, 0.4);
}

.modal-box {
  width: 100%;
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  background: var(--app-surface);
  border-radius: 32rpx 32rpx 0 0;
}

.modal-main {
  flex: 1;
  min-width: 0;
}

.modal-close {
  font-size: 42rpx;
  color: var(--app-text-muted);
  line-height: 1;
  padding: 8rpx;
}

.modal-content {
  margin-top: 20rpx;
}

.field-block {
  margin-top: 18rpx;
}

.label {
  display: block;
  margin-bottom: 10rpx;
  font-size: 24rpx;
  color: var(--app-text-secondary);
}

.modal-actions {
  margin-top: 24rpx;
}

button::after {
  border: none;
}

@media (max-width: 420px) {
  .option-meta-row {
    flex-direction: column;
    gap: 6rpx;
  }
}


/* #ifdef APP-PLUS */
.section-head,
.option-head,
.modal-head,
.modal-actions {
  gap: 0;
}

.section-head > * + *,
.option-head > * + *,
.modal-head > * + *,
.modal-actions > * + * {
  margin-left: 16rpx;
}

.action-row {
  gap: 0;
}

.action-row > * + * {
  margin-left: 16rpx;
}

.option-list {
  gap: 0;
}

.option-list > * + * {
  margin-top: 14rpx;
}

.option-meta-row {
  gap: 0;
}

.option-meta-row > * + * {
  margin-left: 16rpx;
}

@media (max-width: 420px) {
  .option-meta-row > * + * {
    margin-left: 0;
    margin-top: 6rpx;
  }
}
/* #endif */
</style>
