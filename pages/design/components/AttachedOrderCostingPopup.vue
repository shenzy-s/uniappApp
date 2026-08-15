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
            <button :disabled="busy" @click="downloadPackage">下载核算包</button>
            <button :disabled="busy" @click="downloadTemplate">下载模板</button>
            <button :disabled="busy || !canEdit" @click="chooseCostingFile">上传核算附件</button>
            <button :disabled="busy" @click="load">刷新</button>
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
                <text :class="row.costed ? 'pill success' : 'pill warning'">{{ row.costed ? '已核价' : '待核价' }}</text>
              </view>
              <view class="meta-grid">
                <text>行号 {{ display(row.lineNo) }}</text>
                <text>编号 {{ display(row.materialNo) }}</text>
                <text>材料 {{ display(row.materialMark) }}</text>
                <text>数量 {{ display(row.quantity) }}</text>
                <text>总价 {{ display(row.totalPrice) }}</text>
                <text>单价 {{ display(row.internalAccountingUnitPrice) }}</text>
              </view>
              <text v-if="row.specification" class="row-note">规格 {{ row.specification }}</text>
              <button v-if="row.drawingDownloadUrl" class="mini-link" :disabled="busy" @click="downloadDrawing(row)">下载图纸</button>
            </view>
          </view>

          <view class="section-card">
            <view class="section-head">
              <text>解析结果与问题处理</text>
              <text>{{ lineResults.length }} 行</text>
            </view>
            <view v-if="missingDetailCount" class="alert warning">
              尚有 {{ missingDetailCount }} 条明细未形成有效核价，请处理下方问题。
            </view>
            <view v-if="!lineResults.length" class="empty-inline">尚未上传核算附件</view>
            <view v-for="row in lineResults" :key="lineResultKey(row)" class="result-row">
              <view class="row-title">
                <text>附件行 {{ display(row.sourceRow) }} · {{ display(row.sourceName) }}</text>
                <text :class="row.issueCode ? 'pill danger' : 'pill success'">{{ row.issueCode ? issueLabel(row.issueCode) : '已匹配' }}</text>
              </view>
              <view class="meta-grid">
                <text>编号 {{ display(row.sourceMaterialNo) }}</text>
                <text>材料 {{ display(row.sourceMaterialMark) }}</text>
                <text>附件合计 {{ display(row.sourceTotalPrice) }}</text>
                <text>识别总价 {{ display(row.normalizedTotalPrice) }}</text>
                <text>换算单价 {{ display(row.normalizedUnitPrice) }}</text>
              </view>
              <text v-if="row.issueMessage" class="row-note">{{ row.issueMessage }}</text>
              <button v-if="row.issueCode" class="mini-link" :disabled="!canEdit || busy" @click="openIssue(row)">处理问题</button>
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
  </view>

  <uni-popup ref="issuePopup" type="center" background-color="transparent">
    <view class="issue-popup">
      <view class="popup-head compact">
        <view>
          <text class="popup-kicker">识别异常</text>
          <text class="popup-title">{{ issueLabel(issueRow.issueCode) }}</text>
        </view>
        <button class="icon-button" @click="closeIssue">
          <uni-icons type="closeempty" size="18" color="#334155" />
        </button>
      </view>
      <view class="alert warning">{{ issueRow.issueMessage || issueLabel(issueRow.issueCode) }}</view>
      <view v-if="issueRow.issueCode === 'incomplete_key'" class="issue-fields">
        <label class="field"><text>名称</text><input v-model="issueForm.correctionName" /></label>
        <label class="field"><text>编号</text><input v-model="issueForm.correctionMaterialNo" /></label>
        <label class="field"><text>材料</text><input v-model="issueForm.correctionMaterialMark" /></label>
      </view>
      <view v-if="issueRow.issueCode === 'ambiguous' || issueRow.issueCode === 'duplicate_source_row'" class="candidate-list">
        <button
          v-for="candidate in issueCandidates"
          :key="candidateId(candidate)"
          :class="['candidate-card', { active: String(issueForm.selectedDetailId) === String(candidateId(candidate)) }]"
          @click="issueForm.selectedDetailId = candidateId(candidate)"
        >
          <text>{{ display(field(candidate, 'name')) }}</text>
          <text>{{ display(field(candidate, 'materialNo')) }} / {{ display(field(candidate, 'materialMark')) }} / 数量 {{ display(field(candidate, 'quantity')) }}</text>
        </button>
      </view>
      <label class="field"><text>处理说明</text><textarea v-model="issueForm.reason" /></label>
      <view v-if="error" class="alert danger">{{ error }}</view>
      <view class="issue-actions">
        <button class="secondary" :disabled="busy" @click="chooseCostingFile">重新上传</button>
        <button v-if="issueRow.issueCode !== 'version_mismatch'" class="secondary" :disabled="busy" @click="resolveIssue('ignore')">忽略不写价</button>
        <button v-if="issueRow.issueCode === 'incomplete_key'" class="primary" :disabled="busy" @click="resolveIssue('supplement')">补全后匹配</button>
        <button v-if="issueRow.issueCode === 'ambiguous' || issueRow.issueCode === 'duplicate_source_row'" class="primary" :disabled="busy || !issueForm.selectedDetailId" @click="resolveIssue('select')">确认选择</button>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { attachedOrderCostingApi } from '../../../api/purchase/attachedOrderCosting'
