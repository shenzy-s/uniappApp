<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="hardwareRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryHardware"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">厂内标准件维护</text>
              <text class="page-subtitle">同步电脑端设计管理，维护瑞利杰厂内标准件图纸库</text>
            </view>
            <view class="summary-badge">
              <text>{{ displayTotal }}</text>
              <text>份</text>
            </view>
          </view>

          <view :class="directoryExists ? 'directory-tip' : 'directory-tip is-warning'">
            <view class="directory-icon">
              <uni-icons :type="directoryExists ? 'folder-add' : 'info'" size="17" :color="directoryExists ? '#2563eb' : '#c2410c'" />
            </view>
            <view class="directory-content">
              <text class="directory-title">{{ directoryTipTitle }}</text>
              <text class="directory-path">{{ directoryTipPath }}</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索编号或文件名，如 R-BZ-001"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button class="add-btn" :disabled="!canUpload || uploading" @click="startUpload">
              <uni-icons type="cloud-upload" size="18" color="#ffffff" />
              <text>{{ uploading ? '上传中' : '上传' }}</text>
            </button>
          </view>

          <view class="rule-tip">
            上传规则：一次选择同名的 PRT、DWG 两个文件，DXF 由系统自动生成，文件名必须以 R-BZ- 开头，且库内不能存在同名文件或文件夹。
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">图纸明细</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !visibleHardwareRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无厂内标准件图纸</text>
        <text class="empty-desc">请调整关键字后重试，或上传一套 R-BZ 标准件图纸</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="hardware-list">
        <view v-for="(item, index) in visibleHardwareRows" :key="hardwareKey(item, index)" class="hardware-card">
          <view class="hardware-head">
            <view class="hardware-main">
              <text class="hardware-title">{{ displayText(item.standardCode || item.standard_code, '未识别编号') }}</text>
              <text class="hardware-subtitle">{{ displayText(item.fileName || item.file_name) }}</text>
            </view>
            <view class="hardware-pill">
              <text>{{ extensionText(item) }}</text>
            </view>
          </view>

          <view class="meta-grid">
            <view class="meta-item">
              <text>文件大小</text>
              <text>{{ fileSizeText(item.fileSize ?? item.file_size) }}</text>
            </view>
            <view class="meta-item">
              <text>更新时间</text>
              <text>{{ dateText(item.updatedAt || item.updated_at) }}</text>
            </view>
          </view>

          <text class="hardware-path">{{ displayText(item.relativePath || item.relative_path) }}</text>

          <view class="card-actions">
            <button class="ghost-btn action-btn" @click="previewDrawing(item)">预览</button>
            <button class="ghost-btn action-btn" @click="downloadFolder(item)">下载</button>
            <button v-if="canEdit" class="ghost-btn action-btn" @click="openRenameForm(item)">重命名</button>
            <button v-if="canRemove" class="danger-btn action-btn" @click="confirmRemove(item)">删除</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="renamePopup" type="bottom" background-color="#ffffff" @change="onRenamePopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">重命名图纸</text>
            <text class="popup-subtitle">文件名需包含 R-BZ 编号，并保留原扩展名</text>
          </view>
          <button class="popup-close" @click="closeRenameForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">当前文件</text>
          <text class="static-value">{{ displayText(renameForm.originalName) }}</text>
        </view>

        <view class="field-block">
          <text class="label required">新文件名</text>
          <input
            v-model="renameForm.newFileName"
            class="input"
            placeholder="例如 R-BZ-001.dxf"
            placeholder-class="placeholder"
          />
        </view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeRenameForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitRename">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <!-- #ifdef H5 -->
    <DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" />
    <!-- #endif -->
  </view>
</template>

