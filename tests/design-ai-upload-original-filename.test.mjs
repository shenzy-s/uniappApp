import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/design/aiConversation/index.vue", import.meta.url), "utf8");
const designApiSource = readFileSync(new URL("../pages/design/api/design/aiConversation.js", import.meta.url), "utf8");
const rootDesignApiSource = readFileSync(new URL("../api/design/aiConversation.js", import.meta.url), "utf8");
const managerApiSource = readFileSync(new URL("../pages/design/api/design/managerAiConversation.js", import.meta.url), "utf8");

test("design AI upload forwards the selected business filename", () => {
  assert.match(
    pageSource,
    /function designUploadOriginalFilename\(file = \{\}\)[\s\S]*?firstText\(file\.name,\s*file\.fileName,\s*file\.originalFilename,\s*file\.original_filename\)/,
    "page should resolve the user-selected filename from the file picker object"
  );
  assert.match(
    pageSource,
    /parseDesignUpload\(sessionId\.value,\s*file\.path \|\| file\.tempFilePath,\s*\{[\s\S]*?originalFilename:\s*designUploadOriginalFilename\(file\)[\s\S]*?\}\)/,
    "page should pass the selected filename alongside the temporary upload path"
  );
});

test("design AI upload APIs include originalFilename in multipart form data", () => {
  for (const source of [designApiSource, rootDesignApiSource, managerApiSource]) {
    assert.match(
      source,
      /formData:\s*\{[\s\S]*?sheetType:\s*normalized\.sheetType[\s\S]*?designOrderType:\s*normalized\.designOrderType[\s\S]*?designOrderSubType:\s*normalized\.designOrderSubType[\s\S]*?originalFilename:\s*firstNonEmptyText\(/,
      "parseDesignUpload should send originalFilename to the Agent upload endpoint"
    );
  }
});
