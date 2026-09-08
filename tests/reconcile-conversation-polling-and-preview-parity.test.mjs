import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const purchase = read('pages/purchase/managerAiConversation/index.vue')
const quality = read('pages/quality/aiConversation/index.vue')
const warehouse = read('pages/warehouse/aiConversation/index.vue')
const finance = read('pages/finance/aiConversation/index.vue')
const generalManager = read('pages/generalManager/aiConversation/index.vue')
const supplier = read('pages/supplier/residentAiConversation/index.vue')
const processorPanel = read('components/external-reconcile-task-panel/external-reconcile-task-panel.vue')
const polling = read('pages/purchase/utils/reconcileConversationPolling.js')
const pollingModule = await import(`data:text/javascript;base64,${Buffer.from(polling).toString('base64')}`)

function block(source, marker, length = 900) {
  const start = source.indexOf(marker)
  assert.notEqual(start, -1, `missing source marker: ${marker}`)
  return source.slice(start, start + length)
}

test('only purchase manager finance and general manager poll open formal reconcile conversations', () => {
  for (const page of [purchase, finance, generalManager]) {
    assert.match(page, /RECONCILE_CONVERSATION_POLL_INTERVAL/)
    assert.match(page, /reconcileConversationIsTerminal/)
    assert.match(page, /reconcileConversationProgressSignature/)
    assert.match(page, /setTimeout\([\s\S]*?background: true[\s\S]*?RECONCILE_CONVERSATION_POLL_INTERVAL/)
    assert.match(page, /onHide\(\(\) => pause[A-Za-z]*ReconcileConversationPolling\(\)\)/)
    assert.match(page, /onUnload\(\(\) => pause[A-Za-z]*ReconcileConversationPolling\(\)\)/)
  }
  assert.doesNotMatch(quality, /reconcileConversationPolling/)
  assert.doesNotMatch(warehouse, /reconcileConversationPolling/)
  assert.match(polling, /'archived'[\s\S]*?'cancelled'[\s\S]*?'confirmed'[\s\S]*?'external_confirmed'[\s\S]*?'internal_withdrawn'/)
})

test('formal reconcile polling stops at every web terminal state and detects workflow progress', () => {
  const { reconcileConversationIsTerminal, reconcileConversationProgressSignature } = pollingModule
  for (const status of ['archived', 'cancelled', 'confirmed', 'external_confirmed', 'internal_withdrawn']) {
    assert.equal(reconcileConversationIsTerminal({ statement: { status } }), true)
  }
  assert.equal(reconcileConversationIsTerminal({ data: { archiveStatus: 'archived' } }), true)
  assert.equal(reconcileConversationIsTerminal({ statement: { status: 'finance_review' } }), false)

  const before = reconcileConversationProgressSignature({
    statement: { status: 'warehouse_review', statementRevision: 2 },
    approvalSteps: [{ stepCode: 'WAREHOUSE', status: 'pending' }]
  })
  const after = reconcileConversationProgressSignature({
    statement: { status: 'finance_review', statementRevision: 2 },
    approvalSteps: [{ stepCode: 'WAREHOUSE', status: 'approved' }]
  })
  assert.notEqual(after, before)
})

test('purchase formal reconcile conversation renders the current approval flow inline', () => {
  assert.match(purchase, /reconcileConversationApprovalSteps/)
  assert.match(purchase, /reconcile-conversation-flow-steps/)
  assert.match(purchase, /reconcileConversationStepDone/)
})

test('purchase workflow previews expose approval actions while read-only previews stay action-free', () => {
  const purchaseFooterStart = purchase.indexOf('<view v-if="!activeReconcileWorkflowTask" class="reconcile-preview-actions">')
  const purchaseTaskFooterStart = purchase.indexOf('<view v-else class="reconcile-preview-actions reconcile-workflow-preview-actions">')
  assert.notEqual(purchaseFooterStart, -1)
  assert.ok(purchaseTaskFooterStart > purchaseFooterStart)
  const purchaseFooter = purchase.slice(purchaseFooterStart, purchaseTaskFooterStart)
  assert.doesNotMatch(purchaseFooter, /approveReconcileWorkflowTask|openReconcileWorkflowReject/)
  assert.match(purchaseFooter, /generateReconcileSelection/)
  const purchaseTaskFooter = block(purchase, '<view v-else class="reconcile-preview-actions reconcile-workflow-preview-actions">', 1300)
  assert.match(purchaseTaskFooter, /openReconcileWorkflowReject\(activeReconcileWorkflowTask\)/)
  assert.match(purchaseTaskFooter, /approveReconcileWorkflowTask\(activeReconcileWorkflowTask\)/)

  for (const [source, marker] of [
    [quality, '<view class="reconcile-dialog-footer reconcile-preview-footer">'],
    [warehouse, '<view class="reconcile-dialog-footer reconcile-preview-footer">'],
    [finance, '<view class="finance-reconcile-dialog-footer">'],
    [generalManager, '<view class="gm-reconcile-dialog-footer">']
  ]) {
    const footer = block(source, marker, 650)
    assert.match(footer, /关闭/)
    assert.match(footer, /下载/)
    assert.doesNotMatch(footer, /approve|reject|复核并审批|确认通过|整单退回/)
  }

  const processorFooter = block(processorPanel, '<view class="dialog-actions">', 450)
  assert.match(processorFooter, /downloadStatement/)
  assert.match(processorFooter, /closePreview/)
  assert.doesNotMatch(processorFooter, /confirmActiveTask|submitActiveDispute|确认对账|提交异议/)

  const supplierFooter = block(supplier, '<view class="reconcile-preview-actions">', 450)
  assert.match(supplierFooter, /downloadArchivedReconcile/)
  assert.match(supplierFooter, /closeReconcilePreview/)
  assert.doesNotMatch(supplierFooter, /confirmActiveSupplierReconcile|submitActiveReconcileLineDisputes|确认对账|提交异议/)
})

test('final actions remain on task cards and purchase details while external line drafts remain editable', () => {
  assert.match(purchase, /@click\.stop="approveReconcileWorkflowTask\(task\)"/)
  assert.match(purchase, /@click="approveReconcileWorkflowTask\(activeReconcileWorkflowTask\)"/)
  assert.match(quality, /@click="handleReconcilePrimaryAction\(task\)"/)
  assert.match(warehouse, /@click="handleReconcilePrimaryAction\(task\)"/)
  assert.match(finance, /@click\.stop="handleFinanceReconcilePrimaryAction\(task\)"/)
  assert.match(generalManager, /@click\.stop="approveGeneralManagerReconcile\(task\)"/)
  assert.match(processorPanel, /@click="confirmTask\(task\)"/)
  assert.match(processorPanel, /@click="submitDispute\(task\)"/)
  assert.match(supplier, /@click="confirmSupplierReconcile\(task\)"/)
  assert.match(supplier, /@click="submitSupplierReconcileDispute\(task\)"/)
  assert.match(processorPanel, /addLineDraft|saveLineDraft|lineDrafts/)
  assert.match(supplier, /reconcileLineDisputes/)
})

test('warehouse and finance treat an empty role-scoped detail set as fully reviewed', () => {
  const warehouseReviewed = block(warehouse, 'function reconcileTaskReviewed(task = {})', 500)
  const financeReviewed = block(finance, 'function financeReconcileTaskReviewed(task = {})', 350)
  assert.match(warehouseReviewed, /detail && rows\.every/)
  assert.doesNotMatch(warehouseReviewed, /rows\.length && rows\.every/)
  assert.match(financeReviewed, /detail && rows\.every/)
  assert.doesNotMatch(financeReviewed, /rows\.length && rows\.every/)
})

test('finance and general manager archive panels remain available', () => {
  assert.match(finance, /已归档对账记录/)
  assert.match(generalManager, /已归档对账记录/)
  assert.match(finance, /loadArchivedStatements/)
  assert.match(generalManager, /loadArchivedStatements/)
})