<script setup>
import { computed, onUnmounted, reactive, ref, nextTick, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { notifyPersistedDownload, openPersistedDownload, persistDownloadedFile } from '../utils/downloadFileCompat'
import { designStandardHardwareApi } from '../api/design/standardHardware'
import { downloadDrawingFile as downloadDrawingFileCompat, fetchDrawingResource, drawingContentTypeIsDxf, drawingContentTypeIsImage, drawingResponseFileName, drawingResponseIsDxf, drawingResponseIsImage, isDxfText, sniffBlobImage } from '../utils/drawingPreview'
import { normalizeStandardHardwareRows } from '../utils/standardHardwarePreview'
// #ifdef H5
import DxfDrawingPreview from '../../../components/DxfDrawingPreview.vue'
// #endif

const ACCESS_PERMISSIONS = [
  'design:standardHardware:list',
  'design:standardHardware:upload',
  'design:standardHardware:edit',
  'design:standardHardware:remove',
]

// The backend accepts exactly one PRT and one DWG per package, then generates DXF.
const PACKAGE_EXTENSIONS = ['prt', 'dwg']
const IMAGE_PATTERN = /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i

const toast = useToast()
const paging = ref(null)
const renamePopup = ref(null)
const hardwareRows = ref([])
const total = ref(0)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const uploading = ref(false)
const renameOpen = ref(false)
const rootPath = ref('')
const directoryExists = ref(true)
// H5 renders DXF text in the same viewer as the web client.
const dxfPreviewVisible = ref(false)
const dxfPreviewUrl = ref('')
const dxfPreviewFileName = ref('')

function clearDxfPreviewUrl() {
  if (!dxfPreviewUrl.value) return
  URL.revokeObjectURL(dxfPreviewUrl.value)
  dxfPreviewUrl.value = ''
  dxfPreviewFileName.value = ''
}

watch(dxfPreviewVisible, (visible) => {
  if (!visible) clearDxfPreviewUrl()
})
onUnmounted(clearDxfPreviewUrl)

const queryForm = reactive({
  keyword: '',
})

const renameForm = reactive({
  relativePath: '',
  originalName: '',
  newFileName: '',
})

const canUpload = computed(() => hasAnyPermission(['design:standardHardware:upload']))
const canEdit = computed(() => hasAnyPermission(['design:standardHardware:edit']))
const canRemove = computed(() => hasAnyPermission(['design:standardHardware:remove']))
const visibleHardwareRows = computed(() => normalizeStandardHardwareRows(hardwareRows.value))
const displayTotal = computed(() => {
  const duplicateCount = Math.max(hardwareRows.value.length - visibleHardwareRows.value.length, 0)
  return Math.max(Number(total.value || 0) - duplicateCount, visibleHardwareRows.value.length)
})

const directoryTipPath = computed(() => {
  const path = trimText(rootPath.value)
  return path || '读取中...'
})

const directoryTipTitle = computed(() => directoryExists.value ? '图纸存储目录' : '图纸目录不可用')

const listTipText = computed(() => {
  if (!loaded.value) return '下拉刷新并同步电脑端数据'
  const count = displayTotal.value
  if (queryForm.keyword) return `筛选“${queryForm.keyword}”，共 ${count} 份`
  return `共 ${count} 份，支持预览、下载、重命名和删除`
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function firstText(...values) {
  return values.map(trimText).find(Boolean) || ''
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function dateText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 19)
}

function extensionText(item = {}) {
  const extension = trimText(item.extension) || fileExtension(item.fileName || item.file_name)
  return extension ? extension.replace(/^\./, '').toUpperCase() : '-'
}

function fileExtension(value) {
  const match = trimText(value).match(/\.([a-z0-9]+)$/i)
  return match ? `.${match[1].toLowerCase()}` : ''
}

function fileSizeText(value) {
  const size = Number(value)
  if (!Number.isFinite(size) || size <= 0) return '-'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function hardwareKey(item = {}, index = 0) {
  return item.relativePath || item.relative_path || item.fileName || item.file_name || index
}

function relativePathOf(item = {}) {
  return trimText(item.relativePath || item.relative_path)
}

async function queryHardware(pageNum, pageSize) {
  const response = await designStandardHardwareApi.list({
    pageNum,
    pageSize,
    keyword: trimText(queryForm.keyword),
  })
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载厂内标准件失败')
    paging.value?.complete(false)
    loaded.value = true
    return
  }
  const payload = response.data && typeof response.data === 'object' ? response.data : response
  const rows = payload.rows || response.rows || []
  total.value = Number(payload.total ?? response.total ?? rows.length)
  rootPath.value = trimText(payload.rootPath || payload.root_path)
  directoryExists.value = payload.directoryExists ?? payload.directory_exists ?? true
  loaded.value = true
  paging.value?.complete(rows)
}

function refreshList() {
  paging.value?.reload()
}

function handleSearch() {
  refreshList()
}

function onRenamePopupChange(event) {
  renameOpen.value = Boolean(event?.show)
}

function openRenameForm(item = {}) {
  const relativePath = relativePathOf(item)
  if (!canEdit.value || !relativePath) return
  renameForm.relativePath = relativePath
  renameForm.originalName = trimText(item.fileName || item.file_name)
  renameForm.newFileName = renameForm.originalName
  renamePopup.value?.open?.('bottom')
}

function closeRenameForm() {
  renamePopup.value?.close?.()
}

async function submitRename() {
  if (saving.value) return
  const newFileName = trimText(renameForm.newFileName)
  if (!hasText(newFileName)) {
    toast.showToast('请输入新文件名')
    return
  }
  if (!/R\s*[-_]?\s*BZ\s*[-_]?\s*\d+/i.test(newFileName)) {
    toast.showToast('文件名必须包含 R-BZ 标准件编号')
    return
  }
  if (!fileExtension(newFileName)) {
    toast.showToast('请保留文件扩展名，例如 .dxf')
    return
  }

  saving.value = true
  try {
    const response = await designStandardHardwareApi.rename(renameForm.relativePath, newFileName)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '重命名失败')
      return
    }
    toast.showSuccessToast('重命名成功')
    closeRenameForm()
    refreshList()
  } finally {
    saving.value = false
  }
}

