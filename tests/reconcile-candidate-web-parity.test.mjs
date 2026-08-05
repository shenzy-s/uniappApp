import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const utilitySource = read('utils/reconcileCandidate.js')
const utility = await import(`data:text/javascript;base64,${Buffer.from(utilitySource).toString('base64')}`)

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

  assert.match(page, /filterMoldId: isMoldBatch \? undefined : candidateFilters\.moldId/)
  assert.match(page, /moldId: isMoldBatch \? candidateFilters\.moldId : undefined/)
  assert.match(page, /assemblyId: isMoldBatch \? candidateFilters\.assemblyId : undefined/)
  assert.match(page, /reconcileCandidateSignedValue\(row, 'amountWithTax'\)/)
  assert.match(page, /RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.match(page, /candidateBusinessMeta\(row\)/)
  assert.match(page, /function validateCandidateSelectionLimit\(\)[\s\S]*?selectedCandidateRows\.value\.length <= RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.match(page, /async function previewStatement\(\)[\s\S]*?validateCandidateSelectionLimit\(\)[\s\S]*?reconcileStatementApi\.preview/)
  assert.match(page, /function generateStatement\(\)[\s\S]*?validateCandidateSelectionLimit\(\)[\s\S]*?reconcileStatementApi\.generate/)
  assert.doesNotMatch(page, /onLoad\([\s\S]*?selectedCandidateRows\.value\.length > RECONCILE_CANDIDATE_SELECTION_LIMIT/)
})

test('采购主管候选在本地按模具筛选并按请求校验500条上限', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')

  assert.match(page, /selectedReconcileStatus\.value === 'launchable'" :range="reconcileMoldOptions"/)
  assert.match(page, /const moldMatches = !selectedReconcileMold\.value\.value/)
  assert.match(page, /reconcileCandidateSignedNumber\(row, amount\)/)
  assert.match(page, /request\.ledgerIds\.length > RECONCILE_CANDIDATE_SELECTION_LIMIT/)
  assert.doesNotMatch(page, /filterMoldId/)
})
