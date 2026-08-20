import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/managerAiConversation/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/design/managerAiConversation.js", import.meta.url), "utf8");
const subpackageApiSource = readFileSync(new URL("../pages/design/api/design/managerAiConversation.js", import.meta.url), "utf8");

test("design manager mobile todo syncs the web drawing anomaly panel", () => {
  assert.match(pageSource, /图纸型号异常待办/, "mobile todo should render the web drawing anomaly panel");
  assert.match(pageSource, /agentNotificationApi\.listUnread\(\{\s*roleResident:\s*'design_manager'/, "drawing anomalies should load design manager notifications");
  assert.match(pageSource, /agentNotificationApi\.listUnread\(\{\s*roleResident:\s*'design_user'/, "drawing anomalies should also load legacy design user notifications");
  assert.match(pageSource, /role_notifications/, "drawing anomalies should merge resident-session role notifications used by web");
  assert.match(pageSource, /if \(item\.__notificationSource === 'erp' && byOrder\.has\(key\)\) return/, "role-session notifications should win web-compatible order deduplication");
  assert.match(pageSource, /ensureResidentSession\(\{\s*force:\s*true\s*\}\)/, "drawing anomalies should refresh resident-session state after app show");
  assert.match(pageSource, /residentSessionState/, "drawing anomalies should not depend on approval sessionState");
  assert.match(pageSource, /processor_drawing_anomaly_reported/, "drawing anomaly panel should filter the web notification topic");
  assert.match(pageSource, /请核对图纸后回复加工方/, "panel subtitle should match the design manager workflow");
  assert.match(pageSource, /v-if="drawingAnomalyCanOpen\(item\)"[^>]*@click="openDrawingAnomalyTodo\(item\)"/, "ERP notifications with actions should expose the web view action");
  assert.match(pageSource, /<text v-else class="drawing-anomaly-status">待核对<\/text>/, "role notifications without actions should remain read-only");
  assert.match(pageSource, /if \(item\.__notificationSource !== 'erp'\) return null/, "role-session notifications should not become actionable");
  assert.match(pageSource, /return agentNotificationActions\(item\)\[0\] \|\| null/, "the first ERP action should drive the todo just like web");
});

test("design manager new sessions only send fields accepted by the sessions endpoint", () => {
  for (const source of [apiSource, subpackageApiSource]) {
    const start = source.indexOf("async createChatSession");
    const end = source.indexOf("async getResidentSession", start);
    const createSessionSource = source.slice(start, end);
    assert.match(createSessionSource, /roleContextKey: role\.key/);
    assert.match(createSessionSource, /roleContextLabel: role\.label/);
    assert.match(createSessionSource, /roleContextTitle: role\.title/);
    assert.doesNotMatch(createSessionSource, /activeRoleKey/);
  }
});

test("design manager mobile approval tool uses the backend route mounted in agent-api", () => {
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/bootstrap/, "approval inbox should use the mounted design manager approval bootstrap route");
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/detail/, "approval detail should use the mounted design manager approval detail route");
  assert.match(apiSource, /\/api\/sessions\/.*\/procurement\/approval\/action/, "approval action should use the mounted design manager approval action route");
  assert.doesNotMatch(apiSource, /\/api\/erp-approvals/, "design manager mobile should not call the unavailable erp-approvals route");
  assert.match(pageSource, /approvalVersionFromSource/, "approval submission should preserve ERP task version");
  assert.match(pageSource, /approvalIdempotencyKeyFromSource/, "approval submission should preserve ERP idempotency key");
});