function confirmRemove(item = {}) {
  const relativePath = relativePathOf(item)
  if (!canRemove.value || !relativePath) return
  uni.showModal({
    title: '删除标准件图纸',
    content: `确认删除“${displayText(item.fileName || item.file_name)}”所在的整个文件夹？删除后不可恢复。`,
    confirmText: '确认删除',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      const response = await designStandardHardwareApi.remove(relativePath)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除失败')
        return
      }
      toast.showSuccessToast('删除成功')
      refreshList()
    },
  })
}

function downloadWithAuth(url) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return downloadDrawingFileCompat(url, {
    header: hasText(token) ? { Authorization: `Bearer ${token}` } : {},
  })
}

function isImageHardware(item = {}, url = '') {
  return [
    url,
    item.fileName,
    item.file_name,
    item.filePath,
    item.file_path,
  ].some((value) => IMAGE_PATTERN.test(String(value || '')))
}

function cleanupPreviewDownload(response, delay = 0) {
  const filePath = trimText(response?.tempFilePath || response?.filePath)
  if (!filePath || typeof uni.getFileSystemManager !== 'function') return
  const cleanup = () => {
    try {
      uni.getFileSystemManager().unlink({ filePath, fail: () => {} })
    } catch (error) {
      // Temporary downloads are also reclaimed by the host platform.
    }
  }
  if (delay > 0) setTimeout(cleanup, delay)
  else cleanup()
}

function offerOriginalDownload(item, message) {
  uni.showModal({
    title: '图纸无法预览',
    content: `${trimText(message) || '预览图生成失败'}，可下载原图后使用 CAD 软件查看。`,
    confirmText: '下载原图',
    cancelText: '关闭',
    success: (result) => {
      if (result.confirm) void downloadFolder(item)
    }
  })
}

