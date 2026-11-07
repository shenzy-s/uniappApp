<template>
  <view class="page" v-if="canAccess">
    <view class="section">
      <view class="section-head">
        <view class="section-title">{{ editingProductId ? '编辑产品' : '新增产品' }}</view>
        <view class="refresh" @tap="exportProducts">{{ exporting ? '导出中' : '导出' }}</view>
      </view>
      <input class="input" v-model="form.code" placeholder="产品编号" />
      <input class="input" v-model="form.name" placeholder="产品名称" />
      <input class="input" v-model="form.capacityPerHour" type="digit" placeholder="产能（件/小时）" />
      <input class="input" v-model="form.piecePrice" type="digit" placeholder="计件单价" />
      <view v-if="editingProductId" class="cancel-edit" @tap="resetProductForm">取消编辑</view>
      <button class="primary" @tap="createProduct" :disabled="saving">{{ saving ? '正在保存' : (editingProductId ? '保存修改' : '保存并生成产品码') }}</button>
    </view>

    <view class="section">
      <view class="section-title">产品列表</view>
      <view v-if="!products.length" class="empty">暂无产品</view>
      <view v-for="product in products" :key="product.id" class="product-row">
        <view class="product-main">
          <view class="product-name">{{ product.name }}</view>
          <view class="meta">{{ product.code }} · 单价 {{ formatMoney(product.labor_piece_rate || product.piece_price) }} · 产能 {{ formatCapacity(product.capacity_per_hour) }}</view>
          <view class="payload">产品码内容：{{ product.barcode_payload }}</view>
          <view class="product-actions">
            <view class="action" @tap="editProduct(product)">编辑</view>
            <view class="action" @tap="showBarcode(product)">条形码</view>
            <view class="action danger" @tap="removeProduct(product)">删除</view>
          </view>
        </view>
      </view>
    </view>
  </view>

  <view v-if="barcodeVisible" class="barcode-mask" @tap="closeBarcode">
    <view class="barcode-dialog" @tap.stop>
      <view class="dialog-title">产品条形码</view>
      <view class="dialog-product">{{ selectedProduct.name }}</view>
      <view class="dialog-code">{{ selectedProduct.code }}</view>
      <image class="barcode-preview" :src="barcodeImageUrl(selectedProduct.barcode_payload)" mode="aspectFit"></image>
      <view class="dialog-payload">{{ selectedProduct.barcode_payload }}</view>
      <view class="dialog-actions">
        <view class="dialog-button secondary" @tap="closeBarcode">关闭</view>
        <view class="dialog-button primary-button" @tap="saveBarcode(selectedProduct)">下载</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendProducts, createBackendProduct, deleteBackendProduct, updateBackendProduct, downloadBackendProductBarcodes } from '../../api/agentback'
import { getBackendApiBaseUrl } from '../../api/config'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(user.role)))
const products = ref([])
const saving = ref(false)
const exporting = ref(false)
const form = ref({ code: '', name: '', capacityPerHour: '', piecePrice: '' })
const editingProductId = ref(null)
const editingHasLaborPieceRate = ref(false)
const barcodeVisible = ref(false)
const selectedProduct = ref(null)

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadProducts()
})

async function loadProducts() {
  try {
    products.value = await getBackendProducts() || []
  } catch (error) {
    uni.showToast({ title: error.message || '产品加载失败', icon: 'none' })
  }
}

