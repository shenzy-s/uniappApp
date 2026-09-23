import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/upload/index.vue", import.meta.url), "utf8");
const apiSource = readFileSync(new URL("../api/design/upload.js", import.meta.url), "utf8");
const pageApiSource = readFileSync(new URL("../pages/design/api/design/upload.js", import.meta.url), "utf8");

test("design upload mobile preserves the selected file name during upload", () => {
  assert.match(apiSource, /function uploadFile\(\{ url, filePath, fileName = ''/, "upload helper should accept the selected file name");
  assert.match(apiSource, /options\.fileName = fileName/, "uni.uploadFile should receive the selected file name on H5");
  assert.match(apiSource, /originalFilename:\s*fileName/, "upload form data should preserve the selected file name for backends that receive blob filenames");
  for (const source of [apiSource, pageApiSource]) {
    assert.match(
      source,
      /prepareNamedWechatUpload\(filePath,\s*fileName\)[\s\S]*?prepared\.filePath[\s\S]*?finally[\s\S]*?prepared\.cleanup\(\)/,
      "WeChat multipart filename should keep the selected file name so backend filename validation passes"
    );
  }
  assert.match(apiSource, /designOrderType:\s*normalizedSheetType === 'stock_prepare' \? 'repair_other' : 'new_model'/, "parse upload should keep the normal default and use the repair contract for stock prepare");
  assert.match(apiSource, /\/design\/upload\/ai-check/, "mobile design upload should expose the same validation endpoint as the web flow");
  assert.match(apiSource, /ERP 后端服务未连接或正在重启/, "upload failures from a stopped ERP backend should show a clear mobile message");
  assert.match(apiSource, /econnrefused\|proxy request timed out/i, "upload errors should recognize proxy/backend connectivity failures");
  assert.match(pageSource, /function selectedFileName\(file = \{\}\)[\s\S]*file\?\.name \|\| file\?\.file\?\.name/, "upload page should normalize browser and wrapped File names");
  assert.match(pageSource, /const fileName = selectedFileName\(file\)[\s\S]*designUploadApi\.parse\(file\.path,\s*sheetType\.value,\s*fileName\)/, "parse upload should pass the normalized selected file name");
  assert.match(pageSource, /file\?\.name \|\| file\?\.file\?\.name/, "H5 chooseFile should preserve nested File.name when uni wraps the browser file object");
  assert.match(pageSource, /const checkedCard = await validateCurrentCard\(parsedCard\)[\s\S]*?applyCard\(checkedCard\)/, "mobile design upload should validate parsed rows before enabling import");
  assert.match(pageSource, /const canConfirmImport = computed\(\(\) => Boolean\(currentCard\.sessionId && currentCard\.canImport && !currentCard\.errors\.length/, "mobile design upload should disable confirm import when validation errors exist");
  assert.match(pageSource, /async function confirmImport\(\)[\s\S]*?const checkedCard = await validateCurrentCard\(currentCard\)[\s\S]*?if \(checkedCard\.errors\.length \|\| !checkedCard\.canImport\)/, "mobile design upload should revalidate before opening approval");
  assert.match(pageSource, /designUploadApi\.uploadMoldRepair\(file\.path,\s*fileName\)/, "mold repair upload should pass the normalized selected file name");
});

test("design upload unwraps nested mold repair results and keeps the Web result contract", () => {
  assert.match(pageSource, /function resolveMoldRepairPayload\(source = \{\}\)/, "mold repair responses should have a dedicated payload resolver");
  assert.match(pageSource, /const payload = resolveMoldRepairPayload\(source\)/, "mold repair normalization should use the resolved nested payload");
  for (const field of [
    "baselineRequiredCount",
    "baselineMatchedCount",
    "baselineMissingParts",
    "items",
    "currentNodeName",
  ]) {
    assert.match(pageSource, new RegExp(field), `mold repair result should preserve ${field}`);
  }
  assert.match(pageSource, /const payload = resolveMoldRepairPayload\(response\)[\s\S]*const hasExceptions = Array\.isArray\(payload\?\.exceptions\) && payload\.exceptions\.length > 0/, "nested mold repair payloads should count as usable responses");
  assert.match(pageSource, /applyRepairCard\(response, fileName\)/, "mold repair upload should normalize the complete response envelope");
});

test("design upload mobile handles generic interface errors and alternate row payloads", () => {
  assert.match(pageSource, /function resolvePreviewRows\(source = \{\}\)/, "upload page should centralize parse-row extraction");
  assert.match(pageSource, /function designPayloadObjects\(source = \{\}\)/, "upload page should walk nested backend payload wrappers");
  assert.match(pageSource, /'data', 'result', 'payload', 'state', 'card', 'parseResult', 'parse_result', 'designUpload', 'design_upload'/, "upload page should unwrap common parse payload containers");
  assert.match(pageSource, /item\.rows[\s\S]*item\.items[\s\S]*item\.details[\s\S]*item\.materials/, "parse preview should accept common backend row aliases");
  assert.match(pageSource, /firstArrayValue\(item\.previewRows,\s*item\.preview_rows,\s*item\.rows,\s*item\.items,\s*item\.details,\s*item\.materials\)/, "parse preview should also unwrap nested payload rows");
  assert.match(pageSource, /function designUploadFailureMessage\(source = \{\}, fallback = '设计上传处理失败'\)/, "upload page should format upload failures itself");
  assert.match(pageSource, /text\.includes\('接口异常'\)/, "generic backend interface errors should be recognized even with extra text");
  assert.match(pageSource, /const errors = normalizeList\(payloadValue\(source, 'errors'\)\)[\s\S]*?const warnings = normalizeList\(payloadValue\(source, 'warnings'\)\)/, "parse failures should surface backend errors and warnings from nested data");
  assert.match(pageSource, /请确认上传的是\$\{sheetTypeLabel\.value\} Excel\/CSV/, "generic parse errors should become sheet-specific guidance");
  assert.match(pageSource, /response\.code !== API_CODE_SUCCESS && !responseHasUsableDesignPayload\(response\)/, "usable parse payloads should not be discarded only because the business code is generic failure");
  assert.match(pageSource, /if \(!parsedCard\.previewRows\.length\) \{[\s\S]*?applyCard\(parsedCard\)[\s\S]*?designUploadFailureMessage\(response, '设计上传解析失败'\)[\s\S]*?return/, "empty successful parse payloads should show backend parse errors and stop before validation");
  assert.match(pageSource, /return Boolean\(parsedCard\.previewRows\.length\)/, "usable parse payloads should require actual rows, not only a session id");
  assert.doesNotMatch(pageSource, /toast\.showErrorToast\(response\.message \|\| '设计上传处理失败'\)/, "mobile should not directly toast a generic backend message during upload");
  assert.match(apiSource, /const rawCode = response\?\.code \?\? API_CODE_SUCCESS[\s\S]*?const numericCode = Number\(rawCode\)[\s\S]*?code,[\s\S]*?message: responseMessage\(response, fallback, code\)/, "upload API should normalize string business codes and keep the formatted message");
  assert.match(apiSource, /function failureFallbackText\(fallback\)[\s\S]*?replace\('成功', '失败'\)/, "generic backend failures should not be converted to success text");
});
