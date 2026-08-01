import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const erp = read('pages/reconcile/statement/index.vue')
const agentContinuation = read('api/reconcile/agentContinuation.js')
const externalPanel = read('components/external-reconcile-task-panel/external-reconcile-task-panel.vue')
const supplier = read('pages/supplier/residentAiConversation/index.vue')
const navigation = read('api/reconcile/conversationNavigation.js')
const manifest = JSON.parse(read('manifest.json'))

test('mini-program package includes shared reconciliation runtime modules', () => {
  const ignored = manifest['mp-weixin']?.packOptions?.ignore || []
  assert.equal(manifest['mp-weixin']?.setting?.urlCheck, false)
  assert.equal(
    ignored.some((item) => item?.type === 'folder' && item?.value === 'api/reconcile'),
    false
  )
})

test('ERP mobile uses the current web lifecycle and exact business-type filters', () => {
  assert.match(erp, /statementTypeTabs = \[[\s\S]*?part_outsource[\s\S]*?process_outsource/)
  assert.doesNotMatch(erp.match(/const statementTypeTabs = \[[\s\S]*?\n\]/)?.[0] || '', /value: 'outsource'/)
  assert.match(erp, /lifecycleStageOptions = \[[\s\S]*?in_progress[\s\S]*?dispute[\s\S]*?archived[\s\S]*?cancelled/)
  assert.doesNotMatch(erp.match(/function buildParams[\s\S]*?\n}/)?.[0] || '', /archiveStatus/)
  assert.doesNotMatch(erp, /v-model="queryForm\.archiveStatus"/)
})

test('ERP external identity, business scope and actions come from ERP authority', () => {
  assert.match(erp, /externalActorType[\s\S]*?externalWorkbenchSummary/)
  assert.match(erp, /externalBizTypeScope[\s\S]*?bizTypeScope[\s\S]*?filterBizTypeOptions/)
  assert.doesNotMatch(erp, /!externalActorType\.value\s*&&\s*hasAnyRole/)
  assert.match(erp, /externalAllowedActions\(row\)\.includes\('confirm'\)/)
  assert.match(erp, /externalAllowedActions\(row\)\.includes\('submitDispute'\)/)
})

test('ERP dispute amounts and attachments cannot silently submit invalid data', () => {
  assert.match(erp, /row\.requestedFinalAmount === ''[\s\S]*?\? undefined[\s\S]*?: Number\(row\.requestedFinalAmount\)/)
  assert.match(erp, /item\.requestedFinalAmount === undefined \|\| !Number\.isFinite/)
  assert.match(erp, /disputeAttachmentUploadFailed\.value = true/)
  assert.match(erp, /存在上传失败的附件，请重新上传后提交/)
  assert.match(externalPanel, /attachmentUploadFailed\.value = true/)
  assert.match(externalPanel, /存在上传失败的附件，请重新上传后暂存/)
})

test('ERP refresh preserves the current authoritative detail after every action', () => {
  assert.match(erp, /function reloadList\(\)[\s\S]*?paging\.value\?\.reload/)
  assert.match(erp, /await refreshCurrentDetail\(\)[\s\S]*?reloadList\(\)/)
  assert.doesNotMatch(erp, /await refreshCurrentDetail\(\)\s*\n\s*reload\(\)/)
  assert.match(erp, /onShow\([\s\S]*?refreshCurrentDetail\(\)\.then\(reloadList\)/)
})

test('ERP display follows current web currency, material and dispute-followup semantics', () => {
  assert.match(erp, /currency === 'GBP'[\s\S]*?return '£'/)
  assert.match(erp, /currency === 'HKD'[\s\S]*?return 'HK\$'/)
  assert.match(erp, /\['material', 'hardware'\]\.includes\(bizType\)[\s\S]*?row\.materialName \|\| row\.materialNo/)
  assert.match(erp, /canDecideDisputeFollowup[\s\S]*?FINANCE_CONFIRM[\s\S]*?GENERAL_MANAGER_CONFIRM/)
  assert.match(erp, /handleDisputeFollowupDecision[\s\S]*?不同意异议时必须填写具体原因/)
})

test('ERP mini-program exports materialize arraybuffer before reporting success', () => {
  assert.match(erp, /file\?\.data[\s\S]*?getFileSystemManager[\s\S]*?writeFile/)
  assert.match(erp, /await openExportedFile\(file\)[\s\S]*?导出成功/)
  assert.match(erp, /if \(!filePath\) throw new Error/)
})

test('all internal Agent roles revalidate continuation before workflow submission', () => {
  assert.match(agentContinuation, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(String\(statementId\)\)\}\/continuation/)
  assert.match(agentContinuation, /continuation\.readOnly === true/)
  assert.match(agentContinuation, /continuation\.staleTask === true \|\| currentTaskId !== positiveInteger\(taskId\)/)
  assert.match(agentContinuation, /!allowedActions\.includes\(action\)/)
  for (const [path, role] of [
    ['pages/purchase/managerAiConversation/index.vue', 'purchase_manager'],
    ['pages/quality/aiConversation/index.vue', 'quality_user'],
    ['pages/warehouse/aiConversation/index.vue', 'warehouse_user'],
    ['pages/finance/aiConversation/index.vue', 'finance_user'],
    ['pages/generalManager/aiConversation/index.vue', 'general_manager'],
  ]) {
    const page = read(path)
    assert.match(page, /assertAgentReconcileAction/)
    assert.match(page, new RegExp(`roleKey: '${role}'`))
    assert.match(page, /authority\.businessRevision/)
  }
})

test('Agent launch and external action behavior follows current web authority', () => {
  const purchase = read('pages/purchase/managerAiConversation/index.vue')
  const quality = read('pages/quality/aiConversation/index.vue')
  const finance = read('pages/finance/aiConversation/index.vue')
  assert.match(purchase, /expectedAssemblyStatus:[\s\S]*?selectedReconcileAssemblyStatus/)
  assert.doesNotMatch(quality, /reconcileApprovalAmountIssue/)
  assert.doesNotMatch(finance, /reconcileApprovalAmountIssue/)
  assert.doesNotMatch(externalPanel, /verifySubmittedAction|服务器尚未保存异议/)
  assert.doesNotMatch(supplier, /verifySupplierReconcileAction|服务器尚未保存异议/)
})

test('formal reconcile conversations have no legacy projection compatibility path', () => {
  assert.doesNotMatch(navigation, /reconcile_flow|reconcileFlow|isLegacyReconcileProjectionSession/)
  assert.match(navigation, /businessContextKind:\s*'reconcile'/)
  assert.match(navigation, /archiveConversation[\s\S]*?\/api\/sessions\/\$\{encodeURIComponent\(text\(sessionId\)\)\}\/archive/)
})
