import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const todoPage = readFileSync(new URL("../pages/workflow/todo/index.vue", import.meta.url), "utf8");
const orderPage = readFileSync(new URL("../pages/entrust/myOrder/index.vue", import.meta.url), "utf8");

test("outsource todo navigation prefers order ID over batch business number", () => {
  assert.match(todoPage, /const orderId = firstText\(row\.businessId, row\.business_id, row\.orderId, row\.order_id\)/);
  assert.match(todoPage, /const query = orderId && \/\^\\d\+\$\/\.test\(orderId\)[\s\S]*?\? `\?orderId=\$\{encodeURIComponent\(orderId\)\}`[\s\S]*?: \(orderNo \? `\?orderNo=/);
});

test("mobile outsource order list queries by order ID when a todo route provides one", () => {
  assert.match(orderPage, /const queryForm = reactive\(\{[^}]*orderId: ''/);
  assert.match(orderPage, /if \(hasText\(queryForm\.orderId\)\) \{\s*query\.orderId = queryForm\.orderId\s*\} else if \(hasText\(queryForm\.orderNo\)\)/);
  assert.match(orderPage, /if \(options\.orderId \|\| options\.order_id\) \{ queryForm\.orderId = String\(options\.orderId \|\| options\.order_id\) \}/);
});
