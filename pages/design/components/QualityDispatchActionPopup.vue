<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting && !uploadingAttachment">
    <view class="action-sheet">
      <view class="sheet-head">
        <view class="sheet-head-copy">
          <text class="sheet-title">品质分发处理</text>
          <text class="sheet-subtitle">{{ repairTitle }}</text>
        </view>
        <button class="icon-button" :class="{ 'is-disabled': submitting || uploadingAttachment }" :disabled="submitting || uploadingAttachment" @click="close">
          <uni-icons type="closeempty" size="23" color="#64748b" />
        </button>
      </view>
      <scroll-view scroll-y class="sheet-body">
        <view v-if="loading" class="state-card">正在读取品质分发详情...</view>
        <view v-else>
          <view v-if="errorMessage" class="state-card error">
            <text>{{ errorMessage }}</text>
            <button class="retry-button" :class="{ 'is-disabled': loading || submitting || uploadingAttachment }" :disabled="loading || submitting || uploadingAttachment" @click="retryLoadContext">重新读取</button>
          </view>
          <view class="stage-strip"><text class="stage-label">当前节点</text><text class="stage-value">{{ stageLabel }}</text></view>
          <view v-if="detailRows.length" class="detail-grid">
            <view v-for="row in detailRows" :key="row.label" class="detail-row">
              <text class="detail-label">{{ row.label }}</text><text class="detail-value">{{ row.value }}</text>
            </view>
          </view>
          <view v-if="detailAttachments.length" class="attachment-card">
            <view class="attachment-card-head">
              <text class="attachment-count">附件（{{ detailAttachments.length }}）</text>
              <text v-if="openingAttachment" class="attachment-loading">打开中...</text>
            </view>
            <view v-for="attachment in detailAttachments" :key="attachmentKey(attachment)" class="attachment-row">
              <text class="attachment-name">{{ attachment.name }}</text>
              <view class="attachment-actions">
                <button class="attachment-action-button" :class="{ 'is-disabled': openingAttachment === attachment.url }" :disabled="openingAttachment === attachment.url" @click="openAttachment(attachment)">查看</button>
                <button class="attachment-action-button" :class="{ 'is-disabled': openingAttachment === attachment.url }" :disabled="openingAttachment === attachment.url" @click="downloadAttachment(attachment)">下载</button>
              </view>
            </view>
            <text v-if="attachmentError" class="attachment-error">{{ attachmentError }}</text>
          </view>
          <view v-if="workflowEventRows.length" class="workflow-event-card">
            <text class="workflow-event-title">处理路径与节点事件</text>
            <view v-for="event in workflowEventRows" :key="event.key" class="workflow-event-row">
              <view class="workflow-event-main">
                <text class="workflow-event-primary">{{ event.stageLabel }} · {{ event.eventName }}</text>
                <text v-if="event.operatorName" class="workflow-event-secondary">处理人：{{ event.operatorName }}</text>
              </view>
              <view class="workflow-event-meta">
                <text class="workflow-event-time">{{ event.eventTime }}</text>
                <text v-if="event.dueTime" class="workflow-event-due">截止：{{ event.dueTime }}</text>
              </view>
            </view>
          </view>
          <view v-if="existingSolution" class="solution-card">
            <text class="solution-label">责任部门方案</text><text class="solution-value">{{ existingSolution }}</text>
          </view>
          <view v-if="actionMode === 'solution'" class="form-field">
            <text class="form-label">解决方法</text>
            <textarea v-model="solutionContent" class="form-textarea" auto-height maxlength="2000" placeholder="请填写本部门的解决方法" />
          </view>
          <view v-else-if="actionMode === 'confirm'" class="form-field">
            <text class="form-label">确认结果</text>
            <view class="result-switch">
              <button class="result-button" :class="{ active: usable }" @click="usable = true">方案可用</button>
              <button class="result-button result-button-secondary" :class="{ active: !usable, reject: !usable }" @click="usable = false">退回重填</button>
            </view>
          </view>
          <view v-if="actionMode" class="form-field attachment-upload-field">
            <view class="attachment-upload-head">
              <text class="attachment-upload-title">阶段附件</text>
              <text class="attachment-upload-hint">可选，最多 {{ QUALITY_STAGE_ATTACHMENT_LIMIT }} 个</text>
            </view>
            <view v-for="(attachment, index) in stageAttachments" :key="attachmentKey(attachment)" class="stage-attachment-row">
              <text class="attachment-name">{{ attachment.name }}</text>
              <button class="stage-remove-button" :class="{ 'is-disabled': submitting || uploadingAttachment }" :disabled="submitting || uploadingAttachment" @click="removeStageAttachment(index)">删除</button>
            </view>
            <button class="upload-attachment-button" :class="{ 'is-disabled': submitting || uploadingAttachment || stageAttachments.length >= QUALITY_STAGE_ATTACHMENT_LIMIT }" :disabled="submitting || uploadingAttachment || stageAttachments.length >= QUALITY_STAGE_ATTACHMENT_LIMIT" @click="chooseStageAttachment">
              {{ uploadingAttachment ? '上传中...' : stageAttachments.length >= QUALITY_STAGE_ATTACHMENT_LIMIT ? '已达到上限' : '添加附件' }}
            </button>
            <text v-if="attachmentUploadError" class="attachment-error">{{ attachmentUploadError }}</text>
          </view>
          <view v-if="actionMode" class="form-field">
            <text class="form-label">补充说明</text>
            <textarea v-model="comment" class="form-textarea" auto-height maxlength="500" placeholder="选填" />
          </view>
          <view v-else class="state-card readonly">当前节点仅供跟进查看，没有需要你执行的操作。</view>
        </view>
      </scroll-view>
      <view class="sheet-actions">
        <button class="sheet-action-button cancel-button" :class="{ 'is-disabled': submitting || uploadingAttachment }" :disabled="submitting || uploadingAttachment" @click="close">关闭</button>
        <button v-if="actionMode" class="sheet-action-button submit-button" :class="{ 'is-disabled': submitDisabled }" :disabled="submitDisabled" @click="submit">
          {{ submitting ? '提交中...' : submitLabel }}
        </button>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, ref } from 'vue'
