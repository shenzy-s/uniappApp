<template>
  <view class="download-page">
    <view class="panel">
      <view class="status-icon">{{ done ? '✓' : '↓' }}</view>
      <text class="title">{{ title }}</text>
      <text class="message">{{ message }}</text>
      <button v-if="!loading" class="primary" @click="retry">重新下载</button>
      <button v-if="!loading" class="secondary" @click="goBack">返回</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { attachedOrderCostingApi } from '../../../api/purchase/attachedOrderCosting'

const DRAWING_IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'])
const DRAWING_LOCAL_SAVE_MESSAGE = '已保存到小程序本地文件，手机文件管理可能不可见，请到电脑后台下载原文件'
const DRAWING_DOCUMENT_OPEN_MESSAGE = '图纸已打开，可通过右上角菜单保存或转发'
const DRAWING_DOWNLOAD_WEB_MESSAGE = '请前往web端进行下载'

const loading = ref(false)
const done = ref(false)
const title = ref('准备下载图纸')
const message = ref('正在读取图纸信息...')
const params = ref({})

onLoad((query = {}) => {
  params.value = normalizeQuery(query)
  download()
})

function normalizeQuery(query = {}) {
  const resourceId = decode(query.drawingResourceId || query.drawing_resource_id || query.resourceId || query.resource_id)
  const urls = drawingCandidateUrls([
    decode(query.url),
    decode(query.fallbackUrl || query.fallback_url),
    drawingResourceDownloadUrl(resourceId),
  ])
  return {
    taskId: decode(query.taskId),
    detailId: decode(query.detailId),
    url: urls[0] || '',
    urls,
    fileName: decode(query.fileName) || 'drawing',
  }
}

function decode(value = '') {
  try {
    return decodeURIComponent(String(value || '').trim())
  } catch (error) {
    return String(value || '').trim()
  }
}

