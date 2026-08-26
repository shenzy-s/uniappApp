<template>
  <uni-popup ref="popup" type="center" background-color="#ffffff" @change="handlePopupChange">
    <view class="drawing-preview-dialog">
      <view class="drawing-preview-head">
        <view>
          <text class="drawing-preview-kicker">图纸预览</text>
          <text class="drawing-preview-title">{{ state.title || '采购图纸' }}</text>
        </view>
        <view class="drawing-preview-head-actions">
          <button v-if="state.downloadUrl" class="drawing-preview-download" aria-label="下载原图" @click="downloadOriginal">
            <uni-icons type="download" size="20" color="#2563eb" />
            <text>下载原图</text>
          </button>
          <button class="drawing-preview-close" aria-label="关闭图纸预览" @click="close">
            <uni-icons type="closeempty" size="22" color="#475569" />
          </button>
        </view>
      </view>
      <view class="drawing-preview-meta">
        <text v-if="state.fileName">{{ state.fileName }}</text>
        <text>{{ previewModeLabel }}</text>
      </view>
      <view v-if="state.notice" class="drawing-preview-state notice">{{ state.notice }}</view>
      <view v-else-if="state.mode === 'image' && state.imageUrl" class="drawing-preview-image-wrap">
        <image
          class="drawing-preview-image"
          :class="{ 'is-loading': state.imageLoading }"
          :src="state.imageUrl"
          mode="widthFix"
          @load="handleImageLoad"
          @error="handleImageError"
          @click="previewImage"
        />
        <view v-if="state.imageLoading" class="drawing-preview-image-state">图纸加载中</view>
        <view v-if="state.imageError" class="drawing-preview-image-state error">{{ state.imageError }}</view>
      </view>
      <!-- #ifdef H5 -->
      <view v-else-if="state.mode === 'pdf' && state.documentUrl" class="drawing-preview-document-wrap">
        <iframe
          class="drawing-preview-document"
          :src="state.documentUrl"
          title="采购图纸 PDF 预览"
        />
      </view>
      <!-- #endif -->
      <!-- #ifndef H5 -->
      <view v-else-if="state.mode === 'pdf' && state.documentUrl" class="drawing-preview-state document-action">
        <text>PDF 图纸已加载，可使用系统文档预览器查看。</text>
        <button class="drawing-preview-open-document" @click="openPdfDocument">打开 PDF 图纸</button>
      </view>
      <!-- #endif -->
      <scroll-view v-else-if="state.mode === 'dxf'" scroll-x scroll-y class="drawing-preview-cad-scroll">
        <view class="drawing-preview-canvas-wrap" :style="canvasStyle">
          <canvas
            :id="canvasId"
            :canvas-id="canvasId"
            :width="canvasWidth"
            :height="canvasHeight"
            class="drawing-preview-canvas"
            :style="canvasStyle"
          />
        </view>
      </scroll-view>
      <!-- #ifdef H5 -->
      <view v-else-if="state.mode === 'pdf' && state.pdfUrl" class="drawing-preview-pdf-wrap">
        <iframe class="drawing-preview-pdf" :src="state.pdfUrl" :title="state.fileName || 'PDF 图纸预览'"></iframe>
      </view>
      <!-- #endif -->
      <view v-else class="drawing-preview-state notice">移动端暂不支持该图纸格式，请在后台查看预览。</view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, reactive, ref } from 'vue'
import { parseDxfDrawing } from '../../utils/dxfCanvas'
import { releaseDrawingPreviewUrl } from '../../utils/drawingPreviewResource'

const MOBILE_PREVIEW_NOTICE = '移动端暂不支持该图纸格式，请在后台查看预览。'
const popup = ref(null)
const instance = getCurrentInstance()
const canvasId = `drawing-preview-${Math.random().toString(36).slice(2)}`
const canvasWidth = 1180
const canvasHeight = 780
const state = reactive({
  title: '',
  fileName: '',
  mode: '',
  imageUrl: '',
  documentUrl: '',
  dxfText: '',
  pdfUrl: '',
  downloadUrl: '',
  notice: '',
  releaseUrl: '',
  imageLoading: false,
  imageError: '',
})

const canvasStyle = computed(() => `width:${canvasWidth}px;height:${canvasHeight}px;`)
const previewModeLabel = computed(() => {
  if (state.mode === 'image') return '图片'
  if (state.mode === 'dxf') return 'CAD'
  if (state.mode === 'pdf') return 'PDF'
  return '文件'
})

function open(options = {}) {
  state.title = options.title || ''
  state.fileName = options.fileName || ''
  state.mode = options.mode || ''
  state.imageUrl = options.imageUrl || ''
  state.documentUrl = options.documentUrl || options.pdfUrl || ''
  state.dxfText = options.dxfText || ''
  state.pdfUrl = options.pdfUrl || ''
  state.downloadUrl = options.downloadUrl || (options.mode === 'pdf' ? options.pdfUrl : '')
  state.notice = options.notice || options.error || ''
  state.releaseUrl = options.releaseUrl || ''
  state.imageLoading = state.mode === 'image' && Boolean(state.imageUrl)
  state.imageError = ''
  popup.value?.open('center')
  if (state.mode === 'dxf') nextTick(drawDxf)
}

