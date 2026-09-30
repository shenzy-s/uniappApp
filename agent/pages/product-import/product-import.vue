<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view>
        <view class="title">产品信息导入</view>
        <view class="sub">先上传预览字段映射，确认后写入数据库，数据与 Web 端一致</view>
      </view>
    </view>

    <view class="section manual-entry">
      <view class="section-title">手工录入产品</view>
      <input class="input" v-model="manualForm.code" placeholder="产品编码" />
      <input class="input" v-model="manualForm.name" placeholder="产品名称" />
      <view class="two-fields">
        <input class="input half" v-model="manualForm.piecePrice" type="digit" placeholder="计件单价" />
        <input class="input half" v-model="manualForm.laborPieceRate" type="digit" placeholder="人工计件单价（可选）" />
      </view>
      <button class="primary" @tap="createManualProduct" :disabled="creatingProduct">{{ creatingProduct ? '正在保存' : '保存产品' }}</button>
    </view>

    <view class="section">
      <view class="section-title">导入文件</view>
      <view class="file-box" @tap="chooseFile">
        <view class="file-name">{{ fileName || '选择 CSV、XLSX 或 XLS 文件' }}</view>
        <view class="file-action">选择文件</view>
      </view>
      <button class="primary" @tap="previewImport" :disabled="uploading">{{ uploading ? '正在读取' : '读取并预览' }}</button>
      <view v-if="statusText" class="status-text">{{ statusText }}</view>
    </view>

    <view class="section" v-if="preview">
      <view class="summary">
        <view>共 {{ preview.row_count || 0 }} 行</view>
        <view class="error-count">异常 {{ preview.error_count || 0 }} 行</view>
      </view>
      <view class="mapping" v-if="mappingText">字段映射：{{ mappingText }}</view>
      <view class="preview-row" v-for="row in preview.preview_rows || []" :key="row.row_number">
        <view class="row-number">第{{ row.row_number }}行</view>
        <view class="row-data">{{ rowText(row.raw_data) }}</view>
        <view class="row-error" v-if="row.errors && row.errors.length">{{ row.errors.join('；') }}</view>
      </view>
      <button class="primary confirm" @tap="confirmImport" :disabled="confirming">{{ confirming ? '正在导入' : '确认导入数据库' }}</button>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { createBackendProduct, previewBackendProductImport, confirmBackendProductImport } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && (user.role === 'admin' || user.role === 'manager')))
const filePath = ref('')
const fileName = ref('')
const preview = ref(null)
const uploading = ref(false)
const confirming = ref(false)
const statusText = ref('')
const creatingProduct = ref(false)
const manualForm = ref({ code: '', name: '', piecePrice: '', laborPieceRate: '' })

onShow(() => {
  if (!canAccess.value) uni.navigateBack()
})

const PRODUCT_IMPORT_EXTENSIONS = ['csv', 'xlsx', 'xls']

function chooseFile() {
  uni.chooseMessageFile({
    count: 1,
    type: 'file',
    extension: PRODUCT_IMPORT_EXTENSIONS,
    success: (result) => {
      const file = result.tempFiles && result.tempFiles[0]
      if (!file) return
      // 部分微信客户端不严格执行 extension 过滤，选择后再校验
      const match = String(file.name || file.path || '').toLowerCase().match(/\.([a-z0-9]+)$/)
      if (!match || !PRODUCT_IMPORT_EXTENSIONS.includes(match[1])) {
        uni.showToast({ title: '仅支持 CSV、XLSX 或 XLS 文件', icon: 'none' })
        return
      }
      filePath.value = file.path
      fileName.value = file.name || '已选择文件'
      preview.value = null
      statusText.value = ''
    },
    fail: () => uni.showToast({ title: '未选择文件', icon: 'none' })
  })
}

function optionalNonNegativeNumber(value) {
  const text = String(value == null ? '' : value).trim()
  if (!text) return null
  const result = Number(text)
  return Number.isFinite(result) && result >= 0 ? result : undefined
}

