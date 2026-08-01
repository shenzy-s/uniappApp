import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function source(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}

const purchaseApi = source('api/purchase/managerAiConversation.js')
const purchasePage = source('pages/purchase/managerAiConversation/index.vue')
const qualityApi = source('api/quality/aiConversation.js')
const qualityPage = source('pages/quality/aiConversation/index.vue')
const warehouseApi = source('api/warehouse/aiConversation.js')
const warehousePage = source('pages/warehouse/aiConversation/index.vue')
const financeApi = source('api/finance/aiConversation.js')
const financePage = source('pages/finance/aiConversation/index.vue')
const generalManagerApi = source('api/generalManager/aiConversation.js')
const generalManagerPage = source('pages/generalManager/aiConversation/index.vue')
const supplierApi = source('api/supplier/residentAiConversation.js')
const supplierPage = source('pages/supplier/residentAiConversation/index.vue')
const processorApi = source('api/processor/aiConversation.js')
const processorPage = source('pages/processor/aiConversation/index.vue')
const externalPanel = source('components/external-reconcile-task-panel/external-reconcile-task-panel.vue')
const disputeUtility = source('utils/reconcileDispute.js')
const chainUtility = source('utils/reconcileDocumentChain.js')

test('purchase launch and generated statement stay on the formal ERP reconciliation endpoints', () => {
  assert.match(purchaseApi, /\/api\/reconcile\/launch-bootstrap/)
  assert.match(purchaseApi, /\/api\/reconcile\/candidates/)
  assert.match(purchaseApi, /\/api\/reconcile\/preview/)
  assert.match(purchaseApi, /\/api\/reconcile\/generate/)
  assert.match(purchaseApi, /roleKey:\s*ROLE_CONTEXT\.key/)
  assert.match(purchasePage, /currentMode\.value\s*=\s*PAGE_MODE\.TODO/)
  assert.match(purchasePage, /resultMode:\s*'generated'/)
})

test('internal workflow uses the same five nodes, role scopes, revisions and row reviews as web', () => {
  assert.match(qualityApi, /roleKey:\s*ROLE_CONTEXT\.key/)
  assert.match(qualityApi, /reviewRole:\s*'quality'/)
  assert.match(qualityPage, /businessRevision:\s*revision/)

  assert.match(warehouseApi, /key:\s*'warehouse_user'/)
  assert.match(warehouseApi, /reviewRole:\s*'warehouse'/)
  assert.match(warehousePage, /businessRevision:\s*revision/)

  assert.match(purchaseApi, /key:\s*'purchase_manager'/)
  assert.match(purchaseApi, /\/dispute\/handle/)
  assert.match(purchasePage, /businessRevision/)

  assert.match(financeApi, /key:\s*'finance_user'/)
  assert.match(financeApi, /reviewRole:\s*'finance'/)
  assert.match(financePage, /businessRevision/)

  assert.match(generalManagerApi, /key:\s*'general_manager'/)
  assert.match(generalManagerApi, /\/api\/reconcile\/workflow\/tasks/)
  assert.match(generalManagerPage, /businessRevision/)
})

