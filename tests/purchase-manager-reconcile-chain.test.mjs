import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(
  new URL("../pages/purchase/managerAiConversation/index.vue", import.meta.url),
  "utf8",
);

test("purchase manager rebuilds the current-row document chain like web", () => {
  assert.match(page, /const authoritativeDetail = record\(payload\.detail\)/);
  assert.match(page, /reconcileChainRow\.value = \{ \.\.\.row, \.\.\.authoritativeDetail \}/);
  assert.match(page, /buildReconcileDocumentChain\(reconcileChainRow\.value, rawNodes\)/);
  assert.match(page, /label: '采购下单'[\s\S]*?row\.purchaseOrderNo/);
  assert.match(page, /label: '供应商发货'[\s\S]*?row\.deliveryNo/);
  assert.match(page, /label: '仓库入库'[\s\S]*?row\.inboundNo/);
  assert.match(page, /label: '品质检验'[\s\S]*?row\.inspectionNo/);
});

test("purchase manager shows document numbers and filters sibling exceptions", () => {
  assert.match(page, /function reconcileChainNodeNo[\s\S]*?node\.value[\s\S]*?node\.no/);
  assert.match(page, /reconcile-chain-document-no/);
  assert.match(page, /normalizedReconcilePreview\.value\.exceptions[\s\S]*?Number\(group\.ledgerId[\s\S]*?=== ledgerId/);
  const builder = page.slice(
    page.indexOf("function buildReconcileDocumentChain"),
    page.indexOf("function reconcileChainNodeTitle"),
  );
  assert.doesNotMatch(builder, /production_exception|rawNodes\.map/);
  assert.match(page, /业务单据链[\s\S]*?流转概览[\s\S]*?当前流水业务节点/);
});