async function createManualProduct() {
  const form = manualForm.value
  const piecePrice = optionalNonNegativeNumber(form.piecePrice)
  const laborPieceRate = optionalNonNegativeNumber(form.laborPieceRate)
  if (!form.code.trim() || !form.name.trim() || piecePrice === undefined || laborPieceRate === undefined) {
    return uni.showToast({ title: '请填写产品编码、名称和不小于 0 的单价', icon: 'none' })
  }
  creatingProduct.value = true
  try {
    await createBackendProduct({
      code: form.code.trim(),
      name: form.name.trim(),
      piece_price: piecePrice == null ? 0 : piecePrice,
      labor_piece_rate: laborPieceRate,
      status: 'active'
    })
    manualForm.value = { code: '', name: '', piecePrice: '', laborPieceRate: '' }
    uni.showToast({ title: '产品已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '产品保存失败', icon: 'none' })
  } finally {
    creatingProduct.value = false
  }
}

async function previewImport() {
  if (!filePath.value) return uni.showToast({ title: '请先选择文件', icon: 'none' })
  uploading.value = true
  try {
    preview.value = await previewBackendProductImport(filePath.value)
    statusText.value = '预览完成，请核对后确认导入。'
  } catch (error) {
    statusText.value = ''
    uni.showToast({ title: error.message || '文件读取失败', icon: 'none' })
  } finally { uploading.value = false }
}

async function confirmImport() {
  if (!preview.value || !preview.value.batch_id) return
  confirming.value = true
  try {
    const result = await confirmBackendProductImport(preview.value.batch_id)
    statusText.value = '导入完成：新增 ' + (result.imported_count || 0) + ' 条，更新 ' + (result.updated_count || 0) + ' 条。'
    preview.value = null
    filePath.value = ''
    fileName.value = ''
    uni.showToast({ title: '产品导入完成', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '确认导入失败', icon: 'none' })
  } finally { confirming.value = false }
}

const mappingText = computed(() => Object.entries((preview.value && preview.value.field_mapping) || {}).map(([from, to]) => from + '→' + to).join('，'))
function rowText(data) { return Object.entries(data || {}).map(([key, value]) => key + ': ' + value).join('；') }
</script>

<style>
.page { min-height: 100vh; background: #f5f6f8; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); box-sizing: border-box; }
.head { margin-bottom: 18rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { max-width: 650rpx; margin-top: 8rpx; color: #8c959f; font-size: 22rpx; line-height: 1.45; }
.section { background: #fff; border-radius: 14rpx; padding: 24rpx; margin-bottom: 18rpx; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; margin-bottom: 18rpx; }
.input { height: 76rpx; line-height: 76rpx; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 26rpx; padding: 0 20rpx; box-sizing: border-box; margin-bottom: 12rpx; }
.two-fields { display: flex; gap: 12rpx; }
.half { flex: 1; min-width: 0; }
.file-box { display: flex; align-items: center; justify-content: space-between; min-height: 76rpx; padding: 0 18rpx; border-radius: 10rpx; background: #f5f6f8; }
.file-name { min-width: 0; color: #5a5f66; font-size: 24rpx; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.file-action { color: #4d6bfe; font-size: 24rpx; white-space: nowrap; margin-left: 12rpx; }
.primary { width: 100%; height: 74rpx; line-height: 74rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 26rpx; margin-top: 16rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
.status-text { color: #68717c; font-size: 23rpx; line-height: 1.5; margin-top: 14rpx; }
.summary { display: flex; justify-content: space-between; color: #333; font-size: 26rpx; font-weight: 600; }
.error-count { color: #d64545; }
.mapping { padding: 14rpx; margin-top: 16rpx; border-radius: 8rpx; background: #f7f8fa; color: #68717c; font-size: 22rpx; line-height: 1.5; }
.preview-row { padding: 18rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.preview-row:last-of-type { border-bottom: 0; }
.row-number { color: #1f2329; font-size: 24rpx; font-weight: 600; }
.row-data, .row-error { color: #68717c; font-size: 21rpx; line-height: 1.5; margin-top: 6rpx; word-break: break-all; }
.row-error { color: #d64545; }
.confirm { margin-top: 20rpx; }
</style>
