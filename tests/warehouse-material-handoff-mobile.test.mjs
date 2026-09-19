import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const rootApiSource = readFileSync(new URL("../api/warehouse/aiConversation.js", import.meta.url), "utf8");
const packageApiSource = readFileSync(new URL("../pages/warehouse/api/warehouse/aiConversation.js", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/warehouse/aiConversation/index.vue", import.meta.url), "utf8");
const materialPageSource = readFileSync(new URL("../pages/material/aiConversation/index.vue", import.meta.url), "utf8");

test("warehouse material handoff uses the dedicated web-aligned three-section presentation", () => {
  assert.match(pageSource, /production_warehouse_material_confirmation_batch/);
  assert.match(pageSource, /const warehouseMaterialHandoffTasks = computed/);
  assert.match(pageSource, /!isWarehouseMaterialHandoffTask\(item\) && !isOutsourceMaterialSupplyTask\(item\)/);

  for (const label of ["班次备料待办", "备料需求明细", "二次确认管理", "按待办类别确认", "历史操作记录", "按日期查看处理记录"]) {
    assert.match(pageSource, new RegExp(label), `warehouse handoff should render ${label}`);
  }
});

test("warehouse material handoff reads every payload segment used by web", () => {
  for (const field of ["previews", "items", "history", "finishedInboundItems", "finishedInboundHistory"]) {
    assert.match(pageSource, new RegExp(`(?:['\"])?${field}(?:['\"])?`), `warehouse handoff should consume payload.${field}`);
  }

  for (const category of ["备料", "委外发货", "成品入库"]) {
    assert.match(pageSource, new RegExp(`label:\\s*'${category}'`), `warehouse handoff should include ${category}`);
  }
});

test("warehouse material handoff submits both confirmation types with warehouse stage", () => {
  for (const apiSource of [rootApiSource, packageApiSource]) {
    assert.match(apiSource, /url:\s*'\/api\/material-handoff\/confirm'/);
    assert.match(apiSource, /data:\s*\{\s*stage:\s*'warehouse',\s*taskIds,\s*materialSelections\s*\}/);
    assert.match(apiSource, /url:\s*'\/api\/finished-inbound\/confirm'/);
    assert.match(apiSource, /data:\s*\{\s*stage:\s*'warehouse',\s*inventoryIds\s*\}/);
  }

  assert.match(pageSource, /confirmMaterialHandoffTasks\(handoffIds\)/);
  assert.match(pageSource, /confirmFinishedInboundTasks\(finishedIds\)/);
  assert.match(pageSource, /if \(isWarehouseMaterialHandoffTask\(task\)\) return ''/, "handoff must never fall through to generic inbound confirmation");
});

test("warehouse outsource supply tasks mirror the web operation-prep title and detail fields", () => {
  assert.match(pageSource, /function outsourceShipmentProcessName\(task = \{\}\)/);
  assert.match(pageSource, /工序委外备料通知：\$\{orderNo\}\$\{processName \? `（\$\{processName\}）` : ''\}\$\{source !== '-' \? `（\$\{source\}）` : ''\}/);
  assert.match(pageSource, /function warehouseOutsourceExpandedMeta\(task = \{\}\)/);
  assert.match(pageSource, /\{ label: '工序', value: processName \}/);
  assert.match(pageSource, /shipmentMeta\.find\(\(entry\) => entry\.label === '加工方'\)/);
  assert.match(pageSource, /warehouseOutsourceGroupHint\(\)/);
  assert.match(pageSource, /isOperationPrepTask\(task\) \? '备料完成' : '确认发货并生成发货单'/);
  assert.match(pageSource, /confirmOutsourceMaterialShipment\(\{[\s\S]*?taskIds: ids[\s\S]*?logisticsCompany: isOperationPrepTask\(task\) \? null/);
});

test("warehouse mobile heat-treatment preparation collects and submits line actual weights", () => {
  assert.match(pageSource, /function requiresOutsourceActualWeight\(task = \{\}\)/);
  assert.match(pageSource, /const outsourceActualWeightInputs = ref\(\{\}\)/);
  assert.match(pageSource, /实际重量\(kg\)/);
  assert.match(pageSource, /function outsourceActualWeightInvalid\(task = \{\}\)/);
  assert.match(pageSource, /lineWeights: requiresOutsourceActualWeight\(task\) \? outsourceActualWeightRowsForSubmit\(task\) : undefined/);
  for (const apiSource of [rootApiSource, packageApiSource]) {
    assert.match(apiSource, /line_weights: input\.lineWeights \?\? input\.line_weights \?\? \[\]/);
  }
});

test("warehouse outsource supply tasks follow the web source-level collapsed groups", () => {
  assert.match(pageSource, /const warehouseOutsourceSupplyGroups = computed\(\(\) => groupWarehouseOutsourceTasks\(warehouseOutsourceSupplyTasks\.value\)\)/);
  assert.match(pageSource, /function groupWarehouseOutsourceTasks\(tasks = \[\]\)/);
  assert.match(pageSource, /sourceType === 'semi_finished_stock' \|\| explicitSourceLabel\.includes\('半成品'\) \? '半成品库发货' : '物料库发货'/);
  assert.match(pageSource, /warehouseOutsourceSourceGroupOpen\(group\.key\)/);
  assert.match(pageSource, /toggleWarehouseOutsourceSourceGroup\(group\.key\)/);
  assert.match(pageSource, /const warehouseOutsourceSourceOpen = ref\(\{\}\)/);
});

test("warehouse preparation confirmation follows the web shift project mold part hierarchy", () => {
  for (const helper of [
    "warehouseHandoffPreparationGroups",
    "warehouseHandoffPendingProjects",
    "warehouseHandoffPartMeta",
    "warehouseHandoffTreeNodeOpen",
    "toggleWarehouseHandoffRecords",
  ]) {
    assert.match(pageSource, new RegExp(helper), `warehouse preparation should define ${helper}`);
  }

  for (const label of ["已选择", "取消全选", "班次", "项目号", "模具号", "零件号", "优先级", "交期", "APS 加工时间", "物料人员"]) {
    assert.match(pageSource, new RegExp(label), `warehouse preparation should render ${label}`);
  }
});

test("warehouse preparation material details support line-level confirmation", () => {
  assert.match(pageSource, /ref="warehouseHandoffMaterialPopup" type="center" background-color="#ffffff"/);
  assert.match(pageSource, /class="warehouse-material-detail material-detail-dialog"/);
  assert.match(pageSource, /<style>\s*\.warehouse-material-detail\.material-detail-dialog/,
    "popup styles must remain available when uni-popup renders outside the page scoped-style boundary");
  assert.match(pageSource, /模具物料明细/);
  assert.match(pageSource, /以下数据来自排产 Agent 上传的核算清单/);
  assert.match(pageSource, /warehouseHandoffMaterialMoldGroups/);
  assert.match(pageSource, /warehouseHandoffMaterialMoldOpen/);
  assert.match(pageSource, /共 \{\{ group\.rows\.length \}\} 项物料/);
  for (const className of [
    "material-detail-dialog",
    "material-detail-head",
    "material-detail-body",
    "material-mold-parent",
    "material-card-toolbar",
    "material-line-card",
    "material-line-card-head",
    "material-line-fields",
    "material-line-field",
    "material-detail-footer",
  ]) {
    assert.match(pageSource, new RegExp(`class="[^"]*${className}`), `warehouse dialog should reuse material page class ${className}`);
    assert.match(materialPageSource, new RegExp(`class="[^"]*${className}`), `material page should provide reference class ${className}`);
  }
  for (const className of [
    "preparation-shift-list",
    "preparation-shift-group",
    "preparation-project-list",
    "preparation-project-group",
    "preparation-mold-list",
    "preparation-mold-group",
    "preparation-part-group",
    "preparation-part-item-list",
    "task-material-table",
  ]) {
    assert.match(pageSource, new RegExp(`class="[^"]*${className}`), `warehouse preparation should use material page class ${className}`);
  }
  assert.match(pageSource, /warehouseHandoffMaterialLineApiKey/);
  assert.match(pageSource, /warehouseHandoffMaterialLineCode/);
  for (const label of ["零件", "规格", "加工时间", "交期"]) {
    assert.match(pageSource, new RegExp(label), `material dialog should render ${label}`);
  }
  assert.match(pageSource, /warehouseHandoffMaterialLineQuantityLabel\(row\.line\)/);
  assert.match(pageSource, /materialKeys:\s*warehouseHandoffMaterialRows\.value/);
  assert.match(pageSource, /confirmMaterialHandoffTasks\(taskIds, materialSelections\)/);
  assert.match(pageSource, /warehouseHandoffSubmitting \? '确认中\.\.\.' : '确认'/);
});
