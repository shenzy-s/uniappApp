import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("home drawer merges project order data entries into the project order menu", () => {
  assert.match(source, /key:\s*'projectOrder'/, "missing projectOrder menu group");
  assert.match(source, /title:\s*'项目订单'/, "projectOrder group should be titled 项目订单");
  assert.match(source, /function ensureProjectOrderGroup/, "projectOrder group should be fixed after backend menu merge");

  for (const entry of [
    ["合同管理", "/pages/system/contract/index"],
    ["项目管理", "/pages/system/project/index"],
    ["模具管理", "/pages/system/mold/index"],
    ["零件管理", "/pages/system/part/index"],
  ]) {
    assert.match(source, new RegExp(`name:\\s*'${entry[0]}'[\\s\\S]*?path:\\s*'${entry[1].replace(/\//g, "\\/")}'`), `missing ${entry[0]} in project order menu`);
  }

  assert.doesNotMatch(source, /key:\s*'dataManagement'[\s\S]*?title:\s*'数据管理'/, "old data management static group should not own these entries");
});