function close() {
  popup.value?.close()
}

function handlePopupChange(event = {}) {
  if (event.show && state.mode === 'dxf') {
    nextTick(drawDxf)
    return
  }
  if (event.show) return
  releaseDrawingPreviewUrl(state.releaseUrl)
  state.title = ''
  state.fileName = ''
  state.mode = ''
  state.imageUrl = ''
  state.documentUrl = ''
  state.dxfText = ''
  state.pdfUrl = ''
  state.downloadUrl = ''
  state.notice = ''
  state.releaseUrl = ''
  state.imageLoading = false
  state.imageError = ''
}

function handleImageLoad(event = {}) {
  state.imageLoading = false
  state.imageError = ''
  console.info('[drawing-preview] image loaded:', {
    imageUrl: state.imageUrl,
    fileName: state.fileName,
    detail: event.detail
  })
}

function handleImageError(event = {}) {
  state.imageLoading = false
  state.imageError = '图纸图片加载失败，请在网页端后台查看'
  console.warn('[drawing-preview] image load failed:', {
    imageUrl: state.imageUrl,
    fileName: state.fileName,
    error: event.detail || event
  })
}

function previewImage() {
  if (!state.imageUrl) return
  uni.previewImage({ current: state.imageUrl, urls: [state.imageUrl] })
}

function downloadOriginal() {
  const href = state.downloadUrl
  if (!href || typeof document === 'undefined' || !document.body) return
  const link = document.createElement('a')
  link.href = href
  const baseName = state.fileName || 'drawing'
  link.download = state.mode === 'pdf' && !/\.pdf$/i.test(baseName) ? `${baseName}.pdf` : baseName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function openPdfDocument() {
  if (!state.documentUrl) return
  if (typeof uni.openDocument !== 'function') {
    uni.showToast({ title: '当前设备暂不支持 PDF 预览', icon: 'none' })
    return
  }
  uni.openDocument({
    filePath: state.documentUrl,
    fileType: 'pdf',
    showMenu: true,
    fail: () => uni.showToast({ title: 'PDF 图纸打开失败', icon: 'none' })
  })
}

function fitTransform(bounds) {
  const width = Math.max(bounds.maxX - bounds.minX, 1)
  const height = Math.max(bounds.maxY - bounds.minY, 1)
  const margin = 34
  const scale = Math.min((canvasWidth - margin * 2) / width, (canvasHeight - margin * 2) / height)
  return { margin, scale, minX: bounds.minX, minY: bounds.minY, maxY: bounds.maxY }
}

function canvasPoint(point, transform) {
  return {
    x: transform.margin + (point.x - transform.minX) * transform.scale,
    y: transform.margin + (transform.maxY - point.y) * transform.scale,
  }
}

function drawPolyline(ctx, points, transform, closed = false) {
  if (!points?.length) return
  const start = canvasPoint(points[0], transform)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  points.slice(1).forEach((point) => {
    const current = canvasPoint(point, transform)
    ctx.lineTo(current.x, current.y)
  })
  if (closed) ctx.closePath()
  ctx.stroke()
}

function drawEntity(ctx, entity, transform) {
  const stroke = entity.stroke || '#22d3ee'
  ctx.setStrokeStyle(stroke)
  ctx.setFillStyle(stroke)
  ctx.setLineWidth(1)
  if (entity.type === 'line') {
    drawPolyline(ctx, [entity.start, entity.end], transform)
    return
  }
  if (entity.type === 'polyline') {
    drawPolyline(ctx, entity.points, transform, entity.closed)
    return
  }
  if (entity.type === 'circle' || entity.type === 'arc') {
    const center = canvasPoint(entity.center, transform)
    const radius = Math.max(entity.radius * transform.scale, 0.5)
    ctx.beginPath()
    if (entity.type === 'circle') {
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2)
    } else {
      const start = -Number(entity.startAngle || 0) * Math.PI / 180
      const end = -Number(entity.endAngle || 0) * Math.PI / 180
      ctx.arc(center.x, center.y, radius, start, end, true)
    }
    ctx.stroke()
    return
  }
  if (entity.type === 'text') {
    const point = canvasPoint(entity.point, transform)
    const fontSize = Math.min(Math.max(entity.height * transform.scale, 7), 36)
    ctx.save()
    ctx.translate(point.x, point.y)
    ctx.rotate(-Number(entity.rotation || 0) * Math.PI / 180)
    ctx.setFontSize(fontSize)
    String(entity.text || '').split('\n').slice(0, 4).forEach((line, index) => {
      ctx.fillText(line.slice(0, 80), 0, index * fontSize * 1.2)
    })
    ctx.restore()
  }
}

