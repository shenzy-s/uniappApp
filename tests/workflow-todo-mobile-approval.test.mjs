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

test("attached delivery approval selects and submits the final expected date", () => {
  assert.match(pageSource, /nodeCode\.toUpperCase\(\)[\s\S]*?ATTACHED_ORDER_DELIVERY_APPROVAL/, "the delivery field should be scoped to the attached delivery node");
  assert.match(pageSource, /v-if="isAttachedDeliveryApproval"[\s\S]*?最终要求到货日期[\s\S]*?<picker mode="date"/, "the approval form should render a date picker for this node");
  assert.match(pageSource, /approveForm\.expectedDate = localTodayText\(\)/, "the date picker should default to the local current date whenever the detail opens");
  assert.match(pageSource, /action === 'approve'[\s\S]*?isAttachedDeliveryApproval\.value[\s\S]*?!approveForm\.expectedDate/, "approval should reject an empty required date before calling the API");
  assert.match(pageSource, /payload\.expectedDate = approveForm\.expectedDate/, "approval should send expectedDate to the workflow API");
});

test("attached costing todo opens the ERP-parity mobile costing sheet", () => {
  assert.match(pageSource, /AttachedOrderCostingPopup/, "workflow todo should mount the costing sheet");
  assert.match(pageSource, /businessType, row\.business_type\)\.toLowerCase\(\) === 'purchase_attached_order_costing'/, "costing todos should be identified by their business type");
  assert.match(pageSource, /attachedOrderCostingPopup\.value\?\.open\(todoId \|\| taskId,[\s\S]*?taskId,[\s\S]*?readOnly: mode !== 'approve'/, "view and process actions should open the sheet with the correct access mode");
  assert.match(pageSource, /function handleAttachedOrderCostingUpdated\(\)[\s\S]*?reload\(\)/, "completed costing tasks should refresh the todo list");
});

test("outsource workflow todos open the mobile outsource order page directly", () => {
  assert.match(
    pageSource,
    /function isOutsourceOrderTodo\(row = \{\}\)[\s\S]*?outsource_order_approval/,
    "outsource order business types should be recognized before opening workflow detail"
  );
  assert.match(
    pageSource,
    /function openOutsourceOrder\(row = \{\}\)[\s\S]*?businessId[\s\S]*?orderId=/,
    "outsource todos should carry the workflow business ID as the target order ID"
  );
  assert.match(
    pageSource,
    /async function openDetail\(row, mode = 'view'\)[\s\S]*?if \(isOutsourceOrderTodo\(item\)\) \{[\s\S]*?openOutsourceOrder\(item\)[\s\S]*?return/,
    "both view and process actions should bypass the workflow detail popup"
  );
});
