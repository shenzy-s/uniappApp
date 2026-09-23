<template>
  <view v-if="visible" class="costing-layer">
    <view class="costing-mask" @click="close"></view>
    <view class="costing-popup" :style="popupStyle" @click.stop>
      <view class="popup-head">
        <view>
          <text class="popup-kicker">ERP 业务任务</text>
          <text class="popup-title">附图方料人工核价</text>
          <text class="popup-subtitle">{{ display(order.requestNo || todoId) }}</text>
        </view>
        <button class="icon-button" @click="close">
          <uni-icons type="closeempty" size="18" color="#334155" />
        </button>
      </view>

      <scroll-view
        class="costing-scroll"
        :scroll-top="manualScrollTop"
        scroll-y
        enhanced
        enable-flex
        show-scrollbar
        @scroll="onCostingScroll"
        @touchstart="onScrollTouchStart"
        @touchmove.stop.prevent="onScrollTouchMove"
      >
        <view v-if="loading" class="state-card">正在读取 ERP 核价任务...</view>
        <view v-else-if="error && !detail.task" class="state-card error">{{ error }}</view>
        <template v-else-if="detail.task">
          <view v-if="task.status === 'invalidated'" class="alert danger">
            订单版本已变化，当前核价任务已失效，请等待新任务后重新下载核算包。
          </view>
          <view v-if="notice" class="alert success">{{ notice }}</view>
          <view v-if="error" class="alert danger">{{ error }}</view>

          <view class="summary-grid">
            <view><text>采购申请</text><text>{{ display(order.requestNo) }}</text></view>
            <view><text>模具编号</text><text>{{ display(order.moldNo) }}</text></view>
            <view><text>设计人员</text><text>{{ display(order.designerName) }}</text></view>
            <view><text>完成进度</text><text>{{ numberText(task.completedDetailCount) }} / {{ numberText(task.targetDetailCount) }}</text></view>
            <view><text>任务状态</text><text>{{ task.statusLabel || statusLabel(task.status) }}</text></view>
          </view>

          <view class="action-grid">
            <button :disabled="busy" @click="downloadPackage">下载原始订单信息和图纸</button>
            <button :disabled="busy" @click="downloadTemplate">下载核算模板</button>
            <button :disabled="busy || !canEdit" @click="chooseCostingFile">上传核算附件</button>
            <button class="app-refresh-button" :disabled="busy" @click="load"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
          </view>

          <view class="section-card">
            <view class="section-head">
              <text>目标附图方料明细</text>
              <text>{{ targetDetails.length }} 项</text>
            </view>
            <view v-if="!targetDetails.length" class="empty-inline">暂无目标明细</view>
            <view v-for="row in targetDetails" :key="targetDetailKey(row)" class="detail-row">
              <view class="row-title">
                <text>{{ display(row.name) }}</text>
                <text :class="row.costed ? 'pill success' : 'pill warning'">{{ row.costed ? priceSourceLabel(row.priceSource) : '待填写' }}</text>
              </view>
              <view class="meta-grid">
                <text>行号 {{ display(row.lineNo) }}</text>
                <text>编号 {{ display(row.materialNo) }}</text>
                <text>材料 {{ display(row.materialMark) }}</text>
                <text>数量 {{ display(row.quantity) }}</text>
                <text>单价 {{ display(row.internalAccountingUnitPrice) }}</text>
              </view>
              <text v-if="row.specification" class="row-note">规格 {{ row.specification }}</text>
              <view v-if="canEdit" class="price-editor">
                <text>内部核算总价</text>
                <input v-model="priceInputs[rowDetailId(row)]" type="digit" :disabled="busy" />
                <button class="save-price-btn" :disabled="busy" @click="saveDetailPrice(row)">
                  {{ savingDetailId === rowDetailId(row) ? '保存中' : '保存' }}
                </button>
              </view>
              <text v-else class="row-note">内部核算总价 {{ display(row.totalPrice) }}</text>
              <button v-if="drawingCanDownload(row)" class="mini-link" :disabled="busy" @click="downloadDrawing(row)">下载图纸</button>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <text>附件解析结果（只读）</text>
              <text>{{ lineResults.length }} 行</text>
            </view>
            <view v-if="missingDetailCount" class="alert warning">
              尚有 {{ missingDetailCount }} 条明细未形成有效核价，请人工录入或重新核算后上传完整附件。
            </view>
            <view v-if="!lineResults.length" class="empty-inline">尚未上传核价附件，可直接在上方人工填写总价</view>
            <view v-for="row in lineResults" :key="lineResultKey(row)" class="result-row">
              <view class="row-title">
                <text>附件行 {{ display(row.sourceRow) }} · {{ display(row.sourceName) }}</text>
                <text :class="resultStatusClass(row)">{{ resultStatusLabel(row) }}</text>
              </view>
              <view class="meta-grid">
                <text>编号 {{ display(row.sourceMaterialNo) }}</text>
                <text>材料 {{ display(row.sourceMaterialMark) }}</text>
                <text>附件合计 {{ display(row.sourceTotalPrice) }}</text>
                <text>处理提示 {{ resultHint(row) }}</text>
              </view>
              <text v-if="row.issueMessage" class="row-note">{{ row.issueMessage }}</text>
            </view>
          </view>

          <view v-if="attachment" class="section-card attachment-card">
            <view>
              <text>当前核价附件</text>
              <text>{{ display(field(attachment, 'fileName')) }}</text>
              <text>{{ display(field(attachment, 'uploadedByName')) }} · {{ dateText(field(attachment, 'uploadedAt')) }} · {{ fileSizeText(field(attachment, 'fileSize')) }}</text>
            </view>
            <button :disabled="busy" @click="downloadAttachment">下载附件</button>
          </view>

          <view v-if="canEdit" class="section-card">
            <label class="field">
              <text>核价说明</text>
              <textarea v-model="comment" placeholder="可填写核价说明，确认时提交" />
            </label>
            <label class="field">
              <text>退回原因</text>
              <textarea v-model="returnReason" placeholder="退回设计重审时必填" />
              <text v-if="returnReasonError" class="field-error">{{ returnReasonError }}</text>
            </label>
          </view>
        </template>
      </scroll-view>

      <view class="popup-footer">
        <button class="secondary" :disabled="busy" @click="close">关闭</button>
        <button v-if="canEdit" class="danger-btn" :disabled="busy" @click="returnTask">退回设计重审</button>
        <button v-if="canEdit" class="primary" :disabled="busy || !detail.canConfirm" @click="confirmTask">确认核算完成</button>
      </view>
    </view>
    <view v-if="confirmDialog.visible" class="costing-confirm-layer" @click.stop>
      <view class="costing-confirm-card" @click.stop>
        <text class="costing-confirm-title">{{ confirmDialog.title }}</text>
        <text class="costing-confirm-content">{{ confirmDialog.content }}</text>
        <view class="costing-confirm-actions">
          <button class="costing-confirm-cancel" @click="settleCostingConfirm(false)">{{ confirmDialog.cancelText }}</button>
          <button :class="confirmDialog.danger ? 'costing-confirm-danger' : 'costing-confirm-primary'" @click="settleCostingConfirm(true)">{{ confirmDialog.confirmText }}</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { attachedOrderCostingApi } from '../api/purchase/attachedOrderCosting'