import { useToast } from '../hooks/useToast'
import { chooseErrorMessage, chooseFileCompat, normalizeChosenFile } from '../utils/androidFilePicker'

const emit = defineEmits(['updated'])
const toast = useToast()
const DRAWING_IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'])
const DRAWING_LOCAL_SAVE_MESSAGE = '已保存到小程序本地文件，手机文件管理可能不可见，请到电脑后台下载原文件'
const DRAWING_DOCUMENT_OPEN_MESSAGE = '图纸已打开，可通过右上角菜单保存或转发'
const issuePopup = ref(null)
const visible = ref(false)
const todoId = ref('')
const detail = ref({})
const loading = ref(false)
const busy = ref(false)
const error = ref('')
const notice = ref('')
const comment = ref('')
const returnReason = ref('')
const returnReasonError = ref('')
const issueRow = ref({})
const issueForm = ref(emptyIssueForm())
const popupHeight = ref('90vh')
const manualScrollTop = ref(0)
const touchStartY = ref(0)
const scrollStartTop = ref(0)

const task = computed(() => detail.value.task || {})
const order = computed(() => detail.value.order || {})
const attachment = computed(() => detail.value.attachment || null)
const targetDetails = computed(() => Array.isArray(detail.value.targetDetails) ? detail.value.targetDetails : [])
const lineResults = computed(() => Array.isArray(detail.value.lineResults) ? detail.value.lineResults : [])
const issueCandidates = computed(() => Array.isArray(issueRow.value.candidates) ? issueRow.value.candidates : [])
const missingDetailCount = computed(() => Number(detail.value.missingDetailCount || 0) || 0)
const canEdit = computed(() => ['pending', 'uploaded', 'awaiting_supplement'].includes(String(task.value.status || '')))
const popupStyle = computed(() => ({ height: popupHeight.value, maxHeight: popupHeight.value }))

watch(returnReason, (value) => {
  if (String(value || '').trim()) returnReasonError.value = ''
})

function emptyIssueForm() {
  return {
    correctionName: '',
    correctionMaterialNo: '',
    correctionMaterialMark: '',
    selectedDetailId: '',
    reason: '',
  }
}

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

function targetDetailKey(row = {}) {
  return display(row.detailId || row.detail_id || row.id || row.lineNo || JSON.stringify(row))
}

function lineResultKey(row = {}) {
  return display(row.id || row.sourceRow || JSON.stringify(row))
}

function candidateId(row = {}) {
  return field(row, 'detailId')
}

