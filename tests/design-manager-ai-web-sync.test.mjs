import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/managerAiConversation/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/design/managerAiConversation.js", import.meta.url), "utf8");

test("design manager mobile todo syncs the web drawing anomaly panel", () => {
  assert.match(pageSource, /图纸型号异常待办/, "mobile todo should render the web drawing anomaly panel");
  assert.match(pageSource, /agentNotificationApi\.listUnread\(\{\s*roleResident:\s*'design_manager'/, "drawing anomalies should load design manager notifications");
  assert.match(pageSource, /agentNotificationApi\.listUnread\(\{\s*roleResident:\s*'design_user'/, "drawing anomalies should also load legacy design user notifications");
  assert.match(pageSource, /role_notifications/, "drawing anomalies should merge resident-session role notifications used by web");
  assert.match(pageSource, /ensureResidentSession\(\{\s*force:\s*true\s*\}\)/, "drawing anomalies should refresh resident-session state after app show");
  assert.match(pageSource, /residentSessionState/, "drawing anomalies should not depend on approval sessionState");
  assert.match(pageSource, /processor_drawing_anomaly_reported/, "drawing anomaly panel should filter the web notification topic");
  assert.match(pageSource, /请核对图纸后回复加工方/, "panel subtitle should match the design manager workflow");
});

test("design manager mobile approval tool uses the backend route mounted in agent-api", () => {
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/bootstrap/, "approval inbox should use the mounted design manager approval bootstrap route");
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/detail/, "approval detail should use the mounted design manager approval detail route");
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/action/, "approval action should use the mounted design manager approval action route");
  assert.doesNotMatch(apiSource, /\/api\/erp-approvals/, "design manager mobile should not call the unavailable erp-approvals route");
  assert.match(pageSource, /approvalVersionFromSource/, "approval submission should preserve ERP task version");
  assert.match(pageSource, /approvalIdempotencyKeyFromSource/, "approval submission should preserve ERP idempotency key");
});

test("mold manager mobile approval inbox reads the same profile state as web", () => {
  assert.match(apiSource, /profile === 'mold_manager_approval'.*?'mold_manager_approval'/s, "mold manager approval responses should keep the web state key");
  assert.match(pageSource, /managerRoleKey\.value === 'mold_manager' \? 'mold_manager_approval' : 'design_order_transfer'/, "the approval tool should select state by the active manager role");
  assert.match(pageSource, /nonEmptyRecord\(state\[activeApprovalStateKey\(\)\]\)/, "an empty design-manager state must not hide the current mold-manager inbox");
  assert.match(pageSource, /managerRoleKey\.value === 'mold_manager'\s*\? roleQueueItems\.value\s*:\s*roleQueueItems\.value\.filter/, "mold manager role-queue tasks should remain visible when the same request is also in the approval inbox");
  assert.match(apiSource, /role-queue\/.*itemLimit:\s*100,\s*forceRefresh:\s*true/s, "mold manager current tasks should bypass stale role-queue cache");
  assert.match(pageSource, /currentMode\.value === 'todo'[\s\S]*?loadTodoPage\(\)/, "returning to the todo page should refresh the current task queue");
});

test("mobile approval only advances after the Agent confirms submission", () => {
  assert.match(pageSource, /decision\.endsWith\('\.submitted'\) \|\| status\.includes\('submitted'\)/, "HTTP 200 alone must not be treated as approval success");
  assert.match(pageSource, /if \(!actionResult\.submitted\)[\s\S]*?throw new Error\(actionResult\.message/, "business failures should keep the detail open and show the Agent reason");
  assert.match(pageSource, /toast\.showSuccessToast\(action === 'reject' \? '已驳回，待办已刷新' : '已通过，待办已刷新'\)/, "successful actions should give visible feedback");
  assert.match(pageSource, /approvalPopup\.value\?\.close\(\)[\s\S]*?loadApprovalInbox\(\)[\s\S]*?loadRoleQueue\(\)/, "successful actions should close the detail and refresh both task sources");
});

test("mold manager mobile action submits the same delivery-date contract as web", () => {
  assert.match(pageSource, /firstText\(item\.name, item\.prop\) === 'expectedDate' && item\.type === 'date'/, "mobile should discover the delivery-date field from the Agent interaction schema");
  assert.match(pageSource, /approvalExpectedDateField\.value\?\.required === true/, "only workflow nodes marked by the backend should require a delivery date");
  assert.match(pageSource, /请选择最终要求到货日期后再通过审批/, "approve should explain the missing required delivery date");
  assert.match(pageSource, /action === 'approve' && approvalExpectedDateRequired\.value \? \{ expectedDate: approvalExpectedDate\.value \}/, "the selected delivery date should be sent with approval");
});

test("mold manager mobile action preserves the web interaction routing values", () => {
  assert.doesNotMatch(pageSource, /businessType:\s*firstText\([^\n]*'design_order'/, "approval actions must not be forced into the design-order direct route");
  assert.match(pageSource, /const businessType = firstText\(\s*values\.businessType,\s*values\.business_type,/s, "the detail interaction business type should take precedence");
  assert.match(pageSource, /const taskId = firstText\(\s*valuesMatch \? firstText\(values\.taskId, values\.task_id\)/s, "the reviewed interaction task should take precedence");
  assert.match(pageSource, /comment: approvalComment\.value \|\| \(action === 'reject' \? `\$\{managerLabel\.value\}驳回` : '同意'\)/, "mold-manager submission should not send a design-manager comment");
});
