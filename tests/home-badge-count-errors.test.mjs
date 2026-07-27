import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("home badge count requests are deduped and degrade silently", () => {
  assert.match(pageSource, /let\s+homeBadgeCountPromise\s*=\s*null/, "home page should keep an in-flight count request");
  assert.match(pageSource, /function\s+loadHomeBadgeCounts\(\)/, "home page should load all badge counts through one entry");
  assert.match(pageSource, /if\s*\(homeBadgeCountPromise\)\s*return\s+homeBadgeCountPromise/, "home badge counts should dedupe mounted/show calls");
  assert.match(pageSource, /Promise\.allSettled\(\[[\s\S]*loadTodoPendingCount\(\)[\s\S]*loadUnreadMessageCount\(\)[\s\S]*loadApplicationCount\(\)/, "home badge counts should tolerate partial failures");
  assert.doesNotMatch(pageSource, /console\.error\('Load workflow todo count failed:/, "workflow todo count failures should not spam console errors");
  assert.doesNotMatch(pageSource, /console\.error\('Load unread message count failed:/, "message count failures should not spam console errors");
  assert.doesNotMatch(pageSource, /console\.error\('Load workflow application count failed:/, "application count failures should not spam console errors");
});
