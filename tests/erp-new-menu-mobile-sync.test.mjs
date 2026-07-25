import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("mobile drawer syncs the web ERP new menu navigation", () => {
  assert.match(source, /key:\s*'erpNewMenu'/, "missing ERP new menu group");
  assert.match(source, /title:\s*'ERP新增菜单'/, "ERP new menu group should keep the web title");
  assert.match(
    source,
    /name:\s*'长条费规则'[\s\S]*?path:\s*'\/pages\/master\/steelLongFee\/index'/,
    "ERP new menu should open the mobile steel long fee rule page",
  );
  assert.match(source, /function ensureErpNewMenuGroup/, "ERP new menu should remain a fixed mobile navigation group");
});
