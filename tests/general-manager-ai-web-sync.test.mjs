import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/generalManager/aiConversation/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/generalManager/aiConversation.js", import.meta.url), "utf8");

test("general manager mobile prompts mirror the web full-chain prompt set", () => {
  assert.match(pageSource, /generalManagerPromptGroups/, "general manager prompts should be grouped");
  assert.match(pageSource, /全链路查询/, "missing full-chain prompt group/tool");

  for (const prompt of [
    "查 M250238 整体进度",
    "看 M250238-P4 当前进度",
    "查看 M250238-P4 模具全链路",
    "M250238-P4 哪些零件影响交付",
    "M250238-P4 P6 卡在哪里",
    "查询 M250238-P4-U2-02 的状态",
  ]) {
    assert.match(pageSource, new RegExp(prompt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `missing prompt: ${prompt}`);
  }
});

test("general manager mobile syncs web project tree and query entry", () => {
  assert.match(apiSource, /\/api\/procurement\/sidebar-tree/, "missing procurement sidebar tree API");
  assert.match(apiSource, /roleKey:\s*ROLE_CONTEXT\.key/, "project tree should use the general manager role key");
  assert.match(pageSource, /loadProjectSidebarTree/, "mobile page should load project sidebar data");
  assert.match(pageSource, /projectRows/, "mobile page should render project rows");
  assert.match(pageSource, /searchFlowTraces/, "order center should query full-chain traces");
  assert.match(pageSource, /sendSuggestion\('查 M250238 整体进度'\)/, "bottom tool should trigger full-chain query");
});

test("general manager mobile opens web full-chain widget details", () => {
  assert.match(pageSource, /ref="fullChainPopup"/, "missing full-chain detail popup");
  assert.match(pageSource, /selectedFullChainWidget/, "full-chain widget data should be selectable");
  assert.match(pageSource, /widget/, "message cards should retain the raw web widget");
  assert.match(pageSource, /s14\.mold_full_chain/, "full-chain widgets should be detected by type");
  assert.match(pageSource, /fullChainSections/, "full-chain widget sections should render");
  assert.match(pageSource, /状态节点/, "full-chain detail should support status nodes");
  assert.match(pageSource, /零件明细/, "full-chain detail should support part rows");
});