import { useToast } from '../hooks/useToast'
import { chooseErrorMessage, chooseFileCompat, normalizeChosenFile } from '../utils/androidFilePicker'

const emit = defineEmits(['updated'])
const toast = useToast()
const DRAWING_IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'])
const DRAWING_CAD_EXTENSIONS = new Set(['dwg', 'dxf'])
const DRAWING_DOWNLOAD_WEB_MESSAGE = '请前往web端进行下载'
const DRAWING_ALBUM_SAVE_FAILED_MESSAGE = '图纸无法保存到相册，请到web端下载原文件'
const DRAWING_CAD_WEB_MESSAGE = '当前图纸为 CAD 源文件，小程序无法保存到相册，请前往 Web 端下载原文件。'
const DRAWING_NON_IMAGE_WEB_MESSAGE = '当前图纸不是图片格式，无法保存到相册，请前往 Web 端下载原文件。'
const visible = ref(false)
const readOnly = ref(false)
const todoId = ref('')
const activeTaskId = ref('')
const detail = ref({})
const loading = ref(false)
const busy = ref(false)
const savingDetailId = ref('')
const error = ref('')
const notice = ref('')
const comment = ref('')
const returnReason = ref('')
const returnReasonError = ref('')
const priceInputs = ref({})
const popupHeight = ref('90vh')
const manualScrollTop = ref(0)
const touchStartY = ref(0)
const scrollStartTop = ref(0)
const defaultConfirmDialog = () => ({
  visible: false,
  title: '',
  content: '',
  confirmText: '确定',
  cancelText: '取消',
  danger: false,
  resolve: null
})
const confirmDialog = ref(defaultConfirmDialog())

const task = computed(() => detail.value.task || {})
const order = computed(() => detail.value.order || {})
const attachment = computed(() => detail.value.attachment || null)
const targetDetails = computed(() => Array.isArray(detail.value.targetDetails) ? detail.value.targetDetails : [])
const lineResults = computed(() => Array.isArray(detail.value.lineResults) ? detail.value.lineResults : [])
const missingDetailCount = computed(() => Number(detail.value.missingDetailCount || 0) || 0)
const canEdit = computed(() => !readOnly.value && ['pending', 'uploaded', 'awaiting_supplement'].includes(String(task.value.status || '')))
const popupStyle = computed(() => ({ height: popupHeight.value, maxHeight: popupHeight.value }))