function drawDxf() {
  let drawing
  try {
    drawing = parseDxfDrawing(state.dxfText)
  } catch (error) {
    console.warn('[drawing-preview] CAD render unavailable:', error)
    state.notice = MOBILE_PREVIEW_NOTICE
    return
  }
  const ctx = uni.createCanvasContext(canvasId, instance?.proxy)
  const transform = fitTransform(drawing.bounds)
  ctx.setFillStyle('#050505')
  ctx.fillRect(0, 0, canvasWidth, canvasHeight)
  drawing.entities.forEach((entity) => drawEntity(ctx, entity, transform))
  ctx.draw()
}

onBeforeUnmount(() => {
  releaseDrawingPreviewUrl(state.releaseUrl)
})

defineExpose({ open, close })
</script>

<style scoped>
.drawing-preview-dialog { width: min(92vw, 1320rpx); max-height: 88vh; overflow: hidden; border-radius: 12rpx; background: #fff; display: flex; flex-direction: column; }
.drawing-preview-head { flex: none; min-height: 94rpx; padding: 18rpx 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; gap: 18rpx; box-sizing: border-box; }
.drawing-preview-head > view:first-child { min-width: 0; display: grid; gap: 4rpx; }
.drawing-preview-head-actions { flex: none; display: flex; align-items: center; gap: 8rpx; }
.drawing-preview-download { min-height: 60rpx; margin: 0; padding: 0 14rpx; border: 1rpx solid #bfdbfe; border-radius: 10rpx; background: #eff6ff; color: #2563eb; display: flex; align-items: center; gap: 6rpx; font-size: 21rpx; }
.drawing-preview-download::after { border: 0; }
.drawing-preview-kicker { color: #15803d; font-size: 20rpx; font-weight: 900; }
.drawing-preview-title { color: #0f172a; font-size: 29rpx; line-height: 1.25; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drawing-preview-close { width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #f1f5f9; display: flex; align-items: center; justify-content: center; }
.drawing-preview-close::after { border: 0; }
.drawing-preview-meta { flex: none; min-height: 58rpx; padding: 0 22rpx; border-bottom: 1rpx solid #edf2f7; display: flex; align-items: center; gap: 10rpx; color: #64748b; font-size: 21rpx; }
.drawing-preview-meta text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drawing-preview-meta text:last-child { flex: none; padding: 4rpx 10rpx; border: 1rpx solid #bbf7d0; border-radius: 999rpx; color: #15803d; background: #f0fdf4; font-weight: 900; }
.drawing-preview-state { min-height: 420rpx; padding: 42rpx 26rpx; color: #64748b; font-size: 24rpx; line-height: 1.5; display: flex; align-items: center; justify-content: center; text-align: center; box-sizing: border-box; }
.drawing-preview-state.notice { color: #475569; background: #f8fafc; }
.drawing-preview-image-wrap { position: relative; min-height: 420rpx; max-height: calc(88vh - 152rpx); overflow: auto; background: #050505; display: flex; align-items: flex-start; justify-content: center; }
.drawing-preview-image { width: 100%; }
.drawing-preview-image.is-loading { opacity: 0.01; }
.drawing-preview-image-state { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); min-width: 260rpx; max-width: 82%; padding: 24rpx 28rpx; border-radius: 10rpx; background: rgba(15, 23, 42, 0.82); color: #fff; font-size: 24rpx; line-height: 1.45; text-align: center; box-sizing: border-box; }
.drawing-preview-image-state.error { background: rgba(127, 29, 29, 0.88); }
.drawing-preview-document-wrap { width: 100%; height: min(72vh, 920px); min-height: 520rpx; overflow: hidden; background: #e5e7eb; }
.drawing-preview-document { display: block; width: 100%; height: 100%; border: 0; background: #fff; }
.drawing-preview-state.document-action { min-height: 420rpx; flex-direction: column; gap: 24rpx; background: #f8fafc; }
.drawing-preview-open-document { min-width: 260rpx; height: 72rpx; margin: 0; padding: 0 28rpx; border: 1rpx solid #bfdbfe; border-radius: 8rpx; background: #eff6ff; color: #2563eb; font-size: 24rpx; font-weight: 800; line-height: 72rpx; }
.drawing-preview-open-document::after { border: 0; }
.drawing-preview-cad-scroll { width: 100%; height: min(68vh, 780px); background: #050505; }
.drawing-preview-canvas-wrap { background: #050505; }
.drawing-preview-canvas { display: block; background: #050505; }
.drawing-preview-pdf-wrap { width: 100%; height: min(76vh, 860px); background: #f8fafc; }
.drawing-preview-pdf { display: block; width: 100%; height: 100%; border: 0; background: #ffffff; }
</style>
