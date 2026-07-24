import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/supplier/residentAiConversation/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/supplier/residentAiConversation.js", import.meta.url), "utf8");

test("supplier AI mobile exposes the web order status query tool", () => {
  assert.match(pageSource, /订单状态查询/, "mobile supplier chat should show the order status query tool label");
  assert.match(pageSource, /openOrderStatusQuery/, "mobile supplier chat should wire the tool click handler");
  assert.match(pageSource, /class="supplier-tool-chip input-tool-chip"/, "active chat composer should include the tool chip");
  assert.doesNotMatch(pageSource, /supplier-home-tool-row/, "tool chip should only live in the composer area");
  assert.match(pageSource, /<uni-popup ref="orderStatusQueryPopup"/, "tool should open a centered status query dialog");
  assert.match(pageSource, /留空查看当前供应商全部订单/, "dialog should match the web empty-query hint");
  assert.match(pageSource, /<picker :range="orderStatusShipmentLabels"/, "dialog should provide a shipment status selector");
  assert.match(pageSource, /采购订单状态/, "dialog should display query results in place");
});

test("supplier order status dialog applies query filters to the order center", () => {
  assert.match(
    pageSource,
    /function openOrderStatusQuery\(\)\s*\{[\s\S]*orderStatusQueryPopup\.value\?\.open\?\.\('center'\)/,
    "tool click should open the centered query dialog",
  );
  assert.match(pageSource, /statusQueryDraft\.value\s*=\s*''/, "dialog should open with an empty query by default");
  assert.match(pageSource, /statusShipmentStatus\.value\s*=\s*'all'/, "dialog should open with all shipment statuses by default");
  assert.match(pageSource, /orderQueryDraft\.value\s*=\s*trimText\(statusQueryDraft\.value\)/, "dialog submit should apply query text");
  assert.match(pageSource, /shipmentStatus\.value\s*=\s*statusShipmentStatus\.value\s*\|\|\s*'all'/, "dialog submit should apply shipment filter");
  assert.match(pageSource, /statusQuerySearched\.value\s*=\s*true/, "dialog submit should reveal query results");
  assert.match(pageSource, /querySupplierOrderStatus\(\{/, "dialog submit should use the web-compatible status query API");
  assert.match(pageSource, /statusQueryRows\.value\s*=\s*procurementStatusRows\(res\.data\s*\|\|\s*\{\}\)/, "dialog submit should render Agent query rows");
  assert.doesNotMatch(pageSource, /closeOrderStatusQuery\(\)\s*\n\s*openOrderCenter\(\)/, "dialog submit should not navigate away from chat");
});

test("supplier mobile todo falls back to ERP orders when agent queue is forbidden", () => {
  assert.match(pageSource, /async function loadSupplierTodoFallback\(\)/, "supplier todo should have an ERP fallback loader");
  assert.match(pageSource, /listSupplierOrders\(\{\s*pageNum:\s*1,\s*pageSize:\s*200\s*\}\)/, "fallback should load ERP supplier orders");
  assert.match(pageSource, /rows\.filter\(supplierOrderNeedsTodo\)\.map\(supplierErpOrderToTask\)/, "fallback should turn ERP orders into todo cards");
  assert.match(pageSource, /roleQueueRemoteUnavailable\.value\s*=\s*true/, "403 should mark the agent queue unavailable");
  assert.match(pageSource, /await loadSupplierTodoFallback\(\)/, "403 or unavailable queue should still populate todo data");
});

test("supplier order status dialog queries all ERP orders, including todo orders", () => {
  assert.match(
    pageSource,
    /const orderStatusResultRows = computed\(\(\) => \{[\s\S]*statusQueryRows\.value/,
    "status dialog should render Agent status query rows directly",
  );
  assert.match(apiSource, /async querySupplierOrderStatus\(input = \{\}\)/, "supplier API should expose the status query");
  assert.match(apiSource, /http\.post\('\/api\/ai\/procurement\/query'/, "supplier status query should use the same ERP AI endpoint as web");
  assert.match(apiSource, /keyword:\s*query/, "supplier status query should allow empty current-supplier queries");
  assert.match(pageSource, /if \(isSupplierTodoOrder\(row\)\) return false/, "order center may still hide todo orders");
});