watch(returnReason, (value) => {
  if (String(value || '').trim()) returnReasonError.value = ''
})

function display(value, fallback = '-') {
  const text = value === undefined || value === null ? '' : String(value).trim()
  return text || fallback
}

function field(source = {}, camelKey, fallback = '') {
  if (!source || typeof source !== 'object') return fallback
  const snakeKey = String(camelKey).replace(/[A-Z]/g, (value) => `_${value.toLowerCase()}`)
  return source[camelKey] ?? source[snakeKey] ?? fallback
}

function numberText(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? String(number) : '0'
}

function dateText(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function fileSizeText(value) {
  const bytes = Number(value || 0)
  if (!Number.isFinite(bytes) || bytes <= 0) return '-'
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function statusLabel(value) {
  return ({
    pending: '待处理',
    uploaded: '已上传',
    awaiting_supplement: '待补充',
    completed: '已完成',
    returned: '已退回',
    cancelled: '已取消',
    invalidated: '已失效',
  })[String(value || '')] || display(value)
}

function issueLabel(value) {
  return ({
    incomplete_key: '名称、编号、材料不完整',
    not_found: '未找到 ERP 明细',
    ambiguous: '匹配多条明细',
    invalid_price: '合计金额无效',
    version_mismatch: '订单版本不一致',
    duplicate_source_row: '附件存在重复行',
  })[String(value || '')] || '识别异常'
}

function priceSourceLabel(value) {
  return ({
    attachment: '附件解析',
    manual: '人工录入',
  })[String(value || '')] || '已核价'
}

function resultStatusLabel(row = {}) {
  if (row.overriddenByManual) return '已被人工值覆盖'
  if (row.issueCode) return issueLabel(row.issueCode)
  if (row.isEffective) return '已同步到上方'
  return '已精确匹配'
}

function resultStatusClass(row = {}) {
  return `pill ${row.overriddenByManual ? 'warning' : row.issueCode ? 'danger' : 'success'}`
}

function resultHint(row = {}) {
  return row.issueCode && !row.overriddenByManual ? '请人工录入或重新核算后上传完整附件' : '-'
}

function rowDetailId(row = {}) {
  return display(row.detailId || row.detail_id || row.id, '')
}

function targetDetailKey(row = {}) {
  return display(rowDetailId(row) || row.lineNo || JSON.stringify(row))
}

function lineResultKey(row = {}) {
  return display(row.id || row.sourceRow || JSON.stringify(row))
}

function taskId() {
  return task.value.id || task.value.taskId || task.value.task_id
}

function syncPriceInputs() {
  const next = {}
  targetDetails.value.forEach((row) => {
    const id = rowDetailId(row)
    if (!id) return
    next[id] = row.totalPrice === undefined || row.totalPrice === null ? '' : String(row.totalPrice)
  })
  priceInputs.value = next
}

function setDetail(value = {}) {
  detail.value = value || {}
  syncPriceInputs()
}

function requestCostingConfirm(options = {}) {
  return new Promise((resolve) => {
    confirmDialog.value = {
      ...defaultConfirmDialog(),
      visible: true,
      title: display(options.title, '确认操作'),
      content: display(options.content, '确认继续？'),
      confirmText: display(options.confirmText, '确定'),
      cancelText: display(options.cancelText, '取消'),
      danger: Boolean(options.danger),
      resolve
    }
  })
}

function settleCostingConfirm(confirmed) {
  const resolve = confirmDialog.value.resolve
  confirmDialog.value = defaultConfirmDialog()
  if (typeof resolve === 'function') resolve(Boolean(confirmed))
}

function updatePopupMetrics() {
  try {
    const info = typeof uni.getSystemInfoSync === 'function' ? uni.getSystemInfoSync() : null
    const windowHeight = Number(info?.windowHeight || 0)
    if (windowHeight > 0) {
      const popupPx = Math.max(520, Math.floor(windowHeight * 0.9))
      popupHeight.value = `${popupPx}px`
    }
  } catch (reason) {
    popupHeight.value = '90vh'
  }
}

function touchClientY(event = {}) {
  const touch = event.touches?.[0] || event.changedTouches?.[0] || {}
  return Number(touch.clientY || touch.pageY || 0)
}

function onCostingScroll(event = {}) {
  const top = Number(event.detail?.scrollTop || 0)
  if (Number.isFinite(top)) manualScrollTop.value = top
}

function onScrollTouchStart(event = {}) {
  touchStartY.value = touchClientY(event)
  scrollStartTop.value = Number(manualScrollTop.value || 0)
}

function onScrollTouchMove(event = {}) {
  const y = touchClientY(event)
  if (!touchStartY.value || !y) return
  const nextTop = scrollStartTop.value + touchStartY.value - y
  manualScrollTop.value = Math.max(0, nextTop)
}

async function open(id, options = {}) {
  todoId.value = display(id, '')
  activeTaskId.value = display(options.taskId || options.task_id, '')
  readOnly.value = Boolean(options.readOnly)
  detail.value = {}
  priceInputs.value = {}
  savingDetailId.value = ''
  comment.value = ''
  returnReason.value = ''
  returnReasonError.value = ''
  notice.value = ''
  error.value = ''
  manualScrollTop.value = 0
  updatePopupMetrics()
  visible.value = true
  await load()
}

function close() {
  if (confirmDialog.value.visible) settleCostingConfirm(false)
  visible.value = false
}

async function load() {
  if (!todoId.value) {
    error.value = activeTaskId.value ? '缺少核价待办 ID，请刷新待办后重试' : ''
    return
  }
  loading.value = true
  error.value = ''
  try {
    setDetail(await attachedOrderCostingApi.getTodo(todoId.value))
  } catch (reason) {
    error.value = reason?.message || '读取附图方料核价任务失败'
  } finally {
    loading.value = false
  }
}

async function openDownloadedFile(filePath, fallbackMessage = '文件已下载，当前设备不支持打开') {
  if (!filePath) throw new Error('文件下载失败')
  if (typeof uni.openDocument !== 'function') {
    toast.showSuccessToast(fallbackMessage)
    return
  }
  await new Promise((resolve) => {
    uni.openDocument({
      filePath,
      showMenu: true,
      success: resolve,
      fail: () => {
        toast.showToast(fallbackMessage)
        resolve()
      }
    })
  })
}

async function runFileAction(title, action, fallbackMessage) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  uni.showLoading({ title, mask: true })
  try {
    const filePath = await action()
    uni.hideLoading()
    await openDownloadedFile(filePath, fallbackMessage)
  } catch (reason) {
    uni.hideLoading()
    error.value = reason?.message || `${title}失败`
    toast.showErrorToast(error.value)
  } finally {
    busy.value = false
  }
}

function downloadPackage() {
  const id = taskId()
  if (!id) return
  return runFileAction('下载核算包', () => attachedOrderCostingApi.downloadPackage(id), '核算包已下载，当前设备不支持打开')
}

function downloadTemplate() {
  const id = taskId()
  if (!id) return
  return runFileAction('下载模板', () => attachedOrderCostingApi.downloadTemplate(id), '核算模板已下载，当前设备不支持打开')
}

function downloadAttachment() {
  const id = taskId()
  const attachmentId = field(attachment.value, 'id')
  if (!id || !attachmentId) return
  return runFileAction('下载附件', () => attachedOrderCostingApi.downloadAttachment(id, attachmentId), '核价附件已下载，当前设备不支持打开')
}

function drawingSourceRecords(row = {}) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return []
  return [row, row.drawingSnapshot, row.drawing_snapshot]
    .filter((source) => source && typeof source === 'object' && !Array.isArray(source))
}

