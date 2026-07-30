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

test("product shipment only lists eligible orders that still have quantity to ship", () => {
  assert.match(
    pageSource,
    /\['producing', 'shipping'\]\.includes\(order\.stage\)/,
  );
  assert.doesNotMatch(pageSource, /\['accepted', 'material_receiving', 'producing', 'shipping'\]/);
  assert.match(pageSource, /candidates\.map\(async \(order\) => \(\{ order, parts: await fetchOrderParts\(order\.id\) \}\)\)/);
  assert.match(pageSource, /\.filter\(\(\{ parts \}\) => parts\.some\(\(part\) => remainQty\(part\) > 0\)\)/);
});

test("product shipment always sends every selected part's remaining quantity", () => {
  assert.match(pageSource, /const shippableParts = computed/);
  assert.match(
    pageSource,
    /const lines = shippableParts\.value\.map\(\(part\) => \(\{ part, qty: remainQty\(part\) \}\)\)/,
  );
  assert.match(
    pageSource,
    /Number\(part\.order_qty \|\| part\.orderQty \|\| 0\) - Number\(part\.product_shipped_qty \|\| part\.productShippedQty \|\| 0\)/,
  );
  assert.doesNotMatch(pageSource, /shipQtyText|handleShipQtyInput|fillAllQty|qty-input/);
});

test("server serializes quantity checks and rejects totals above the order quantity", () => {
  assert.match(
    backendSource,
    /if order\.stage not in \('producing', 'shipping'\):/,
  );
  assert.match(
    backendSource,
    /EntrustOrderPart\.order_id == order\.id,\s*\)\.with_for_update\(\)/,
  );
  assert.match(backendSource, /if qty > remain:/);
  assert.match(backendSource, /发货数量超出剩余可发量/);
});
