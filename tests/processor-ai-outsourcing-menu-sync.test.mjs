import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("mobile outsourcing drawer exposes the processor AI conversation", () => {
  assert.match(source, /title:\s*'委外管理'[\s\S]*?name:\s*'加工方工作台'/, "outsourcing group should include processor workbench");
  assert.match(source, /name:\s*'加工方工作台'[\s\S]*?path:\s*'\/pages\/processor\/aiConversation\/index\?entry=outsourcing-ai'/, "processor workbench drawer item should open the mobile processor page as a distinct drawer shortcut");
  assert.match(source, /name:\s*'加工方工作台'[\s\S]*?'ai:procurementConversation:processor'/, "processor workbench permission should reveal the shortcut");
  assert.match(source, /name:\s*'加工方工作台'[\s\S]*?routeKeys:\s*\['ai:processor'\]/, "ERP processor route should map to the outsourcing shortcut");
  assert.match(source, /name:\s*'加工方工作台'[\s\S]*?forceStaticGroup:\s*true/, "processor workbench shortcut should stay in the outsourcing group");
  assert.match(source, /function buildBackendGroups\(\)/, "processor AI shortcut should be sourced from the menu API");
  assert.doesNotMatch(source, /ensureReconcileGroup\(ensureProcessorAiShortcut/, "the drawer must not locally reorder API menus");
});