import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'
import { qualityDispatchApi } from '../api/common/qualityDispatch'
import { useToast } from '../hooks/useToast'
import { chooseDesignDocument, isFilePickerCancel } from '../utils/documentPicker'
import { downloadDrawingFile, drawingContentTypeIsImage, fetchDrawingBlob, sniffBlobImage } from '../utils/drawingPreview'
import { qualityDispatchAttachmentList } from '../utils/qualityDispatch'
import {
  qualityDispatchEventDueTime,
  qualityDispatchEventList,
  qualityDispatchEventName,
  qualityDispatchEventOperator,
  qualityDispatchEventStage,
  qualityDispatchEventTime
} from '../utils/qualityDispatch'
import { resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'
import { notifyPersistedDownload, openPersistedDownload, persistDownloadedFile } from '../utils/downloadFileCompat'

const emit = defineEmits(['updated'])
const toast = useToast()
const popup = ref(null)
const selected = ref({})
const context = ref({})
const repairOrderId = ref(0)
const stage = ref('')
const loading = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const solutionContent = ref('')
const comment = ref('')
const usable = ref(true)
const openingAttachment = ref('')
const attachmentError = ref('')
const stageAttachments = ref([])
const uploadingAttachment = ref(false)
const attachmentUploadError = ref('')

const QUALITY_STAGE_ATTACHMENT_LIMIT = 5
const QUALITY_STAGE_ATTACHMENT_MAX_BYTES = 1024 * 1024 * 1024
const QUALITY_STAGE_ATTACHMENT_EXTENSIONS = [
  'bmp', 'gif', 'jpg', 'jpeg', 'png',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'pdf', 'txt', 'html', 'htm',
  'rar', 'zip', 'gz', 'bz2',
  'mp4', 'avi', 'rmvb'
]

function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function sourceValue(...keys) {
  for (const source of [context.value, selected.value]) {
    for (const key of keys) {
      const value = source?.[key]
      if (Array.isArray(value)) {
        if (value.length) return value
        continue
      }
      if (record(value) && Object.keys(record(value)).length) return value
      if (firstText(value)) return value
    }
  }
  return ''
}

function sourceText(...keys) {
  return firstText(...keys.map((key) => sourceValue(key)))
}

function sourceList(...keys) {
  const value = sourceValue(...keys)
  return Array.isArray(value) ? value : []
}

function nestedText(source, ...keys) {
  const value = record(source)
  return firstText(...keys.map((key) => value[key]))
}

function positiveId(value) {
  const id = Number(value)
  return Number.isFinite(id) && id > 0 ? id : 0
}

function currentUserId() {
  const user = record(uni.getStorageSync(STORAGE_KEY_USER_INFO))
  return positiveId(firstText(user.userId, user.user_id, user.id))
}

function responsibleUserIds(...items) {
  const values = items.flatMap((item = {}) => {
    const raw = item.responsibleUserIds ?? item.responsible_user_ids
    const ids = Array.isArray(raw) ? raw : firstText(raw).split(/[,，\s]+/).filter(Boolean)
    const primary = firstText(item.responsibleUserId, item.responsible_user_id)
    const assignees = Array.isArray(item.dispatchAssignees ?? item.dispatch_assignees)
      ? (item.dispatchAssignees ?? item.dispatch_assignees).flatMap((assignee) => [assignee?.userId, assignee?.user_id, assignee?.responsibleUserId, assignee?.responsible_user_id])
      : []
    return [...ids, primary, ...assignees]
  })
  return new Set(values.map(positiveId).filter(Boolean))
}

const canSubmitSolution = computed(() => {
  if (!['pending_solution', 'pending_parallel_processing'].includes(stage.value)) return false
  const userId = currentUserId()
  return userId > 0 && responsibleUserIds(selected.value, context.value).has(userId)
})

const canConfirm = computed(() => {
  if (stage.value !== 'pending_reporter_confirm') return false
  const reporterId = positiveId(firstText(
    selected.value.reporterUserId,
    selected.value.reporter_user_id,
    context.value.reporterUserId,
    context.value.reporter_user_id
  ))
  return reporterId > 0 && reporterId === currentUserId()
})

const actionMode = computed(() => {
  if (canSubmitSolution.value) return 'solution'
  if (canConfirm.value) return 'confirm'
  return ''
})

const stageLabel = computed(() => ({
  pending_quality_dispatch: '待品质分发',
  pending_solution: '待填解决方法',
  pending_parallel_processing: '内部与供应商同步处理中',
  pending_procurement_review: '待采购发起',
  pending_supplier_collaboration: '待采购发起',
  pending_supplier_reply: '待供应商回复',
  pending_buyer_confirmation: '待采购确认',
  pending_supplier_ack: '待供应商确认',
  pending_procurement_archive: '待采购归档',
  pending_reporter_confirm: '待上报方确认',
  pending_quality_archive: '待品质归档',
  archive: '已处理归档',
  archived: '已归档',
  closed: '已关闭'
}[stage.value] || stage.value || '品质处理'))

const repairTitle = computed(() => firstText(
  context.value.repairNo,
  context.value.repair_no,
  selected.value.repairNo,
  selected.value.repair_no,
  repairOrderId.value ? `整修单 ${repairOrderId.value}` : '品质分发单'
))

const existingSolution = computed(() => firstText(
  context.value.solutionContent,
  context.value.solution_content,
  selected.value.solutionContent,
  selected.value.solution_content
))

function executionModeLabel() {
  const explicit = sourceText('executionModeLabel', 'execution_mode_label')
  if (explicit) return explicit
  const plan = record(sourceValue('dispatchPlan', 'dispatch_plan'))
  const mode = firstText(plan.executionMode, plan.execution_mode, sourceValue('executionMode', 'execution_mode'))
  return {
    internal_only: '仅内部整改',
    supplier_only: '仅供应商协商',
    internal_then_supplier: '内部整改后供应商协商',
    supplier_then_internal: '供应商协商后内部整改',
    parallel: '内部整改与供应商协商同步进行'
  }[mode] || mode
}

function solutionProgressText() {
  const total = Number(sourceValue('solutionTotalCount', 'solution_total_count'))
  if (!Number.isFinite(total) || total <= 0) return existingSolution.value ? '已有解决方法' : ''
  const submitted = Math.max(0, Number(sourceValue('solutionSubmittedCount', 'solution_submitted_count')) || 0)
  const pendingValue = sourceValue('solutionPendingNames', 'solution_pending_names')
  const pendingNames = Array.isArray(pendingValue)
    ? pendingValue.map((item) => firstText(item)).filter(Boolean)
    : firstText(pendingValue).split(/[、,，/]/).map((item) => item.trim()).filter(Boolean)
  const allSubmitted = sourceValue('solutionAllSubmitted', 'solution_all_submitted') === true
    || ['true', '1', 'yes'].includes(firstText(sourceValue('solutionAllSubmitted', 'solution_all_submitted')).toLowerCase())
  if (allSubmitted || submitted >= total) return `${submitted}/${total} 已全部提交`
  if (pendingNames.length) return `${submitted}/${total} 已提交，待 ${pendingNames.join('、')}`
  return `${submitted}/${total} 已提交`
}

const detailRows = computed(() => {
  const supplier = record(sourceValue('supplierCollaboration', 'supplier_collaboration'))
  const assignees = sourceList('dispatchAssignees', 'dispatch_assignees')
  const relatedDocNo = sourceText('relatedDocNo', 'related_doc_no', 'relatedOrderNo', 'related_order_no', 'requestNo', 'request_no')
  const purchaseOrderNo = firstText(
    nestedText(supplier, 'orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no'),
    sourceText('purchaseOrderNo', 'purchase_order_no', 'orderNo', 'order_no')
  )
  const responsibility = firstText(
    assignees.map((item) => [
      nestedText(item, 'deptLabel', 'dept_label', 'responsibleDeptName', 'responsible_dept_name'),
      nestedText(item, 'userName', 'user_name', 'responsibleUserName', 'responsible_user_name')
    ].filter(Boolean).join(' / ')).filter(Boolean).join('；'),
    [
      sourceText('dispatchDeptLabel', 'dispatch_dept_label', 'dispatchDeptKey', 'dispatch_dept_key', 'responsibleDeptName', 'responsible_dept_name'),
      sourceText('responsibleUserName', 'responsible_user_name')
    ].filter(Boolean).join(' / ')
  )
  return [
    { label: '异常描述', value: sourceText('abnormalDesc', 'abnormal_desc', 'description') },
    { label: '异常原因', value: sourceText('abnormalReason', 'abnormal_reason', 'abnormalDesc', 'abnormal_desc') },
    { label: '上报方', value: [sourceText('reporterDeptName', 'reporter_dept_name'), sourceText('reporterUserName', 'reporter_user_name')].filter(Boolean).join(' / ') },
    { label: '项目号', value: sourceText('projectNo', 'project_no', 'projectCode', 'project_code') },
    { label: '关联单号', value: relatedDocNo },
    { label: '供应商', value: firstText(nestedText(supplier, 'supplierName', 'supplier_name'), sourceText('supplierName', 'supplier_name', 'processorName', 'processor_name')) },
    { label: '处理路径', value: executionModeLabel() },
    { label: '采购单', value: purchaseOrderNo && purchaseOrderNo !== relatedDocNo ? purchaseOrderNo : '' },
    { label: '模具/零件', value: [sourceText('moldNo', 'mold_no'), sourceText('partNo', 'part_no', 'partName', 'part_name')].filter(Boolean).join(' / ') },
    { label: '异常类型', value: sourceText('exceptionType', 'exception_type', 'type') },
    { label: '严重程度', value: sourceText('exceptionLevel', 'exception_level', 'severityLabel', 'severity_label', 'severity') },
    { label: '来源模块', value: sourceText('sourceModule', 'source_module', 'sourceType', 'source_type') },
    { label: '异常编号', value: sourceText('exceptionId', 'exception_id', 'exceptionNo', 'exception_no') },
    { label: '责任处理', value: responsibility },
    { label: '方案进度', value: solutionProgressText() },
    { label: '当前节点截止', value: sourceText('dueTime', 'due_time', 'planDeadline', 'plan_deadline', 'deadline') }
  ].filter((row) => row.value)
})

function attachmentKey(attachment = {}) {
  return `${firstText(attachment.url)}:${firstText(attachment.name)}`
}

const detailAttachments = computed(() => {
  const exceptionId = sourceText('exceptionId', 'exception_id')
  const assignees = sourceList('dispatchAssignees', 'dispatch_assignees')
  const sources = [sourceValue('attachments', 'evidenceFiles', 'evidence_files')]
  assignees.forEach((item) => sources.push(item.solutionAttachments, item.solution_attachments))
  const seen = new Set()
  return sources.flatMap((source) => qualityDispatchAttachmentList(source)).filter((item) => {
    if (seen.has(item.url)) return false
    seen.add(item.url)
    return true
  })
})

function formatEventTime(value) {
  const raw = firstText(value)
  if (!raw) return '-'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  const pad = (part) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const workflowEventRows = computed(() => {
  const contextRows = qualityDispatchEventList(context.value)
  const rows = contextRows.length ? contextRows : qualityDispatchEventList(selected.value)
  const stageLabels = {
    quality: '品质分发',
    procurement: '采购处理',
    supplier: '供应商处理',
    archive: '归档'
  }
  return rows.map((event, index) => {
    const stageKey = qualityDispatchEventStage(event)
    const eventTime = qualityDispatchEventTime(event)
    return {
      key: `${stageKey}-${eventTime}-${index}`,
      stageLabel: stageLabels[stageKey] || stageKey || '流程',
      eventName: qualityDispatchEventName(event) || '节点更新',
      eventTime: formatEventTime(eventTime),
      operatorName: qualityDispatchEventOperator(event),
      dueTime: qualityDispatchEventDueTime(event)
        ? formatEventTime(qualityDispatchEventDueTime(event))
        : ''
    }
  }).filter((event) => event.eventTime !== '-')
})

const submitLabel = computed(() => actionMode.value === 'confirm' ? '提交确认' : '提交解决方法')
const submitDisabled = computed(() => loading.value || submitting.value || uploadingAttachment.value || (actionMode.value === 'solution' && !solutionContent.value.trim()))

async function loadContext() {
  if (!repairOrderId.value) {
    errorMessage.value = '缺少整修单 ID，无法读取品质分发详情。'
    return
  }
  const draftSolution = solutionContent.value
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await qualityDispatchApi.getContext(repairOrderId.value)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    context.value = record(response.data)
    stage.value = firstText(context.value.currentNode, context.value.current_node, stage.value)
    solutionContent.value = draftSolution || existingSolution.value
  } catch (error) {
    errorMessage.value = error?.message || '品质分发详情读取失败'
  } finally {
    loading.value = false
  }
}

async function retryLoadContext() {
  await loadContext()
}

async function open(item = {}) {
  selected.value = record(item)
  context.value = {}
  repairOrderId.value = positiveId(firstText(item.repairOrderId, item.repair_order_id, item.id))
  stage.value = firstText(item.stage, item.currentNode, item.current_node, item.status)
  solutionContent.value = firstText(item.solutionContent, item.solution_content)
  comment.value = ''
  usable.value = true
  errorMessage.value = ''
  openingAttachment.value = ''
  attachmentError.value = ''
  stageAttachments.value = []
  attachmentUploadError.value = ''
  popup.value?.open?.()
  await loadContext()
}

function close() {
  if (submitting.value || uploadingAttachment.value) return
  popup.value?.close?.()
}

function stageAttachmentName(file = {}) {
  const path = firstText(file.path, file.tempFilePath)
  return firstText(file.name, file.fileName, file.file_name, path.split(/[\\/]/).pop(), '品质分发附件')
}

function stageAttachmentExtension(fileName = '') {
  return firstText(fileName).split(/[?#]/, 1)[0].split('.').pop()?.toLowerCase() || ''
}

function stageAttachmentPayload(data = {}, file = {}) {
  const payload = record(data?.data || data)
  const storedPath = firstText(payload.fileName, payload.file_name, payload.path, payload.filePath, payload.file_path, payload.url)
  if (!storedPath) throw new Error('附件上传成功，但未返回文件地址')
  return {
    name: stageAttachmentName(file) || firstText(payload.originalFilename, payload.original_filename, storedPath),
    fileName: storedPath,
    url: storedPath,
    previewUrl: firstText(payload.url, storedPath)
  }
}

async function chooseStageAttachment() {
  if (uploadingAttachment.value || submitting.value) return
  if (stageAttachments.value.length >= QUALITY_STAGE_ATTACHMENT_LIMIT) {
    attachmentUploadError.value = `阶段附件最多上传 ${QUALITY_STAGE_ATTACHMENT_LIMIT} 个`
    return
  }
  uploadingAttachment.value = true
  attachmentUploadError.value = ''
  try {
    const file = await chooseDesignDocument({ extensions: QUALITY_STAGE_ATTACHMENT_EXTENSIONS })
    const filePath = firstText(file?.path, file?.tempFilePath)
    if (!filePath) throw new Error('未获取到所选附件路径')
    const fileName = stageAttachmentName(file)
    if (!QUALITY_STAGE_ATTACHMENT_EXTENSIONS.includes(stageAttachmentExtension(fileName))) {
      throw new Error('该文件类型不在品质分发附件支持范围内')
    }
    const fileSize = Number(file?.size)
    if (Number.isFinite(fileSize) && fileSize > QUALITY_STAGE_ATTACHMENT_MAX_BYTES) {
      throw new Error('单个附件不能超过 1024MB')
    }
    const response = await qualityDispatchApi.uploadAttachment(filePath, fileName)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '附件上传失败')
    const attachment = stageAttachmentPayload(response.data, file)
    if (!stageAttachments.value.some((item) => item.url === attachment.url)) stageAttachments.value.push(attachment)
  } catch (error) {
    if (!isFilePickerCancel(error)) {
      attachmentUploadError.value = error?.message || '附件上传失败，请稍后重试'
      toast.showErrorToast(attachmentUploadError.value)
    }
  } finally {
    uploadingAttachment.value = false
  }
}

function removeStageAttachment(index) {
  if (submitting.value || uploadingAttachment.value) return
  stageAttachments.value.splice(index, 1)
}

function isImageAttachment(attachment = {}) {
  return /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(firstText(attachment.name, attachment.url))
}

async function handleAttachment(attachment = {}, shouldDownload = false) {
  const rawUrl = firstText(attachment.url)
  if (!rawUrl || openingAttachment.value) return
  openingAttachment.value = rawUrl
  attachmentError.value = ''
  uni.showLoading({ title: shouldDownload ? '下载附件' : '打开附件', mask: true })
  try {
    const fileName = firstText(attachment.name, '品质分发附件')
    const resolvedUrl = resolveDrawingFileUrl(rawUrl)
    // #ifdef H5
    const blob = await fetchDrawingBlob(resolvedUrl)
    const objectUrl = URL.createObjectURL(blob)
    if (shouldDownload) {
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
    } else {
      let isImage = drawingContentTypeIsImage(blob.type)
      if (isImage === null) isImage = await sniffBlobImage(blob)
      if (isImage || isImageAttachment(attachment)) {
        uni.previewImage({ current: objectUrl, urls: [objectUrl] })
      } else {
        window.open(objectUrl, '_blank')
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
      }
    }
    // #endif

    // #ifndef H5
    const response = await downloadDrawingFile(resolvedUrl, {
      header: uni.getStorageSync(STORAGE_KEY_TOKEN) ? { Authorization: `Bearer ${uni.getStorageSync(STORAGE_KEY_TOKEN)}` } : {}
    })
    const filePath = response?.tempFilePath || response?.filePath
    if (!filePath) throw new Error('附件下载未返回文件路径')
    if (shouldDownload) {
      const saved = await persistDownloadedFile({ tempFilePath: filePath, fileName })
      await notifyPersistedDownload(saved, fileName)
    } else if (isImageAttachment(attachment) && typeof uni.previewImage === 'function') {
      uni.previewImage({ current: filePath, urls: [filePath] })
    } else {
      await openPersistedDownload({ filePath, fileName })
    }
    // #endif
  } catch (error) {
    attachmentError.value = error?.message || '附件打开失败，请稍后重试'
    toast.showErrorToast(attachmentError.value)
  } finally {
    uni.hideLoading()
    openingAttachment.value = ''
  }
}

async function openAttachment(attachment) {
  await handleAttachment(attachment, false)
}

async function downloadAttachment(attachment) {
  await handleAttachment(attachment, true)
}

async function submit() {
  if (!actionMode.value || submitDisabled.value) return
  submitting.value = true
  errorMessage.value = ''
  try {
    const response = actionMode.value === 'solution'
      ? await qualityDispatchApi.submitSolution(repairOrderId.value, {
          solutionContent: solutionContent.value.trim(),
          attachments: stageAttachments.value,
          ...(comment.value.trim() ? { comment: comment.value.trim() } : {})
        })
      : await qualityDispatchApi.confirm(repairOrderId.value, {
          usable: usable.value,
          attachments: stageAttachments.value,
          ...(comment.value.trim() ? { comment: comment.value.trim() } : {})
        })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    toast.showSuccessToast(actionMode.value === 'solution'
      ? '解决方法已提交'
      : usable.value ? '已确认方案可用' : '已退回责任部门')
    popup.value?.close?.()
    emit('updated', { item: selected.value, data: response.data })
  } catch (error) {
    errorMessage.value = error?.message || '品质分发处理失败'
  } finally {
    submitting.value = false
  }
}

defineExpose({ open, close })
</script>

<style scoped>
.action-sheet { height:82vh; max-height:1180rpx; min-height:720rpx; padding-bottom:env(safe-area-inset-bottom); background:#f8fafc; display:flex; flex-direction:column; box-sizing:border-box; }
.sheet-head { flex:0 0 auto; min-height:104rpx; padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:20rpx; box-sizing:border-box; }
.sheet-head-copy { min-width:0; }
.sheet-title { display:block; color:#0f172a; font-size:31rpx; line-height:1.25; font-weight:900; }
.sheet-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-button { flex:0 0 58rpx; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:8rpx; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.icon-button::after { border:0; }
.icon-button.is-disabled { opacity:.5; }
.sheet-body { flex:1; min-height:0; padding:22rpx 24rpx; box-sizing:border-box; }
.state-card { padding:24rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#475569; font-size:24rpx; line-height:1.55; }
.state-card.error { margin-bottom:18rpx; border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.state-card.readonly { margin-top:20rpx; background:#f1f5f9; }
.retry-button { width:100%; height:58rpx; min-height:58rpx; margin:18rpx 0 0; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff; color:#b91c1c; font-size:22rpx; line-height:58rpx; }
.retry-button::after { border:0; }
.retry-button.is-disabled { opacity:.5; }
.stage-strip { min-height:72rpx; padding:0 20rpx; border-left:6rpx solid #2563eb; background:#eff6ff; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.stage-label { color:#64748b; font-size:22rpx; }
.stage-value { color:#1d4ed8; font-size:24rpx; font-weight:900; text-align:right; }
.detail-grid { margin-top:18rpx; border-top:1rpx solid #dbe4ef; background:#fff; }
.detail-row { padding:20rpx; border:1rpx solid #dbe4ef; border-top:0; display:grid; grid-template-columns:150rpx minmax(0,1fr); gap:18rpx; }
.detail-label { color:#64748b; font-size:22rpx; }
.detail-value { color:#1e293b; font-size:24rpx; line-height:1.5; word-break:break-all; }
.attachment-card,.workflow-event-card { margin-top:18rpx; padding:20rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; }
.attachment-card-head,.workflow-event-row { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.attachment-count,.workflow-event-title { color:#334155; font-size:23rpx; font-weight:900; }
.attachment-loading { color:#2563eb; font-size:20rpx; }
.attachment-row { min-width:0; margin-top:14rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; gap:12rpx; }
.attachment-name { flex:1; min-width:0; color:#334155; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.attachment-actions { flex:0 0 auto; display:flex; gap:8rpx; }
.attachment-action-button { height:52rpx; min-height:52rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; line-height:52rpx; }
.attachment-action-button::after { border:0; }
.attachment-action-button.is-disabled { opacity:.5; }
.attachment-error { display:block; margin-top:12rpx; color:#b91c1c; font-size:21rpx; line-height:1.45; }
.workflow-event-card { background:#f8fafc; }
.workflow-event-row { margin-top:14rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; align-items:flex-start; }
.workflow-event-main { flex:1; min-width:0; display:grid; gap:5rpx; }
.workflow-event-meta { flex:0 0 auto; display:grid; gap:5rpx; text-align:right; }
.workflow-event-primary,.workflow-event-secondary,.workflow-event-time,.workflow-event-due { color:#64748b; font-size:20rpx; line-height:1.4; }
.workflow-event-primary { color:#334155; font-size:22rpx; font-weight:800; }
.solution-card { margin-top:18rpx; padding:20rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; }
.solution-label { display:block; color:#1d4ed8; font-size:22rpx; font-weight:900; }
.solution-value { display:block; margin-top:10rpx; color:#1e3a8a; font-size:24rpx; line-height:1.55; white-space:pre-wrap; }
.form-field { margin-top:22rpx; }
.form-label { display:block; margin-bottom:10rpx; color:#334155; font-size:23rpx; font-weight:800; }
.form-textarea { width:100%; min-height:150rpx; padding:18rpx; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; color:#0f172a; font-size:25rpx; line-height:1.5; box-sizing:border-box; }
.attachment-upload-field { padding:18rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; }
.attachment-upload-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.attachment-upload-title { color:#334155; font-size:23rpx; font-weight:800; }
.attachment-upload-hint { color:#64748b; font-size:20rpx; }
.stage-attachment-row { min-width:0; margin-top:12rpx; padding-top:12rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; gap:12rpx; }
.stage-attachment-row .attachment-name { flex:1; }
.stage-remove-button { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 12rpx; border:1rpx solid #fecaca; border-radius:8rpx; background:#fff; color:#b91c1c; font-size:21rpx; line-height:48rpx; }
.stage-remove-button::after { border:0; }
.stage-remove-button.is-disabled { opacity:.5; }
.upload-attachment-button { width:100%; height:58rpx; min-height:58rpx; margin:14rpx 0 0; border:1rpx dashed #93c5fd; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; line-height:58rpx; }
.upload-attachment-button::after { border:0; }
.upload-attachment-button.is-disabled { opacity:.5; }
.result-switch { display:grid; grid-template-columns:1fr 1fr; border:1rpx solid #cbd5e1; border-radius:8rpx; overflow:hidden; background:#fff; }
.result-button { height:70rpx; margin:0; padding:0 12rpx; border:0; border-radius:0; background:#fff; color:#475569; font-size:24rpx; line-height:70rpx; }
.result-button::after { border:0; }
.result-button-secondary { border-left:1rpx solid #cbd5e1; }
.result-button.active { background:#dcfce7; color:#166534; font-weight:900; }
.result-button.active.reject { background:#fee2e2; color:#b91c1c; }
.sheet-actions { flex:0 0 auto; padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:16rpx; }
.sheet-action-button { height:76rpx; margin:0; border-radius:8rpx; font-size:25rpx; font-weight:900; line-height:76rpx; }
.sheet-action-button::after { border:0; }
.cancel-button { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.submit-button { border:0; background:#2563eb; color:#fff; }
.sheet-action-button.is-disabled { opacity:.5; }
</style>
