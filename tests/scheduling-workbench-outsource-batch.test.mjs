import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const pageSource = readFileSync(new URL("../pages/scheduling/workbench/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../pages/scheduling/api/scheduling/workbench.js", import.meta.url), "utf8");

test("排产工作台标题委外按钮打开批次委外而不是切换筛选", () => {
  assert.match(pageSource, /<view class="outsource-chip" @tap="openOutsourceBatch">委外<\/view>/);
  assert.doesNotMatch(pageSource, /<view class="outsource-chip" @tap="changeOrderFilter\('all'\)">委外<\/view>/);
  assert.match(pageSource, /<uni-popup ref="outsourceBatchPopupRef"[\s\S]*?批次委外/);
});

test("排产工作台批次委外默认工序委外并复用 Web 接口", () => {
  assert.match(pageSource, /const outsourceBatchScope = ref\('operation'\)/);
  assert.match(pageSource, /async function openOutsourceBatch\(\) \{[\s\S]*?outsourceBatchScope\.value = 'operation'/);
  assert.match(apiSource, /outsourceBatchCandidates\(query = \{\}\)[\s\S]*?\/scheduling\/api\/outsource-batch\/candidates\//);
  assert.match(apiSource, /createOutsourceBatch\(payload = \{\}\)[\s\S]*?\/scheduling\/api\/outsource-batch\/create\//);
});

test("排产工作台批次委外交期保留到整点小时", () => {
  assert.match(pageSource, /outsourceBatchDueHourOptions/);
  assert.match(pageSource, /委外交期小时/);
  assert.match(pageSource, /due_date: `\$\{outsourceBatchDueDate\.value\} \$\{outsourceBatchDueHour\.value\}:00:00`/);
  assert.match(pageSource, /委外交期不能早于当前小时/);
});