function taskId() {
  return task.value.id || task.value.taskId || task.value.task_id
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

async function open(id) {
  todoId.value = display(id, '')
  detail.value = {}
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
  visible.value = false
  closeIssue()
}

function closeIssue() {
  issuePopup.value?.close()
  issueRow.value = {}
  issueForm.value = emptyIssueForm()
}

async function load() {
  if (!todoId.value) return
  loading.value = true
  error.value = ''
  try {
    detail.value = await attachedOrderCostingApi.getTodo(todoId.value)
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

function drawingDownloadUrl(row = {}) {
  return row.drawingDownloadUrl || row.drawing_download_url || row.imageDownloadUrl || row.image_download_url || ''
}

function drawingFileName(row = {}) {
  return field(row, 'drawingFileName') || field(row, 'drawingName') || field(row, 'fileName') || field(row, 'name')
}

function fileExtensionFrom(value = '') {
  const text = String(value || '').split(/[?#]/)[0]
  return (text.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
}

function drawingFileExtension(row = {}, filePath = '') {
  return fileExtensionFrom(drawingFileName(row)) || fileExtensionFrom(drawingDownloadUrl(row)) || fileExtensionFrom(filePath)
}

function drawingDocumentFileType(extension = '') {
  return extension === 'jpeg' ? 'jpg' : extension
}

function isDrawingImage(row = {}, filePath = '') {
  return DRAWING_IMAGE_EXTENSIONS.has(drawingFileExtension(row, filePath))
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

function saveLocalFile(filePath) {
  if (typeof uni.saveFile !== 'function') {
    toast.showToast(DRAWING_LOCAL_SAVE_MESSAGE, 'none', 3000)
    return Promise.resolve('')
  }
  return new Promise((resolve) => {
    uni.saveFile({
      tempFilePath: filePath,
      success: (result) => {
        toast.showToast(DRAWING_LOCAL_SAVE_MESSAGE, 'none', 3500)
        resolve(result.savedFilePath || '')
      },
      fail: () => {
        toast.showToast('当前手机不支持直接保存该图纸，请到电脑后台下载原文件', 'none', 3500)
        resolve('')
      },
    })
  })
}

async function handleDrawingImageFile(filePath) {
  try {
    await saveImageToAlbum(filePath)
    toast.showSuccessToast('图纸已保存到相册')
  } catch (reason) {
    if (isAlbumAuthError(reason)) {
      await openAlbumSettings()
      return
    }
    await saveLocalFile(filePath)
  }
}

function openDrawingDocumentFile(filePath, fileType = '') {
  if (typeof uni.openDocument !== 'function') {
    return saveLocalFile(filePath)
  }
  return new Promise((resolve) => {
    uni.openDocument({
      filePath,
      fileType,
      showMenu: true,
      success: () => {
        toast.showToast(DRAWING_DOCUMENT_OPEN_MESSAGE, 'none', 3000)
        resolve()
      },
      fail: async () => {
        await saveLocalFile(filePath)
        resolve()
      },
    })
  })
}

async function handleDownloadedDrawing(row = {}, filePath = '') {
  if (!filePath) throw new Error('图纸下载失败')
  if (isDrawingImage(row, filePath)) {
    await handleDrawingImageFile(filePath)
    return
  }
  await openDrawingDocumentFile(filePath, drawingDocumentFileType(drawingFileExtension(row, filePath)))
}

async function downloadDrawing(row = {}) {
  if (busy.value) return
  const id = taskId()
  const detailId = field(row, 'detailId') || row.id
  const url = drawingDownloadUrl(row)
  if ((!id || !detailId) && !url) {
    toast.showErrorToast('当前图纸缺少可下载地址')
    return
  }
  busy.value = true
  error.value = ''
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    let filePath = ''
    if (id && detailId) {
      try {
        filePath = await attachedOrderCostingApi.downloadDetailDrawing(id, detailId)
      } catch (reason) {
        if (!url) throw reason
        filePath = await attachedOrderCostingApi.downloadByUrl(url)
      }
    } else {
      filePath = await attachedOrderCostingApi.downloadByUrl(url)
    }
    uni.hideLoading()
    await handleDownloadedDrawing(row, filePath)
  } catch (reason) {
    uni.hideLoading()
    error.value = reason?.message || '图纸下载失败'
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
    detail.value = await attachedOrderCostingApi.parse(id, file.path, file.name)
    closeIssue()
    notice.value = '附件已由 ERP 解析，请核对识别结果并处理异常。'
  } catch (reason) {
    error.value = reason?.message || '核价附件上传解析失败'
    toast.showErrorToast(error.value)
  } finally {
    uni.hideLoading()
    busy.value = false
  }
}

function openIssue(row = {}) {
  issueRow.value = row
  issueForm.value = {
    correctionName: field(row, 'correctionName') || field(row, 'sourceName'),
    correctionMaterialNo: field(row, 'correctionMaterialNo') || field(row, 'sourceMaterialNo'),
    correctionMaterialMark: field(row, 'correctionMaterialMark') || field(row, 'sourceMaterialMark'),
    selectedDetailId: field(row, 'selectedDetailId'),
    reason: field(row, 'resolutionReason'),
  }
  error.value = ''
  issuePopup.value?.open('center')
}

async function resolveIssue(action) {
  const id = taskId()
  if (!id || !issueRow.value?.id || busy.value) return
  if (action === 'supplement' && (!issueForm.value.correctionName.trim() || !issueForm.value.correctionMaterialNo.trim() || !issueForm.value.correctionMaterialMark.trim())) {
    error.value = '补全时名称、编号、材料必须全部填写'
    return
  }
  if (action === 'select' && !issueForm.value.selectedDetailId) {
    error.value = '请选择一条 ERP 明细'
    return
  }
  busy.value = true
  error.value = ''
  try {
    detail.value = await attachedOrderCostingApi.resolveIssue(id, {
      lineResultId: issueRow.value.id,
      action,
      selectedDetailId: issueForm.value.selectedDetailId || null,
      correctionName: issueForm.value.correctionName,
      correctionMaterialNo: issueForm.value.correctionMaterialNo,
      correctionMaterialMark: issueForm.value.correctionMaterialMark,
      reason: issueForm.value.reason,
    })
    closeIssue()
    notice.value = '识别问题已提交 ERP 重新校验。'
  } catch (reason) {
    error.value = reason?.message || '处理核价识别问题失败'
  } finally {
    busy.value = false
  }
}

async function confirmTask() {
  const id = taskId()
  if (!id || !detail.value.canConfirm || busy.value) return
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '确认核价',
      content: '确认将本次解析结果写入 ERP 内部核算总价和单价，并完成核价任务吗？',
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  busy.value = true
  error.value = ''
  try {
    detail.value = await attachedOrderCostingApi.confirm(id, { comment: comment.value.trim() })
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
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '退回核价任务',
      content: '确认退回核价任务并让订单重新进入设计审批吗？',
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false)
    })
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
.popup-head { position:absolute; z-index:2; top:0; right:0; left:0; height:116rpx; padding:22rpx 24rpx 16rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.popup-head.compact { padding:20rpx 22rpx 12rpx; }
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
.action-grid button,.popup-footer button,.issue-actions button,.attachment-card button,.mini-link { min-height:62rpx; margin:0; padding:0 16rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; color:#1d4ed8; font-size:22rpx; font-weight:900; }
.action-grid button[disabled],.popup-footer button[disabled],.issue-actions button[disabled],.mini-link[disabled] { opacity:.55; }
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
.popup-footer .secondary,.issue-actions .secondary { border-color:#cbd5e1; background:#f8fafc; color:#334155; }
.popup-footer .danger-btn { border-color:#fecdd3; background:#fff1f2; color:#dc2626; }
.popup-footer .primary,.issue-actions .primary { border-color:#2f6f5f; background:#2f6f5f; color:#fff; }
.issue-popup { width:660rpx; max-width:92vw; max-height:86vh; padding-bottom:18rpx; border-radius:18rpx; background:#fff; overflow-y:auto; }
.issue-popup > .alert,.issue-popup > .field,.issue-fields,.candidate-list { margin:16rpx 20rpx; }
.candidate-list { display:grid; gap:10rpx; }
.candidate-card { width:100%; margin:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:grid; gap:5rpx; text-align:left; }
.candidate-card.active { border-color:#2f6f5f; background:#ecfdf5; }
.candidate-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.candidate-card text:last-child { color:#64748b; font-size:20rpx; }
.issue-actions { padding:0 20rpx; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:10rpx; }
</style>