test('session continuation preserves task identity when a statement is resolved by number', () => {
  assert.match(purchaseApi, /getReconcileStatementByNo\(statementNo,\s*taskId\s*=\s*''\)/)
  assert.match(purchaseApi, /taskId:\s*String\(taskId/)
  assert.match(purchasePage, /state\.currentTaskId/)
  assert.match(purchasePage, /function formalReconcileStatementNo\(value\)/)
  assert.match(purchasePage, /if \(statementNo\) \{\s*return purchaseManagerAiConversationApi\.getReconcileStatementByNo\(statementNo, reference\.taskId\)/)
  assert.match(purchasePage, /loadActiveReconcileConversation[\s\S]*?getReconcileStatementByReference\(reference\)/)
  assert.match(purchasePage, /ensureReconcileWorkflowTaskDetail[\s\S]*?getReconcileStatementByReference\(\{[\s\S]*?statementNo: reconcileWorkflowStatementNo\(task\)/)
  assert.match(purchasePage, /openReconcileStatusRecord[\s\S]*?getReconcileStatementByReference\(item\)/)
})

test('supplier and processor queues use role-scoped formal details and identical actionable status rules', () => {
  assert.match(supplierApi, /getReconcileStatement\(statementId\)[\s\S]*?roleKey:\s*ROLE_CONTEXT\.key/)
  assert.match(processorApi, /getReconcileStatement\(statementId\)[\s\S]*?roleKey:\s*ROLE_CONTEXT\.key/)
  assert.match(supplierPage, /status\s*!==\s*'internal_confirmed'/)
  assert.match(externalPanel, /status\s*!==\s*'internal_confirmed'/)
  assert.match(supplierPage, /reconcile_external_progress/)
  assert.match(externalPanel, /reconcile_external_progress/)
})

test('external confirm and whole or line dispute use continuation revision and idempotent formal payloads', () => {
  for (const api of [supplierApi, processorApi]) {
    assert.match(api, /\/continuation/)
    assert.match(api, /\/external\/\$\{encodeURIComponent\(action\)\}/)
    assert.match(api, /businessRevision/)
    assert.match(api, /idempotencyKey/)
    assert.match(api, /attachmentRefs/)
  }
  assert.match(disputeUtility, /scope:\s*detailItems\.length\s*\?\s*'line'\s*:\s*'statement'/)
  assert.match(disputeUtility, /requestedFinalAmount/)
  assert.match(disputeUtility, /createReconcileDisputeIdempotencyKey/)
})

test('all roles open the formal detail document chain rather than reconstructing role-specific chains', () => {
  for (const api of [
    purchaseApi,
    qualityApi,
    warehouseApi,
    financeApi,
    generalManagerApi,
    supplierApi,
    processorApi
  ]) {
    assert.match(api, /\/details\/\$\{encodeURIComponent/)
    assert.match(api, /\/document-chain/)
  }
  assert.match(chainUtility, /buildReconcileDocumentChain/)
  assert.match(supplierPage, /buildReconcileDocumentChain/)
  assert.match(processorPage, /external-reconcile-task-panel/)
})

test('price changes and disputes show before, after and effective amounts with red line warnings', () => {
  assert.match(supplierPage, /reconcilePriceAdjustmentInfo/)
  assert.match(supplierPage, /调整前 ¥/)
  assert.match(supplierPage, /调整后 ¥/)
  assert.match(supplierPage, /本明细按 ¥/)
  assert.match(supplierPage, /reconcile-preview-row--adjusted/)
  assert.match(supplierPage, /border:2rpx solid #ef4444/)

  assert.match(externalPanel, /priceAdjustmentInfo/)
  assert.match(externalPanel, /调整前 ¥/)
  assert.match(externalPanel, /调整后 ¥/)
  assert.match(externalPanel, /本明细按 ¥/)
  assert.match(externalPanel, /detail-row--adjusted/)

  assert.match(disputeUtility, /beforeAmount/)
  assert.match(disputeUtility, /proposedAmount/)
  assert.match(disputeUtility, /effectiveAmount/)
  assert.match(financePage, /reconcileDisputeStatementComparison/)
  assert.match(generalManagerPage, /reconcileDisputeStatementComparison/)
})

test('supplier and processor archive lists use formal archived statements instead of projections', () => {
  for (const api of [supplierApi, processorApi]) {
    assert.match(api, /listArchivedReconcileStatements/)
    assert.match(api, /\/api\/reconcile\/statements/)
    assert.match(api, /archiveStatus:\s*'archived'/)
    assert.match(api, /pageNum:\s*1/)
    assert.match(api, /pageSize:\s*200/)
    assert.doesNotMatch(api, /\/api\/procurement\/traces/)
  }
  assert.match(supplierPage, /已归档对账/)
  assert.match(externalPanel, /已归档对账/)
  assert.match(externalPanel, /reconcile_archive/)
})

test('purchase status lists and dispute review use current formal statement workflow fields', () => {
  assert.match(purchaseApi, /listReconcileStatements/)
  assert.match(purchaseApi, /archiveStatus:\s*status\s*===\s*'archived'\s*\?\s*'archived'\s*:\s*'in_progress'/)
  assert.doesNotMatch(purchaseApi, /\/api\/procurement\/traces/)
  assert.match(purchaseApi, /taskId:\s*Number\(input\.taskId\)/)
  assert.match(purchaseApi, /businessRevision:\s*Number\(input\.businessRevision\)/)
  assert.match(purchaseApi, /disputeId:\s*Number\(input\.disputeId\)/)
  assert.match(purchaseApi, /idempotencyKey:\s*String\(input\.idempotencyKey/)
  assert.match(purchasePage, /purchase-reconcile-dispute:/)
  assert.match(purchasePage, /同意异议后将按期望最终金额生成新修订/)
})

test('external active and dispute-progress previews hide internal approval nodes while archives retain them', () => {
  assert.match(supplierPage, /v-if="!activeReconcileExternalMode" class="reconcile-preview-section"/)
  assert.doesNotMatch(supplierPage, /!activeReconcileExternalMode\s*\|\|\s*activeReconcileProgressMode/)
  assert.match(externalPanel, /v-if="activeTaskProgress" class="section dispute-progress-section"/)
  assert.match(externalPanel, /v-if="activeTaskArchived" class="section dispute-progress-section"/)
  assert.match(externalPanel, /v-for="step in sortedApprovalSteps"/)
})