async function previewDrawing(item = {}) {
  const relativePath = relativePathOf(item)
  const url = designStandardHardwareApi.previewUrl(relativePath)
  if (!url) {
    toast.showErrorToast('当前图纸缺少可预览地址')
    return
  }

  const fileName = trimText(item.fileName || item.file_name)
  let mobileResponse = null
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    // #ifdef H5
    const resource = await fetchDrawingResource(url)
    const blob = resource.blob
    const responseFileName = firstText(resource.fileName, fileName)
    const contentTypeIsDxf = drawingContentTypeIsDxf(resource.contentType)
    let isImage = drawingContentTypeIsImage(resource.contentType)
    if (!contentTypeIsDxf && isImageHardware({ ...item, fileName: responseFileName }, url)) isImage = true
    if (!contentTypeIsDxf && isImage !== true) isImage = await sniffBlobImage(blob)
    if (isImage) {
      const objectUrl = URL.createObjectURL(blob)
      uni.previewImage({
        current: objectUrl,
        urls: [objectUrl],
        fail: () => offerOriginalDownload(item, '图片预览失败'),
      })
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
      return
    }
    const dxfText = await blob.text()
    const isDxf = contentTypeIsDxf
      || /\.dxf$/i.test(responseFileName)
      || isDxfText(dxfText)
    if (!isDxf || !isDxfText(dxfText)) throw new Error('服务端未返回可渲染的图片或 DXF')
    clearDxfPreviewUrl()
    dxfPreviewFileName.value = responseFileName || '厂内标准件图纸'
    dxfPreviewUrl.value = URL.createObjectURL(new Blob([dxfText], { type: 'application/dxf' }))
    dxfPreviewVisible.value = true
    return
    // #endif

    // #ifndef H5
    mobileResponse = await downloadWithAuth(url)
    if (Number(mobileResponse.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`图纸加载失败 (${mobileResponse.statusCode || '-'})`)
    }
    const filePath = mobileResponse.tempFilePath || mobileResponse.filePath
    if (!filePath) throw new Error('图纸加载失败')

    const responseFileName = drawingResponseFileName(mobileResponse)
    const typeIsImage = drawingResponseIsImage(mobileResponse)
    const resolvedIsImage = typeIsImage === null
      ? isImageHardware({ ...item, fileName: responseFileName || fileName }, url) || null
      : typeIsImage
    if (drawingResponseIsDxf(mobileResponse)) {
      cleanupPreviewDownload(mobileResponse)
      mobileResponse = null
      offerOriginalDownload(item, '当前设备暂不支持渲染 DXF')
      return
    }
    if (resolvedIsImage === true || resolvedIsImage === null) {
      uni.previewImage({
        current: filePath,
        urls: [filePath],
        fail: () => offerOriginalDownload(item, '图片预览失败'),
        complete: () => cleanupPreviewDownload(mobileResponse, 60 * 1000)
      })
      return
    }
    if (typeof uni.openDocument !== 'function') {
      cleanupPreviewDownload(mobileResponse)
      mobileResponse = null
      offerOriginalDownload(item, '当前设备暂不支持打开该图纸')
      return
    }
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => offerOriginalDownload(item, '图纸打开失败'),
      complete: () => cleanupPreviewDownload(mobileResponse, 60 * 1000)
    })
    // #endif
  } catch (error) {
    cleanupPreviewDownload(mobileResponse || error?.response)
    offerOriginalDownload(item, error?.message || '图纸加载失败')
  } finally {
    uni.hideLoading()
  }
}

async function downloadFolder(item = {}) {
  const relativePath = relativePathOf(item)
  const url = designStandardHardwareApi.downloadFolderUrl(relativePath)
  if (!url) {
    toast.showErrorToast('当前图纸缺少可下载地址')
    return
  }

  uni.showLoading({ title: '打包下载', mask: true })
  try {
    const response = await downloadWithAuth(url)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`下载失败 (${response.statusCode || '-'})`)
    }
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('下载失败')
    const fileName = drawingResponseFileName(response)
      || `${baseName(relativePath) || baseName(item.fileName || item.file_name) || 'standard-hardware'}.zip`
    const saved = await persistDownloadedFile({ tempFilePath: filePath, fileName })
    uni.hideLoading()
    await notifyPersistedDownload(saved, fileName)
    try {
      await openPersistedDownload(saved, { fileType: 'zip' })
    } catch (error) {
      toast.showToast('压缩包已保存，请从下载目录或文件打开页查看')
    }
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '下载失败')
  }
}

