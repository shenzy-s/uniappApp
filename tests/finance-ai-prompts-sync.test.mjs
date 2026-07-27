import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/finance/aiConversation/index.vue", import.meta.url), "utf8");

test("finance mobile new chat prompts mirror the web prompt set", () => {
  for (const group of ["项目对话", "通用对话", "采购状态查询"]) {
    assert.match(pageSource, new RegExp(group), `missing finance prompt group: ${group}`);
  }

  for (const prompt of [
    "问一下青岛韩跃 M250238-P4 这单接不接",
    "订单 PO20260716007 发货了吗？",
    "订单 PO20260716007 的物流单号是多少？",
    "我要拆单",
    "说明一下待接单和催单中的区别",
    "查一下 M250238-P4 的钢料采购状态",
    "查看 M250238-P4 的采购订单到货进度",
    "青岛韩跃当前有哪些未完成订单？",
    "查看我负责的待接单采购订单",
    "哪些钢料订单交期临近？",
  ]) {
    assert.match(pageSource, new RegExp(prompt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `missing finance prompt: ${prompt}`);
  }

  assert.match(pageSource, /financePromptGroups/, "finance prompts should be grouped");
  assert.match(pageSource, /sendSuggestion\(prompt\)/, "finance prompt chips should send the selected prompt");
});
