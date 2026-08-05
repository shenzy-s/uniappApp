import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')
const api = fs.readFileSync(new URL('../api/reconcile/statement.js', import.meta.url), 'utf8')
const disputeUtility = fs.readFileSync(new URL('../utils/reconcileDispute.js', import.meta.url), 'utf8')

test('ERP mobile reconciliation exposes the authoritative web endpoints', () => {
  assert.match(page, /:paging-style="pagingStyle"/)
  for (const endpoint of [
    '/reconcile/statement/launch-bootstrap',
    '/reconcile/statement/candidates',
    '/reconcile/statement/candidate-months',
    '/reconcile/statement/candidate-companies',
    '/reconcile/statement/approval-preference',
    '/reconcile/statement/preview/export',
    '/publication/withdraw',
    '/dispute/handle',
    '/document-chain',
    '/timeline',
    '/continuation',
  ]) {
    assert.ok(api.includes(endpoint), `missing ERP endpoint: ${endpoint}`)
  }
  assert.match(api, /\/details\/\$\{encodeURIComponent\(detailId \|\| ''\)\}\/reviews/)
  assert.match(api, /\/details\/\$\{encodeURIComponent\(detailId \|\| ''\)\}\/review/)
  assert.match(api, /uploadFile\('\/common\/upload'/)
})

test('ERP mobile generation uses exact eligible ledger selection and one canonical payload', () => {
  assert.match(page, /row\?\.eligible === true/)
  assert.match(page, /ledgerIds:\s*selectedCandidateRows\.value/)
  assert.match(page, /const requestPayload = buildGeneratePayload\(\)[\s\S]*?reconcileStatementApi\.preview\(requestPayload\)/)
  assert.match(page, /reconcileStatementApi\.generate\(buildGeneratePayload\(\)\)/)
  assert.match(page, /const fingerprint = JSON\.stringify\(businessPayload\)/)
  assert.match(page, /idempotencyKey:\s*generateIdempotencyState\.value\.key/)
  assert.match(page, /completeOnly:\s*false[\s\S]*?completeOnly:\s*true/)
  assert.match(page, /periodPolicyVersion:[\s\S]*?lookbackMonths:/)
  assert.match(page, /expectedAssemblyStatus:/)
  assert.match(page, /function periodInclusionBasisText[\s\S]*?上月未对账，且在\$\{targetMonth\}组装完成/)
  assert.match(page, /本月分项/)
  assert.match(page, /上月带入/)
  assert.match(page, /function statementPeriodSummary/)
  assert.match(page, /while \(pageNum <= 500\)[\s\S]*?allRowsByLedgerId/)
  assert.doesNotMatch(page, /candidateRows\.value\s*=\s*[^;\n]*\.slice\(/)
})

test('ERP mobile launch scope and candidate query stay usable after criteria changes', () => {
  assert.match(page, /scopeTypeOptions = computed\(\(\) => \{[\s\S]*partner_month[\s\S]*mold_batch/)
  assert.match(page, /v-if="generateForm\.scopeType === 'mold_batch'"[\s\S]*candidateMoldOptions/)
  assert.match(page, /function canQueryCandidates\(\)[\s\S]*generateForm\.partnerId[\s\S]*mold_batch/)
  assert.match(page, /function refreshCandidatesAfterCriteriaChange\(\)[\s\S]*clearCandidateSelection\(\)[\s\S]*void loadCandidates\(\)/)
  assert.match(page, /function selectGeneratePartner\(event\)[\s\S]*refreshCandidatesAfterCriteriaChange\(\)/)
  assert.match(page, /function selectCandidateAssembly\(event\)[\s\S]*refreshCandidatesAfterCriteriaChange\(\)/)
  assert.match(page, /const requestVersion = \+\+candidateRequestVersion\.value[\s\S]*requestVersion !== candidateRequestVersion\.value/)
  assert.match(page, /candidateLoading \? '查询中...' : '查询未对账明细'/)
})

test('ERP mobile reconciliation keeps role permissions and launch filters aligned', () => {
  assert.match(page, /canOpenScrapUsageCheck\(item\)/)
  assert.match(page, /function canOpenScrapUsageCheck\(\)[\s\S]*?material:scrap:query/)
  assert.doesNotMatch(page, /material:scrap:list/)
  assert.match(page, /function canOpenDetail\(row = \{\}\)[\s\S]*?reconcile:statement:detail/)
  assert.match(page, /function canOpenDetail\(row = \{\}\)[\s\S]*?supplier:reconcile:list/)
  assert.match(page, /async function openDetail\(row, options = \{\}\) \{[\s\S]*?if \(!canOpenDetail\(row\)\)/)
  assert.match(page, /const canLaunchReconcile = computed\(\(\) => isInternalUser\.value[\s\S]*?reconcile:statement:query[\s\S]*?reconcile:statement:generate/)
  assert.match(page, /launchBootstrap\(\{[\s\S]*?refresh: true[\s\S]*?statementMonth: queryForm\.statementMonth/)
  assert.match(page, /\.filter\(\(group\) => group\.eligibleCount > 0\)/)
  assert.match(page, /buildLaunchCandidateGroups\(candidates = \[\]\)[\s\S]*?group\.amountWithTax \+= reconcileCandidateSignedValue\(row, 'amountWithTax'\)/)
})

test('ERP mobile details obey workflow authority and revision checks', () => {
  assert.match(page, /workflowAllowedActions[\s\S]*?allowedActions/)
  assert.match(page, /workflowRevisionMismatch/)
  assert.match(page, /businessRevision:\s*detailBusinessRevision\.value/)
  assert.match(page, /currentWorkflowTaskId\(\)/)
  assert.match(page, /approvalMissingReviewRows\.value\.length/)
  assert.match(page, /statementContinuation\.value\?\.readOnly/)
  assert.match(page, /reconcileStatementApi\.timeline/)
  assert.match(page, /reconcileStatementApi\.detailReviews/)
  assert.match(page, /reconcileStatementApi\.saveDetailReview/)
  assert.match(page, /v-if="isInternalUser && \(erpTimelineEvents\.length \|\| approvalFlowNodes\.length\)"/)
  assert.match(page, /function approvalNodeOrder[\s\S]*?stepOrder/)
  assert.match(page, /function groupApprovalNodesByPhase[\s\S]*?parallelGroupKey/)
  assert.match(page, /并行阶段/)
})

test('ERP mobile external actions use server permissions, versions, and stable idempotency', () => {
  assert.match(page, /externalAllowedActions\(row\)\.includes\('confirm'\)/)
  assert.match(page, /externalAllowedActions\(row\)\.includes\('submitDispute'\)/)
  assert.match(page, /businessRevision:\s*disputeForm\.businessRevision/)
  assert.match(page, /externalConfirmActionState\.value\.idempotencyKey/)
  assert.match(page, /withdrawActionState\.value\.idempotencyKey/)
  assert.match(page, /attachments:\s*JSON\.stringify/)
})

test('ERP mobile displays authoritative amounts, dispute comparisons, and document chains', () => {
  assert.match(page, /item\.invoiceAmount/)
  assert.doesNotMatch(page, /templateInvoiceAmount/)
  assert.match(page, /statementRoundingAmount/)
  assert.match(page, /价税合计 - 协商扣款 - 抹零/)
  assert.match(page, /reconcileDisputeStatementComparison/)
  assert.match(page, /reconcileDisputeLineComparison/)
  assert.match(page, /reconcileWholeDraftComparison/)
  assert.match(page, /reconcileWholeDraftComparison\([\s\S]*?'adjustment'/)
  assert.match(disputeUtility, /previousInvoiceAmount|previous_invoice_amount/)
  assert.match(disputeUtility, /proposedInvoiceAmount|proposed_invoice_amount/)
  assert.match(disputeUtility, /invoiceDelta|invoice_delta/)
  assert.match(page, /当前对账[\s\S]*?effectiveAmount/)
  assert.match(page, /if \(comparison\?\.hasAmount\) return comparison\.effectiveAmount/)
  assert.match(page, /detailHasAdjustment\(item\)[\s\S]*?'detail-row-card adjusted'/)
  assert.match(page, /当前明细流水/)
  assert.match(page, /主单流水/)
  assert.match(page, /sourceChainCurrentLedgers/)
  assert.match(page, /sourceChainDocumentLedgers/)
})

test('ERP mobile warehouse scope hides financial summaries and uses warehouse facts', () => {
  assert.match(page, /v-if="!isWarehouseScopedDetail" class="detail-summary"/)
  assert.match(page, /仓库入库与退货核对/)
  assert.match(page, /warehouseDetailStats\.inbound/)
  assert.match(page, /warehouseDetailStats\.returned/)
  assert.match(page, /warehouseDetailStats\.pending/)
  assert.match(page, /item\.returnNo \|\| item\.inboundNo/)
  assert.match(page, /warehouseReviewText\(item\)/)
})

test('ERP mobile quality review shows inspection, exception, deduction and responsibility facts', () => {
  assert.match(page, /qualityInspectionText\(item\)/)
  assert.match(page, /qualityExceptionText\(item\)/)
  assert.match(page, /inspectionQuantity[\s\S]*?qualifiedQuantity[\s\S]*?unqualifiedQuantity/)
  assert.match(page, /responsibilityText/)
})

test('ERP mobile has no partner-name inference or projected invoice amount', () => {
  assert.doesNotMatch(page, /青岛韩跃|铂锐迪/)
  assert.doesNotMatch(page, /templateInvoiceAmount/)
  assert.doesNotMatch(page, /defaultExternalBizType/)
  assert.match(page, /externalWorkbenchSummary[\s\S]*?actorType/)
  assert.match(page, /isProcessorEntry[\s\S]*?加工方对账/)
})
