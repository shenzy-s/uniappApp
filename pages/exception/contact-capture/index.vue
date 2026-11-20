<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">工程联络单拍照识别</text>
      <text class="hero-desc">拍下纸质联络单，识别内容会直接写入工程变更申请联络单电子表格；表格内每一格都可修改，保存后再提交审批。</text>
    </view>

    <view class="card">
      <view class="card-head">
        <text class="card-title">照片</text>
        <text class="card-action" @click="retake">重新拍照</text>
      </view>
      <image v-if="previewPath" class="photo" :src="previewPath" mode="widthFix" @click="previewPhoto" />
      <view v-else class="photo-empty">
        <text>尚未拍摄照片</text>
      </view>
    </view>

    <view class="card">
      <view class="card-head">
        <text class="card-title">识别状态</text>
        <text class="stage-tag" :class="stageClass">{{ stageLabel }}</text>
      </view>
      <text class="stage-hint">{{ stageHint }}</text>
      <view v-if="errorMessage" class="error-box">
        <text>{{ errorMessage }}</text>
      </view>
      <view v-if="canRetry" class="action-row">
        <button class="primary-btn" :disabled="busy" @click="retry">重试识别</button>
      </view>
    </view>

    <canvas type="2d" id="captureCanvas" class="hidden-canvas"></canvas>
  </view>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { contactPhotoApi } from '../../../api/common/contactPhoto'

// 长边上限决定表格单格文字的像素高度：A4 短边约 210mm，1600 长边时短边仅约 727px
// （≈88 DPI），后端检测再归一化后 10pt 字只剩 7px 左右，小字与手写必然漏检。
// 2560 长边可把有效分辨率提到 ≈140 DPI，压缩质量同步提到 92 以保住笔画。
const MAX_EDGE = 2560
const JPEG_QUALITY = 92
const POLL_INTERVAL = 3000
const POLL_TIMEOUT = 150000

const previewPath = ref('')
const busy = ref(false)
const navigating = ref(false)
const errorMessage = ref('')
const stage = ref('empty')
const startedAt = ref(0)
let pollTimer = null
let intakeId = ''
let requestKey = uuid()
let confirmKey = uuid()

const stageLabel = computed(() => ({
  empty: '待拍照',
  ready: '待识别',
  processing: '识别中',
  done: '识别完成',
  failed: '识别失败'
}[stage.value] || '待拍照'))

const stageClass = computed(() => `stage-${stage.value}`)

const stageHint = computed(() => {
  if (stage.value === 'processing') return '正在读取纸质单据并生成工程联络单表格，通常 10~60 秒，请勿退出页面。'
  if (stage.value === 'done') return '识别完成，正在打开工程变更申请联络单电子表格…'
  if (stage.value === 'failed') return '本次未能完成识别，可重试或重新拍摄一张更清晰的照片。'
  if (stage.value === 'ready') return '照片已就绪，正在上传识别。'
  return '请拍摄工程联络单正面，尽量保持纸张平整、四角完整。'
})

const canRetry = computed(() => stage.value === 'failed' && Boolean(intakeId))

onLoad((query = {}) => {
  const src = query.src ? decodeURIComponent(query.src) : ''
  previewPath.value = src
  if (src) startRecognition(src)
})

onUnmounted(() => {
  clearPoll()
})

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

function toast(message) {
  uni.showToast({ title: String(message || '').slice(0, 40), icon: 'none', duration: 2200 })
}

/**
 * 「工程联络单识别服务尚未配置」来自 ERP 代理（MOLDPILOT_MOBILE_* 未注入），
 * 属于服务端配置问题，不是相机权限或照片质量问题，重拍/重试都不会好。
 * 这里把原因与可操作的降级路径讲清楚，避免用户反复拍照。
 */
function friendlyRecognitionError(error, fallback) {
  const raw = error?.message || fallback
  if (/尚未配置/.test(raw)) return '识别服务未配置：请联系管理员启用。可先回工作台点「工程联络单」手动填写并保存草稿，提交审批需等服务恢复'
  return raw
}

function clearPoll() {
  if (pollTimer) {
    clearTimeout(pollTimer)
    pollTimer = null
  }
}

function previewPhoto() {
  if (!previewPath.value) return
  uni.previewImage({ urls: [previewPath.value] })
}