function fileExtensionFrom(value = '') {
  const text = String(value || '').split(/[?#]/)[0]
  return (text.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
}

function normalizeDrawingResourceUrl(url = '') {
  const text = String(url || '').trim()
  if (!text || text.startsWith('\\\\')) return ''
  return text.replace(/(\/purchase\/drawing\/resource\/[^/?#]+)\/preview(?=([?#]|$))/i, '$1/download')
}

function drawingResourceDownloadUrl(resourceId = '') {
  return resourceId ? `/purchase/drawing/resource/${encodeURIComponent(resourceId)}/download` : ''
}

function drawingCandidateUrls(values = []) {
  const urls = []
  for (const value of values) {
    const text = String(value || '').trim()
    if (!text || text.startsWith('\\\\')) continue
    const candidate = normalizeDrawingResourceUrl(text)
    if (candidate && !urls.includes(candidate)) urls.push(candidate)
  }
  return urls
}

function drawingFileExtension(filePath = '') {
  const urlWithExtension = (params.value.urls || []).find((url) => fileExtensionFrom(url))
  return fileExtensionFrom(params.value.fileName) || fileExtensionFrom(urlWithExtension) || fileExtensionFrom(filePath)
}

function drawingDocumentFileType(extension = '') {
  return extension === 'jpeg' ? 'jpg' : extension
}

function isDrawingImage(filePath = '') {
  return DRAWING_IMAGE_EXTENSIONS.has(drawingFileExtension(filePath))
}

function imageExtensionFromBytes(bytes) {
  if (!bytes?.length) return ''
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'gif'
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return 'bmp'
  const header = String.fromCharCode(...Array.from(bytes.slice(0, 12)))
  return header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP' ? 'webp' : ''
}

function readDrawingFileImageExtension(filePath = '') {
  const fs = typeof uni.getFileSystemManager === 'function' ? uni.getFileSystemManager() : null
  if (!fs?.readFile || !filePath) return Promise.resolve('')
  return new Promise((resolve) => {
    fs.readFile({
      filePath,
      success: (result) => {
        const buffer = result.data
        const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array([])
        resolve(imageExtensionFromBytes(bytes))
      },
      fail: () => resolve('')
    })
  })
}

function toast(text, icon = 'none', duration = 3000) {
  uni.showToast({ title: text, icon, duration })
}

function isAlbumAuthError(reason = {}) {
  const text = String(reason?.errMsg || reason?.message || reason || '')
  return /auth|authorize|scope\.writePhotosAlbum|deny|denied/i.test(text)
}

function saveImageToAlbum(filePath) {
  if (typeof uni.saveImageToPhotosAlbum !== 'function') {
    throw new Error('当前设备不支持保存图片到相册')
  }
  return new Promise((resolve, reject) => {
    uni.saveImageToPhotosAlbum({
      filePath,
      success: resolve,
      fail: reject,
    })
  })
}

function copyDrawingImageWithExtension(filePath = '', extension = '') {
  const ext = String(extension || '').toLowerCase()
  if (!filePath || !ext || new RegExp(`\\.${ext}(?:[?#].*)?$`, 'i').test(filePath)) return Promise.resolve(filePath)
  const fs = typeof uni.getFileSystemManager === 'function' ? uni.getFileSystemManager() : null
  const userDataPath = globalThis.wx?.env?.USER_DATA_PATH
  if (!fs?.copyFile || !userDataPath) return Promise.resolve(filePath)
  return new Promise((resolve) => {
    const target = `${userDataPath}/attached-order-drawing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    fs.copyFile({
      srcPath: filePath,
      destPath: target,
      success: () => resolve(target),
      fail: () => resolve(filePath)
    })
  })
}

function openAlbumSettings() {
  return new Promise((resolve) => {
    uni.showModal({
      title: '需要相册权限',
      content: '请开启保存到相册权限后，再重新下载图纸。',
      confirmText: '去设置',
      success: (modal) => {
        if (!modal.confirm || typeof uni.openSetting !== 'function') {
          resolve(false)
          return
        }
        uni.openSetting({ complete: resolve })
      },
      fail: () => resolve(false),
    })
  })
}

function saveLocalFile(filePath) {
  if (typeof uni.saveFile !== 'function') {
    toast(DRAWING_LOCAL_SAVE_MESSAGE, 'none', 3500)
    return Promise.resolve('')
  }
  return new Promise((resolve) => {
    uni.saveFile({
      tempFilePath: filePath,
      success: (result) => {
        toast(DRAWING_LOCAL_SAVE_MESSAGE, 'none', 3500)
        resolve(result.savedFilePath || '')
      },
      fail: () => {
        toast('当前手机不支持直接保存该图纸，请到电脑后台下载原文件', 'none', 3500)
        resolve('')
      },
    })
  })
}

async function handleImageFile(filePath, extension = '') {
  try {
    const imagePath = await copyDrawingImageWithExtension(filePath, extension)
    await saveImageToAlbum(imagePath)
    toast('图纸已保存到相册', 'success', 2500)
    title.value = '图纸已保存'
    message.value = '图片图纸已保存到手机相册。'
    done.value = true
  } catch (reason) {
    if (isAlbumAuthError(reason)) {
      await openAlbumSettings()
      title.value = '需要相册权限'
      message.value = '开启权限后请点击重新下载。'
      return
    }
    await saveLocalFile(filePath)
    title.value = '已尝试保存'
    message.value = DRAWING_LOCAL_SAVE_MESSAGE
    done.value = true
  }
}

function openDocumentFile(filePath, fileType = '') {
  if (typeof uni.openDocument !== 'function') {
    return saveLocalFile(filePath)
  }
  return new Promise((resolve) => {
    uni.openDocument({
      filePath,
      fileType,
      showMenu: true,
      success: () => {
        toast(DRAWING_DOCUMENT_OPEN_MESSAGE, 'none', 3000)
        title.value = '图纸已打开'
        message.value = DRAWING_DOCUMENT_OPEN_MESSAGE
        done.value = true
        resolve()
      },
      fail: async () => {
        await saveLocalFile(filePath)
        title.value = '已尝试保存'
        message.value = DRAWING_LOCAL_SAVE_MESSAGE
        done.value = true
        resolve()
      },
    })
  })
}

async function handleDownloadedFile(filePath = '') {
  if (!filePath) throw new Error('图纸下载失败')
  const knownImageExtension = isDrawingImage(filePath) ? drawingDocumentFileType(drawingFileExtension(filePath)) || 'png' : ''
  const imageExtension = knownImageExtension || await readDrawingFileImageExtension(filePath)
  if (imageExtension) {
    await handleImageFile(filePath, imageExtension)
    return
  }
  await openDocumentFile(filePath, drawingDocumentFileType(drawingFileExtension(filePath)))
}

async function download() {
  if (loading.value) return
  const urls = Array.isArray(params.value.urls) ? params.value.urls : []
  if (!urls.length) {
    title.value = '缺少下载地址'
    message.value = DRAWING_DOWNLOAD_WEB_MESSAGE
    return
  }
  loading.value = true
  done.value = false
  title.value = '正在下载图纸'
  message.value = '请稍候，下载完成后会自动保存或打开。'
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    let filePath = ''
    let lastError = null
    for (const candidateUrl of urls) {
      if (filePath) break
      try {
        filePath = await attachedOrderCostingApi.downloadByUrl(candidateUrl)
      } catch (reason) {
        lastError = reason
      }
    }
    if (!filePath && lastError) throw lastError
    uni.hideLoading()
    await handleDownloadedFile(filePath)
  } catch (reason) {
    uni.hideLoading()
    title.value = '图纸下载失败'
    message.value = DRAWING_DOWNLOAD_WEB_MESSAGE
    toast(message.value)
  } finally {
    loading.value = false
  }
}

function retry() {
  download()
}

function goBack() {
  uni.navigateBack({ fail: () => uni.switchTab({ url: '/pages/index/index' }) })
}
</script>

<style scoped>
.download-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 120rpx 36rpx 48rpx;
  background: #f6f8fb;
}
.panel {
  display: grid;
  gap: 24rpx;
  justify-items: center;
  padding: 52rpx 32rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 18rpx;
  background: #fff;
}
.status-icon {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: #eaf2ff;
  color: #2563eb;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 52rpx;
  font-weight: 900;
}
.title {
  color: #0f172a;
  font-size: 34rpx;
  font-weight: 900;
}
.message {
  color: #64748b;
  font-size: 26rpx;
  line-height: 1.6;
  text-align: center;
}
button {
  width: 100%;
  height: 84rpx;
  margin: 0;
  border-radius: 12rpx;
  font-size: 28rpx;
  font-weight: 800;
}
.primary {
  background: #2563eb;
  color: #fff;
}
.secondary {
  background: #eef2f7;
  color: #334155;
}
</style>
