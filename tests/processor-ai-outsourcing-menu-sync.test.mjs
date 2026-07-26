import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("mobile outsourcing drawer exposes the processor AI conversation", () => {
  assert.match(source, /title:\s*'委外管理'[\s\S]*?name:\s*'加工商AI对话'/, "outsourcing group should include processor AI");
  assert.match(source, /name:\s*'加工商AI对话'[\s\S]*?path:\s*'\/pages\/processor\/aiConversation\/index\?entry=outsourcing-ai'/, "processor AI drawer item should open the mobile processor AI page as a distinct drawer shortcut");
  assert.match(source, /name:\s*'加工商AI对话'[\s\S]*?'ai:procurementConversation:processor'/, "processor AI permission should reveal the shortcut");
  assert.match(source, /name:\s*'加工商AI对话'[\s\S]*?routeKeys:\s*\['ai:processor'\]/, "ERP processor AI route should map to the outsourcing shortcut");
  assert.match(source, /name:\s*'加工商AI对话'[\s\S]*?forceStaticGroup:\s*true/, "processor AI shortcut should stay in the outsourcing group");
  assert.match(source, /function ensureProcessorAiShortcut/, "processor AI shortcut should be restored after drawer de-duplication");
  assert.match(source, /ensureReconcileGroup\(ensureProcessorAiShortcut/, "processor AI shortcut should run after fixed group synchronization");
});
