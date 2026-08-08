import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const pages = [
  read("pages/design/aiConversation/index.vue"),
  read("pages/design/managerAiConversation/index.vue"),
];

const expectedHardwareColumns = [
  ["item_name", "名称"],
  ["item_code_full", "编号"],
  ["spec_raw", "规格"],
  ["qty", "数量"],
  ["brand", "品牌"],
  ["material_type", "类型"],
  ["drawing_flag", "图纸"],
  ["accounting_price", "核算价格"],
  ["calculation_process", "计算过程"],
  ["remark", "备注"],
];

test("design AI upload previews use the Web hardware column contract", () => {
  for (const page of pages) {
    const block = page.match(
      /const DESIGN_IMPORT_HARDWARE_COLUMNS = \[([\s\S]*?)\n\]/,
    )?.[1];
    assert.ok(block, "hardware upload column definition should exist");
    assert.deepEqual(
      [...block.matchAll(/\{ key: '([^']+)', label: '([^']+)' \}/g)].map(
        (match) => [match[1], match[2]],
      ),
      expectedHardwareColumns,
    );
    assert.doesNotMatch(block, /attached_order_material_shape/);

    assert.match(
      page,
      /accounting_price:\s*designImportRowValue\(row,[\s\S]*?attached_order_total_price[\s\S]*?accounting_unit_price[\s\S]*?unit_price[\s\S]*?'核算价格'\)/,
    );
    assert.match(
      page,
      /calculation_process:\s*designImportRowValue\(row,[\s\S]*?calculation_process[\s\S]*?accounting_process[\s\S]*?'计算过程'\)/,
    );
  }
});

test("the order detail table remains separate from the upload preview", () => {
  for (const page of pages) {
    assert.match(page, /<text>序号<\/text>[\s\S]*?<text>闲置匹配<\/text>[\s\S]*?<text>状态<\/text>/);
    assert.match(page, /class="design-upload-card"/);
  }
});