function retake() {
  if (busy.value || navigating.value) return
  uni.chooseImage({
    count: 1,
    sizeType: ['original', 'compressed'],
    sourceType: ['camera'],
    success: (res) => {
      const tempFilePath = res?.tempFilePaths?.[0]
      if (!tempFilePath) return
      previewPath.value = tempFilePath
      startRecognition(tempFilePath)
    }
  })
}

async function startRecognition(src) {
  clearPoll()
  errorMessage.value = ''
  busy.value = true
  navigating.value = false
  stage.value = 'ready'
  requestKey = uuid()
  confirmKey = uuid()
  try {
    const filePath = await compressPhoto(src)
    const created = await contactPhotoApi.uploadPhoto({
      filePath,
      fileName: fileNameFor(filePath),
      requestKey
    })
    intakeId = created?.intake_id || ''
    startedAt.value = Date.now()
    if (created?.classification_id) {
      await finish(created)
      return
    }
    stage.value = 'processing'
    schedulePoll()
  } catch (error) {
    stage.value = 'failed'
    errorMessage.value = friendlyRecognitionError(error, '照片上传失败')
  } finally {
    if (stage.value !== 'done') busy.value = false
  }
}

function schedulePoll() {
  clearPoll()
  pollTimer = setTimeout(pollOnce, POLL_INTERVAL)
}

async function pollOnce() {
  if (!intakeId) return
  try {
    const data = await contactPhotoApi.getIntake(intakeId)
    if (data?.classification_id) {
      await finish(data)
      return
    }
    if (data?.status === 'OCR_FAILED' || data?.job_status === 'FAILED') {
      clearPoll()
      stage.value = 'failed'
      errorMessage.value = '识别未完成，请重试或重新拍摄。'
      return
    }
    if (Date.now() - startedAt.value > POLL_TIMEOUT) {
      clearPoll()
      stage.value = 'failed'
      errorMessage.value = '识别耗时较长，请重试或稍后再拍一张。'
      return
    }
    schedulePoll()
  } catch (error) {
    clearPoll()
    stage.value = 'failed'
    errorMessage.value = friendlyRecognitionError(error, '读取识别结果失败')
  }
}

/**
 * 与 MoldPilot Web 端一致：识别完成后不展示识别结果、不要求用户确认，
 * 直接打开工程变更申请联络单电子表格。分类确认只用于补齐后端审计状态，
 * 在后台静默完成，失败也不阻断进入表格页。
 */
async function finish(data) {
  if (navigating.value) return
  navigating.value = true
  clearPoll()
  stage.value = 'done'
  busy.value = true
  try {
    await contactPhotoApi.confirmIntake(data.intake_id, {
      classificationId: data.classification_id,
      idempotencyKey: confirmKey
    })
  } catch (error) {
    // 审计状态不影响建单；submit_sheet 已对手机拍照批次放行归档会话。
  }
  const query = `intake=${encodeURIComponent(data.intake_id)}&file=${encodeURIComponent(data.file_id || '')}`
  uni.redirectTo({
    url: `/pages/exception/contact-sheet/index?${query}`,
    fail: () => {
      navigating.value = false
      busy.value = false
      stage.value = 'failed'
      errorMessage.value = '打开联络单表格失败，请返回工作台重试'
      toast(errorMessage.value)
    }
  })
}

async function retry() {
  if (!intakeId || busy.value) return
  busy.value = true
  errorMessage.value = ''
  stage.value = 'processing'
  try {
    const data = await contactPhotoApi.retryIntake(intakeId)
    startedAt.value = Date.now()
    if (data?.classification_id) {
      await finish(data)
      return
    }
    schedulePoll()
  } catch (error) {
    stage.value = 'failed'
    errorMessage.value = friendlyRecognitionError(error, '重试识别失败')
  } finally {
    if (stage.value !== 'done') busy.value = false
  }
}

/**
 * 后端按扩展名 + 文件头双重校验，文件名后缀必须与真实内容一致，
 * 因此从临时文件路径取后缀，而不是一律使用 .jpg。
 */
