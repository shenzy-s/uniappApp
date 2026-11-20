import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pageSource = readFileSync(new URL("../pages/processor/aiConversation/index.vue", import.meta.url), "utf8");
const dialogSource = readFileSync(new URL("../pages/processor/components/processor-quote-dialog/processor-quote-dialog.vue", import.meta.url), "utf8");
const processorApiSource = readFileSync(new URL("../api/processor/processor.js", import.meta.url), "utf8");

test("processor inquiry todo opens the quote dialog without navigating to ERP", () => {
  assert.match(pageSource, /<processor-quote-dialog[\s\S]*:todo="activeQuoteTodo"[\s\S]*:open-request="quoteOpenRequest"/);
  assert.match(
    pageSource,
    /if \(todo\.todoType === 'inquiry_response'\) \{\s*activeQuoteTodo\.value = todo\s*quoteOpenRequest\.value \+= 1\s*return\s*\}/,
  );
  assert.doesNotMatch(pageSource, /processorQuoteDialog\.value\?\.open/);
  assert.doesNotMatch(
    pageSource,
    /inquiry_response:\s*['"]\/pages\/processor\/inquiry\/index/,
    "inquiry todos must not keep the page-navigation route",
  );
});

test("todo normalization keeps the identifiers required to load one invitation", () => {
  assert.match(pageSource, /refId:\s*row\.refId \?\? row\.ref_id/);
  assert.match(pageSource, /payload:\s*getRecord\(row\.payload\) \|\| \{\}/);
  assert.match(dialogSource, /payload\.invitationId \|\| payload\.invitation_id/);
  assert.match(dialogSource, /processorApi\.getInvitation\(invitationId\)/);
  assert.match(
    processorApiSource,
    /http\.get\(`\/entrust\/inquiry\/invitation\/\$\{encodeURIComponent\(invitationId\)\}`\)/,
    "the todo dialog must load the exact invitation instead of scanning a project-deduplicated list",
  );
  assert.match(
    dialogSource,
    /:\s*await processorApi\.listInvitations\(\)/,
    "legacy todos without invitationId should retain the inquiryId list fallback",
  );
  assert.match(dialogSource, /询价数据与当前待办不一致/);
  assert.match(dialogSource, /watch\(\s*\(\) => props\.openRequest/);
});

test("already-submitted quote errors invalidate and remove stale processor todos", () => {
  assert.match(dialogSource, /Number\(response\.code\) === 601/);
  assert.match(dialogSource, /message\.includes\('已提交报价'\)/);
  assert.match(dialogSource, /handleInvalidSubmittedQuote\(draftResponse\)/);
  assert.match(dialogSource, /stale:\s*true/);
  assert.match(pageSource, /processorTodos\.value = processorTodos\.value\.filter/);
});

test("inline dialog supports the complete quote workflow", () => {
  assert.match(dialogSource, /分项报价/);
  assert.match(dialogSource, /整单总价/);
  assert.match(dialogSource, /承诺交付日期/);
  assert.match(dialogSource, /processorApi\.saveDraftQuote/);
  assert.match(dialogSource, /processorApi\.submitQuote/);
  assert.match(dialogSource, /报价含税（默认勾选，取消则为不含税）/);
  assert.match(dialogSource, /quote_mode:\s*quoteMode\.value/);
  assert.match(dialogSource, /tax_included:\s*quoteForm\.taxIncluded/);
});

test("inline quote details match the processor web quote form", () => {
  for (const label of ["采购方目标报价", "报价截止", "要求交期", "所需工艺", "材质", "长 × 宽 × 高"]) {
    assert.match(dialogSource, new RegExp(label));
  }
  assert.match(dialogSource, /currentItem\.value\.our_quote_amount \?\? currentItem\.value\.ourQuoteAmount/);
  assert.match(dialogSource, /lineProcessesText\(line\)/);
  assert.match(dialogSource, /lineDimensionsText\(line\)/);
  assert.doesNotMatch(dialogSource, /参考\s*\{\{\s*formatMoney\(line\.total_amount\)/);
  assert.doesNotMatch(dialogSource, /保存草稿/);
  assert.doesNotMatch(pageSource, /@saved="handleQuoteHandled"/);
});
