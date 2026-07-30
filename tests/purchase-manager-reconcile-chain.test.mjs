import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(
  new URL("../pages/purchase/managerAiConversation/index.vue", import.meta.url),
  "utf8",
);
const chainUtility = readFileSync(
  new URL("../utils/reconcileDocumentChain.js", import.meta.url),
  "utf8",
);

test("purchase manager rebuilds the current-row document chain like web", () => {
  assert.match(page, /const authoritativeDetail = record\(payload\.detail\)/);
  assert.match(page, /reconcileChainRow\.value = \{ \.\.\.row, \.\.\.authoritativeDetail \}/);
  assert.match(page, /buildReconcileDocumentChain\(reconcileChainRow\.value, rawNodes\)/);
  assert.match(page, /buildWebReconcileDocumentChain\([\s\S]*?reconcileDocumentChainExceptions/);
  assert.match(chainUtility, /label: '采购下单'[\s\S]*?row\.purchaseOrderNo/);
  assert.match(chainUtility, /label: '供应商发货'[\s\S]*?row\.deliveryNo/);
  assert.match(chainUtility, /label: '仓库入库'[\s\S]*?row\.inboundNo/);
  assert.match(chainUtility, /label: '品质检验'[\s\S]*?row\.inspectionNo/);
});

test("purchase manager shows document numbers and filters sibling exceptions", () => {
  assert.match(chainUtility, /function reconcileDocumentChainNodeNo[\s\S]*?source\.value[\s\S]*?source\.no/);
  assert.match(page, /reconcile-chain-document-no/);
  assert.match(chainUtility, /function reconcileDocumentChainExceptions[\s\S]*?group\.ledgerId[\s\S]*?=== ledgerId/);
  assert.doesNotMatch(chainUtility, /rawNodes\.map/);
  assert.match(page, /业务单据链[\s\S]*?流转概览[\s\S]*?当前流水业务节点/);
});
