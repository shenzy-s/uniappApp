import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(
  new URL("../pages/processor/product-ship/index.vue", import.meta.url),
  "utf8",
);
const backendSource = readFileSync(
  new URL(
    "../../management-system/ruoyi-fastapi-backend/module_entrust/service/order_fulfillment_service.py",
    import.meta.url,
  ),
  "utf8",
);

test("product shipment uses the current shipment context instead of loading each legacy order part list", () => {
  assert.match(
    pageSource,
    /\['producing', 'shipping'\]\.includes\(order\.stage\)/,
  );
  assert.match(pageSource, /processorApi\.getProductShipmentContext\(\)/);
  assert.match(pageSource, /const contextParts = rowsOf\(context\.rows\)\.map\(normalizeContextPart\)\.filter\(Boolean\)/);
  assert.match(pageSource, /const partsByOrder = new Map\(\)/);
  assert.doesNotMatch(pageSource, /processorApi\.listOrders\(\)/);
  assert.doesNotMatch(pageSource, /processorApi\.getOrderParts\(orderId\)/);
});

test("product shipment uses the server-calculated remaining quantity and submits selected orders as one batch", () => {
  assert.match(pageSource, /const shippableParts = computed/);
  assert.match(
    pageSource,
    /const lines = shippableParts\.value\.map\(\(part\) => \(\{ part, qty: remainQty\(part\) \}\)\)/,
  );
  assert.match(
    pageSource,
    /const contextRemainingQty = Number\(part\.remaining_qty \?\? part\.remainingQty\)/,
  );
  assert.match(
    pageSource,
    /Number\(part\.order_qty \|\| part\.orderQty \|\| 0\) - Number\(part\.product_shipped_qty \|\| part\.productShippedQty \|\| 0\)/,
  );
  assert.match(pageSource, /processorApi\.createProductShipmentBatch\(\{/);
  assert.doesNotMatch(pageSource, /processorApi\.createProductShipment\(\{/);
  assert.doesNotMatch(pageSource, /shipQtyText|handleShipQtyInput|fillAllQty|qty-input/);
});

test("server exposes a batch shipment endpoint and rejects quantities above the remaining amount", () => {
  assert.match(
    backendSource,
    /async def create_product_shipment_batch\(/,
  );
  assert.match(backendSource, /if qty > remain:/);
  assert.match(backendSource, /发货数量超出剩余可发量/);
});
