import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const page = readFileSync(
  new URL("../pages/purchase/managerAiConversation/index.vue", import.meta.url),
  "utf8",
);

test("generated reconciliation refreshes data and stays on the todo page", () => {
  const generateFlow = page.slice(
    page.indexOf("async function generateReconcileSelection()"),
    page.indexOf("async function refreshTodoPage()"),
  );

  assert.match(
    generateFlow,
    /await loadLocalSessions\(\)[\s\S]*?currentMode\.value = PAGE_MODE\.TODO/,
  );
  assert.doesNotMatch(generateFlow, /currentMode\.value = PAGE_MODE\.CHAT/);
  assert.doesNotMatch(generateFlow, /applySession\(sessionResult\)/);
  assert.doesNotMatch(
    generateFlow,
    /getSession\(firstGeneratedSessionId\)/,
    "mobile must not re-read or open the generated session after launch",
  );
});

test("missing purchase-manager history sessions are removed without leaving stale chat state", () => {
  const historyFlow = page.slice(
    page.indexOf("async function openHistorySession(session)"),
    page.indexOf("async function deleteHistorySession(session)"),
  );

  assert.match(historyFlow, /if \(result\.code === 404\)/);
  assert.match(
    historyFlow,
    /localSessions\.value = localSessions\.value\.filter\(\(item\) => item\.id !== session\.id\)/,
  );
  assert.match(historyFlow, /startNewChat\(\)/);
  assert.match(historyFlow, /该历史会话已失效，已从列表移除/);
  assert.ok(
    historyFlow.indexOf("currentMode.value = PAGE_MODE.CHAT")
      > historyFlow.indexOf("if (result.code !== API_CODE_SUCCESS)"),
    "mobile should switch to chat only after the session was loaded successfully",
  );
});
