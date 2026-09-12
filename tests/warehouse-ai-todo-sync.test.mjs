import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const apiSource = readFileSync(new URL("../api/warehouse/aiConversation.js", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/warehouse/aiConversation/index.vue", import.meta.url), "utf8");

test("warehouse AI role queue requests the full mobile todo set", () => {
  assert.match(
    apiSource,
    /getRoleQueueSummary\(roleContext = ROLE_CONTEXT, options = \{\}\)/,
    "warehouse todo API should accept request options",
  );
  assert.match(apiSource, /buildQuery\(\{[\s\S]*?itemLimit,[\s\S]*?syncErpState:[\s\S]*?forceRefresh:/, "warehouse todo API should forward refresh options");
  assert.match(pageSource, /getRoleQueueSummary\(undefined,\s*\{\s*itemLimit:\s*200,\s*forceRefresh:\s*true,\s*syncErpState:\s*true\s*\}\)/, "warehouse todo page should request the latest ERP-backed items");
});

test("warehouse AI todo queue ignores stale concurrent refresh responses", () => {
  const loaderSource = pageSource.slice(
    pageSource.indexOf("async function loadRoleQueue()"),
    pageSource.indexOf("\nfunction reconcileResponseData"),
  );

  assert.match(pageSource, /let roleQueueRequestSeq = 0/);
  assert.match(loaderSource, /const requestSeq = \+\+roleQueueRequestSeq/);
  assert.match(loaderSource, /if \(requestSeq !== roleQueueRequestSeq\) return false/);
  assert.match(loaderSource, /if \(requestSeq === roleQueueRequestSeq\) roleQueueLoading\.value = false/);
});

test("warehouse ERP task actions refresh the queue after conflict or failure", () => {
  const actionSource = pageSource.slice(
    pageSource.indexOf("async function submitWarehouseTask(task)"),
    pageSource.indexOf("\nfunction traceEvents"),
  );

  assert.match(
    actionSource,
    /if \(!res \|\| res\.code !== API_CODE_SUCCESS\) \{[\s\S]*?await loadTodoPage\(\)[\s\S]*?return/,
    "stale ERP responses should reload the role queue before returning",
  );
  assert.match(
    actionSource,
    /catch \(error\) \{[\s\S]*?await loadTodoPage\(\)[\s\S]*?\} finally \{/,
    "unexpected ERP action failures should also reload the role queue",
  );
});

test("warehouse AI todo cards show the web task fields", () => {
  for (const label of ["工单", "明细", "数量", "来源", "入库/发货类型", "收货地址", "更新时间"]) {
    assert.match(pageSource, new RegExp(`label:\\s*'${label}'`), `warehouse todo card should display ${label}`);
  }
  assert.match(pageSource, /'加工方'\s*:\s*'供应商'/, "warehouse todo card should switch between processor and supplier labels");
  assert.match(pageSource, /payload\.processorAddress/, "warehouse todo card should display processor address");
  assert.match(pageSource, /row\.sourceLabel/, "warehouse todo detail source should be visible");
});

test("warehouse task detail defines its source label formatter", () => {
  assert.match(pageSource, /function sourceLabel\(task = \{\}, payload = \{\}\)/);
  assert.match(pageSource, /warehouseTaskActionKind\(task\) === 'processorInbound'/);
  assert.match(pageSource, /firstText\(payload\.sourceLabel, payload\.source_label, '供应商入库'\)/);
});

test("warehouse compact cards show the counterparty name and inbound type", () => {
  const compactMeta = pageSource.slice(
    pageSource.indexOf("function warehouseCompactMeta"),
    pageSource.indexOf("\nfunction warehouseTaskStatusLabel"),
  );

  assert.match(compactMeta, /warehouseTaskPartyMeta\(task\)/);
  assert.match(compactMeta, /entry\.label === '入库类型'/);
  assert.match(pageSource, /label:\s*isProcessor \? '加工商名称' : '供应商名称'/);
  assert.doesNotMatch(compactMeta, /warehouseTaskQuantityMeta/);
  assert.match(pageSource, /compact-task-meta inbound-meta/);
  assert.match(pageSource, /\.compact-task-meta\.inbound-meta \{ grid-template-columns: repeat\(2,minmax\(0,1fr\)\); \}/);
});

test("warehouse AI separates and handles reconciliation tasks like the web role queue", () => {
  assert.match(pageSource, /const warehouseReconcileTasks = computed\(\(\) => primaryActiveTasks\.value\.filter\(isWarehouseReconcileTask\)\)/);
  assert.match(pageSource, /const warehouseOperationalTasks = computed\(\(\) => primaryActiveTasks\.value\.filter\(\(item\) => !isWarehouseReconcileTask\(item\)\)\)/);
  assert.match(pageSource, /<text class="task-group-title">对账待处理<\/text>/);
  assert.match(pageSource, /\{\{ warehouseReconcileTasks\.length \}\} 项对账任务，展开后处理/);
  assert.match(pageSource, /v-for="task in warehouseReconcileTasks"/);
  assert.match(pageSource, /v-for="task in warehouseOperationalTasks"/);
  assert.doesNotMatch(pageSource, /v-for="task in roleQueueItems"/, "reconcile tasks must not be rendered as warehouse inbound cards");

  for (const label of ["预览", "复核并审批", "整单退回", "仓库仅查看入库和退货流水", "全部无异议确认"]) {
    assert.match(pageSource, new RegExp(label), `warehouse reconciliation should include ${label}`);
  }
  assert.match(pageSource, /@click="openReconcileDocumentChain\(row\)">\s*查看单据链/);
  assert.match(pageSource, /<text>业务单据链<\/text>/);
  assert.match(pageSource, /reconcileChainNodes\.length/);
  assert.match(pageSource, /getReconcileStatementDetailDocumentChain\(statementId, detailId\)/);
  assert.match(pageSource, /ensureReconcileTaskDetail\(task\)/);
  assert.match(pageSource, /saveReconcileStatementDetailReview\(statementId, detailId/);
  assert.match(pageSource, /submitReconcileWorkflowTask\(taskId, action/);
});

test("warehouse reconciliation API uses the same formal workflow endpoints as web", () => {
  assert.match(apiSource, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(String\(statementId\)\)\}/);
  assert.match(apiSource, /\/details\/\$\{encodeURIComponent\(String\(detailId\)\)\}\/review/);
  assert.match(apiSource, /\/details\/\$\{encodeURIComponent\(String\(detailId\)\)\}\/document-chain/);
  assert.match(apiSource, /reviewRole:\s*'warehouse'/);
  assert.match(apiSource, /\/api\/reconcile\/workflow\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}/);
  assert.match(apiSource, /businessRevision:\s*input\.businessRevision/);
});

test("warehouse reconciliation detail fields follow the web bizType columns", () => {
  assert.match(pageSource, /\['part_outsource', 'process_outsource', 'outsource'\]/);
  assert.match(pageSource, /<text>零件号：\{\{ reconcilePartNo\(row\) \}\}<\/text>/);
  assert.match(pageSource, /<text>零件名称：\{\{ reconcilePartName\(row\) \}\}<\/text>/);
  assert.match(pageSource, /<text v-else>物料：\{\{ reconcileMaterialName\(row\) \}\}<\/text>/);
  assert.match(pageSource, /return firstText\(row\.materialName, row\.material_name, row\.partName, row\.part_name, '-'\)/);
  assert.match(pageSource, /reconcileGroupItemSummary\(task, group\.rows\)/);
  assert.doesNotMatch(
    pageSource,
    /row\.partName \|\| row\.partNo \|\| row\.materialName/,
    "raw-material rows must not prefer a part name over the web material column",
  );
});

test("warehouse AI mobile new chat prompts mirror the web prompt set", () => {
  for (const prompt of [
    "问一下青岛韩跃 M250238-P4 这单接不接",
    "订单 PO20260716007 发货了吗？",
    "订单 PO20260716007 的物流单号是多少？",
    "我要拆单",
    "说明一下待接单和催单中的区别",
    "查一下 M250238-P4 的钢料采购状态",
    "查看 M250238-P4 的采购订单到货进度",
    "青岛韩跃当前有哪些未完成订单？",
    "查看我负责的待接单采购订单",
    "哪些钢料订单交期临近？",
    "查看仓库列表",
    "查 M250238-P4 在哪些仓库，有多少库存",
    "查看物料库 M250238-P4 的零件明细",
    "查看半成品库 M250238-P4 的库存明细",
  ]) {
    assert.match(pageSource, new RegExp(prompt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `mobile should include prompt: ${prompt}`);
  }
  assert.doesNotMatch(pageSource, /查询库存是否满足 M250238-P4/, "mobile should remove stale inventory prompt not present on web");
});
