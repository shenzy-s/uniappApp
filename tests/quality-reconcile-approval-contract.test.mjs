import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const roleFiles = {
  quality: {
    api: 'api/quality/aiConversation.js',
    page: 'pages/quality/aiConversation/index.vue'
  },
  warehouse: {
    api: 'api/warehouse/aiConversation.js',
    page: 'pages/warehouse/aiConversation/index.vue'
  },
  finance: {
    api: 'api/finance/aiConversation.js',
    page: 'pages/finance/aiConversation/index.vue'
  },
  purchaseManager: {
    api: 'api/purchase/managerAiConversation.js',
    page: 'pages/purchase/managerAiConversation/index.vue'
  },
  generalManager: {
    api: 'api/generalManager/aiConversation.js',
    page: 'pages/generalManager/aiConversation/index.vue'
  }
}
const sources = Object.fromEntries(Object.entries(roleFiles).map(([role, files]) => [
  role,
  {
    api: fs.readFileSync(path.join(root, files.api), 'utf8'),
    page: fs.readFileSync(path.join(root, files.page), 'utf8')
  }
]))
const approvalUtility = fs.readFileSync(
  path.join(root, 'utils/reconcileWorkflowApproval.js'),
  'utf8'
)

test('all internal reconcile roles use the same ERP credential headers as the web flow', () => {
  for (const [role, source] of Object.entries(sources)) {
    assert.match(source.api, /header\.Authorization = authorization/, role)
    assert.match(source.api, /header\['x-procurement-token'\] = authorization/, role)
    assert.match(source.api, /header\['x-erp-token'\] = authorization/, role)
    assert.match(source.api, /header\['x-erp-authorization'\] = authorization/, role)
  }
  assert.match(
    sources.purchaseManager.api,
    /async downloadReconcileStatement\(statementId\) \{\s*const header = requestHeaders\(\)/
  )
})

test('only quality and finance apply the ERP invoice consistency check before approval', () => {
  assert.match(approvalUtility, /export function reconcileApprovalAmountIssue\(detail = \{\}\)/)
  assert.match(
    sources.quality.page,
    /const amountIssue = reconcileApprovalAmountIssue\(activeReconcileDetail\.value\)/
  )
  assert.match(
    sources.finance.page,
    /const amountIssue = reconcileApprovalAmountIssue\(activeFinanceReconcileDetail\.value\)/
  )
  assert.doesNotMatch(sources.warehouse.page, /reconcileApprovalAmountIssue/)
  assert.doesNotMatch(sources.purchaseManager.page, /reconcileApprovalAmountIssue/)
  assert.doesNotMatch(sources.generalManager.page, /reconcileApprovalAmountIssue/)
})

test('all internal reconcile roles display ERP business errors without workflow request paths', () => {
  assert.match(
    approvalUtility,
    /export function reconcileWorkflowErrorMessage\(error, fallback = '对账审批提交失败'\)/
  )
  assert.ok(approvalUtility.includes('failed\\s*\\(\\d+\\)\\s*:\\s*(.+)$'))
  for (const [role, source] of Object.entries(sources)) {
    assert.match(source.page, /reconcileWorkflowErrorMessage\(error, '[^']+对账审批提交失败'\)/, role)
  }
})
