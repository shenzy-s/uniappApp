import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/workflow/todo/index.vue", import.meta.url), "utf8");

test("workflow todo approval follows the web generic approval flow", () => {
  assert.doesNotMatch(pageSource, /审批详情缺少物料/, "mobile approval should not block when detail metadata has no material/version snapshot");
  assert.doesNotMatch(pageSource, /businessType\s*===\s*['"]design_order['"][\s\S]*?!approveForm\.approvalVersion/, "design orders should not add a mobile-only approvalVersion guard");
  assert.match(pageSource, /const payload = \{[\s\S]*?taskId: approveForm\.taskId,[\s\S]*?action,[\s\S]*?comment: approveForm\.comment[\s\S]*?\}/, "approval should submit the same generic payload shape as the web page");
  assert.match(pageSource, /if \(approveForm\.approvalVersion\) payload\.approvalVersion = approveForm\.approvalVersion/, "approvalVersion should only be attached when available");
  assert.match(pageSource, /await workflowTodoApi\.approve\(payload\)/, "approval should call the workflow approval API with the composed payload");
  assert.match(pageSource, /OutsourcePricingDetail/, "outsource approval should render internal pricing before approval actions");
  assert.match(pageSource, /canSubmitApproval/, "outsource approval should remain disabled until pricing detail is available");
});
