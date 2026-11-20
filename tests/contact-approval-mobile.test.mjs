import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const read = (path) => readFileSync(`${root}${path}`, "utf8");

const page = read("pages/exception/contact-approval/index.vue");
const api = read("api/common/contactApproval.js");
const workbench = read("components/dashboard-workbench/dashboard-workbench.vue");
const pagesJson = JSON.parse(read("pages.json"));
const backend = read("../Moldpolit/backend/domain_packs/mold/erp/change/mobile_contact_sheet.py");

test("审批页复用 Web 的两步决策：intent → human-actions confirm", () => {
  assert.match(page, /contactApprovalApi\.decisionIntent\(payload\)/);
  assert.match(page, /contactApprovalApi\.confirm\(intent\.id, intent\.challenge\)/);
  assert.match(api, /\/contact\/approvals\/decision-intent/);
  assert.match(api, /\/contact\/approvals\/human-actions\/\$\{encodeURIComponent\(intentId\)\}\/confirm/);
});

test("决策负载与 DecisionInput 字段一致", () => {
  for (const key of ["instance_id", "seat_id", "seat_version", "version", "snapshot_hash", "comment"]) {
    assert.match(page, new RegExp(`${key}:`), `缺少 ${key}`);
  }
  assert.match(page, /\bdecision,|\bdecision:/, "缺少 decision");
  assert.match(page, /contact_sheet_signoff: \{/);
  for (const key of ["checked", "signature", "requires_project_replan", "selected_departments", "unit_signatures"]) {
    assert.match(page, new RegExp(`${key}:`), `签名负载缺少 ${key}`);
  }
});

test("签名通过前必须选择重排并填写签名", () => {
  assert.match(page, /请选择重排或不重排/);
  assert.match(page, /请填写品质签名/);
  assert.match(page, /请填写驳回原因，将随通知发送给签名人/);
});

test("后端审批端点直接复用 business 与共享待办队列", () => {
  assert.match(backend, /pending_for as pending_approvals/);
  assert.match(backend, /_business\(\)\.approval_detail/);
  assert.match(backend, /create_intent\(/);
  assert.match(backend, /confirm_intent\(/);
  assert.doesNotMatch(backend, /class DecisionInput|class ApprovalSeat/, "不得重定义审批模型");
});

test("入口与页面注册齐全", () => {
  assert.match(workbench, /key: 'contactApproval'/);
  assert.match(workbench, /\/pages\/exception\/contact-approval\/index/);
  const pack = pagesJson.subPackages.find((item) => item.root === "pages/exception");
  assert.ok(pack.pages.some((item) => item.path === "contact-approval/index"));
});
