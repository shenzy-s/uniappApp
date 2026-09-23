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
const standalonePage = read("pages/design/upload/index.vue");

const expectedHardwareColumns = [
  ["rowIndex", "NO."],
  ["item_code_full", "编码"],
  ["item_name", "名称"],
  ["spec_raw", "规格"],
  ["brand", "品牌"],
  ["outer_diameter", "外直径(∅)"],
  ["inner_diameter", "内直径(∅)"],
  ["length", "长(L)"],
  ["width", "宽(W)"],
  ["height", "厚(T)"],
  ["material_type", "类型"],
  ["paint_required", "喷漆要求"],
  ["qty", "请购数量"],
  ["drawing_flag", "预览"],
  ["material_mark", "材质"],
  ["effective_approved_unit_price", "有效已审批价"],
  ["accounting_unit_price", "核算单价"],
  ["accounting_amount", "核算金额"],
  ["total_price", "总价"],
  ["calculation_process", "计算过程"],
  ["remark", "备注"],
];

const expectedSteelColumns = [
  ["rowIndex", "NO."],
  ["item_code_full", "编码"],
  ["item_name", "名称"],
  ["material_mark", "材质"],
  ["spec_raw", "规格"],
  ["brand", "品牌"],
  ["outer_diameter", "外直径(∅)"],
  ["inner_diameter", "内直径(∅)"],
  ["length", "长(L)"],
  ["width", "宽(W)"],
  ["height", "厚(T)"],
  ["material_type", "材料类型"],
  ["qty", "请购数量"],
  ["unit", "单位"],
  ["milling_surface", "铣面"],
  ["grinding", "研磨"],
  ["chamfer_c", "倒角C"],
  ["heat_treatment", "热处理"],
  ["hardness", "硬度"],
  ["density", "密度"],
  ["unit_weight", "单件毛重"],
  ["weight", "重量"],
  ["post_treatment", "时效处理"],
  ["angle_degree", "角度"],
  ["deep_cooling", "深冷"],
  ["unit_price", "材料单价"],
  ["material_amount", "材料金额"],
  ["process_unit_price", "工艺单价"],
  ["process_amount", "工艺金额"],
  ["total_price", "总金额"],
  ["calculation_process", "计算过程"],
  ["processing_technology", "加工工艺"],
  ["tolerance_tier", "公差档位"],
  ["length_allowed_range", "长度允许范围"],
  ["width_allowed_range", "宽度允许范围"],
  ["thickness_allowed_range", "厚度允许范围"],
  ["diagonal_tolerance", "对角公差"],
  ["remark", "备注"],
  ["scrap_match_summary", "闲置料匹配"],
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

    assert.doesNotMatch(page, /accounting_price|核算价格/);
    assert.match(page, /paint_required:\s*isHardware\s*\?\s*designUploadPaintRequirementLabel\(row\)/);
    assert.match(page, /effective_approved_unit_price:\s*isHardware\s*\?[\s\S]*?hardware_effective_approved_unit_price/);
    assert.match(page, /accounting_unit_price:\s*isHardware\s*\?[\s\S]*?hardware_accounting_unit_price/);
    assert.match(page, /accounting_amount:\s*isHardware\s*\?[\s\S]*?hardware_accounting_amount/);
    assert.match(page, /const displayRow = designImportRowSource\(row\)/);
    assert.match(page, /Object\.prototype\.hasOwnProperty\.call\(displayRow, column\.key\)/);
    assert.match(page, /value = hasDisplayField\s*\?\s*displayRow\[column\.key\]/);
    assert.match(
      page,
      /const calculationProcess = designUploadPreviewCalculationProcessValue\(row\)[\s\S]*?calculation_process:\s*calculationProcess/,
    );
    assert.match(
      page,
      /designImportRowValue\(row,[\s\S]*?calculation_process[\s\S]*?accounting_process[\s\S]*?'计算过程'\)/,
    );
    assert.match(page, /const idleColumns = (?:stockPrepare\s*\?\s*\[\]\s*:\s*)?\[\{ key: 'idle_quantity', label: '闲置匹配' \}, \{ key: 'purchase_quantity', label: '采购数量' \}\]/)
    assert.match(page, /const insertAt = quantityIndex >= 0 \? quantityIndex \+ 1 : columns.length/)
    assert.match(page, /cache\.columns = \[\.\.\.columns\.slice\(0, insertAt\), \.\.\.idleColumns, \.\.\.columns\.slice\(insertAt\)\]/)
    assert.match(page, /return cache\.columns/)
  }
});

