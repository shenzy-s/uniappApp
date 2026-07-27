import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/upload/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/design/upload.js", import.meta.url), "utf8");

test("design upload mobile preserves the selected file name during upload", () => {
  assert.match(apiSource, /function uploadFile\(\{ url, filePath, fileName = ''/, "upload helper should accept the selected file name");
  assert.match(apiSource, /options\.fileName = fileName/, "uni.uploadFile should receive the selected file name on H5");
  assert.match(apiSource, /originalFilename:\s*fileName/, "upload form data should preserve the selected file name for backends that receive blob filenames");
  assert.match(apiSource, /designOrderType:\s*'new_model'/, "parse upload should send the same default design order type as the web flow");
  assert.match(apiSource, /\/design\/upload\/ai-check/, "mobile design upload should expose the same validation endpoint as the web flow");
  assert.match(apiSource, /ERP 后端服务未连接或正在重启/, "upload failures from a stopped ERP backend should show a clear mobile message");
  assert.match(apiSource, /econnrefused\|proxy request timed out/i, "upload errors should recognize proxy/backend connectivity failures");
  assert.match(pageSource, /designUploadApi\.parse\(file\.path,\s*sheetType\.value,\s*file\.name\)/, "parse upload should pass the selected file name");
  assert.match(pageSource, /const checkedCard = await validateCurrentCard\(parsedCard\)[\s\S]*?applyCard\(checkedCard\)/, "mobile design upload should validate parsed rows before enabling import");
  assert.match(pageSource, /const canConfirmImport = computed\(\(\) => Boolean\(currentCard\.sessionId && currentCard\.canImport && !currentCard\.errors\.length/, "mobile design upload should disable confirm import when validation errors exist");
  assert.match(pageSource, /async function confirmImport\(\)[\s\S]*?const checkedCard = await validateCurrentCard\(currentCard\)[\s\S]*?if \(checkedCard\.errors\.length \|\| !checkedCard\.canImport\)/, "mobile design upload should revalidate before opening approval");
  assert.match(pageSource, /designUploadApi\.uploadMoldRepair\(file\.path,\s*file\.name\)/, "mold repair upload should pass the selected file name");
});

test("design upload mobile handles generic interface errors and alternate row payloads", () => {
  assert.match(pageSource, /function resolvePreviewRows\(source = \{\}\)/, "upload page should centralize parse-row extraction");
  assert.match(pageSource, /source\.rows[\s\S]*source\.items[\s\S]*source\.details[\s\S]*source\.materials/, "parse preview should accept common backend row aliases");
  assert.match(pageSource, /data\.previewRows[\s\S]*data\.preview_rows[\s\S]*data\.rows[\s\S]*data\.items[\s\S]*data\.details[\s\S]*data\.materials/, "parse preview should also unwrap nested data payloads");
  assert.match(pageSource, /function designUploadFailureMessage\(source = \{\}, fallback = '设计上传处理失败'\)/, "upload page should format upload failures itself");
  assert.match(pageSource, /text === '接口异常'/, "generic backend interface errors should be recognized");
  assert.match(pageSource, /请确认上传的是\$\{sheetTypeLabel\.value\} Excel\/CSV/, "generic parse errors should become sheet-specific guidance");
  assert.match(pageSource, /response\.code !== API_CODE_SUCCESS && !responseHasUsableDesignPayload\(response\)/, "usable parse payloads should not be discarded only because the business code is generic failure");
  assert.doesNotMatch(pageSource, /toast\.showErrorToast\(response\.message \|\| '设计上传处理失败'\)/, "mobile should not directly toast a generic backend message during upload");
});