function chooseFileCompat(count) {
  return new Promise((resolve, reject) => {
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile({
        count,
        extension: PACKAGE_EXTENSIONS.map((item) => `.${item}`),
        success: resolve,
        fail: reject,
      })
      return
    }
    if (typeof uni.chooseMessageFile === 'function') {
      uni.chooseMessageFile({
        count,
        type: 'file',
        // 微信 chooseMessageFile 的 extension 取值不带点；选择后仍由 validatePackage 校验
        extension: PACKAGE_EXTENSIONS,
        success: resolve,
        fail: reject,
      })
      return
    }
    reject(new Error('当前平台不支持选择 PRT/DWG 文件，请在电脑端上传'))
  })
}

function normalizeChosenFile(file = {}) {
  const path = file.path || file.tempFilePath || file.uri || ''
  const name = trimText(file.name) || trimText(String(path).split(/[\\/]/).pop())
  return { path, name }
}

function baseName(fileName) {
  return trimText(fileName).replace(/\.[^.]+$/, '')
}

// Mirrors the backend package validation so the user gets a local error before
// a multi-hundred-MB upload starts.
function validatePackage(files) {
  if (files.length !== PACKAGE_EXTENSIONS.length) {
    return '请一次选择 PRT、DWG 两个文件'
  }
  const extensions = files.map((file) => fileExtension(file.name).replace(/^\./, ''))
  for (const extension of PACKAGE_EXTENSIONS) {
    if (extensions.filter((item) => item === extension).length !== 1) {
      return `文件夹内必须且只能包含一个 ${extension.toUpperCase()} 文件`
    }
  }
  const stems = [...new Set(files.map((file) => baseName(file.name).toLowerCase()))]
  if (stems.length !== 1) {
    return 'PRT、DWG 两个文件必须使用相同文件名'
  }
  const folderName = baseName(files[0].name)
  if (!/^R-BZ-.+/i.test(folderName)) {
    return '文件名必须以 R-BZ- 开头'
  }
  return ''
}

