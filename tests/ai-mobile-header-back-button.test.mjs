import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const aiPagesWithNativeBack = [
  "pages/supplier/residentAiConversation/index.vue",
  "pages/design/aiConversation/index.vue",
  "pages/design/managerAiConversation/index.vue",
  "pages/finance/aiConversation/index.vue",
  "pages/processor/aiConversation/index.vue",
  "pages/quality/aiConversation/index.vue",
  "pages/warehouse/aiConversation/index.vue",
];

test("已有原生返回键的移动端 AI 页不再渲染业务头部返回箭头", () => {
  for (const pagePath of aiPagesWithNativeBack) {
    const source = readFileSync(new URL(`../${pagePath}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /class="(?:icon-btn|menu-btn) back-btn"/, `${pagePath} should not render the floating business back button`);
    assert.doesNotMatch(source, /@click="goBack"/, `${pagePath} should not bind the duplicate business back button`);
    assert.doesNotMatch(source, /function goBack\(/, `${pagePath} should not keep the unused duplicate back handler`);
    assert.doesNotMatch(source, /\.back-btn\s*\{[\s\S]*?position:\s*fixed/, `${pagePath} should not keep the duplicate fixed back style`);
    assert.match(source, /type="bars"/, `${pagePath} should keep the menu button as the first business-header action`);
  }
});
