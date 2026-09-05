import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const page = readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/reconcile/api/reconcile/statement.js', import.meta.url), 'utf8')

test('mobile statement list and summaries use the current settlement semantics', () => {
  const cardStart = page.indexOf('<view class="statement-cards">')
  const cardEnd = page.indexOf('<scroll-view scroll-x class="statement-table-scroll"', cardStart)
  const card = page.slice(cardStart, cardEnd)
  assert.notEqual(cardStart, -1)
  assert.notEqual(cardEnd, -1)
  assert.match(card, /statementBusinessAdjustmentText\(item\)/)
  assert.match(card, /statementSettlementResultText\(item\)/)
  assert.match(card, /displayText\(item\.detailExceptionCount, '0'\)/)
  assert.match(card, /displayText\(item\.disputeCount, '0'\)/)
  assert.doesNotMatch(card, /currencyMoney\(item\.adjustmentAmount, item\)/)
  assert.doesNotMatch(card, /currencyMoney\(item\.invoiceAmount, item\)/)
  assert.doesNotMatch(card, /displayText\(item\.exceptionCount, '0'\)/)
  for (const label of ['结算基数', '本次结算', '明细异常', '异议记录']) {
    assert.ok(page.includes(label), `missing current statement label: ${label}`)
  }
  assert.match(page, /statementBusinessAdjustmentText\(item\)/)
  assert.match(page, /statementSettlementResultText\(item\)/)
  assert.match(page, /detailExceptionCount: row\.detailExceptionCount \?\? row\.detail_exception_count/)
  assert.match(page, /disputeCount: row\.disputeCount \?\? row\.dispute_count/)
  assert.match(page, /amount > 0[\s\S]*?isInternalUser\.value \? '扣款' : '客户扣款'[\s\S]*?'补价' : '客户补价'/)
  assert.match(page, /amount < 0[\s\S]*?'应退采购方' : '供应商应返\/可抵扣'/)
})

