import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(
  new URL("../pages/processor/aiConversation/index.vue", import.meta.url),
  "utf8",
);
const bellSource = readFileSync(
  new URL("../components/agent-notification-bell/agent-notification-bell.vue", import.meta.url),
  "utf8",
);
const apiSource = readFileSync(
  new URL("../api/processor/aiConversation.js", import.meta.url),
  "utf8",
);

test("processor mobile bell merges resident role notifications with ERP notifications", () => {
  assert.match(
    pageSource,
    /:role-notifications="processorRoleNotifications"/,
    "processor page should pass resident role notifications to the shared bell",
  );
  assert.match(
    bellSource,
    /\.\.\.erpNotifications\.value[\s\S]*\.\.\.normalizedRoleNotifications\.value/,
    "shared bell should merge ERP and role notification sources",
  );
  assert.match(
    pageSource,
    /state\.role_notifications \|\| state\.roleNotifications/,
    "processor role notifications should come from the resident session state",
  );
  assert.match(
    pageSource,
    /processor_inquiry_tax_prompt/,
    "processor tax prompts should be included in the mobile bell",
  );
});

test("processor mobile bell persists role notification read and clear actions", () => {
  assert.match(
    apiSource,
    /\/api\/role-notifications\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\/\$\{action\}/,
    "processor API should use the AI role-notification endpoint",
  );
  assert.match(
    pageSource,
    /processorAiConversationApi\.markRoleNotificationRead\(id, residentSessionId\.value\)/,
    "single role notifications should be marked read in the resident session",
  );
  assert.match(
    pageSource,
    /processorAiConversationApi\.clearRoleNotifications\(residentSessionId\.value\)/,
    "clearing the bell should dismiss resident role notifications",
  );
  assert.match(
    pageSource,
    /role_notification_read_by_actor[\s\S]*role_notification_dismissed_by_actor/,
    "mobile state should retain actor-scoped read and dismissed notification ids",
  );
});
