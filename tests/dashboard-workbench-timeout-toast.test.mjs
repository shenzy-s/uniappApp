import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../components/dashboard-workbench/dashboard-workbench.vue", import.meta.url), "utf8");

test("dashboard workbench query failures do not show repeated error toasts on home", () => {
  assert.doesNotMatch(pageSource, /const\s+failed\s*=\s*\[workflowRes,\s*purchaseRes,\s*workOrderRes,\s*messageRes,\s*designOrderRes,\s*designRepairRes\]/, "partial workbench source failures should not trigger a toast branch");
  assert.match(pageSource, /\}\s*catch\s*\(error\)\s*\{\s*(?:if \(workOrder(?:Bom)?Status\.value === 'loading'\) workOrder(?:Bom)?Status\.value = 'error'\s*)*updateDisplayRows\(\)\s*return\s*\}\s*finally/, "workbench request exceptions should mark cards unavailable, update visible rows and skip error toasts");
  assert.doesNotMatch(pageSource, /toast\.showErrorToast\(error\?\.message\s*\|\|\s*'工作台接口请求失败'\)/, "workbench request exceptions should not toast on timeout");
});

test("dashboard workbench resolves backend avatar paths instead of loading them from pageFrame localhost", () => {
  assert.match(pageSource, /import \{ BASE_URL \} from '\.\.\/\.\.\/constants\/app'/);
  assert.match(pageSource, /function resolveAssetUrl\(value\)[\s\S]*?String\(BASE_URL \|\| ''\)\.replace/);
  assert.match(pageSource, /const avatarUrl = computed\(\(\) => resolveAssetUrl\(userInfo\.value\.avatar\)\)/);
  assert.doesNotMatch(pageSource, /userStore\.avatar \|\| userInfo\.value\.avatar/);
});