test('rounding and preview amounts follow frozen web policy and adjustment breakdown', () => {
  assert.match(page, /function roundingEnabled\(statement = \{\}\)[\s\S]*?configSnapshot\?\.policy\?\.roundingEnabled/)
  assert.match(page, /function statementRoundingAmount\(statement = \{\}\)[\s\S]*?if \(!roundingEnabled\(statement\)\) return 0[\s\S]*?baseAmount % 10/)
  assert.match(page, /function previewStatementSettlementResultText\(statement = \{\}\)[\s\S]*?templateStatementSettlementAmount\(statement\)/)
  assert.match(page, /function previewRowAdjustment\(row = \{\}\)[\s\S]*?adjustmentBreakdown[\s\S]*?return Number\(\(-summaryAmount\)\.toFixed\(2\)\)/)
  assert.match(page, /previewBusinessAdjustmentText\(item\)/)
  assert.match(page, /previewSettlementResultText\(item\)/)
  assert.match(page, /const previewAllowsCarryover = computed\(\(\) => generateForm\.bizType === 'part_outsource'[\s\S]*?lookbackMonths/)
})

test('generation sends assembly authority only for part outsource', () => {
  assert.match(page, /const showCandidateAssemblyStatus = computed\(\(\) => generateForm\.bizType === 'part_outsource'\)/)
  assert.match(page, /assemblyStatus: showCandidateAssemblyStatus\.value \? candidateFilters\.assemblyStatus : undefined/)
  assert.match(page, /function selectedExpectedAssemblyStatus\(\) \{[\s\S]*?if \(!showCandidateAssemblyStatus\.value\) return null/)
  assert.match(page, /assemblyId: isMoldBatch && showCandidateAssemblyFields\.value \? Number\(candidateFilters\.assemblyId\) : null/)
  assert.doesNotMatch(page, /function buildGeneratePayload\(\)[\s\S]*?assemblyStatus:/)
})

test('candidate chains make one authoritative request and preserve API evidence', () => {
  assert.match(page, /const primaryLedgerId = uniqueSortedLedgerIds\(candidateLedgerIds\(row\)\)\[0\]/)
  assert.match(page, /reconcileStatementApi\.ledgerDocumentChain\(primaryLedgerId\)/)
  assert.match(page, /exceptionHits: \[\.\.\.exceptionMap\.values\(\)\]/)
  assert.doesNotMatch(page, /Promise\.allSettled|sourceChainDocumentLedgers|主单流水/)
})

test('candidate chains expose the web-aligned summary and current-ledger evidence', () => {
  assert.match(page, /<text>\{\{ sourceChainCounterpartyLabel \}\}<\/text>[\s\S]*?sourceChainCounterpartyName/)
  assert.match(page, /<text>来源单据链<\/text>[\s\S]*?sourceChainSourceText\(sourceChainData\.detail/)
  assert.match(page, /<text>来源明细<\/text>[\s\S]*?sourceChainDetailText\(sourceChainData\.detail/)
  assert.match(page, /sourceChainNodeAmountText\(node\)/)
  assert.match(page, /sourceChainLedgerTimeText\(row\)[\s\S]*?sourceChainBusinessActionText\(row\)/)
  assert.match(page, /const sourceChainCounterpartyName = computed\([\s\S]*?detailRow\.partnerName[\s\S]*?ledgerRow\.supplierName/)
  assert.match(page, /function sourceChainDetailText[\s\S]*?sourceChainQuantityText\(row\)/)
  assert.match(page, /function sourceChainNodeAmountText[\s\S]*?settlementAmount[\s\S]*?扣款[\s\S]*?补价/)
  assert.match(page, /function sourceChainLedgerTimeText[\s\S]*?occurTime[\s\S]*?createTime/)
  assert.match(page, /function sourceChainBusinessActionText[\s\S]*?supplier_delivery[\s\S]*?businessActionLabel/)
})

test('formal row reviews and disputes expose the same current operations as web', () => {
  const canExportStart = page.indexOf('function canExport(row)')
  const canExportEnd = page.indexOf('function canOpenDetail', canExportStart)
  const canExportBlock = page.slice(canExportStart, canExportEnd)
  assert.notEqual(canExportStart, -1)
  assert.notEqual(canExportEnd, -1)
  assert.match(page, /v-if="canReviewDetailRow\(item\) && hasDetailReviewRecordForRole\(item, approvalReviewRole\)" @click="openDetailReview\(item\)">修改/)
  assert.match(page, /submitSingleDetailReview\(item, true\)">确认/)
  assert.match(page, /submitSingleDetailReview\(item, false\)">驳回/)
  assert.match(page, /function canReviewDetailRow\(row = \{\}\)[\s\S]*?canReviewApprovalDetails\.value[\s\S]*?approvalReviewRows\.value\.some/)
  assert.match(page, /function validateDetailReviewAuthority\(row = \{\}\)[\s\S]*?canReviewDetailRow\(row\)[\s\S]*?workflowRevisionMismatch\.value/)
  assert.match(page, /function validateDetailReviewSubmission\(row = \{\}, confirmed = true, remark = ''\)[\s\S]*?validateDetailReviewAuthority\(row\)[\s\S]*?normalizedRemark\.length > 500/)
  assert.match(page, /<text class="label required-label">异议说明<\/text>/)
  assert.match(page, /if \(!trimText\(disputeForm\.reason\)\)/)
  assert.match(page, /placeholder="该条差异说明（选填）"/)
  assert.doesNotMatch(page, /所选行必须分别填写异议原因/)
  assert.match(canExportBlock, /reconcile:statement:export[\s\S]*?supplier:reconcile:export/)
  assert.doesNotMatch(canExportBlock, /visibleScope/)
})

test('formal supplier and outsource details expose current evidence, totals and signatures', () => {
  for (const label of ['调整前', '异议后', '当前对账', '异常单：', '角色备注：', '金额合计', '本次实际开票金额']) {
    assert.ok(page.includes(label), 'missing formal detail field: ' + label)
  }
  assert.match(page, /detailExceptionSummary\(item\)/)
  assert.match(page, /reviewSummaryText\(item\)/)
  assert.match(page, /v-for="label in supplierSignatureLabels"/)
  assert.match(page, /outsourceFooterRows\(detailRows, detailStatement\)/)
  assert.match(page, /v-for="label in outsourceSignatureLabels"/)
  assert.match(page, /signatureNames: payload\.signatureNames \|\| payload\.signature_names \|\| \{\}/)
})

test('preview renders the three web template branches with frozen policy fields', () => {
  for (const label of ['状态', '待生成', '税率', '备注', '加工方对账单', '标准对账预览']) {
    assert.ok(page.includes(label), 'missing preview field: ' + label)
  }
  assert.match(page, /const isSupplierPreview = computed\(\(\) => previewTemplateCode\.value === 'hanyue_material'\)/)
  assert.match(page, /const isOutsourcePreview = computed\(\(\) => previewTemplateCode\.value === 'outsource'\)/)
  assert.match(page, /v-if="isSupplierPreview"[\s\S]*?supplierSignatureLabels/)
  assert.match(page, /v-else-if="isOutsourcePreview"[\s\S]*?outsourceFooterRows\(previewRows, previewSummary\)[\s\S]*?outsourceSignatureLabels/)
  assert.match(page, /v-else class="preview-template-card default-preview-card"/)
  assert.match(page, /const previewTaxRateText = computed/)
})

test('candidate reset and display fields stay inside the selected business scope', () => {
  const resetStart = page.indexOf('function resetCandidateFilters()')
  const resetEnd = page.indexOf('function candidateQueryPayload', resetStart)
  const resetBlock = page.slice(resetStart, resetEnd)
  assert.match(resetBlock, /candidateFilters\.moldId = ''[\s\S]*?candidateFilters\.assemblyId = ''[\s\S]*?candidateFilters\.assemblyStatus = ''/)
  assert.doesNotMatch(resetBlock, /generateForm\./)
  assert.match(page, /v-if="showCandidateAssemblyStatus">组装状态/)
  assert.match(page, /v-if="showCandidateCarryoverFields">\{\{ periodInclusionText\(row\) \}\}/)
  assert.match(page, /function candidateScopeText\(row = \{\}\)[\s\S]*?if \(showCandidateAssemblyFields\.value\)/)
  assert.match(page, /candidateTotal\.value = expectedTotal \|\| mergedRows\.length/)
})

test('external detail requests omit internal task authority and exports honor server filename', () => {
  assert.match(page, /continuation\(row\.id, isExternalUser\.value, isInternalUser\.value && requestedTaskId \? \{ taskId: requestedTaskId \} : \{\}\)/)
  assert.match(page, /detail\(row\.id, isExternalUser\.value, isInternalUser\.value && currentTaskId \? \{ taskId: currentTaskId \} : \{\}\)/)
  assert.match(page, /detailByNo\(statementNo, isExternalUser\.value, isInternalUser\.value && taskId \? \{ taskId \} : \{\}\)/)
  assert.match(api, /function responseFilename\(headers = \{\}, fallback = ''\)/)
  assert.ok(api.includes("filename\\*=UTF-8''"))
  assert.match(api, /xhr\.getResponseHeader\('content-disposition'\)/)
  assert.match(api, /responseFilename\(res\.header, options\.fileName\)/)
})
