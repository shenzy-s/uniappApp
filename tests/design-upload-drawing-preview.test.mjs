import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pageSource = readFileSync(new URL('../pages/design/upload/index.vue', import.meta.url), 'utf8')

test('design upload mobile previews hardware drawings like the web page', () => {
  assert.match(pageSource, /v-if="(?:!isStockPrepareSheetType\(sheetType\) && )?canPreviewDrawing\(item\)"[\s\S]*?@click\.stop="previewDrawing\(item\)"/, 'rows with drawings should expose a preview action')
  assert.match(pageSource, /drawing_preview_url[\s\S]*drawingPreviewUrl/, 'preview should support snake_case and camelCase response fields')
  assert.match(pageSource, /drawing_source[\s\S]*drawingSource/, 'preview should support both drawing source field styles')
  assert.match(pageSource, /source === '附图订购'[\s\S]*\/entrust\/drawing\/preview-file\//, 'attached-order drawings should use the drawing preview endpoint')
  // The backend dropped standard-drawing-preview and misumi-drawing-preview and
  // now ships drawing_preview_url with the parse result instead.
  assert.doesNotMatch(pageSource, /\/design\/upload\/misumi-drawing-preview/, 'the retired Misumi preview endpoint must not be called')
  assert.doesNotMatch(pageSource, /\/design\/upload\/standard-drawing-preview/, 'the retired standard drawing preview endpoint must not be called')
  assert.match(pageSource, /drawingStatus !== 'has_drawing'\) return false/, 'preview should require a row that claims a drawing')
  assert.match(pageSource, /accessStatus === 'unavailable'\) return false/, 'preview should skip rows whose drawing file is unreachable')
  assert.match(pageSource, /downloadDrawingFileCompat\([\s\S]*Authorization:\s*`Bearer \$\{token\}`/, 'drawing downloads should carry the current login token')
  assert.match(pageSource, /uni\.previewImage\(\{[\s\S]*current:\s*filePath[\s\S]*urls:\s*\[filePath\]/, 'downloaded image drawings should open in the native image preview')
})

test('design upload mobile keeps the web form and hardware accounting contract', () => {
  assert.match(pageSource, /\{ text: '改模', value: 'repair_other' \}/, 'mobile should submit the canonical web repair order type')
  assert.match(pageSource, /purchaseReason:\s*payloadValue\(rawSource, 'purchaseReason', 'purchase_reason'\) \?\? ''/, 'parse results should retain wrapped purchase reasons')
  assert.match(pageSource, /remark:\s*source\.remark \?\? ''/, 'parse results should retain the request remark')
  assert.match(pageSource, /purchaseReason:\s*isStockPrepare \? '' : \(currentCard\.purchaseReason \|\| ''\)[\s\S]*remark:\s*currentCard\.remark \|\| ''/, 'confirm import should submit purchase reason and remark')
  assert.match(pageSource, /designUploadMoldCode\(currentCard\)[\s\S]*trimText\(currentCard\.expectedDate\)/, 'authoritative mold and expected date should be required before approval')
  assert.match(pageSource, /isStockPrepareSheetType\(currentCard\.sheetType \|\| sheetType\.value\)\s*\|\|\s*currentCard\.designOrderType !== 'repair_other'\s*\|\|\s*trimText\(currentCard\.purchaseReason\)/, 'repair imports should require a purchase reason')
  assert.match(pageSource, /<text class="label">交期[\s\S]*v-model="currentCard\.remark"/, 'the upload form should render expected date and remark controls')
  assert.match(pageSource, /purchaseReasonOptions[\s\S]*customer_change[\s\S]*other_abnormal/, 'purchase reason options should match the web page')
  assert.match(pageSource, /请购数量[\s\S]*闲置匹配[\s\S]*采购数量/, 'hardware rows should show all quantity stages')
  assert.match(pageSource, /核算单价[\s\S]*核算金额[\s\S]*总价[\s\S]*计算过程/, 'hardware rows should show the web accounting fields')
  assert.match(pageSource, /附图材质[\s\S]*附图类型[\s\S]*attachedOrderShapeOptions/, 'attached-order rows should expose the material and shape selector')
  assert.match(pageSource, /function handleAttachedOrderShapeChange[\s\S]*item\.attached_order_material_shape = value[\s\S]*item\.attachedOrderMaterialShape = value/, 'shape selection should update both backend field aliases')
  assert.match(pageSource, /自动核算条件[\s\S]*圆料判断依据[\s\S]*根据加工说明判断/, 'hardware preview should include the web accounting rules')
})

test('design upload mobile keeps the web steel preview and calculation contract', () => {
  assert.match(pageSource, /materialShapeOptions\s*=\s*\['方料', '圆料', '圆环料'\]/, 'steel material shapes should match the web selector')
  assert.match(pageSource, /请购数量[\s\S]*闲置匹配[\s\S]*采购数量[\s\S]*材料类型/, 'steel rows should show all quantity stages and the material shape')
  assert.match(pageSource, /外直径\(∅\)[\s\S]*内直径\(∅\)[\s\S]*长\(L\)[\s\S]*宽\(W\)[\s\S]*厚\(T\)[\s\S]*密度/, 'steel rows should expose all editable dimensions and density')
  assert.match(pageSource, /热处理[\s\S]*单件毛重\(KG\)[\s\S]*总重量\(KG\)[\s\S]*加工工艺[\s\S]*品牌/, 'steel rows should expose processing, weight and brand fields')
  assert.match(pageSource, /heatTreatmentOptions[\s\S]*普通[\s\S]*真空[\s\S]*深冷/, 'heat treatment choices should match the web page')
  assert.match(pageSource, /brandOptions[\s\S]*国产[\s\S]*进口/, 'steel brand choices should match the web page')
  assert.match(pageSource, /function handleMaterialShapeChange[\s\S]*item\.material_shape = value[\s\S]*item\.material_type = value[\s\S]*recalculateSteelRow\(item\)/, 'material shape changes should update backend fields and recalculate')
  assert.match(pageSource, /function recalculateSteelRow[\s\S]*Math\.PI[\s\S]*volume \* density \/ 1_000_000[\s\S]*item\.unit_weight[\s\S]*item\.weight[\s\S]*recalculateSteelPricing\(item\)/, 'steel dimensions should recalculate specification, unit weight, total weight and price')
  assert.match(pageSource, /function handleSteelQuantityChange[\s\S]*_scrap_reserved_quantity[\s\S]*_scrap_purchase_quantity_after_deduction[\s\S]*currentCard\.totalQuantity/, 'steel quantity changes should keep idle matching and totals synchronized')
})

test('design upload mobile retains steel technical requirements from the workbook', () => {
  assert.match(pageSource, /techRequirements:\s*null[\s\S]*technicalRequirements:\s*\[\]/, 'the upload card should store both technical requirement response styles')
  assert.match(pageSource, /source\.techRequirements[\s\S]*source\.tech_requirements/, 'normalization should accept both top-level requirement aliases')
  assert.match(pageSource, /row\?\.techRequirements \|\| row\?\.tech_requirements/, 'normalization should accept both row-level requirement aliases')
  assert.match(pageSource, /source\.technicalRequirements \?\? source\.technical_requirements/, 'normalization should accept both technical requirement line aliases')
  assert.match(pageSource, /row\.tech_requirements = cloneSteelTechRequirements\(techRequirements\)/, 'technical requirements should remain attached to rows submitted for import')
  assert.match(pageSource, /技术要求[\s\S]*steelTechnicalRequirementLines[\s\S]*公差表[\s\S]*长度公差[\s\S]*厚度公差[\s\S]*对角公差/, 'steel preview should render workbook requirements and the tolerance table')
  assert.match(pageSource, /500\(含\)以下[\s\S]*500-800\(含\)[\s\S]*800以上/, 'steel preview should have the same default tolerance rows as the web page')
})
