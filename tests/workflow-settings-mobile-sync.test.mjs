import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const homeSource = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("mobile drawer syncs the web workflow settings navigation", () => {
  assert.match(homeSource, /title:\s*'工作流设置'/, "drawer should expose the workflow settings group");
  assert.match(homeSource, /name:\s*'运维调度'[\s\S]*?disabled:\s*true[\s\S]*?badgeText:\s*'建设中'/, "ops scheduling should be shown as building");
  assert.match(homeSource, /name:\s*'归档任务'[\s\S]*?disabled:\s*true[\s\S]*?badgeText:\s*'建设中'/, "archive task should be shown as building");
  assert.match(homeSource, /name:\s*'我的待办'[\s\S]*?path:\s*'\/pages\/workflow\/todo\/index'/, "my todo should open the workflow todo page");
  assert.match(homeSource, /name:\s*'审批消息'[\s\S]*?path:\s*'\/pages\/message\/index'/, "approval messages should open the message center page");
  assert.match(homeSource, /function ensureWorkflowSettingsGroup/, "workflow settings should remain a fixed mobile navigation group");
  assert.match(homeSource, /key !== 'message' && key !== 'workflow' && key !== 'workflowSettings'/, "legacy workflow/message groups should be replaced by the synced group");
});
