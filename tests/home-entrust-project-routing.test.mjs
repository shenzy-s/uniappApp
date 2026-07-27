import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../pages/index/index.vue", import.meta.url), "utf8");

test("home drawer routes entrust project management to the current mobile page", () => {
  assert.match(source, /\['entrust\/project',\s*'\/pages\/entrust\/project\/index'\]/, "entrust project alias should open the entrust project page");
  assert.match(source, /\['outsource\/project',\s*'\/pages\/entrust\/project\/index'\]/, "outsource project alias should open the entrust project page");
  assert.match(source, /name:\s*'项目管理'[\s\S]*?path:\s*'\/pages\/entrust\/project\/index'[\s\S]*?routeKeys:\s*\['entrust\/project\|outsource\/project\|委外项目管理\|项目管理'\]/, "outsourcing project menu item should own the generic 项目管理 title inside 委外管理");
  assert.doesNotMatch(source, /routeKeys:\s*\['system\/project\|project\|Project\|项目管理'\]/, "legacy system project route keys should not capture generic 项目管理 routes");
});