function fileNameFor(filePath) {
  const matched = String(filePath || '').match(/\.(jpe?g|png)$/i)
  const ext = matched ? matched[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg'
  return `contact_${Date.now()}.${ext}`
}

/**
 * 相册/拍照原图长边可达 4000px，后端按 300dpi 渲染后会超出 OCR 服务的单图上限，
 * 因此摄影原图必须先按长边缩放，仅依赖 compressImage 的质量压缩并不改变尺寸。
 */
async function compressPhoto(src) {
  try {
    const resized = await canvasResize(src, MAX_EDGE)
    if (resized) return resized
  } catch (error) {
    // 画布不可用时退回平台压缩，仍可识别，只是图片更大。
  }
  try {
    const compressed = await new Promise((resolve, reject) => {
      uni.compressImage({ src, quality: JPEG_QUALITY, success: resolve, fail: reject })
    })
    return compressed?.tempFilePath || src
  } catch (error) {
    return src
  }
}

function canvasResize(src, maxEdge) {
  return new Promise((resolve, reject) => {
    uni.getImageInfo({
      src,
      success: (info) => {
        const width = Number(info?.width) || 0
        const height = Number(info?.height) || 0
        if (!width || !height) {
          reject(new Error('图片尺寸读取失败'))
          return
        }
        const scale = Math.min(1, maxEdge / Math.max(width, height))
        const targetWidth = Math.max(1, Math.round(width * scale))
        const targetHeight = Math.max(1, Math.round(height * scale))
        uni.createSelectorQuery()
          .select('#captureCanvas')
          .fields({ node: true, size: true })
          .exec((result) => {
            const canvas = result?.[0]?.node
            if (!canvas) {
              reject(new Error('画布不可用'))
              return
            }
            canvas.width = targetWidth
            canvas.height = targetHeight
            const context = canvas.getContext('2d')
            const image = canvas.createImage()
            image.onload = () => {
              context.drawImage(image, 0, 0, targetWidth, targetHeight)
              uni.canvasToTempFilePath({
                canvas,
                x: 0,
                y: 0,
                width: targetWidth,
                height: targetHeight,
                destWidth: targetWidth,
                destHeight: targetHeight,
                fileType: 'jpg',
                quality: JPEG_QUALITY / 100,
                success: (output) => resolve(output?.tempFilePath || ''),
                fail: reject
              })
            }
            image.onerror = () => reject(new Error('图片解码失败'))
            image.src = src
          })
      },
      fail: reject
    })
  })
}
</script>

<style scoped>
.page { min-height: 100vh; padding: 24rpx 24rpx 60rpx; background: var(--app-bg, #f4f7fb); }
.hero { padding: 28rpx 24rpx; border-radius: 20rpx; background: var(--app-surface, #ffffff); border: 1rpx solid #e2e8f0; }
.hero-title { display: block; color: #0f172a; font-size: 34rpx; font-weight: 800; }
.hero-desc { display: block; margin-top: 10rpx; color: #64748b; font-size: 24rpx; line-height: 1.6; }
.card { margin-top: 20rpx; padding: 24rpx; border-radius: 20rpx; background: var(--app-surface, #ffffff); border: 1rpx solid #e2e8f0; }
.card-head { display: flex; align-items: center; justify-content: space-between; }
.card-title { color: #0f172a; font-size: 28rpx; font-weight: 800; }
.card-action { color: var(--app-primary, #2563eb); font-size: 24rpx; font-weight: 700; }
.photo { width: 100%; margin-top: 16rpx; border-radius: 16rpx; background: #f1f5f9; }
.photo-empty { margin-top: 16rpx; padding: 60rpx 0; border-radius: 16rpx; background: #f1f5f9; color: #94a3b8; font-size: 24rpx; text-align: center; }
.stage-tag { padding: 6rpx 16rpx; border-radius: 999rpx; background: #eef2ff; color: #4338ca; font-size: 22rpx; font-weight: 800; }
.stage-processing, .stage-ready { background: #e0f2fe; color: #0369a1; }
.stage-done { background: #dcfce7; color: #15803d; }
.stage-failed { background: #fee2e2; color: #b91c1c; }
.stage-hint { display: block; margin-top: 14rpx; color: #64748b; font-size: 24rpx; line-height: 1.6; }
.error-box { margin-top: 16rpx; padding: 18rpx; border-radius: 14rpx; background: #fee2e2; color: #b91c1c; font-size: 24rpx; line-height: 1.5; }
.action-row { margin-top: 22rpx; }
.primary-btn { width: 100%; height: 84rpx; line-height: 84rpx; border-radius: 16rpx; background: var(--app-primary, #2563eb); color: #ffffff; font-size: 28rpx; font-weight: 800; }
.hidden-canvas { position: fixed; left: -2000rpx; top: -2000rpx; width: 10rpx; height: 10rpx; }
</style>
