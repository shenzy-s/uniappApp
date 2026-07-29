import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(new URL("../pages/processor/aiConversation/index.vue", import.meta.url), "utf8");
const api = readFileSync(new URL("../api/processor/aiConversation.js", import.meta.url), "utf8");
const panel = readFileSync(new URL("../components/external-reconcile-task-panel/external-reconcile-task-panel.vue", import.meta.url), "utf8");

test("processor mobile loads the same external reconciliation tasks as web", () => {
  assert.match(page, /getRoleQueueSummary\(\{ itemLimit: 200 \}\)/);
  assert.match(api, /role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}[\s\S]*?itemLimit/);
  assert.match(page, /reconcile_statement_external_confirm[\s\S]*?reconcile_external_confirm/);
  assert.match(page, /processorReconcileTasks\.value\.length/);
  assert.match(page, /<external-reconcile-task-panel[\s\S]*?:tasks="processorReconcileTasks"/);
  assert.match(panel, /<text>对账待处理<\/text>[\s\S]*?\{\{ tasks\.length \}\} 项对账任务/);
});

test("processor reconciliation uses the formal web preview and external action contract", () => {
  assert.match(api, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(statementId\)\}/);
  assert.match(api, /\/details\/\$\{encodeURIComponent\(detailId\)\}\/document-chain/);
  assert.match(api, /\/external\/\$\{encodeURIComponent\(action\)\}/);
  assert.match(api, /const requestData = \{\s*detailIds:[\s\S]*?detailItems:[\s\S]*?\}/);
  assert.match(api, /typeof input\.attachments === 'string' \? input\.attachments\.trim\(\) : ''/);
  assert.match(panel, /对账单位[\s\S]*?对账月份[\s\S]*?委外类型[\s\S]*?明细数量[\s\S]*?调整前合计[\s\S]*?价格调整[\s\S]*?结算取整[\s\S]*?最终对账金额/);
  assert.match(panel, /零件 \{\{ partLabel\(detail\) \}\}[\s\S]*?processLabel\(detail\)[\s\S]*?查看单据链/);
  assert.match(panel, /预览[\s\S]*?确认对账[\s\S]*?提出异议/);
});

test("processor document chain and line dispute follow the web behavior", () => {
  assert.match(panel, /label: '委外任务'[\s\S]*?value: detail\.outsourceOrderNo/);
  assert.match(panel, /label: '供应商发货'[\s\S]*?value: detail\.deliveryNo/);
  assert.match(panel, /label: '仓库入库'[\s\S]*?value: detail\.inboundNo/);
  assert.match(panel, /label: '品质检验'[\s\S]*?value: detail\.inspectionNo/);
  assert.doesNotMatch(panel, /production_exception|rawNodes\.map/);
  assert.match(panel, /此明细金额异议[\s\S]*?异议后的最终含税金额[\s\S]*?附件上传[\s\S]*?加入本次异议/);
  assert.match(panel, /if \(amountText && cleanItems\.length\)[\s\S]*?整单调整与单条异议不能同时提交/);
  assert.match(panel, /JSON\.stringify\(rows\)[\s\S]*?serialized\.length > 2000/);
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
  assert.match(panel, /v-if="!activeTaskProgress" class="line-dispute"/);
});
