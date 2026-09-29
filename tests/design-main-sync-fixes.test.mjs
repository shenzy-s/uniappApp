import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const uploadPage = read("pages/design/upload/index.vue");
const uploadApis = [
  read("api/design/upload.js"),
  read("pages/design/api/design/upload.js"),
];
const designerPage = read("pages/design/aiConversation/index.vue");
const managerPage = read("pages/design/managerAiConversation/index.vue");
const qualityApi = read("pages/design/api/common/qualityDispatch.js");
const qualityPopup = read("pages/design/components/QualityDispatchActionPopup.vue");

test("design upload keeps main branch pricing and parse timeout contracts", () => {
  assert.match(uploadPage, /previewRows:\s*card\.previewRows,\s*pricingAlreadyEnriched:\s*true/);
  for (const api of uploadApis) {
    assert.match(api, /async parse\(filePath, sheetType, fileName = ''\)[\s\S]*?url:\s*'\/design\/upload\/parse'[\s\S]*?timeout:\s*15 \* 60 \* 1000[\s\S]*?formData:/);
    assert.match(api, /function uploadFile\(\{[\s\S]*?timeout = 600000/);
  }
});

test("design manager AI page guards the main branch role before loading data", () => {
  assert.match(managerPage, /import \{ authGuard \} from '\.\.\/router\/guard'/);
  assert.match(managerPage, /import \{ resolveUserRoleKeys \} from '\.\.\/\.\.\/\.\.\/utils\/userRole'/);
  assert.match(managerPage, /function roleKeyFromUserInfo\(userInfo = \{\}\)[\s\S]*?resolveUserRoleKeys\(userInfo\)[\s\S]*?role === 'mold_manager' \|\| role === 'design_manager'/);
  assert.doesNotMatch(managerPage, /MOLD_MANAGER_ACCESS_ROLES/);
  assert.match(managerPage, /const ok = await authGuard\(\s*isMoldManager\s*\? \[\]\s*:\s*\['ai:procurementConversation:designManager'\],\s*isMoldManager \? \['mold_manager'\] : \['design_manager'\]\s*\)/);
  assert.match(managerPage, /if \(!ok\) return\s*await loadTodoPage\(\)/);
});

test("design package guard logs role and permission diagnostics when access is denied", () => {
  const guard = read("pages/design/router/guard.js");
  assert.match(guard, /resolveUserPermissionKeys, resolveUserRoleKeys, userHasAnyRole/);
  assert.match(guard, /function warnAuthDenied\(requiredPermissions = \[\], requiredRoles = \[\]\)/);
  assert.match(guard, /console\.warn\('\[design authGuard\] access denied'/);
  assert.match(guard, /roles: resolveUserRoleKeys\(userInfo\)/);
  assert.match(guard, /permissions: resolveUserPermissionKeys\(userInfo\)/);
});

test("design AI quality dispatch uses a shared actionable workflow", () => {
  assert.match(qualityApi, /\/system\/repair\/\$\{encodeURIComponent\(repairOrderId\)\}\/quality\/context/);
  assert.match(qualityApi, /\/system\/repair\/\$\{encodeURIComponent\(repairOrderId\)\}\/quality\/solution/);
  assert.match(qualityApi, /\/system\/repair\/\$\{encodeURIComponent\(repairOrderId\)\}\/quality\/confirm/);
  assert.match(qualityPopup, /\['pending_solution', 'pending_parallel_processing'\]/);
  assert.match(qualityPopup, /solutionContent:\s*solutionContent\.value\.trim\(\)/);
  assert.match(qualityPopup, /usable:\s*usable\.value/);
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /import QualityDispatchActionPopup from '\.\.\/components\/QualityDispatchActionPopup\.vue'/);
    assert.match(page, /<QualityDispatchActionPopup ref="qualityDispatchActionPopup" @updated="loadQualityDispatchTodos" \/>/);
    assert.match(page, /await qualityDispatchActionPopup\.value\?\.open\?\.\(item\)/);
    assert.match(page, /qualityDispatchCanActForViewer\(item\)/);
    assert.match(page, /qualityDispatchActionText\(item\)/);
  }
});

test("design AI todo page imports every drawing anomaly computed dependency", () => {
  const drawingAnomalyImport = designerPage.match(/import \{[\s\S]*?\} from '\.\.\/utils\/drawingAnomaly'/)?.[0];
  assert.ok(drawingAnomalyImport, "designer page should import the drawing anomaly helpers");
  assert.match(drawingAnomalyImport, /filterDrawingAnomalyNotifications/);
  assert.match(designerPage, /drawingAnomalySummary\.panelVisible/);
  assert.match(designerPage, /filteredDrawingAnomalyRows\.length/);
});

test("design manager filters quality pending rows with the web panel rules", () => {
  // 后端按 ERP 账号角色过滤（管理员账号返回全部），网页端 QualityDispatchTodoPanel 再按工作台角色过滤；
  // 移动端复用共享的 qualityDispatchVisibleRowsForViewer，而不是页面内另写一套。
  assert.match(managerPage, /function qualityDispatchVisibleRows\(rows = \[\]\)[\s\S]*?qualityDispatchVisibleRowsForViewer\(normalizeList\(rows\), qualityDispatchViewer\(\)\)/);
  assert.match(managerPage, /pending_parallel_processing/);
  assert.doesNotMatch(managerPage, /qualityDispatchVisibleToDesignManager/);
  assert.doesNotMatch(managerPage, /qualityDispatchResponsibleUserIds/);
});

test("design manager import preview opens authenticated drawing resources", () => {
  assert.match(managerPage, /function designImportPreviewRow[\s\S]*?__raw:\s*rawRow/);
  assert.match(managerPage, /:class="designImportCellClass\(row, column\)" @click\.stop="previewDesignImportDrawing\(row, column\)"/);
  assert.match(managerPage, /_drawing_preview_reference/);
  assert.match(managerPage, /data\.resourceId/);
  assert.match(managerPage, /`\/purchase\/drawing\/resource\/\$\{encodeURIComponent\(resourceId\)\}\/preview`/);
  assert.match(managerPage, /const previewUrl[\s\S]*?if \(previewUrl\) return previewUrl[\s\S]*?const resourceId/);
  assert.match(managerPage, /const res = await downloadOrderDrawingFile\(url\)/);
  assert.match(managerPage, /Authorization:\s*`Bearer \$\{token\}`/);
});
