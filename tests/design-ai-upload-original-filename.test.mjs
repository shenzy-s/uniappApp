import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/aiConversation/index.vue", import.meta.url), "utf8");
const managerPageSource = readFileSync(new URL("../pages/design/managerAiConversation/index.vue", import.meta.url), "utf8");
const designApiSource = readFileSync(new URL("../pages/design/api/design/aiConversation.js", import.meta.url), "utf8");
const rootDesignApiSource = readFileSync(new URL("../api/design/aiConversation.js", import.meta.url), "utf8");
const managerApiSource = readFileSync(new URL("../pages/design/api/design/managerAiConversation.js", import.meta.url), "utf8");
const rootManagerApiSource = readFileSync(new URL("../api/design/managerAiConversation.js", import.meta.url), "utf8");
const wechatUploadSource = readFileSync(new URL("../pages/design/utils/wechatUploadFile.js", import.meta.url), "utf8");

test("design AI upload forwards the selected business filename", () => {
  for (const source of [pageSource, managerPageSource]) {
    assert.match(
      source,
      /function designUploadOriginalFilename\(file = \{\}\)[\s\S]*?firstText\(file\.name,\s*file\.fileName,\s*file\.originalFilename,\s*file\.original_filename\)/,
      "page should resolve the user-selected filename from the file picker object"
    );
    assert.match(
      source,
      /parseDesignUpload\([^)]*file\.path \|\| file\.tempFilePath,\s*\{[\s\S]*?originalFilename:\s*designUploadOriginalFilename\(file\)[\s\S]*?\}\)/,
      "page should pass the selected filename alongside the temporary upload path"
    );
  }
});

test("design AI upload APIs use the resolved original filename for WeChat and multipart", () => {
  for (const source of [designApiSource, rootDesignApiSource, managerApiSource, rootManagerApiSource]) {
    assert.match(
      source,
      /const originalFilename = firstNonEmptyText\([\s\S]*?normalized\.originalFilename[\s\S]*?normalized\.fileName[\s\S]*?fileName:\s*originalFilename[\s\S]*?formData:\s*\{[\s\S]*?originalFilename/,
      "the selected filename should drive both the named WeChat copy and the Agent form field"
    );
  }
  assert.match(wechatUploadSource, /prepareNamedWechatUpload[\s\S]*?copyFile[\s\S]*?destPath:\s*namedFilePath/);
});
