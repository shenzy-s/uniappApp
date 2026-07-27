import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("mobile reconcile drawer exposes the finance AI conversation", () => {
  assert.match(source, /title:\s*'对账管理'[\s\S]*?name:\s*'财务人员AI对话'/, "reconcile group should include finance AI");
  assert.match(source, /path:\s*'\/pages\/finance\/aiConversation\/index'/, "finance AI drawer item should open the mobile finance AI page");
  assert.match(source, /'reconcile:statement:approve:finance'/, "finance approval permission should reveal the finance AI shortcut");
  assert.match(source, /query\.includes\('finance_user'\)[\s\S]*?return 'ai:financeUser'/, "ERP finance AI route should map to mobile finance AI");
  assert.doesNotMatch(source, /const sourceItem = source\?\.items\?\.\[0\]/, "reconcile group should not discard entries after the first item");
});