function openExportFile(tempFilePath) {
  return new Promise((resolve, reject) => {
    uni.saveFile({
      tempFilePath,
      success: (saved) => uni.openDocument({ filePath: saved.savedFilePath || tempFilePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject }),
      fail: () => uni.openDocument({ filePath: tempFilePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
    })
  })
}

async function exportProducts() {
  if (exporting.value) return
  exporting.value = true
  uni.showLoading({ title: '正在生成产品条码' })
  try {
    const filePath = await downloadBackendProductBarcodes()
    await openExportFile(filePath)
  } catch (error) {
    uni.showToast({ title: error.message || '产品条码导出失败', icon: 'none' })
  } finally {
    exporting.value = false
    uni.hideLoading()
  }
}

function numberValue(value, allowEmpty = false) {
  const text = String(value == null ? '' : value).trim()
  if (!text && allowEmpty) return null
  const number = Number(text)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

function formatMoney(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(2) : '0.00'
}

function formatCapacity(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? `${number} 件/小时` : '未配置'
}

function resetProductForm() {
  form.value = { code: '', name: '', capacityPerHour: '', piecePrice: '' }
  editingProductId.value = null
  editingHasLaborPieceRate.value = false
}

function editProduct(product) {
  form.value = {
    code: String(product.code || ''),
    name: String(product.name || ''),
    capacityPerHour: product.capacity_per_hour == null ? '' : String(product.capacity_per_hour),
    piecePrice: String(product.labor_piece_rate ?? product.piece_price ?? '')
  }
  editingProductId.value = product.id
  editingHasLaborPieceRate.value = product.labor_piece_rate != null
  uni.pageScrollTo({ scrollTop: 0, duration: 250 })
}

async function createProduct() {
  const value = form.value
  const piecePrice = numberValue(value.piecePrice)
  const capacity = numberValue(value.capacityPerHour, true)
  if (!value.code.trim() || !value.name.trim() || piecePrice === undefined || capacity === undefined) {
    return uni.showToast({ title: '请填写产品编号、名称和有效单价', icon: 'none' })
  }
  saving.value = true
  try {
    const payload = {
      code: value.code.trim(),
      name: value.name.trim(),
      piece_price: piecePrice,
      capacity_per_hour: capacity,
      status: 'active'
    }
    payload.labor_piece_rate = editingProductId.value && editingHasLaborPieceRate.value ? piecePrice : null
    if (editingProductId.value) await updateBackendProduct(editingProductId.value, payload)
    else await createBackendProduct(payload)
    const updated = !!editingProductId.value
    resetProductForm()
    await loadProducts()
    uni.showToast({ title: updated ? '产品信息已更新' : '产品已保存并生成产品码', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '产品保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

function showBarcode(product) {
  selectedProduct.value = product
  barcodeVisible.value = true
}

function closeBarcode() {
  barcodeVisible.value = false
  selectedProduct.value = null
}

function removeProduct(product) {
  uni.showModal({
    title: '删除产品',
    content: `确认删除“${product.name}”吗？删除后不可恢复。`,
    success: async (result) => {
      if (!result.confirm) return
      try {
        await deleteBackendProduct(product.id)
        products.value = products.value.filter((item) => item.id !== product.id)
        uni.showToast({ title: '产品已删除', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: error.message || '产品删除失败', icon: 'none' })
      }
    }
  })
}

function barcodeImageUrl(payload) {
  return `${String(getBackendApiBaseUrl() || '').replace(/\/$/, '')}/codes/barcode?payload=${encodeURIComponent(payload || '')}`
}

function saveBarcode(product) {
  uni.downloadFile({
    url: barcodeImageUrl(product.barcode_payload),
    success: (result) => {
      if (result.statusCode !== 200) return uni.showToast({ title: '条形码下载失败', icon: 'none' })
      uni.saveImageToPhotosAlbum({
        filePath: result.tempFilePath,
        success: () => uni.showToast({ title: '条形码已保存', icon: 'success' }),
        fail: () => uni.showToast({ title: '请允许保存图片到相册', icon: 'none' })
      })
    },
    fail: () => uni.showToast({ title: '条形码下载失败', icon: 'none' })
  })
}
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; }
.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { max-width: 560rpx; margin-top: 8rpx; color: #8c959f; font-size: 22rpx; line-height: 1.45; }
.refresh { color: #4d6bfe; font-size: 25rpx; padding: 12rpx; }
.section { background: #fff; border-radius: 14rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.section-head .section-title { margin-bottom: 0; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; margin-bottom: 18rpx; }
.input { height: 72rpx; line-height: 72rpx; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; padding: 0 16rpx; box-sizing: border-box; margin-bottom: 12rpx; }
.two-fields { display: flex; gap: 12rpx; }
.primary { width: 100%; height: 72rpx; line-height: 72rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 26rpx; margin-top: 4rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
.cancel-edit { margin: 2rpx 0 12rpx; color: #697586; font-size: 24rpx; text-align: right; }
.empty { color: #9aa0a6; font-size: 24rpx; text-align: center; padding: 22rpx 0; }
.product-row { display: flex; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.product-row:last-child { border-bottom: 0; }
.product-main { flex: 1; min-width: 0; }
.product-name { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.meta, .payload { margin-top: 7rpx; color: #7d858e; font-size: 21rpx; line-height: 1.4; }
.payload { word-break: break-all; }
.product-actions { display: flex; gap: 12rpx; margin-top: 12rpx; }
.action { padding: 12rpx 18rpx; border-radius: 8rpx; background: #edf1ff; color: #4d6bfe; font-size: 22rpx; }
.action.danger { background: #fff0f0; color: #d64545; }
.barcode-mask { position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 36rpx; box-sizing: border-box; background: rgba(0, 0, 0, .48); }
.barcode-dialog { width: 100%; max-width: 620rpx; padding: 32rpx 28rpx 24rpx; border-radius: 16rpx; background: #fff; box-sizing: border-box; }
.dialog-title { color: #1f2329; font-size: 31rpx; font-weight: 700; text-align: center; }
.dialog-product { margin-top: 20rpx; color: #333; font-size: 27rpx; font-weight: 600; text-align: center; word-break: break-all; }
.dialog-code { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; text-align: center; }
.barcode-preview { width: 100%; height: 190rpx; margin-top: 22rpx; background: #fff; }
.dialog-payload { color: #8c959f; font-size: 19rpx; line-height: 1.4; text-align: center; word-break: break-all; }
.dialog-actions { display: flex; gap: 14rpx; margin-top: 26rpx; }
.dialog-button { flex: 1; height: 72rpx; display: flex; align-items: center; justify-content: center; border-radius: 10rpx; font-size: 26rpx; }
.secondary { background: #f1f3f5; color: #5d6570; }
.primary-button { background: #1f2329; color: #fff; }
</style>
