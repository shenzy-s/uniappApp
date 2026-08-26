import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const apiSource = readFileSync(new URL("../pages/material/api/aiConversation.js", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../pages/material/aiConversation/index.vue", import.meta.url), "utf8");
const contractSource = readFileSync(new URL("../utils/aiConversationContract.js", import.meta.url), "utf8");

test("material AI requests the same complete role queue as the web page", () => {
  assert.match(apiSource, /getRoleQueueSummary\(options = \{\}\)/);
  assert.match(apiSource, /itemLimit=\$\{itemLimit\}/);
  assert.match(apiSource, /syncErpState=\$\{options\.syncErpState === false \? 'false' : 'true'\}/);
  assert.match(apiSource, /forceRefresh=true/);
  assert.match(pageSource, /getRoleQueueSummary\(\{ itemLimit: 200, forceRefresh, syncErpState: true \}\)/);
  assert.match(pageSource, /setInterval\(\(\) => \{/);
  assert.match(pageSource, /loadTodo\(true, true\)/);
});

test("material AI keeps handoff and finished-inbound todo data separate", () => {
  assert.match(pageSource, /production_material_handoff_batch/);
  assert.match(pageSource, /production_finished_inbound_material_batch/);
  assert.match(pageSource, /item\.moldNo \|\| item\.moldCode/);
  assert.match(pageSource, /item\.quantity \?\? item\.inboundQuantity/);
  assert.match(pageSource, /task\.summary \|\| task\.description/);
  assert.match(contractSource, /task\.subtitle/);
  assert.match(pageSource, /selectHandoffTasks\(\[id\], selected\)/);
  assert.match(pageSource, /confirmHandoffTasks\('material', selectedHandoffItemIds\.value\)/);
  assert.match(pageSource, /type="checkbox"/);
  assert.match(pageSource, /已处理/);
  assert.match(pageSource, /selectedHandoffItemIds\.value = todoRows\.value\.flatMap/);
});