async function startUpload() {
  if (uploading.value) return
  if (!canUpload.value) {
    toast.showToast('无上传权限')
    return
  }

  let chosen = []
  try {
    const result = await chooseFileCompat(PACKAGE_EXTENSIONS.length)
    const rawFiles = result?.tempFiles || (result?.tempFilePaths || []).map((path) => ({ path }))
    chosen = rawFiles.map(normalizeChosenFile).filter((file) => file.path && file.name)
  } catch (error) {
    if (String(error?.errMsg || '').includes('cancel')) return
    toast.showErrorToast(error?.message || '选择文件失败')
    return
  }

  if (!chosen.length) return
  const invalidMessage = validatePackage(chosen)
  if (invalidMessage) {
    toast.showToast(invalidMessage)
    return
  }

  const folderName = baseName(chosen[0].name)
  uploading.value = true
  uni.showLoading({ title: '上传中', mask: true })
  try {
    const response = await designStandardHardwareApi.uploadFolder(folderName, chosen)
    uni.hideLoading()
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '厂内标准件上传失败')
      return
    }
    toast.showSuccessToast('文件夹上传成功')
    refreshList()
  } finally {
    uni.hideLoading()
    uploading.value = false
  }
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  initialized.value = true
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value && !renameOpen.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.hardware-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.directory-tip { margin-top:16rpx; padding:16rpx 18rpx; border:2rpx solid #dbeafe; border-radius:16rpx; background:#eff6ff; display:flex; align-items:flex-start; gap:14rpx; box-sizing:border-box; }
.directory-icon { flex:0 0 48rpx; width:48rpx; height:48rpx; border-radius:50%; background:rgba(37,99,235,.1); display:flex; align-items:center; justify-content:center; }
.directory-content { flex:1; min-width:0; padding-top:1rpx; }
.directory-title { display:block; font-size:23rpx; line-height:1.35; font-weight:800; color:#1d4ed8; }
.directory-path { display:block; margin-top:3rpx; font-size:21rpx; line-height:1.45; color:#3b6fc4; overflow-wrap:anywhere; word-break:break-all; }
.directory-tip.is-warning { border-color:#fed7aa; background:#fff7ed; }
.directory-tip.is-warning .directory-icon { background:rgba(194,65,12,.1); }
.directory-tip.is-warning .directory-title { color:#9a3412; }
.directory-tip.is-warning .directory-path { color:#c2410c; }
.query-toolbar,.list-head,.hardware-head,.card-actions,.popup-head,.form-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.add-btn { flex:0 0 auto; height:76rpx; padding:0 24rpx; margin:0; border:0; border-radius:18rpx; background:#2563eb; color:#fff; display:flex; align-items:center; gap:8rpx; font-size:25rpx; font-weight:900; }
.add-btn[disabled] { background:#cbd5e1; color:#f8fafc; }
.rule-tip { margin-top:14rpx; padding:14rpx 18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; font-size:21rpx; line-height:1.5; color:#64748b; }
.list-head { align-items:flex-end; justify-content:space-between; margin-top:22rpx; padding:0 4rpx; }
.section-title { display:block; font-size:29rpx; font-weight:900; color:#0f172a; }
.section-tip { display:block; margin-top:6rpx; font-size:21rpx; color:#94a3b8; }
.hardware-list { padding:16rpx 24rpx 0; }
.hardware-card { padding:24rpx; margin-bottom:16rpx; }
.hardware-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.hardware-main { flex:1; min-width:0; }
.hardware-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.hardware-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#475569; word-break:break-all; }
.hardware-pill { flex:0 0 auto; padding:10rpx 18rpx; border-radius:14rpx; background:#ecfdf5; color:#16a34a; font-size:22rpx; font-weight:900; }
.meta-grid { display:flex; gap:14rpx; margin-top:18rpx; }
.meta-item { flex:1; min-width:0; padding:14rpx 16rpx; border-radius:14rpx; background:#f8fafc; }
.meta-item text:first-child { display:block; font-size:20rpx; color:#94a3b8; font-weight:800; }
.meta-item text:last-child { display:block; margin-top:6rpx; font-size:23rpx; color:#334155; font-weight:800; }
.hardware-path { display:block; margin-top:14rpx; font-size:20rpx; line-height:1.45; color:#94a3b8; word-break:break-all; }
.card-actions { gap:12rpx; margin-top:20rpx; flex-wrap:wrap; }
.action-btn { flex:1; min-width:150rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#eff6ff; color:#2563eb; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; color:#dc2626; }
.ghost-btn[disabled],.primary-btn[disabled],.danger-btn[disabled] { opacity:.6; }
.state-card { margin:16rpx 24rpx 0; padding:70rpx 30rpx; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; font-size:29rpx; font-weight:900; color:#0f172a; }
.empty-desc { margin-top:10rpx; font-size:23rpx; line-height:1.5; color:#94a3b8; text-align:center; }
.reload-btn { margin-top:24rpx; padding:0 34rpx; }
.page-bottom-space { height:40rpx; }
.popup-panel { padding:28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom)); border-radius:26rpx 26rpx 0 0; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.popup-title { display:block; font-size:32rpx; font-weight:900; color:#0f172a; }
.popup-subtitle { display:block; margin-top:8rpx; font-size:22rpx; line-height:1.45; color:#94a3b8; }
.popup-close { flex:0 0 auto; margin:0; padding:0; border:0; background:transparent; }
.field-block { margin-top:24rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.input { height:80rpx; padding:0 20rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#fff; font-size:26rpx; color:#0f172a; box-sizing:border-box; }
.placeholder { color:#b8c2cf; }
.static-value { display:block; padding:18rpx 20rpx; border-radius:16rpx; background:#f8fafc; font-size:24rpx; line-height:1.45; color:#475569; word-break:break-all; }
.form-actions { gap:14rpx; margin-top:30rpx; }
button::after { border:0; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