function drawingRowField(row = {}, ...keys) {
  for (const source of drawingSourceRecords(row)) {
    for (const key of keys) {
      const value = source[key]
      if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
    }
  }
  return ''
}

function drawingRowFields(row = {}, ...keys) {
  const values = []
  for (const source of drawingSourceRecords(row)) {
    for (const key of keys) {
      const value = source[key]
      if (value !== undefined && value !== null && String(value).trim()) values.push(String(value).trim())
    }
  }
  return values
}

function normalizeDrawingResourceUrl(url = '') {
  const text = String(url || '').trim()
  if (!text || text.startsWith('\\\\')) return ''
  return text.replace(/(\/purchase\/drawing\/resource\/[^/?#]+)\/download(?=([?#]|$))/i, '$1/preview')
}

function normalizeDrawingDownloadResourceUrl(url = '') {
  const text = String(url || '').trim()
  if (!text || text.startsWith('\\\\')) return ''
  return text
}

function drawingResourcePreviewUrl(row = {}) {
  const resourceId = drawingRowField(row, 'drawingResourceId', 'drawing_resource_id', 'drawingId', 'drawing_id')
  return resourceId ? `/purchase/drawing/resource/${encodeURIComponent(resourceId)}/preview` : ''
}

function drawingResourceDownloadUrl(row = {}) {
  const resourceId = drawingRowField(row, 'drawingResourceId', 'drawing_resource_id', 'drawingId', 'drawing_id')
  return resourceId ? `/purchase/drawing/resource/${encodeURIComponent(resourceId)}/download` : ''
}

function uniqueDrawingUrls(values = []) {
  const urls = []
  for (const value of values) {
    const text = String(value || '').trim()
    if (!text || text.startsWith('\\\\') || urls.includes(text)) continue
    urls.push(text)
  }
  return urls
}

function drawingCandidateUrls(row = {}) {
  const previewUrls = drawingRowFields(row, 'drawingPreviewUrl', 'drawing_preview_url', 'imagePreviewUrl', 'image_preview_url', 'previewUrl', 'preview_url')
  const downloadUrls = drawingRowFields(row, 'drawingDownloadUrl', 'drawing_download_url', 'imageDownloadUrl', 'image_download_url', 'downloadUrl', 'download_url')
  return uniqueDrawingUrls([
    ...previewUrls.map(normalizeDrawingResourceUrl),
    drawingResourcePreviewUrl(row),
    ...downloadUrls.map(normalizeDrawingResourceUrl),
  ])
}

function drawingDownloadCandidateUrls(row = {}) {
  const downloadUrls = drawingRowFields(row, 'drawingDownloadUrl', 'drawing_download_url', 'imageDownloadUrl', 'image_download_url', 'downloadUrl', 'download_url')
  return uniqueDrawingUrls([
    ...downloadUrls.map(normalizeDrawingDownloadResourceUrl),
    drawingResourceDownloadUrl(row),
  ])
}

function drawingPreviewUrl(row = {}) {
  return drawingCandidateUrls(row)[0] || ''
}

function drawingDownloadUrl(row = {}) {
  return drawingDownloadCandidateUrls(row)[0] || ''
}

function drawingCanDownload(row = {}) {
  return drawingCandidateUrls(row).length > 0 || drawingDownloadCandidateUrls(row).length > 0
}

function drawingFileName(row = {}) {
  return drawingRowField(row, 'drawingFileName', 'drawing_file_name', 'drawingName', 'drawing_name', 'fileName', 'file_name', 'name')
}

function fileExtensionFrom(value = '') {
  const text = String(value || '').split(/[?#]/)[0]
  return (text.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
}

function drawingFileExtension(row = {}, filePath = '', candidateUrl = '') {
  return fileExtensionFrom(candidateUrl) || fileExtensionFrom(filePath) || fileExtensionFrom(drawingFileName(row))
}

function drawingDocumentFileType(extension = '') {
  return extension === 'jpeg' ? 'jpg' : extension
}

function isDrawingImage(row = {}, filePath = '', candidateUrl = '') {
  return DRAWING_IMAGE_EXTENSIONS.has(drawingFileExtension(row, filePath, candidateUrl))
}

function isDrawingCad(row = {}, filePath = '', candidateUrl = '') {
  return DRAWING_CAD_EXTENSIONS.has(drawingFileExtension(row, filePath, candidateUrl))
}

function drawingUrlLooksPreview(url = '') {
  return /\/preview(?=([?#]|$))/i.test(String(url || ''))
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

function drawingTypeFromBytes(bytes) {
  if (!bytes?.length) return { kind: 'unknown', extension: '' }
  const imageExtension = imageExtensionFromBytes(bytes)
  if (imageExtension) return { kind: 'image', extension: imageExtension }
  const headerText = String.fromCharCode(...Array.from(bytes.slice(0, 256))).replace(/\u0000/g, '')
  if (/^AC10\d{2}/i.test(headerText)) return { kind: 'cad', extension: 'dwg' }
  if (/(^|\s)SECTION(\s|$)/i.test(headerText) && /HEADER|ENTITIES/i.test(headerText)) {
    return { kind: 'cad', extension: 'dxf' }
  }
  return { kind: 'unknown', extension: '' }
}

function readDrawingFileType(filePath = '') {
  const fs = typeof uni.getFileSystemManager === 'function' ? uni.getFileSystemManager() : null
  if (!fs?.readFile || !filePath) return Promise.resolve({ kind: 'unknown', extension: '' })
  return new Promise((resolve) => {
    fs.readFile({
      filePath,
      success: (result) => {
        const buffer = result.data
        const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : new Uint8Array([])
        resolve(drawingTypeFromBytes(bytes))
      },
      fail: () => resolve({ kind: 'unknown', extension: '' })
    })
  })
}

function isAlbumAuthError(reason = {}) {
  const message = String(reason?.errMsg || reason?.message || reason || '')
  return /auth|authorize|scope\.writePhotosAlbum|deny|denied/i.test(message)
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

function authorizeAlbum() {
  if (typeof uni.authorize !== 'function') return Promise.resolve()
  return new Promise((resolve, reject) => {
    uni.authorize({
      scope: 'scope.writePhotosAlbum',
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
      content: '请开启保存到相册权限后重新下载图纸。',
      confirmText: '去设置',
      success: (result) => {
        if (result.confirm && typeof uni.openSetting === 'function') {
          uni.openSetting({ complete: resolve })
          return
        }
        resolve()
      },
      fail: resolve,
    })
  })
}

async function handleDrawingImageFile(filePath, extension = '') {
  try {
    await authorizeAlbum()
    const imagePath = await copyDrawingImageWithExtension(filePath, extension)
    await saveImageToAlbum(imagePath)
    toast.showSuccessToast('图纸已保存到相册')
  } catch (reason) {
    if (isAlbumAuthError(reason)) {
      await openAlbumSettings()
      throw new Error('请开启相册权限后重新下载图纸')
    }
    throw reason
  }
}

async function handleDownloadedDrawing(row = {}, filePath = '', candidateUrl = '') {
  if (!filePath) throw new Error('图纸下载失败')
  const knownExtension = drawingFileExtension(row, filePath, candidateUrl)
  const fileType = await readDrawingFileType(filePath)
  if (fileType.kind === 'cad' || (!drawingUrlLooksPreview(candidateUrl) && isDrawingCad(row, filePath, candidateUrl))) {
    throw new Error(DRAWING_CAD_WEB_MESSAGE)
  }
  const knownImageExtension = DRAWING_IMAGE_EXTENSIONS.has(knownExtension) ? drawingDocumentFileType(knownExtension) || 'png' : ''
  const imageExtension = fileType.kind === 'image' ? fileType.extension : knownImageExtension
  if (!imageExtension) throw new Error(DRAWING_NON_IMAGE_WEB_MESSAGE)
  await handleDrawingImageFile(filePath, imageExtension)
}

async function downloadDrawing(row = {}) {
  if (busy.value) return
  const urls = uniqueDrawingUrls([
    ...drawingCandidateUrls(row),
    ...drawingDownloadCandidateUrls(row),
  ])
  if (!urls.length) {
    toast.showErrorToast(DRAWING_DOWNLOAD_WEB_MESSAGE)
    return
  }
  busy.value = true
  error.value = ''
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    let lastError = null
    let saved = false
    for (const candidateUrl of urls) {
      if (saved) break
      try {
        if (!drawingUrlLooksPreview(candidateUrl) && isDrawingCad(row, '', candidateUrl)) {
          lastError = new Error(DRAWING_CAD_WEB_MESSAGE)
          continue
        }
        const filePath = await attachedOrderCostingApi.downloadByUrl(candidateUrl)
        await handleDownloadedDrawing(row, filePath, candidateUrl)
        saved = true
      } catch (reason) {
        lastError = reason
        if (/相册权限|CAD 源文件/.test(String(reason?.message || reason || ''))) break
      }
    }
    if (!saved) throw lastError || new Error(DRAWING_ALBUM_SAVE_FAILED_MESSAGE)
    uni.hideLoading()
  } catch (reason) {
    uni.hideLoading()
    error.value = reason?.message || DRAWING_ALBUM_SAVE_FAILED_MESSAGE
    toast.showErrorToast(error.value)
  } finally {
    busy.value = false
  }
}

async function chooseCostingFile() {
  if (!canEdit.value || busy.value) return
  try {
    const chosen = normalizeChosenFile(await chooseFileCompat({ extensions: ['.xlsx'] }))
    if (!chosen.path) throw new Error('未获取到文件路径')
    if (!/\.xlsx$/i.test(chosen.name || chosen.path)) {
      toast.showErrorToast('仅支持上传 .xlsx 核算附件')
      return
    }
    await uploadCostingFile(chosen)
  } catch (reason) {
    const message = chooseErrorMessage(reason)
    if (message) toast.showErrorToast(message)
  }
}

async function uploadCostingFile(file) {
  const id = taskId()
  if (!id) return
  busy.value = true
  error.value = ''
  notice.value = ''
  uni.showLoading({ title: '上传解析', mask: true })
  try {
    setDetail(await attachedOrderCostingApi.parse(id, file.path, file.name))
    notice.value = '附件已由 ERP 解析，请确认识别结果。'
  } catch (reason) {
    error.value = reason?.message || '核价附件上传解析失败'
    toast.showErrorToast(error.value)
  } finally {
    uni.hideLoading()
    busy.value = false
  }
}

async function saveDetailPrice(row = {}) {
  const id = taskId()
  const detailId = rowDetailId(row)
  if (!id || !detailId || busy.value) return
  const totalPrice = String(priceInputs.value[detailId] ?? '').trim()
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(totalPrice) || Number(totalPrice) <= 0 || Number(totalPrice) > 9999999999.99) {
    error.value = '人工核价总价必须是有效正数、最多保留两位小数且不能超过ERP金额上限'
    toast.showErrorToast(error.value)
    return
  }
  busy.value = true
  savingDetailId.value = detailId
  error.value = ''
  notice.value = ''
  try {
    setDetail(await attachedOrderCostingApi.saveDetailPrice(id, detailId, {
      totalPrice,
      expectedVersion: row.priceVersion ?? null,
    }))
    notice.value = '总价已保存，单价已由 ERP 按采购数量自动换算。'
  } catch (reason) {
    error.value = reason?.message || '保存人工核价总价失败'
    toast.showErrorToast(error.value)
  } finally {
    savingDetailId.value = ''
    busy.value = false
  }
}

async function confirmTask() {
  const id = taskId()
  if (!id || !detail.value.canConfirm || busy.value) return
  const confirmed = await requestCostingConfirm({
    title: '确认核价',
    content: '确认将本次解析结果写入 ERP 内部核算总价和单价，并完成核价任务吗？',
    confirmText: '确定'
  })
  if (!confirmed) return
  busy.value = true
  error.value = ''
  try {
    setDetail(await attachedOrderCostingApi.confirm(id, { comment: comment.value.trim() }))
    toast.showSuccessToast('核价已确认')
    emit('updated')
    close()
  } catch (reason) {
    error.value = reason?.message || '确认核价失败'
    toast.showErrorToast(error.value)
  } finally {
    busy.value = false
  }
}

async function returnTask() {
  const id = taskId()
  const reason = returnReason.value.trim()
  if (!id || busy.value) return
  if (!reason) {
    const message = '退回设计重审时请填写退回原因'
    returnReasonError.value = message
    error.value = message
    toast.showToast(message, 'none', 3000)
    return
  }
  returnReasonError.value = ''
  const confirmed = await requestCostingConfirm({
    title: '退回核价任务',
    content: '确认退回核价任务并让订单重新进入设计审批吗？',
    confirmText: '确定',
    danger: true
  })
  if (!confirmed) return
  busy.value = true
  error.value = ''
  try {
    await attachedOrderCostingApi.returnTask(id, { reason })
    toast.showSuccessToast('核价任务已退回')
    emit('updated')
    close()
  } catch (failure) {
    error.value = failure?.message || '退回核价任务失败'
    toast.showErrorToast(error.value)
  } finally {
    busy.value = false
  }
}

defineExpose({ open, close, load })
</script>

<style scoped>
.costing-layer { position:fixed; z-index:1000; top:0; right:0; bottom:0; left:0; display:flex; align-items:flex-end; justify-content:center; }
.costing-mask { position:absolute; z-index:0; top:0; right:0; bottom:0; left:0; background:rgba(15,23,42,.45); }
.costing-popup { position:relative; z-index:1; width:100vw; height:90vh; max-height:90vh; border-radius:22rpx 22rpx 0 0; background:#fff; overflow:hidden; box-sizing:border-box; }
.costing-confirm-layer { position:absolute; z-index:4; top:0; right:0; bottom:0; left:0; display:flex; align-items:center; justify-content:center; padding:42rpx; background:rgba(15,23,42,.52); box-sizing:border-box; }
.costing-confirm-card { width:100%; max-width:600rpx; overflow:hidden; border-radius:10rpx; background:#fff; box-shadow:0 24rpx 80rpx rgba(15,23,42,.28); }
.costing-confirm-title { display:block; padding:34rpx 32rpx 18rpx; color:#111827; font-size:32rpx; font-weight:500; line-height:1.35; text-align:center; }
.costing-confirm-content { display:block; padding:0 48rpx 34rpx; color:#8a8f99; font-size:26rpx; line-height:1.45; text-align:center; }
.costing-confirm-actions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); border-top:1rpx solid #e5e7eb; }
.costing-confirm-actions button { height:88rpx; min-height:88rpx; margin:0; padding:0; border:0; border-radius:0; background:#fff; font-size:28rpx; font-weight:400; line-height:88rpx; }
.costing-confirm-actions button + button { border-left:1rpx solid #e5e7eb; }
.costing-confirm-cancel { color:#111827; }
.costing-confirm-primary { color:#2563eb; }
.costing-confirm-danger { color:#dc2626; }
.popup-head { position:absolute; z-index:2; top:0; right:0; left:0; height:116rpx; padding:22rpx 24rpx 16rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.popup-kicker,.popup-subtitle { display:block; color:#64748b; font-size:21rpx; line-height:1.4; }
.popup-title { display:block; margin-top:4rpx; color:#0f172a; font-size:31rpx; line-height:1.25; font-weight:900; }
.icon-button { width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.costing-scroll { position:absolute; z-index:1; top:116rpx; right:0; bottom:106rpx; left:0; height:auto; min-height:0; padding:20rpx 22rpx 150rpx; box-sizing:border-box; overflow:hidden; }
.state-card,.empty-inline { padding:22rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:23rpx; line-height:1.5; }
.state-card.error,.alert.danger { background:#fff1f2; color:#dc2626; }
.alert { margin-bottom:14rpx; padding:14rpx 16rpx; border-radius:12rpx; font-size:22rpx; line-height:1.5; }
.alert.success { background:#ecfdf5; color:#047857; }
.alert.warning { background:#fff7ed; color:#c2410c; }
.summary-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; margin-bottom:16rpx; }
.summary-grid view { min-width:0; padding:14rpx; border-radius:12rpx; background:#f8fafc; display:grid; gap:5rpx; }
.summary-grid text:first-child { color:#64748b; font-size:20rpx; }
.summary-grid text:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a; font-size:24rpx; font-weight:900; }
.action-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; margin-bottom:16rpx; }
.action-grid button,.popup-footer button,.attachment-card button,.mini-link,.save-price-btn { min-height:62rpx; margin:0; padding:0 16rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#1d4ed8; font-size:22rpx; font-weight:900; }
.action-grid button[disabled],.popup-footer button[disabled],.mini-link[disabled],.save-price-btn[disabled] { opacity:.55; }
.section-card { margin-bottom:16rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; }
.section-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; margin-bottom:12rpx; }
.section-head text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.section-head text:last-child { color:#64748b; font-size:21rpx; }
.detail-row,.result-row { padding:14rpx 0; border-top:1rpx solid #e2e8f0; }
.detail-row:first-of-type,.result-row:first-of-type { border-top:0; }
.row-title { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.row-title text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a; font-size:24rpx; font-weight:900; }
.pill { flex:none; padding:4rpx 10rpx; border-radius:999rpx; font-size:19rpx; font-weight:900; }
.pill.success { background:#ecfdf5; color:#047857; }
.pill.warning { background:#fff7ed; color:#c2410c; }
.pill.danger { background:#fff1f2; color:#dc2626; }
.meta-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:7rpx 12rpx; margin-top:10rpx; }
.meta-grid text,.row-note { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#64748b; font-size:20rpx; line-height:1.4; }
.row-note { display:block; margin-top:8rpx; white-space:normal; }
.price-editor { display:grid; grid-template-columns:1fr 1.2fr auto; align-items:center; gap:10rpx; margin-top:12rpx; }
.price-editor text { color:#334155; font-size:21rpx; font-weight:900; }
.price-editor input { min-width:0; height:58rpx; padding:0 12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; box-sizing:border-box; color:#0f172a; font-size:23rpx; }
.save-price-btn { min-height:58rpx; padding:0 18rpx; border-color:#2f6f5f; background:#2f6f5f; color:#fff; }
.mini-link { width:auto; min-height:46rpx; margin-top:10rpx; font-size:20rpx; }
.attachment-card { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.attachment-card view { flex:1; min-width:0; display:grid; gap:5rpx; }
.attachment-card text:first-child { color:#64748b; font-size:20rpx; }
.attachment-card text:nth-child(2) { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:#0f172a; font-size:24rpx; font-weight:900; }
.attachment-card text:last-child { color:#64748b; font-size:20rpx; }
.field { display:grid; gap:8rpx; margin-bottom:14rpx; color:#334155; font-size:22rpx; font-weight:900; }
.field input,.field textarea { width:100%; min-height:64rpx; padding:12rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; box-sizing:border-box; color:#0f172a; font-size:24rpx; font-weight:500; }
.field textarea { min-height:112rpx; }
.field-error { color:#dc2626; font-size:21rpx; line-height:1.4; font-weight:800; }
.popup-footer { position:absolute; z-index:2; right:0; bottom:0; left:0; min-height:106rpx; padding:14rpx 22rpx calc(14rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:#fff; display:flex; justify-content:flex-end; gap:10rpx; box-shadow:0 -8rpx 18rpx rgba(15,23,42,.05); box-sizing:border-box; }
.popup-footer button { flex:1; width:auto; min-width:0; padding:0 10rpx; }
.popup-footer .secondary { border-color:#cbd5e1; background:#f8fafc; color:#334155; }
.popup-footer .danger-btn { border-color:#fecdd3; background:#fff1f2; color:#dc2626; }
.popup-footer .primary { border-color:#2f6f5f; background:#2f6f5f; color:#fff; }
button.app-refresh-button { flex: 0 0 auto; width: auto; min-width: 104rpx; padding-right: 16rpx; padding-left: 16rpx; gap: 8rpx; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
button.app-refresh-button > text { flex: 0 0 auto; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
</style>
