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
  assert.match(api, /async launchBootstrap\(params = \{\}\)[\s\S]*?launch-bootstrap', cleanQuery\(params\)/)
  assert.doesNotMatch(api, /\/reconcile\/statement\/approval-preference/)
})

test('ERP mobile generation uses exact eligible ledger selection and one canonical payload', () => {
  assert.match(page, /row\?\.eligible === true/)
  assert.match(page, /ledgerIds:\s*selectedCandidateLedgerIds\.value/)
  assert.match(page, /selectedCandidateLedgerIds = computed\(\(\) => collectCandidateLedgerIds\(selectedCandidateRows\.value\)\)/)
  assert.match(page, /const requestPayload = buildGeneratePayload\(\)[\s\S]*?reconcileStatementApi\.preview\(requestPayload\)/)
  assert.match(page, /reconcileStatementApi\.generate\(buildGeneratePayload\(\)\)/)
  assert.match(page, /const fingerprint = JSON\.stringify\(businessPayload\)/)
  assert.match(page, /idempotencyKey:\s*generateIdempotencyState\.value\.key/)
  assert.match(page, /completeOnly:\s*false[\s\S]*?completeOnly:\s*true/)
  assert.match(page, /periodPolicyVersion:[\s\S]*?lookbackMonths:/)
  assert.match(page, /expectedAssemblyStatus:/)
  assert.doesNotMatch(page, /approverOverrides|approvalOverrideForm/)
  assert.doesNotMatch(page, /function buildGeneratePayload\(\)[\s\S]*?assemblyStatus:/)
  assert.match(page, /function periodInclusionBasisText[\s\S]*?上月未对账，且在\$\{targetMonth\}组装完成/)
  assert.match(page, /本月分项/)
  assert.match(page, /上月带入/)
  assert.match(page, /function statementPeriodSummary/)
  assert.match(page, /while \(pageNum <= 500\)[\s\S]*?allRowsByLedgerId/)
  assert.doesNotMatch(page, /candidateRows\.value\s*=\s*[^;\n]*\.slice\(/)
})

test('ERP mobile launch scope and candidate query stay usable after criteria changes', () => {
  assert.match(page, /scopeTypeOptions = computed\(\(\) => \[[\s\S]*partner_month[\s\S]*showCandidateAssemblyFields\.value[\s\S]*mold_batch/)
  assert.match(page, /filterMoldId: isMoldBatch \? undefined : candidateFilters\.moldId/)
  assert.match(page, /function canQueryCandidates\(\)[\s\S]*generateForm\.partnerId[\s\S]*mold_batch/)
  assert.match(page, /function refreshCandidatesAfterCriteriaChange\(\)[\s\S]*clearCandidateSelection\(\)[\s\S]*void loadCandidates\(\)/)
  assert.match(page, /function selectGeneratePartner\(event\)[\s\S]*refreshCandidatesAfterCriteriaChange\(\)/)
  assert.match(page, /function selectCandidateAssembly\(event\)[\s\S]*refreshCandidatesAfterCriteriaChange\(\)/)
  assert.match(page, /const requestVersion = \+\+candidateRequestVersion\.value[\s\S]*requestVersion !== candidateRequestVersion\.value/)
  assert.match(page, /candidateLoading \? '查询中...' : '查询未对账明细'/)
})

test('ERP mobile candidate facts use the current web contract', () => {
  assert.match(page, /candidateQualityStatusText\(row\)/)
  assert.match(page, /candidateQualityConfirmationText\(row\)/)
  assert.match(page, /qualityReconcileConfirmedAt \|\| row\.quality_reconcile_confirmed_at/)
  assert.match(page, /unresolvedSettlementExceptionCount \?\? row\.unresolved_settlement_exception_count/)
  assert.match(page, /Array\.isArray\(row\.blockedReasons\)/)
  assert.match(page, /quality_reconcile_confirmation_required: '尚未经过品质对账确认'/)
  assert.doesNotMatch(page, /unresolvedExceptionCount \?\? row\.unresolved_exception_count/)
  assert.doesNotMatch(page, /row\.summaryAmount|row\.ledgerTotal|row\.exceptionTotal|class="stat-grid"/)
})

test('ERP mobile candidate display follows the latest web merge and material evidence contract', () => {
  assert.match(page, /function mergeCandidateRows\(rows = \[\]\)/)
  assert.match(page, /purchaseOrderDetailId \|\| row\.purchase_order_detail_id/)
  assert.match(page, /ledgerIds = uniqueSortedLedgerIds/)
  assert.match(page, /readFieldValue\(preferred, camelField, snakeField\)/)
  assert.match(page, /:title="candidateAmountTitle\(row\)"/)
  assert.match(page, /总重量 \{\{ weightText\(row\.totalWeight/)
  assert.match(page, /入库实际重量 \{\{ weightText\(row\.actualWeight/)
  assert.match(page, /candidateBusinessAdjustmentText\(row\)/)
  assert.match(page, /candidateSettlementResultText\(candidateSettlementAmount\(row\), row\)/)
  assert.match(page, /const primaryLedgerId = uniqueSortedLedgerIds\(candidateLedgerIds\(row\)\)\[0\]/)
  assert.match(page, /reconcileStatementApi\.ledgerDocumentChain\(primaryLedgerId\)/)
  assert.doesNotMatch(page, /Promise\.allSettled\(ledgerIds\.map\(\(ledgerId\) => reconcileStatementApi\.ledgerDocumentChain/)
})

test('ERP mobile reconciliation keeps role permissions and launch filters aligned', () => {
  assert.match(page, /canOpenScrapUsageCheck\(item\)/)
  assert.match(page, /function canOpenScrapUsageCheck\(\)[\s\S]*?material:scrap:query/)
  assert.doesNotMatch(page, /material:scrap:list/)
  assert.match(page, /function canOpenDetail\(row = \{\}\)[\s\S]*?reconcile:statement:detail/)
  assert.match(page, /function canOpenDetail\(row = \{\}\)[\s\S]*?supplier:reconcile:list/)
  assert.match(page, /async function openDetail\(row, options = \{\}\) \{[\s\S]*?if \(!canOpenDetail\(row\)\)/)
  assert.match(page, /const canLaunchReconcile = computed\(\(\) => isInternalUser\.value[\s\S]*?reconcile:statement:query[\s\S]*?reconcile:statement:generate/)
  assert.match(page, /launchBootstrap\(\{[\s\S]*?statementMonth: queryForm\.statementMonth/)
  assert.doesNotMatch(page, /launchBootstrap\(\{[\s\S]*?refresh: true/)
  assert.match(page, /\.filter\(\(group\) => group\.eligibleCount > 0\)/)
  assert.match(page, /buildLaunchCandidateGroups\(candidates = \[\]\)[\s\S]*?group\.amountWithTax \+= Number\(row\.amountWithTax \?\? row\.amount_with_tax \?\? 0\)/)
})

test('ERP mobile details obey workflow authority and revision checks', () => {
  assert.match(page, /workflowAllowedActions[\s\S]*?allowedActions/)
  assert.match(page, /workflowRevisionMismatch/)
  assert.match(page, /businessRevision:\s*detailBusinessRevision\.value/)
  assert.match(page, /currentWorkflowTaskId\(\)/)
  assert.match(page, /approvalMissingReviewRows\.value\.length/)
  assert.match(page, /approvalUnreviewedRows\.value/)
  assert.match(page, /hasDetailReviewRecordForRole/)
  assert.match(page, /statementContinuation\.value\?\.readOnly/)
  assert.match(page, /reconcileStatementApi\.timeline/)
  assert.match(page, /reconcileStatementApi\.detailReviews/)
  assert.match(page, /reconcileStatementApi\.saveDetailReview/)
  assert.match(page, /v-if="isInternalUser && \(erpTimelineEvents\.length \|\| approvalFlowNodes\.length\)"/)
  assert.match(page, /function approvalNodeOrder[\s\S]*?stepOrder/)
  assert.match(page, /function groupApprovalNodesByPhase[\s\S]*?parallelGroupKey/)
  assert.match(page, /并行阶段/)
  assert.match(page, /const rowsToConfirm = approvalUnreviewedRows\.value/)
  assert.match(page, /已保存为“不确认”的明细不会被覆盖/)
})

test('ERP detail refresh is isolated to the currently open matching statement', () => {
  assert.match(page, /const detailOpen = ref\(false\)/)
  assert.match(page, /function clearDetailContext\(\)[\s\S]*?detailRequestVersion\.value \+= 1/)
  assert.match(page, /if \(!detailOpen\.value \|\| !statementId\) return/)
  assert.match(page, /refreshOpenDetail = detailOpen\.value && Number\(detailStatement\.value\?\.id \|\| 0\) === Number\(row\.id\)/)
  assert.match(page, /if \(detailOpen\.value && detailStatement\.value\?\.id\)/)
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
  assert.match(page, /statementSettlementResultText\(item\)/)
  assert.match(page, /statement\?\.invoiceAmount|statement\.invoiceAmount/)
  assert.doesNotMatch(page, /templateInvoiceAmount/)
  assert.match(page, /statementRoundingAmount/)
  assert.match(page, /结算基数 \+ 补价金额 - 扣款金额 - 抹零 = 本次结算/)
  assert.match(page, /function roundingEnabled\(statement = \{\}\)/)
  assert.match(page, /reconcileDisputeStatementComparison/)
  assert.match(page, /reconcileDisputeLineComparison/)
  assert.match(page, /reconcileWholeDraftComparison/)
  assert.match(page, /reconcileWholeDraftComparison\([\s\S]*?'final'/)
  assert.match(page, /v-model="disputeForm\.requestedFinalAmount" type="text"/)
  assert.match(page, /requestedFinalAmount:\s*wholeAmount\.provided \? wholeAmount\.value : undefined/)
  assert.doesNotMatch(page, /requestedAdjustmentAmount/)
  assert.match(disputeUtility, /previousInvoiceAmount|previous_invoice_amount/)
  assert.match(disputeUtility, /proposedInvoiceAmount|proposed_invoice_amount/)
  assert.match(disputeUtility, /invoiceDelta|invoice_delta/)
  assert.match(page, /当前对账[\s\S]*?effectiveAmount/)
  assert.match(page, /if \(comparison\?\.hasAmount\) return comparison\.effectiveAmount/)
  assert.match(page, /detailHasAdjustment\(item\)[\s\S]*?'detail-row-card adjusted'/)
  assert.match(page, /当前明细流水/)
  assert.match(page, /sourceChainCurrentLedgers/)
  assert.doesNotMatch(page, /主单流水|sourceChainDocumentLedgers/)
  assert.match(page, /当前金额<\/text><text>\{\{ currencyMoney\(detailFinalAmount\(sourceChainData\.detail \|\| \{\}\)/)
})

test('ERP mobile preview and line dispute expose the same monetary evidence as web', () => {
  assert.match(page, /未税：\{\{ currencyMoney\(item\.amountWithoutTax, item\) \}\}/)
  assert.match(page, /税额：\{\{ currencyMoney\(item\.taxAmount, item\) \}\}/)
  assert.match(page, /采购单：\{\{ displayText\(row\.purchaseOrderNo\) \}\}/)
  assert.match(page, /发货单：\{\{ displayText\(row\.deliveryNo\) \}\}/)
  assert.match(page, /入库单：\{\{ displayText\(row\.inboundNo \|\| row\.returnNo\) \}\}/)
  assert.match(page, /质检单：\{\{ displayText\(row\.inspectionNo\) \}\}/)
  assert.match(page, /异常单：\{\{ disputeExceptionText\(row\) \}\}/)
  assert.match(page, /function disputeExceptionText\(row = \{\}\)[\s\S]*?item\.ledgerId \|\| item\.ledger_id[\s\S]*?\$\{exceptionNos\[0\]\} 等 \$\{exceptionNos\.length\} 条/)
  assert.match(page, /@click\.stop="openDetailDocumentChain\(row\)"/)
  assert.match(page, /const disputeRequestedFinalTotal = computed\(\(\) => \{[\s\S]*?selectedIds\.has\(Number\(row\.id\)\)[\s\S]*?Number\(row\.requestedFinalAmount\)/)
  assert.match(page, /所选行异议后最终金额合计/)
  assert.match(page, /class="candidate-card-head" @click="toggleDisputeRow\(row\)"/)
  assert.doesNotMatch(page, /:class="disputeRowSelected\(row\) \? 'candidate-card selected' : 'candidate-card'" @click="toggleDisputeRow\(row\)"/)
  assert.match(page, /v-model="row\.requestedFinalAmount" type="digit"/)
  assert.match(page, /v-model="row\.disputeReason" placeholder="该条差异说明（选填）"/)
})

test('ERP mobile line disputes show current final amounts and remove duplicate reasons for every formal business type', () => {
  assert.match(page, /`formal-\$\{item\.id[\s\S]*?:class="\['detail-row-card', \{ adjusted: detailHasAdjustment\(item\) \}\]"/)
  assert.match(page, /`outsource-\$\{item\.id[\s\S]*?:class="\['detail-row-card', \{ adjusted: detailHasAdjustment\(item\) \}\]"/)
  assert.match(page, /结算基数 \{\{ amountText\(detailOriginalAmount\(item\)\) \}\}[\s\S]*?detailSettlementResultText\(item\)/)
  assert.match(page, /:class="\['candidate-card', \{ selected: disputeRowSelected\(row\), adjusted: detailHasAdjustment\(row\) \}\]"/)
  assert.match(page, /扣款前 \{\{ currencyMoney\(detailOriginalAmount\(row\), row\) \}\}[\s\S]*?当前最终 \{\{ currencyMoney\(detailFinalAmount\(row\), row\) \}\}/)
  assert.match(page, /function detailOriginalAmount\(row = \{\}\) \{[\s\S]*?comparison\?\.sourceOriginalAmount/)
  assert.match(page, /<view class="field-block"><text class="label required-label">异议说明<\/text><uni-easyinput v-model="disputeForm\.reason"/)
  assert.match(page, /if \(!trimText\(disputeForm\.reason\)\)/)
  assert.doesNotMatch(page, /detailItems\.some\(\(item\) => !item\.reason\)|所选行必须分别填写异议原因/)
  assert.match(page, /\.candidate-card\.adjusted \{ border-color:#ef4444; background:#fff1f2; \}/)
})

test('ERP mobile preview export is permission-gated and the current page has one count', () => {
  assert.match(page, /const canExportPreview = computed\(\(\) => isInternalUser\.value && hasAnyPermission\(\['reconcile:statement:export'\]\)\)/)
  assert.match(page, /button v-if="canExportPreview"[\s\S]*?@click="exportPreview"/)
  assert.match(page, /async function exportPreview\(\) \{[\s\S]*?if \(!canExportPreview\.value\)/)
  assert.match(page, /class="summary-badge"/)
  assert.doesNotMatch(page, /listTipText|class="section-tip"/)
  assert.doesNotMatch(page, /\.type-tabs|\.status-tabs|\.approval-picker-field\.placeholder/)
})

test('ERP mobile warehouse scope keeps the web system summary and uses warehouse facts', () => {
  assert.match(page, /<view class="detail-summary">/)
  assert.match(page, /仓库入库与退货核对/)
  assert.match(page, /warehouseDetailStats\.inbound/)
  assert.match(page, /warehouseDetailStats\.returned/)
  assert.match(page, /warehouseDetailStats\.pending/)
  assert.match(page, /item\.returnNo \|\| item\.inboundNo/)
  assert.match(page, /warehouseReviewText\(item\)/)
})

test('ERP mobile renders review history, full exception evidence and one workflow comment source', () => {
  assert.match(page, /复核历史/)
  assert.match(page, /reviewerName \|\| review\.reviewer_name/)
  assert.match(page, /reviewedAt \|\| review\.reviewed_at/)
  assert.match(page, /exceptionEvidenceItems\(exception\)/)
  assert.match(page, /evidenceContentText/)
  assert.match(page, /beforeQuantity \?\? change\.before_quantity/)
  assert.match(page, /hasWorkflowActionPanel/)
  assert.doesNotMatch(page, /handleDisputeFollowupDecision/)
})

test('ERP mobile preview exposes web policy and assembly authority fields', () => {
  assert.match(page, /回溯月数/)
  assert.match(page, /lookbackMonthsText/)
  assert.match(page, /生成时组装状态/)
  assert.match(page, /当前组装状态/)
  assert.match(page, /来源单据：\{\{ sourceDocumentText\(item\) \}\}/)
  assert.match(page, /业务动作：/)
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
