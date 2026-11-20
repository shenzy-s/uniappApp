import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(new URL("../pages/processor/aiConversation/index.vue", import.meta.url), "utf8");
const api = readFileSync(new URL("../api/processor/aiConversation.js", import.meta.url), "utf8");
const panel = readFileSync(new URL("../pages/processor/components/external-reconcile-task-panel/external-reconcile-task-panel.vue", import.meta.url), "utf8");
const chainUtility = readFileSync(new URL("../utils/reconcileDocumentChain.js", import.meta.url), "utf8");
const disputeUtility = readFileSync(new URL("../utils/reconcileDispute.js", import.meta.url), "utf8");

test("processor mobile loads the same external reconciliation tasks as web", () => {
  assert.match(page, /getRoleQueueSummary\(\{ itemLimit: 200 \}\)/);
  assert.match(api, /role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}[\s\S]*?itemLimit/);
  assert.match(page, /reconcile_statement_external_confirm[\s\S]*?reconcile_external_confirm/);
  assert.match(page, /processorReconcileTasks\.value\.length/);
  assert.match(page, /<external-reconcile-task-panel[\s\S]*?:tasks="processorReconcileTasks"/);
  assert.match(panel, /<text>对账待处理<\/text>[\s\S]*?tasks\.length[\s\S]*?项对账任务/);
  assert.match(api, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(statementId\)\}\$\{buildQuery\(\{[\s\S]*?roleKey:\s*ROLE_CONTEXT\.key/);
});

test("processor reconciliation uses the formal web preview and external action contract", () => {
  assert.match(api, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(statementId\)\}/);
  assert.match(api, /\/continuation\$\{buildQuery\(\{[\s\S]*?taskId/);
  assert.match(api, /\/details\/\$\{encodeURIComponent\(detailId\)\}\/document-chain/);
  assert.match(api, /\/external\/\$\{encodeURIComponent\(action\)\}/);
  assert.match(api, /const requestData = \{\s*detailIds:[\s\S]*?detailItems:[\s\S]*?\}/);
  assert.match(api, /requestData\.scope = input\.scope/);
  assert.match(api, /requestData\.attachmentRefs = input\.attachmentRefs/);
  assert.match(api, /requestData\.businessRevision = Number\(input\.businessRevision\)/);
  assert.match(api, /requestData\.idempotencyKey = String\(input\.idempotencyKey\)\.trim\(\)/);
  assert.doesNotMatch(api, /requestData\.attachments =/);
  assert.match(panel, /对账单位[\s\S]*?对账月份[\s\S]*?委外类型[\s\S]*?明细数量[\s\S]*?调整前合计[\s\S]*?价格调整[\s\S]*?结算取整[\s\S]*?最终对账金额/);
  assert.match(panel, /零件 \{\{ partLabel\(detail\) \}\}[\s\S]*?processLabel\(detail\)[\s\S]*?查看单据链/);
  assert.match(panel, /预览[\s\S]*?确认对账[\s\S]*?提出异议/);
});

test("processor mobile blocks confirmation while a whole-statement dispute is still local", () => {
  assert.match(panel, /draftCount\(task\) > 0 \|\| hasUnsubmittedWholeDispute\(task\)/);
  assert.match(panel, /function hasUnsubmittedWholeDispute\(task = \{\}\)[\s\S]*?wholeAmount\.value[\s\S]*?wholeReason\.value/);
});

test("processor document chain and line dispute follow the web behavior", () => {
  assert.match(panel, /buildReconcileDocumentChain\([\s\S]*?reconcileDocumentChainExceptions/);
  assert.match(chainUtility, /label: '委外任务'[\s\S]*?value: text\(row\.outsourceOrderNo, row\.outsource_order_no\)/);
  assert.match(chainUtility, /label: '供应商发货'[\s\S]*?value: text\(row\.deliveryNo, row\.delivery_no\)/);
  assert.match(chainUtility, /label: '仓库入库'[\s\S]*?value: text\(row\.inboundNo, row\.inbound_no\)/);
  assert.match(chainUtility, /label: '品质检验'[\s\S]*?value: text\(row\.inspectionNo, row\.inspection_no\)/);
  assert.doesNotMatch(chainUtility, /rawNodes\.map/);
  assert.match(panel, /此明细金额异议[\s\S]*?异议后的最终含税金额[\s\S]*?附件上传[\s\S]*?暂存本条异议/);
  assert.match(panel, /reconcileExternalDisputePayload\([\s\S]*?lineDrafts\.value/);
  assert.match(disputeUtility, /detailItems\.length && requestedFinalAmount !== null[\s\S]*?不能同时提交/);
  assert.match(disputeUtility, /requestedFinalAmount: finalAmount/);
  assert.match(disputeUtility, /attachmentRefs: reconcileDisputeAttachmentRefs/);
  assert.match(api, /async uploadReconcileAttachment[\s\S]*?url: '\/common\/upload'/);
});

test("processor reconciliation makes accepted price adjustments explicit", () => {
  assert.match(panel, /调整前合计[\s\S]*?价格调整[\s\S]*?结算取整[\s\S]*?最终对账金额/);
  assert.match(panel, /statementSettlementAmount[\s\S]*?invoiceAmount/);
  assert.match(panel, /statementRoundingChange[\s\S]*?Number\(invoice\) - \(amount - adjustment\)/);
  assert.match(panel, /originalAmount[\s\S]*?finalAmount[\s\S]*?changeAmount/);
  assert.match(panel, /价格已调整[\s\S]*?本明细按[\s\S]*?对账/);
  assert.match(panel, /detail-row--adjusted[\s\S]*?border:2rpx solid #ef4444/);
  assert.match(panel, /实际对账金额[\s\S]*?当前按调整后金额对账/);
});

test("processor keeps disputed reconciliation tasks visible as read-only progress", () => {
  const loader = page.match(/async function loadProcessorReconcileTasks\(\)[\s\S]*?\n}/)?.[0] || "";
  assert.match(loader, /reconcile_external_progress/);
  assert.doesNotMatch(loader, /internal_confirmed/);
  assert.match(panel, /function isProgressTask[\s\S]*?reconcile_external_progress/);
  assert.match(panel, /v-if="!isProgressTask\(task\)"[\s\S]*?confirmTask\(task\)[\s\S]*?openWholeDispute\(task\)/);
  assert.match(panel, /activeTaskProgress[\s\S]*?latestDispute[\s\S]*?sortedApprovalSteps/);
  assert.match(panel, /disputes\.value = list\(payload\.disputes\)/);
  assert.match(panel, /approvalSteps\.value = list\(payload\.approvalSteps \|\| payload\.approval_steps\)/);
  assert.match(panel, /if \(isProgressTask\(task\)\)[\s\S]*?return/);
  assert.match(panel, /v-if="!activeTaskReadOnly" class="line-dispute"/);
});

test("processor mobile keeps the same archived reconciliation entry as web", () => {
  assert.match(api, /async listArchivedReconcileStatements\(\)[\s\S]*?\/api\/reconcile\/statements[\s\S]*?archiveStatus:\s*'archived'[\s\S]*?pageSize:\s*200/);
  assert.doesNotMatch(api, /\/api\/procurement\/traces/);
  assert.match(panel, /<text>已归档对账<\/text>[\s\S]*?archiveMonthOptions[\s\S]*?openArchivedPreview/);
  assert.match(panel, /function normalizeArchivedReconcileRecords[\s\S]*?source\.rows[\s\S]*?\.map\(\(statement\)/);
  assert.match(panel, /viewCode:\s*'reconcile_archive'[\s\S]*?archiveStatus:\s*'archived'/);
  assert.match(panel, /activeTaskArchived/);
  assert.match(panel, /activeTaskReadOnly/);
  assert.match(panel, /审批流程节点/);
});

test("processor shows exact before and after amounts for whole and line disputes at every stage", () => {
  assert.match(panel, /整单期望最终金额（选填）[\s\S]*?当前对账金额[\s\S]*?期望最终金额[\s\S]*?提交值就是异议后的最终金额/);
  assert.match(panel, /disputeComparison\.hasDispute[\s\S]*?异议前对账金额[\s\S]*?异议后对账金额[\s\S]*?当前生效金额/);
  assert.match(panel, /lineDisputeFor\(detail\)[\s\S]*?调整前[\s\S]*?异议后[\s\S]*?当前生效/);
  assert.match(panel, /detail-row--disputed[\s\S]*?border:2rpx solid #ef4444/);
  assert.match(panel, /draftCount\(task\)[\s\S]*?submitDispute\(task\)[\s\S]*?提交异议/);
  assert.doesNotMatch(panel, /submitActiveDispute|confirmActiveTask/);
  assert.match(panel, /function lineDisputeOriginalAmount[\s\S]*?if \(draft\) return detailSettlementAmount\(detail\)/);
  assert.doesNotMatch(panel, /verifySubmittedAction|服务器尚未保存异议/, 'web treats a successful external action response as success and refreshes asynchronously');
  assert.match(panel, /submitReconcileExternalAction\([\s\S]*?closeWholeDispute\(\)[\s\S]*?emit\('refresh'\)/);
  assert.match(panel, /getReconcileContinuation\([\s\S]*?businessRevision[\s\S]*?submitReconcileExternalAction/);
  assert.match(panel, /createReconcileDisputeIdempotencyKey\('processor-reconcile-dispute'\)/);
  assert.match(api, /data\.code !== undefined && Number\(data\.code\) !== 200/);
});
