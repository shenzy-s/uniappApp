import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')
const page = read('pages/design/managerAiConversation/index.vue')
const api = read('api/design/managerAiConversation.js')
const pageApi = read('pages/design/api/design/managerAiConversation.js')
const uploadApi = read('api/design/upload.js')
const pageUploadApi = read('pages/design/api/design/upload.js')

test('设计主管审批物料明细支持从审批详情读取并编辑', () => {
  assert.match(page, /buildApprovalMaterialSections\(activeApprovalWidget\.value, activeApprovalDetail\.value\)/)
  assert.match(page, /approvalDetailMaterialItems\(detail = \{\}\)/)
  assert.match(page, /const safeDetail = record\(detail\)/)
  assert.match(page, /record\(safeDetail\.data\)/)
  assert.match(page, /@click\.stop="openApprovalMaterialItem\(row\)"/)
  assert.match(page, /v-model="approvalItemEditForm\.materialMark"/)
  assert.match(page, /v-model="approvalItemEditForm\.specification"/)
  assert.match(page, /v-model="approvalItemEditForm\.modifyReason"/)
  assert.match(page, /designManagerAiConversationApi\.updateDesignOrderItem\(sessionId, detailId, \{[\s\S]*materialMark,[\s\S]*specification,[\s\S]*modifyReason/)
  assert.match(api, /updateDesignOrderItem\(sessionId, detailId, payload = \{\}\)/)
  assert.match(api, /procurement\/design-order\/item\/\$\{encodeURIComponent\(detailId\)\}/)
  assert.match(pageApi, /updateDesignOrderItem\(sessionId, detailId, payload = \{\}\)/)
  assert.match(pageApi, /procurement\/design-order\/item\/\$\{encodeURIComponent\(detailId\)\}/)
  assert.match(page, /await refreshActiveApprovalDetail\(\)/)
})

test('设计主管审批物料明细复用图纸权限和跨端预览下载流程', () => {
  assert.match(page, /function isApprovalDrawingColumn\(column = \{\}\)/)
  assert.match(page, /function approvalDrawingCanPreview\(row = \{\}\)/)
  assert.match(page, /function approvalDrawingAccessStatus\(row = \{\}\)/)
  assert.match(page, /@click\.stop="previewOrderDrawing\(row\)"/)
  assert.match(page, /@click\.stop="downloadOrderDrawing\(row\)"/)
  assert.match(page, /DrawingPreviewDialog ref="drawingPreviewDialog"/)
  assert.match(page, /fetchDrawingPreviewResource\(resolvedUrl, \{ label: '图纸加载失败' \}\)/)
  assert.match(page, /isDxfDrawingResource\(resource, \[resolvedUrl, url, fileName\]\)/)
})

test('移动端审批编辑兼容 Web 的可编辑字段和阶段推导', () => {
  assert.match(page, /row\.editable \?\? row\.isEditable \?\? row\.is_editable \?\? row\.canEdit \?\? row\.can_edit/)
  assert.match(page, /upload_import.*approval_confirm.*split_group.*supplier_decision/)
  assert.match(page, /place_order.*follow_up/)
  assert.match(page, /shipping_logistics.*receiving_inspection.*finish_inbound/)
})

test('设计主管审批详情补齐修改图纸异常与数量确认', () => {
  assert.match(page, /approvalMoldRepairQuantitySections\.length/)
  assert.match(page, /修改图纸异常与数量确认/)
  assert.doesNotMatch(page, /approval-mold-repair-drawing-actions/)
  assert.doesNotMatch(page, /\{ key: 'drawingStatus', label: '图纸' \}/)
  assert.match(page, /newQtyConfirm/)
  assert.match(page, /associationStatusLabel/)
  assert.match(page, /suggestedQuantity = Number\(firstText\(recognition\.newQty, recognition\.new_qty\)\)/)
  assert.match(page, /hasOwnProperty\.call\(moldRepairQuantityDrafts, key\)/)
  assert.match(page, /designUploadApi\.confirmMoldRepairQuantity\(exceptionId, \{ newQty \}\)/)
  assert.match(page, /designUploadApi\.confirmMoldRepairOrderLink\(\{[\s\S]*orderType: 'entrust_outsource_order'[\s\S]*orderLineKey,[\s\S]*exceptionId/)
  assert.match(uploadApi, /confirmMoldRepairOrderLink\(data = \{\}\)/)
  assert.match(uploadApi, /design\/upload\/mold-repair\/order-link\/confirm/)
  assert.match(pageUploadApi, /confirmMoldRepairOrderLink\(data = \{\}\)/)
  assert.match(pageUploadApi, /design\/upload\/mold-repair\/order-link\/confirm/)
  assert.match(page, /await refreshActiveApprovalDetail\(\)/)
})