test("design AI upload previews keep the complete Web steel column contract", () => {
  for (const page of pages) {
    const block = page.match(
      /const DESIGN_IMPORT_STEEL_COLUMNS = \[([\s\S]*?)\n\]/,
    )?.[1];
    assert.ok(block, "steel upload column definition should exist");
    assert.deepEqual(
      [...block.matchAll(/\{ key: '([^']+)', label: '([^']+)' \}/g)].map(
        (match) => [match[1], match[2]],
      ),
      expectedSteelColumns,
    );
    assert.doesNotMatch(
      block,
      /steel_price_id|steel_base_unit_price|steel_surcharge|steel_aging|steel_long_fee|steel_split_weight|final_price_source/,
    );
    assert.match(page, /column\.key === 'scrap_match_summary'/);
    if (page.includes('stock_prepare')) {
      assert.match(page, /const stockPrepare = isStockPrepareSheetType\(sheetType\)/)
      assert.match(page, /\.filter\(\(column\) => !stockPrepare \|\| column\.key !== 'scrap_match_summary'\)/);
    } else {
      assert.match(page, /\.filter\(\(column\) => column\.key !== 'scrap_match_summary'\)/);
    }
    assert.match(page, /designImportSteelIdleMatchText\(row\)/);
    assert.match(page, /const value = designImportRowValue\(row, column\.key\)/);
    assert.match(page, /designImportRowValue\(row, 'scrap_match_candidates'/);
    assert.match(page, /milling_surface_required/);
    assert.match(page, /grinding_required/);
    assert.match(page, /chamferCRequired/);
    assert.match(page, /lengthToleranceRange/);
    assert.match(page, /diagonalToleranceValue/);
  }
});

test('standalone stock prepare hides idle matching and purchase quantity fields', () => {
  for (const label of ['闲置匹配', '采购数量']) {
    const matches = standalonePage.match(new RegExp(
      `<view v-if="!isStockPrepareSheetType\\(sheetType\\)" class="field-cell">\\s*<text>${label}<\\/text>`,
      'g',
    )) || []
    assert.equal(matches.length, 2, `${label} should be hidden in both quantity blocks`)
  }
})

test("design AI upload type inference avoids using dimensions as a steel-only marker", () => {
  for (const page of pages) {
    assert.match(page, /const steelOnlyFields = \[/);
    assert.doesNotMatch(page, /\['material_mark', 'materialMark', 'milling_surface',[\s\S]*?'width', 'height', 'length'\]/);
    assert.match(page, /designImportRowValue\(row, 'sheetType', 'sheet_type', 'sheetTypeLabel', 'sheet_type_label'\)/);
    assert.match(page, /material_category', 'materialCategory', 'material_category_label', 'materialCategoryLabel'/);
  }
});

test("design AI hardware type columns follow the Web field priority", () => {
  for (const page of pages) {
    assert.match(page, /designUploadPreviewHardwareTypeValue/)
    assert.match(page, /value = designImportHardwareTypeValue\(displayRow\)/)
    assert.match(page, /function designImportHardwareTypeValue\(row = \{\}\)/)
  }
})

test("the order detail table remains separate from the upload preview", () => {
  for (const page of pages) {
    assert.match(page, /<text>序号<\/text>[\s\S]*?<text>闲置匹配<\/text>[\s\S]*?<text>状态<\/text>/);
    assert.match(page, /class="design-upload-card"/);
  }
});
