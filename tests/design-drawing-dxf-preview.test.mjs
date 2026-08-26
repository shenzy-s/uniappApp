import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const utilsSource = readFileSync(new URL("../pages/design/utils/drawingPreview.js", import.meta.url), "utf8");
const componentSource = readFileSync(new URL("../components/DxfDrawingPreview.vue", import.meta.url), "utf8");
const aiConversationSource = readFileSync(new URL("../pages/design/aiConversation/index.vue", import.meta.url), "utf8");
const managerSource = readFileSync(new URL("../pages/design/managerAiConversation/index.vue", import.meta.url), "utf8");
const uploadSource = readFileSync(new URL("../pages/design/upload/index.vue", import.meta.url), "utf8");

const HELPER_IMPORT = /import \{[^}]*fetchDrawingBlob,[^}]*drawingContentTypeIsImage,[^}]*drawingResponseIsImage,[^}]*drawingResponseIsDxf,[^}]*sniffBlobImage,[^}]*isDxfText[^}]*\} from '\.\.\/utils\/drawingPreview'/;
const COMPONENT_IMPORT = /#ifdef H5[\s\S]*?import DxfDrawingPreview from '\.\.\/\.\.\/\.\.\/components\/DxfDrawingPreview\.vue'/;
const OVERLAY_TEMPLATE = /<DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" \/>/;

test("drawing preview helper detects ERP image / DXF responses", () => {
  assert.match(utilsSource, /export function fetchDrawingBlob/, "H5 preview should fetch drawing blobs with the auth token");
  assert.match(utilsSource, /export function drawingContentTypeIsImage/, "image detection should prefer the response content type");
  assert.match(utilsSource, /export function drawingResponseIsDxf/, "DXF (CAD drawing) responses should be detectable on mini-program downloads");
  assert.match(utilsSource, /contentType\.includes\('dxf'\)/, "DXF detection should match the application/dxf preview content type");
  assert.match(utilsSource, /export function isDxfText/, "DXF text should be validated before rendering");
  assert.match(utilsSource, /includes\('SECTION'\)/, "DXF text validation should match the ERP web preview check");
  assert.match(utilsSource, /export function sniffBlobImage/, "octet-stream responses should fall back to magic-byte sniffing");
});

test("H5 DXF preview component renders CAD drawings with dxf-viewer", () => {
  assert.match(componentSource, /import \{ DxfViewer \} from 'dxf-viewer'/, "component should use the same dxf-viewer library as the web ERP");
  assert.match(componentSource, /import simplifiedChineseFontUrl from '\.\.\/assets\/fonts\/noto-sans-sc-chinese-simplified-400-normal\.woff'/, "component should keep CAD fonts out of the mini-program root static package");
  assert.match(componentSource, /new DxfViewer\(container/, "component should mount the viewer into its canvas container");
  assert.match(componentSource, /viewer\.Load\(\{ url: props\.url, fonts: PREVIEW_FONTS, progressCbk: onProgress \}\)/, "component should load the drawing blob with font support");
  assert.match(componentSource, /simplifiedChineseFontUrl/, "component should load the simplified-Chinese font for CAD text");
  assert.match(componentSource, /function fitView\(\)/, "component should offer fit-to-window");
  assert.match(componentSource, /function destroyViewer\(\)[\s\S]*?viewer\.Destroy\(\)/, "component should release the WebGL renderer when closed");
});

for (const [name, source] of [
  ["设计人员订单中心", aiConversationSource],
  ["设计主管订单中心", managerSource],
  ["设计上传图纸预览", uploadSource],
]) {
  test(`${name} previews DXF drawings on H5 instead of downloading them`, () => {
    assert.match(source, HELPER_IMPORT, `${name} should import the shared drawing preview helpers`);
    assert.match(source, COMPONENT_IMPORT, `${name} should only import the DXF viewer on H5`);
    assert.match(source, OVERLAY_TEMPLATE, `${name} should mount the DXF viewer overlay`);
    assert.match(
      source,
      /const dxfText = await blob\.text\(\)[\s\S]*?isDxfText\(dxfText\)[\s\S]*?dxfPreviewUrl\.value = URL\.createObjectURL\(new Blob\(\[dxfText\], \{ type: 'application\/dxf' \}\)\)/,
      `${name} should render CAD text as a DXF blob instead of triggering a browser download`
    );
    assert.match(
      source,
      /drawingResponseIsDxf\((res|response)\)[\s\S]*?小程序端暂不支持预览/,
      `${name} should explain CAD files instead of failing on mini-program openDocument`
    );
    assert.match(
      source,
      /if \(visible \|\| !dxfPreviewUrl\.value\) return[\s\S]*?URL\.revokeObjectURL\(dxfPreviewUrl\.value\)/,
      `${name} should release the preview blob URL when the viewer closes`
    );
    assert.doesNotMatch(source, /window\.open\(URL\.createObjectURL\(blob\), '_blank'\)/, `${name} should no longer open unknown drawing blobs as downloads`);
  });
}
