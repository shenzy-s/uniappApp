import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const workbench = readFileSync(new URL("../components/dashboard-workbench/dashboard-workbench.vue", import.meta.url), "utf8");
const pagesJson = JSON.parse(readFileSync(new URL("../pages.json", import.meta.url), "utf8"));
const page = readFileSync(new URL("../pages/exception/contact-capture/index.vue", import.meta.url), "utf8");
const api = readFileSync(new URL("../api/common/contactPhoto.js", import.meta.url), "utf8");

test("拍照入口位于扫码左侧且对所有账号开放", () => {
  const photoIndex = workbench.indexOf("key: 'photo'");
  const scanIndex = workbench.indexOf("key: 'scan'");
  assert.ok(photoIndex > 0 && scanIndex > photoIndex, "拍照应排在扫码之前");
  assert.match(workbench, /action: 'photo'[\s\S]{0,200}action: 'scan'/);
  assert.doesNotMatch(
    workbench.slice(photoIndex - 40, photoIndex + 120),
    /permissions|accessRoles/,
    "常用工具不参与权限过滤，拍照对全部登录账号可见"
  );
});

test("拍照只启动相机并跳转识别页，不在工作台发请求", () => {
  assert.match(workbench, /if \(tool\.action === 'photo'\) \{[\s\S]*?sourceType: \['camera'\][\s\S]*?pages\/exception\/contact-capture\/index/);
  const branch = workbench.slice(workbench.indexOf("if (tool.action === 'photo')"), workbench.indexOf("if (tool.action === 'scan')"));
  assert.doesNotMatch(branch, /contactPhotoApi/, "识别请求应在识别页发起");
});

test("识别页在 pages/exception 分包注册", () => {
  const pack = pagesJson.subPackages.find((item) => item.root === "pages/exception");
  assert.ok(pack, "pages/exception 分包应存在");
  assert.ok(pack.pages.some((item) => item.path === "contact-capture/index"), "识别页需注册到分包");
  assert.ok(existsSync(new URL("../pages/exception/contact-capture/index.vue", import.meta.url)));
});

test("识别页先按长边缩放再上传，避免超出 OCR 单图上限", () => {
  // 长边决定表格单格文字的像素高度：1600 时 A4 短边仅约 727px(≈88DPI)，
  // 小字与手写会整片漏检，故提到 2560(≈140DPI)。
  assert.match(page, /const MAX_EDGE = 2560/);
  assert.match(page, /canvasResize\(src, MAX_EDGE\)/);
  assert.match(page, /canvasToTempFilePath/);
  assert.ok(page.indexOf("compressPhoto(src)") < page.indexOf("contactPhotoApi.uploadPhoto"), "必须先压缩再上传");
});

test("识别页按 3 秒轮询并在离开时清理定时器", () => {
  assert.match(page, /const POLL_INTERVAL = 3000/);
  assert.match(page, /onUnmounted\(\(\) => \{\s*clearPoll\(\)/);
  assert.match(page, /function schedulePoll\(\)[\s\S]*?clearPoll\(\)[\s\S]*?setTimeout\(pollOnce, POLL_INTERVAL\)/);
});

test("确认与重试使用幂等键而不是重复建批", () => {
  assert.match(page, /let confirmKey = uuid\(\)/);
  assert.match(api, /idempotency_key=\$\{encodeURIComponent\(idempotencyKey\)\}/);
  assert.match(api, /classification_id: classificationId/);
});

test("客户端只调用 ERP 代理，不直接持有识别服务凭据", () => {
  assert.match(api, /\/contact\/photo-intakes/);
  assert.doesNotMatch(api, /MOLD_MOBILE_PHOTO_SECRET|PaddleOCR|18081/);
});

test("识别完成直接打开工程联络单电子表格，不展示识别结果、不要求确认", () => {
  assert.doesNotMatch(page, /确认识别结果|识别字段|需人工核对|填写并提交联络单/);
  assert.match(page, /uni\.redirectTo\(\{\s*url: `\/pages\/exception\/contact-sheet\/index\?\$\{query\}`/);
  assert.match(page, /data\?\.classification_id[\s\S]{0,120}finish\(data\)/);
  assert.match(page, /created\?\.classification_id[\s\S]{0,120}finish\(created\)/);
});

test("分类确认在后台静默补齐审计状态，失败不阻断进入表格页", () => {
  assert.match(page, /contactPhotoApi\.confirmIntake\(data\.intake_id/);
  const finish = page.slice(page.indexOf("async function finish(data)"));
  assert.ok(finish.indexOf("confirmIntake") < finish.indexOf("uni.redirectTo"), "先补审计状态再开表格");
  assert.match(finish, /catch \(error\) \{[\s\S]{0,200}审计状态不影响建单/);
});

test("识别页保留失败重试与轮询清理", () => {
  assert.match(page, /contactPhotoApi\.retryIntake/);
  assert.match(page, /clearPoll\(\)/);
});

test("识别服务未配置时说明是服务端配置问题并给出降级路径", () => {
  assert.match(page, /function friendlyRecognitionError\(/);
  assert.match(page, /识别服务未配置：请联系管理员启用/);
  assert.match(page, /手动填写并保存草稿/);
  assert.match(page, /friendlyRecognitionError\(error, '照片上传失败'\)/);
});
