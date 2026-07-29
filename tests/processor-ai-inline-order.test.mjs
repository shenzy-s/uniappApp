import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/processor/aiConversation/index.vue", import.meta.url), "utf8");
const dialogSource = readFileSync(new URL("../components/processor-order-dialog/processor-order-dialog.vue", import.meta.url), "utf8");

test("processor order-accept todo opens an inline dialog instead of the ERP order page", () => {
  assert.match(pageSource, /<processor-order-dialog[\s\S]*v-if="orderDialogVisible"[\s\S]*:todo="activeOrderTodo"/);
  assert.match(
    pageSource,
    /if \(todo\.todoType === 'order_accept'\) \{\s*activeOrderTodo\.value = todo\s*orderDialogVisible\.value = true\s*return\s*\}/,
  );
  assert.doesNotMatch(
    pageSource,
    /order_accept:\s*['"]\/pages\/processor\/order\/index/,
    "order-accept todos must not keep the ERP page-navigation route",
  );
});

test("inline order dialog resolves the target order from todo payload and supports both decisions", () => {
  assert.match(dialogSource, /payload\.orderId \|\| payload\.order_id/);
  assert.match(dialogSource, /processorApi\.listOrders\(\)/);
  assert.match(dialogSource, /processorApi\.acceptOrder\(currentOrder\.value\.id\)/);
  assert.match(dialogSource, /processorApi\.rejectOrder\(currentOrder\.value\.id,/);
  assert.match(dialogSource, /确认接单/);
  assert.match(dialogSource, /确认拒绝/);
  assert.match(dialogSource, /v-if="confirmingAccept" class="confirm-layer"/);
  assert.doesNotMatch(dialogSource, /uni\.showModal/);
});

test("inline order dialog shows the ERP order details before processing", () => {
  for (const label of ["金额", "交期", "模具号", "委外类型", "制单日期", "明细数量", "加工明细"]) {
    assert.match(dialogSource, new RegExp(label));
  }
  assert.match(dialogSource, /onMounted\(\(\) => initialize\(props\.todo\)\)/);
  assert.match(dialogSource, /class="order-dialog-layer"/);
  assert.doesNotMatch(dialogSource, /popup\.value\?\.open|props\.openRequest/);
  assert.doesNotMatch(dialogSource, /<scroll-view/);
  assert.match(dialogSource, /\.sheet-scroll \{[^}]*overflow-y:auto/);
});
