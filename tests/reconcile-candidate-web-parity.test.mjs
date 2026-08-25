import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const utilitySource = read('pages/reconcile/utils/reconcileCandidate.js')
const utility = await import(`data:text/javascript;base64,${Buffer.from(utilitySource).toString('base64')}`)

test('standalone reconciliation candidate merge keeps the web preferred-row adjustment', () => {
  const page = read('pages/reconcile/statement/index.vue')
  const mergeStart = page.indexOf('function mergeCandidateRows(rows = [])')
  const mergeEnd = page.indexOf('function candidateAmountTitle', mergeStart)
  const mergeBlock = page.slice(mergeStart, mergeEnd)

  assert.notEqual(mergeStart, -1)
  assert.notEqual(mergeEnd, -1)
  assert.match(mergeBlock, /const preferred = normalRows\[0\] \|\| sourceRows\[0\] \|\| \{\}/)
  assert.match(mergeBlock, /const merged = \{[\s\S]*?\.\.\.preferred,/)
  assert.doesNotMatch(mergeBlock, /adjustmentAmount: sourceRows\.reduce/)
  assert.doesNotMatch(mergeBlock, /adjustmentLabel: \[\.\.\.new Set\(sourceRows/)
})

test('手机端候选流水按业务动作和方向计算退货负数', () => {
  assert.equal(utility.reconcileCandidateSignedValue({ businessAction: 'supplier_return', amountWithTax: 125.5 }, 'amountWithTax'), -125.5)
  assert.equal(utility.reconcileCandidateSignedValue({ direction: 'out', quantity: -2 }, 'quantity'), -2)
  assert.equal(utility.reconcileCandidateSignedValue({ businessAction: 'inbound', amount_with_tax: -80 }, 'amountWithTax'), 80)
  assert.equal(utility.reconcileCandidateActionText({ direction: 'out' }), '供应商退货')
  assert.equal(utility.reconcileCandidateActionText({ business_action: 'inbound', inbound_no: 'RK-001' }), '采购入库')
  assert.equal(utility.reconcileCandidateActionText({ business_action: 'inbound' }), '入库')
  assert.equal(utility.reconcileCandidateDocumentNo({ business_action: 'supplier_return', return_no: 'TH-001' }), 'TH-001')
  assert.equal(utility.RECONCILE_CANDIDATE_SELECTION_LIMIT, 500)
})

test('独立对账页隔离月结筛选字段并限制选择数量', () => {
  const page = read('pages/reconcile/statement/index.vue')

  assert.match(page, /moldId: isMoldBatch \? candidateFilters\.moldId : undefined/)
  assert.match(page, /filterMoldId: isMoldBatch \? undefined : candidateFilters\.moldId/)
  assert.match(page, /assemblyId: isMoldBatch && includeAssembly \? candidateFilters\.assemblyId : undefined/)
  assert.match(page, /assemblyStatus: showCandidateAssemblyStatus\.value \? candidateFilters\.assemblyStatus : undefined/)
  assert.match(page, /const showCandidateAssemblyFields = computed\(\(\) => generateForm\.bizType !== 'material'\)/)
  assert.match(page, /const showCandidateAssemblyStatus = computed\(\(\) => generateForm\.bizType === 'part_outsource'\)/)
  assert.match(page, /showCandidateAssemblyFields\.value \? \[\{ text: '模具批次', value: 'mold_batch' \}\] : \[\]/)
  assert.match(page, /if \(generateForm\.bizType === 'material'\) generateForm\.scopeType = 'partner_month'/)
  assert.match(page, /查询未对账明细/)
  assert.match(page, /v-for="\(row, index\) in candidateRows"[\s\S]*?toggleCandidate\(row\)/)
  assert.match(page, /function refreshCandidatesAfterCriteriaChange\(\)[\s\S]*?clearCandidateSelection\(\)[\s\S]*?void loadCandidates\(\)/)
  assert.match(page, /async function handleCandidateScopeChange\(\)[\s\S]*?generateForm\.scopeType !== 'mold_batch'[\s\S]*?candidateFilters\.assemblyId = ''/)
  assert.match(page, /group\.eligibleCount \+= row\.eligible === true \? 1 : 0/)
  assert.match(page, /group\.amountWithTax \+= Number\(row\.amountWithTax \?\? row\.amount_with_tax \?\? 0\)/)
  assert.match(page, /reconcileCandidateSignedValue\(row, 'amountWithTax'\)/)
  assert.match(page, /RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.match(page, /candidateBusinessMeta\(row\)/)
  assert.match(page, /qualityReconcileStatus \|\| row\.quality_reconcile_status/)
  assert.match(page, /candidateQualityConfirmationText\(row\)/)
  assert.match(page, /qualityReconcileConfirmedAt \|\| row\.quality_reconcile_confirmed_at/)
  assert.match(page, /unresolvedSettlementExceptionCount \?\? row\.unresolved_settlement_exception_count/)
  assert.match(page, /Array\.isArray\(row\.blockedReasons\)/)
  assert.match(page, /function validateCandidateSelectionLimit\(\)[\s\S]*?selectedCandidateLedgerIds\.value\.length <= RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.match(page, /ledgerIds: selectedCandidateLedgerIds\.value/)
  assert.match(page, /candidateLedgerIds/)
  assert.match(page, /function buildGeneratePayload\(\)[\s\S]*?const isMoldBatch = generateForm\.scopeType === 'mold_batch'[\s\S]*?moldId: isMoldBatch \? Number\(candidateFilters\.moldId\) : null/)
  assert.match(page, /async function previewStatement\(\)[\s\S]*?validateCandidateSelectionLimit\(\)[\s\S]*?reconcileStatementApi\.preview/)
  assert.match(page, /function generateStatement\(\)[\s\S]*?validateCandidateSelectionLimit\(\)[\s\S]*?reconcileStatementApi\.generate/)
  assert.doesNotMatch(page, /onLoad\([\s\S]*?selectedCandidateRows\.value\.length > RECONCILE_CANDIDATE_SELECTION_LIMIT/)
})

test('采购主管候选仅在模具批次范围按模具筛选并按请求校验500条上限', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /selectedReconcileStatus\.value === 'launchable' && selectedReconcileScope\.value === 'mold_batch'" :range="reconcileMoldOptions"/)
  assert.match(page, /const moldMatches = selectedReconcileScope\.value\.value !== 'mold_batch' \|\| !selectedReconcileMold\.value\.value/)
  assert.match(page, /reconcileCandidateSignedNumber\(row, amount\)/)
  assert.match(page, /request\.ledgerIds\.length > RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.doesNotMatch(page, /filterMoldId/)
})
