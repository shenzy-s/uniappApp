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
      <view class="section-head product-list-head">
        <view class="section-title">产品列表</view>
        <input class="product-search" v-model="productKeyword" placeholder="产品编号/产品名称" confirm-type="search" />
      </view>
      <view v-if="!filteredProducts.length" class="empty">{{ productKeyword.trim() ? '未找到匹配产品' : '暂无产品' }}</view>
      <view v-for="product in pagedProducts" :key="product.id" class="product-row">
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
      <scroll-view v-if="filteredProducts.length" class="pagination-scroll" scroll-x>
        <view class="pagination">
          <picker :range="productPageSizeLabels" :value="productPageSizeIndex" @change="onProductPageSizeChange">
            <view class="page-size-picker">{{ productPageSize }}条/页 <text>⌄</text></view>
          </picker>
          <button class="page-nav" :disabled="productPage <= 1" @tap="goProductPage(productPage - 1)">‹</button>
          <text class="page-summary">第 {{ productPage }} 页 / 共 {{ productTotalPages }} 页</text>
          <input class="page-input" type="number" v-model="productPageInput" confirm-type="done" @confirm="jumpProductPage" />
          <button class="page-jump" @tap="jumpProductPage">跳转</button>
          <button class="page-nav" :disabled="productPage >= productTotalPages" @tap="goProductPage(productPage + 1)">›</button>
        </view>
      </scroll-view>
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
import { ref, computed, watch } from 'vue'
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
const productKeyword = ref('')
const productPageSizeOptions = [10, 20, 30]
const productPageSizeLabels = productPageSizeOptions.map((value) => `${value}条/页`)
const productPageSize = ref(10)
const productPage = ref(1)
const productPageInput = ref('1')
const productPageSizeIndex = computed(() => Math.max(0, productPageSizeOptions.indexOf(productPageSize.value)))
const filteredProducts = computed(() => {
  const keyword = productKeyword.value.trim().toLocaleLowerCase()
  if (!keyword) return products.value
  return products.value.filter((product) => (
    String(product.code || '').toLocaleLowerCase().includes(keyword)
    || String(product.name || '').toLocaleLowerCase().includes(keyword)
  ))
})
const productTotalPages = computed(() => Math.max(1, Math.ceil(filteredProducts.value.length / productPageSize.value)))
const pagedProducts = computed(() => {
  const start = (productPage.value - 1) * productPageSize.value
  return filteredProducts.value.slice(start, start + productPageSize.value)
})

watch(productKeyword, () => goProductPage(1))
watch(productTotalPages, (totalPages) => {
  if (productPage.value > totalPages) goProductPage(totalPages)
})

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

function onProductPageSizeChange(event) {
  const index = Number(event && event.detail ? event.detail.value : 0)
  productPageSize.value = productPageSizeOptions[index] || 10
  goProductPage(1)
}

function goProductPage(page) {
  productPage.value = Math.min(Math.max(1, Number(page) || 1), productTotalPages.value)
  productPageInput.value = String(productPage.value)
}

function jumpProductPage() {
  goProductPage(productPageInput.value)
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
.product-list-head { margin-bottom: 10rpx; }
.product-list-head .product-search { flex: 1; width: auto; min-width: 0; height: 68rpx; line-height: 68rpx; margin: 0 0 0 18rpx; padding: 0 18rpx; box-sizing: border-box; border: 1rpx solid #d9e2ec; border-radius: 8rpx; background: #fff; color: #1f2329; font-size: 24rpx; }
.product-row { display: flex; align-items: center; padding: 20rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.product-row:last-child { border-bottom: 0; }
.product-main { flex: 1; min-width: 0; }
.product-name { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.meta, .payload { margin-top: 7rpx; color: #7d858e; font-size: 21rpx; line-height: 1.4; }
.payload { word-break: break-all; }
.product-actions { display: flex; gap: 12rpx; margin-top: 12rpx; }
.action { padding: 12rpx 18rpx; border-radius: 8rpx; background: #edf1ff; color: #4d6bfe; font-size: 22rpx; }
.action.danger { background: #fff0f0; color: #d64545; }
.pagination-scroll { width: 100%; height: 88rpx; margin-top: 12rpx; border-top: 1rpx solid #edf0f3; white-space: nowrap; }
.pagination { display: inline-flex; min-width: 100%; height: 88rpx; padding: 14rpx 0 0; box-sizing: border-box; align-items: flex-start; justify-content: flex-end; gap: 8rpx; white-space: nowrap; }
.page-size-picker, .page-nav, .page-input, .page-jump { height: 58rpx; box-sizing: border-box; border: 1rpx solid #d9e2ec; border-radius: 8rpx; background: #fff; color: #4b5563; font-size: 21rpx; text-align: center; }
.page-size-picker { min-width: 120rpx; padding: 0 12rpx; line-height: 56rpx; }
.page-nav { width: 58rpx; min-width: 58rpx; margin: 0; padding: 0; line-height: 54rpx; color: #4d6bfe; font-size: 30rpx; }
.page-nav::after, .page-jump::after { border: 0; }
.page-nav[disabled] { color: #b7c0cc; background: #f7f8fa; }
.page-summary { height: 58rpx; line-height: 58rpx; padding: 0 4rpx; color: #667085; font-size: 21rpx; }
.page-input { width: 66rpx; min-width: 66rpx; padding: 0 8rpx; line-height: 58rpx; }
.page-jump { min-width: 76rpx; margin: 0; padding: 0 12rpx; line-height: 54rpx; color: #4d6bfe; }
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
