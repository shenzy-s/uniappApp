import { syncDrawingMatchFlags } from './drawingCorrection'

const MATERIAL_SHAPES = ['方料', '圆料', '圆环料']

export const DESIGN_UPLOAD_STEEL_SHAPE_OPTIONS = MATERIAL_SHAPES
export const DESIGN_UPLOAD_HARDWARE_SHAPE_OPTIONS = ['方料', '圆料', '待确认', '未识别']
export const DESIGN_UPLOAD_EDITOR_BRAND_OPTIONS = ['国产', '进口']
export const DESIGN_UPLOAD_EDITOR_HEAT_TREATMENT_OPTIONS = ['未选择', '普通', '真空', '深冷']
export const DESIGN_UPLOAD_EDITOR_AGING_OPTIONS = ['是', '否']
const DESIGN_UPLOAD_HARDWARE_SYSTEM_PRICE_SOURCE_PREFIXES = ['hardware_price:', 'procure_hardware_price:']

function isSteelLikeSheetType(sheetType = '') {
  return ['steel', 'stock_prepare'].includes(String(sheetType || '').trim().toLowerCase())
}

// Upload responses use both the original CSV headers and the normalized API
// names. Keep the fallback rules here so pricing, editing, and rendering use
// the same value when a response mixes those two shapes.
const DESIGN_UPLOAD_PREVIEW_VALUE_ALIASES = {
  rowIndex: ['row_index', 'rowNo', 'row_no', 'seq', '序号', 'NO.', 'NO'],
  item_code_full: ['itemCodeFull', 'hardwareItemCode', 'hardware_item_code', 'steelItemCode', 'steel_item_code', 'item_code', 'itemCode', 'material_no', 'materialNo', 'part_no', 'partNo', 'code', '编号', '编码', '料号', '代码'],
  item_name: ['itemName', 'hardwareItemName', 'hardware_item_name', 'steelItemName', 'steel_item_name', 'material_name', 'materialName', 'part_name', 'partName', 'name', '名称', '品名', '物料名称', '零件名称'],
  spec_raw: ['specRaw', 'hardwareSpec', 'hardware_spec', 'steelSpec', 'steel_spec', 'specification', 'spec', 'model', 'size', '规格', '规格型号', '型号', '尺寸'],
  material_mark: ['materialMark', 'hardwareMaterialMark', 'hardware_material_mark', 'steelMaterialMark', 'steel_material_mark', 'attached_order_material_mark', 'attachedOrderMaterialMark', 'material', 'mark', 'steel_mark', 'steelMark', '材质', '材料', '材料牌号'],
  material_type: ['materialType', 'hardwareMaterialType', 'hardware_material_type', 'steelMaterialType', 'steel_material_type', 'material_shape', 'materialShape', 'hardware_type', 'hardwareType', 'drawing_part_category', 'drawingPartCategory', 'type', '类型', '材料类型', '材料形状', '材质类型', '料型'],
  material_category: ['materialCategory', 'material_category_label', 'materialCategoryLabel', '类别', '物料类别'],
  qty: ['quantity', 'hardwareQty', 'hardware_qty', 'steelQty', 'steel_qty', 'num', '请购数量', '数量', '数量(PCS)', 'PCS', '用量'],
  quantity: ['qty', 'hardwareQty', 'hardware_qty', 'steelQty', 'steel_qty', 'num', '请购数量', '数量', '数量(PCS)', 'PCS', '用量'],
  purchase_quantity: ['purchaseQuantity', 'purchase_qty', 'purchaseQty', 'purchase_quantity_after_deduction', 'purchaseQuantityAfterDeduction', '采购数量', '采购量'],
  purchaseQuantity: ['purchase_quantity', 'purchase_qty', 'purchaseQty', 'purchase_quantity_after_deduction', 'purchaseQuantityAfterDeduction', '采购数量', '采购量'],
  unit: ['hardwareUnit', 'hardware_unit', 'steelUnit', 'steel_unit', 'unitName', 'unit_name', '单位'],
  brand: ['hardwareBrand', 'hardware_brand', 'steelBrand', 'steel_brand', '品牌', '原厂标识', '原厂标记'],
  outer_diameter: ['outerDiameter', 'hardwareOuterDiameter', 'hardware_outer_diameter', 'steelOuterDiameter', 'steel_outer_diameter', '外径', '外直径', '外直径(∅)', '外直径(Φ)', 'OD'],
  inner_diameter: ['innerDiameter', 'hardwareInnerDiameter', 'hardware_inner_diameter', 'steelInnerDiameter', 'steel_inner_diameter', '内径', '内直径', '内直径(∅)', '内直径(Φ)', 'ID'],
  length: ['hardwareLength', 'hardware_length', 'steelLength', 'steel_length', '长', '长(L)', '长度', 'L'],
  width: ['hardwareWidth', 'hardware_width', 'steelWidth', 'steel_width', '宽', '宽(W)', '宽度', 'W'],
  height: ['thickness', 'hardwareHeight', 'hardware_height', 'steelHeight', 'steel_height', '厚', '厚(T)', '厚度', 'T'],
  density: ['steelDensity', 'steel_density', '密度'],
  weight: ['totalWeight', 'total_weight', 'grossWeight', 'gross_weight', 'steelWeight', 'steel_weight', 'weightValue', 'weight_value', '重量', '总重量'],
  unit_weight: ['unitWeight', 'unitGrossWeight', 'unit_gross_weight', 'steelUnitWeight', 'steel_unit_weight', 'unitWeightKg', 'unit_weight_kg', '单件毛重', '单重'],
  heat_treatment: ['heatTreatment', 'steelHeatTreatment', 'steel_heat_treatment', 'heat_treat', '热处理'],
  post_treatment: ['postTreatment', 'steelPostTreatment', 'steel_post_treatment', 'aging', 'agingTreatment', 'aging_treatment', '后处理', '时效处理', '时效'],
  milling_surface: ['millingSurface', 'milling', 'milling_surface_required', 'millingSurfaceRequired', '铣面', 'MILLING', 'MILLING SURFACE'],
  grinding: ['grinding', 'grind', 'grinding_required', 'grindingRequired', '研磨', 'GRINDING'],
  chamfer_c: ['chamferC', 'chamfer', 'chamfer_c_required', 'chamferCRequired', '倒角C', '倒角', 'CHAMFER C', 'CHAMFERC'],
  hardness: ['hardness', 'hardnessValue', 'hardness_value', 'hrc', 'HRC', '硬度'],
  angle_degree: ['angleDegree', 'angle', 'degree', 'angleValue', 'angle_value', '度数', '角度'],
  deep_cooling: ['deepCooling', 'deep_cooling_required', 'deepCoolingRequired', '深冷'],
  processing_technology: ['processingTechnology', 'steelProcessingTechnology', 'steel_processing_technology', 'processing', 'technology', 'processTechnology', '工艺', '加工工艺'],
  tolerance_tier: ['toleranceTier', 'tolerance_tier', 'toleranceLevel', 'tolerance_level', '公差档位'],
  length_allowed_range: ['lengthAllowedRange', 'length_allowed_range', 'lengthToleranceRange', 'length_tolerance_range', '长度允许范围'],
  width_allowed_range: ['widthAllowedRange', 'width_allowed_range', 'widthToleranceRange', 'width_tolerance_range', '宽度允许范围'],
  thickness_allowed_range: ['thicknessAllowedRange', 'thickness_allowed_range', 'thicknessToleranceRange', 'thickness_tolerance_range', '厚度允许范围'],
  diagonal_tolerance: ['diagonalTolerance', 'diagonal_tolerance', 'diagonalToleranceValue', 'diagonal_tolerance_value', '对角公差'],
  paint_required: ['paintRequired', 'hardwarePaintRequired', 'hardware_paint_required', '喷漆要求', '是否喷漆'],
  drawing_id: ['drawingId', 'drawing_resource_id', 'drawingResourceId', '图纸ID'],
  drawing_status: ['drawingStatus', 'drawing_status_label', 'drawingStatusLabel', 'drawing_access_status', 'drawingAccessStatus', 'has_drawing', 'hasDrawing', '图纸状态'],
  drawing_flag: ['drawingFlag', 'drawingStatus', 'drawingStatusLabel', 'drawing_status_label', 'has_drawing', 'hasDrawing', '图纸状态'],
  drawing_match: ['drawingMatch', 'drawing_match_status', 'drawingMatchStatus', '图纸匹配'],
  drawing_source: ['drawingSource', '图纸来源'],
  drawing_name: ['drawingName', '图纸名称'],
  drawing_file_name: ['drawingFileName', '图纸文件'],
  drawing_file_path: ['drawingFilePath', '图纸路径'],
  drawing_preview_url: ['drawingPreviewUrl', '图纸预览'],
  drawing_download_url: ['drawingDownloadUrl', '图纸下载'],
  drawing_part_category: ['drawingPartCategory', '图纸分类'],
  drawing_dimension_match: ['drawingDimensionMatch', '图纸尺寸匹配'],
  drawing_material_shape_match: ['drawingMaterialShapeMatch', '图纸材料形状匹配'],
  drawing_quantity_match: ['drawingQuantityMatch', '图纸数量匹配'],
  effective_approved_unit_price: ['effectiveApprovedUnitPrice', 'effectiveApprovedPrice', 'effective_approved_price', 'hardwareEffectiveApprovedUnitPrice', 'hardware_effective_approved_unit_price', 'approved_unit_price', 'approvedUnitPrice', '有效已审批价'],
  effective_approved_total_price: ['effectiveApprovedTotalPrice', 'hardwareEffectiveApprovedTotalPrice', 'hardware_effective_approved_total_price', 'effective_approved_total_amount', 'effectiveApprovedTotalAmount', '有效已审批总价'],
  accounting_unit_price: ['accountingUnitPrice', 'hardwareAccountingUnitPrice', 'hardware_accounting_unit_price', '内部核算单价', '核算单价'],
  accounting_amount: ['accountingAmount', 'hardwareAccountingAmount', 'hardware_accounting_amount', 'attached_order_accounting_amount', 'attachedOrderAccountingAmount', '核算金额'],
  unit_price: ['unitPrice', 'material_unit_price', 'materialUnitPrice', 'steelMaterialUnitPrice', 'steel_material_unit_price', 'hardwareUnitPrice', 'hardware_unit_price', '材料单价'],
  material_amount: ['materialAmount', 'steelMaterialAmount', 'steel_material_amount', '材料金额'],
  process_unit_price: ['processUnitPrice', 'steelProcessUnitPrice', 'steel_process_unit_price', 'process_price', 'processPrice', '工艺单价'],
  process_amount: ['processAmount', 'steelProcessAmount', 'steel_process_amount', '工艺金额'],
  steel_price_id: ['steelPriceId', 'ERP钢料价格ID', '钢料价格ID'],
  steel_price_supplier_binding_id: ['steelPriceSupplierBindingId', '钢料价格供应商绑定ID'],
  steel_base_unit_price: ['steelBaseUnitPrice', '钢料基础单价', '基础单价'],
  steel_base_amount: ['steelBaseAmount', '钢料基础金额', '基础金额'],
  steel_surcharge_rule_ids: ['steelSurchargeRuleIds', '钢料附加费规则ID'],
  steel_surcharge_piece_fee: ['steelSurchargePieceFee', '钢料附加费单件费用', '附加费单件费用'],
  steel_surcharge_amount: ['steelSurchargeAmount', '钢料附加费金额', '附加费金额'],
  steel_aging_price_id: ['steelAgingPriceId', '钢料时效价格ID', '时效价格ID'],
  steel_aging_unit_price: ['steelAgingUnitPrice', '钢料时效单价', '时效单价'],
  steel_aging_amount: ['steelAgingAmount', '钢料时效金额', '时效金额'],
  steel_aging_partner_id: ['steelAgingPartnerId', '钢料时效供应商ID'],
  steel_aging_partner_name: ['steelAgingPartnerName', '钢料时效供应商', '时效供应商'],
  steel_long_fee_rule_id: ['steelLongFeeRuleId', '钢料长条费规则ID'],
  steel_long_fee_price: ['steelLongFeePrice', '钢料长条费单价', '长条费单价'],
  steel_long_fee_amount: ['steelLongFeeAmount', '钢料长条费金额', '长条费金额'],
  steel_split_weight: ['steelSplitWeight', '钢料计价重量', '计价重量'],
  total_price: ['totalPrice', 'total_amount', 'totalAmount', 'hardwareTotalPrice', 'hardwareTotalAmount', 'hardware_total_price', 'hardware_total_amount', 'steelTotalAmount', 'steel_total_amount', 'finalTotalPrice', 'final_total_price', '总价', '总金额', '核价金额'],
  calculation_process: ['calculationProcess', 'hardwareCalculationProcess', 'hardware_calculation_process', 'steelCalculationProcess', 'steel_calculation_process', 'accounting_process', 'accountingProcess', 'price_calculation_process', 'priceCalculationProcess', 'calculationProcessText', 'calculation_process_text', 'processText', 'process_text', 'formulaText', 'formula_text', 'formulaLines', 'formula_lines', 'calculationLines', 'calculation_lines', 'lines', 'items', 'steps', 'details', '计算过程', '核算过程', '价格计算过程'],
  price_formula: ['priceFormula', 'hardwarePriceFormula', 'hardware_price_formula', 'calculation_formula', 'calculationFormula', 'price_formula_text', 'priceFormulaText', 'calculationFormulaText', 'calculation_formula_text', 'formulaText', 'formula_text', 'formula', 'expression', 'equation', '公式', '价格公式'],
  price_source: ['priceSource', 'price_source_label', 'priceSourceLabel', 'hardwarePriceSource', 'hardware_price_source', '供应商来源', '价格来源'],
  final_price_source: ['finalPriceSource', 'supplierFinalPriceSource', 'supplier_final_price_source', '最终价格来源'],
  final_approved_unit_price: ['finalApprovedUnitPrice', 'supplier_final_approved_unit_price', 'supplierFinalApprovedUnitPrice', 'supplier_approved_unit_price', 'supplierApprovedUnitPrice', '最终审批价', '供应商最终审批价', '供应商审批报价'],
  final_total_price: ['finalTotalPrice', 'supplier_final_approved_total_price', 'supplierFinalApprovedTotalPrice', 'supplier_approved_total_price', 'supplierApprovedTotalPrice', 'approved_total_price', 'approvedTotalPrice', '最终总价', '供应商最终审批总价'],
  supplier_name: ['supplierName', 'hardware_price_supplier_name', 'hardwarePriceSupplierName', '供应商'],
  supplier_id: ['supplierId', '供应商ID'],
  supplier_source: ['supplierSource', '供应商来源'],
  hardware_price_match_status: ['hardwarePriceMatchStatus', '五金价格匹配状态'],
  hardware_price_id: ['hardwarePriceId', 'price_id', 'priceId', '价格ID'],
  hardware_price_supplier_name: ['hardwarePriceSupplierName', '供应商名称'],
  paint_pricing_status: ['paintPricingStatus', '喷漆计价状态'],
  approved_price_includes_paint: ['approvedPriceIncludesPaint', '审批价含喷漆'],
  no_double_paint: ['noDoublePaint', '不重复叠加喷漆'],
  scrap_match_summary: ['scrapMatchSummary', 'idleScrapResultLabel', 'idle_scrap_result_label', '闲置料匹配'],
  scrap_match_candidates: ['scrapMatchCandidates', 'idleMatchCandidates', 'idle_match_candidates', '闲置料候选'],
  scrap_decision: ['scrapDecision', 'scrap_decision', '闲置料决策'],
  scrap_decision_status: ['scrapDecisionStatus', 'scrap_decision_status', '闲置料决策状态'],
  scrap_reserved_quantity: ['scrapReservedQuantity', 'scrap_reserved_quantity', 'usedQuantity', 'used_quantity', '闲置匹配数量'],
  scrap_purchase_quantity_after_deduction: ['purchaseQuantityAfterDeduction', 'purchase_quantity_after_deduction', '闲置扣减后采购数量'],
  remark: ['note', 'hardwareRemark', 'hardware_remark', 'steelRemark', 'steel_remark', '备注', '说明'],
}

const DESIGN_UPLOAD_CALCULATION_PROCESS_KEYS = [
  'hardwareCalculationProcess',
  'hardware_calculation_process',
  'steelCalculationProcess',
  'steel_calculation_process',
  'accountingProcess',
  'accounting_process',
  'calculationProcess',
  'calculation_process',
  'calculationProcessText',
  'calculation_process_text',
  'processText',
  'process_text',
  'formulaText',
  'formula_text',
  'formulaLines',
  'formula_lines',
  'calculationLines',
  'calculation_lines',
  'lines',
  'items',
  'steps',
  'details',
  '计算过程',
  '核算过程',
  '价格计算过程',
]
const DESIGN_UPLOAD_PRICE_FORMULA_KEYS = [
  'hardwarePriceFormula',
  'hardware_price_formula',
  'priceFormula',
  'price_formula',
  'calculation_formula',
  'calculationFormula',
  'calculationFormulaText',
  'calculation_formula_text',
  'formulaText',
  'formula_text',
  'formula',
  'expression',
  'equation',
  '价格公式',
]

const DESIGN_UPLOAD_CALCULATION_PROCESS_PRIORITY = [
  'hardwareCalculationProcess',
  'hardware_calculation_process',
  'steelCalculationProcess',
  'steel_calculation_process',
  'calculation_process',
  'calculationProcess',
  'accounting_process',
  'accountingProcess',
  'calculationProcessText',
  'calculation_process_text',
  'processText',
  'process_text',
  'formulaText',
  'formula_text',
  'formulaLines',
  'formula_lines',
  'calculationLines',
  'calculation_lines',
  'lines',
  'items',
  'steps',
  'details',
  '计算过程',
  '核算过程',
  '价格计算过程',
]

const DESIGN_UPLOAD_PRICE_FORMULA_PRIORITY = [
  'hardwarePriceFormula',
  'hardware_price_formula',
  'priceFormula',
  'price_formula',
  'calculation_formula',
  'calculationFormula',
  'calculationFormulaText',
  'calculation_formula_text',
  'price_formula_text',
  'priceFormulaText',
  'formulaText',
  'formula_text',
  'formula',
  'expression',
  'equation',
  '公式',
  '价格公式',
]

function expandedPreviewKeys(keys = []) {
  return Array.from(new Set(keys.flatMap((key) => [key, ...(DESIGN_UPLOAD_PREVIEW_VALUE_ALIASES[key] || [])])))
}

function orderedCalculationKeys(keys = [], priority = []) {
  const expanded = expandedPreviewKeys(keys)
  const available = new Set(expanded)
  return [
    ...priority.filter((key) => available.has(key)),
    ...expanded.filter((key) => !priority.includes(key)),
  ]
}

function normalizedCalculationKey(value) {
  return String(value ?? '').replace(/_/g, '').toLowerCase()
}

export function designUploadPreviewBrandOptions(value) {
  const current = text(value)
  return current && !DESIGN_UPLOAD_EDITOR_BRAND_OPTIONS.includes(current)
    ? [current, ...DESIGN_UPLOAD_EDITOR_BRAND_OPTIONS]
    : DESIGN_UPLOAD_EDITOR_BRAND_OPTIONS
}

const COLUMN_FIELDS = {
  qty: 'quantity',
  quantity: 'quantity',
  num: 'quantity',
  '请购数量': 'quantity',
  '数量': 'quantity',
  '数量(PCS)': 'quantity',
  '采购数量': 'quantity',
  steel_qty: 'quantity',
  hardware_qty: 'quantity',
  material_shape: 'shape',
  materialShape: 'shape',
  material_type: 'shape',
  materialType: 'shape',
  steel_material_type: 'shape',
  hardware_type: 'shape',
  outer_diameter: 'outer_diameter',
  outerDiameter: 'outer_diameter',
  '外径': 'outer_diameter',
  '外直径': 'outer_diameter',
  steel_outer_diameter: 'outer_diameter',
  hardware_outer_diameter: 'outer_diameter',
  inner_diameter: 'inner_diameter',
  innerDiameter: 'inner_diameter',
  '内径': 'inner_diameter',
  '内直径': 'inner_diameter',
  steel_inner_diameter: 'inner_diameter',
  hardware_inner_diameter: 'inner_diameter',
  length: 'length',
  '长': 'length',
  '长度': 'length',
  steel_length: 'length',
  hardware_length: 'length',
  width: 'width',
  '宽': 'width',
  '宽度': 'width',
  steel_width: 'width',
  hardware_width: 'width',
  height: 'height',
  thickness: 'height',
  '厚': 'height',
  '厚度': 'height',
  steel_height: 'height',
  hardware_height: 'height',
  density: 'density',
  steel_density: 'density',
  heat_treatment: 'heat_treatment',
  heatTreatment: 'heat_treatment',
  steel_heat_treatment: 'heat_treatment',
  post_treatment: 'post_treatment',
  postTreatment: 'post_treatment',
  steel_post_treatment: 'post_treatment',
  brand: 'brand',
  '品牌': 'brand',
  steel_brand: 'brand',
  hardware_brand: 'brand',
}

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

function normalizedPreviewSourceKey(value) {
  return String(value ?? '').replace(/^\uFEFF/, '').trim().toLowerCase()
}

function sourceValue(source, key) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return undefined
  if (Object.prototype.hasOwnProperty.call(source, key)) return source[key]
  const targetKey = normalizedPreviewSourceKey(key)
  const matchedKey = Object.keys(source).find((candidate) => normalizedPreviewSourceKey(candidate) === targetKey)
  return matchedKey === undefined ? undefined : source[matchedKey]
}

const DESIGN_UPLOAD_PREVIEW_ENRICHED_KEY_PATTERN = /(?:calculation|formula|price|amount|total|approved|accounting|drawing|scrap|supplier|paint_pricing|unit_price|process_amount)/i
const DESIGN_UPLOAD_PREVIEW_NESTED_SOURCE_KEYS = [
  'parseResult',
  'parse_result',
  'previewRows',
  'preview_rows',
  'pricing',
  'pricingResult',
  'pricing_result',
  'enriched',
  'enrichment',
  'enrichedRow',
  'enriched_row',
  'price',
  'priceInfo',
  'price_info',
  'calculation',
  'calculationResult',
  'calculation_result',
  'calculationDetails',
  'calculation_details',
  'calculationSteps',
  'calculation_steps',
  'formula',
  'formulaText',
  'formula_text',
  'formulas',
  'formulaLines',
  'formula_lines',
  'formulaDetails',
  'formula_details',
  'formulaItems',
  'formula_items',
  'priceResult',
  'price_result',
  'priceDetails',
  'price_details',
  'pricingDetails',
  'pricing_details',
  'preview',
  'displayValues',
  'display_values',
  'values',
  'data',
  'payload',
  'result',
]
const DESIGN_UPLOAD_PREVIEW_SOURCE_PRIORITY = {
  parseresult: 1,
  previewrows: 1,
  pricing: 0,
  pricingresult: 0,
  enriched: 0,
  enrichment: 0,
  enrichedrow: 0,
  price: 0,
  priceinfo: 0,
  calculation: 0,
  calculationresult: 0,
  calculationdetails: 0,
  calculationsteps: 0,
  formula: 0,
  formulatext: 0,
  formuladetails: 0,
  formulaitems: 0,
  priceresult: 0,
  pricedetails: 0,
  pricingdetails: 0,
  preview: 1,
  displayvalues: 1,
  values: 1,
  data: 2,
  payload: 2,
  result: 2,
}

function previewSourcePriority(key) {
  const normalized = String(key ?? '').replace(/_/g, '').toLowerCase()
  return DESIGN_UPLOAD_PREVIEW_SOURCE_PRIORITY[normalized] ?? 2
}

function previewRowIdentityFromDirectSources(source = {}, seen = new Set()) {
  if (!source || typeof source !== 'object' || Array.isArray(source) || seen.has(source)) {
    return { sequence: '', code: '' }
  }
  const nextSeen = new Set(seen)
  nextSeen.add(source)
  const read = (keys) => {
    for (const key of keys) {
      const value = sourceValue(source, key)
      if (value !== undefined && value !== null && text(value) !== '') return value
    }
    return ''
  }
  const identity = {
    sequence: normalizedPreviewIdentity(read(['rowIndex', 'row_index', 'rowNo', 'row_no', 'seq', '序号', 'NO.', 'NO'])),
    code: normalizedPreviewIdentity(read(['item_code_full', 'itemCodeFull', 'item_code', 'itemCode', 'material_no', 'materialNo', 'part_no', 'partNo', 'code', '编号', '编码', '料号', '代码'])),
  }
  if (identity.sequence || identity.code) return identity

  for (const key of ['parseResult', 'parse_result', 'data', 'payload', 'result', 'values']) {
    const nested = sourceValue(source, key)
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) continue
    const nestedIdentity = previewRowIdentityFromDirectSources(nested, nextSeen)
    if (nestedIdentity.sequence || nestedIdentity.code) return nestedIdentity
  }
  return identity
}

function isPreviewRowCollectionKey(key) {
  return String(key ?? '').replace(/_/g, '').toLowerCase() === 'previewrows'
}

const previewSourceEntriesCache = new WeakMap()

function selectPreviewRowSources(rows, targetIdentity) {
  const candidates = rows.filter((item) => item && typeof item === 'object' && !Array.isArray(item))
  if (candidates.length <= 1) return candidates
  if (!targetIdentity.sequence && !targetIdentity.code) return []

  if (targetIdentity.sequence && targetIdentity.code) {
    const bothMatch = candidates.filter((item) => {
      const identity = previewRowIdentityFromDirectSources(item)
      return identity.sequence === targetIdentity.sequence && identity.code === targetIdentity.code
    })
    if (bothMatch.length) return bothMatch
  }
  if (targetIdentity.sequence) {
    const sequenceMatch = candidates.filter((item) => previewRowIdentityFromDirectSources(item).sequence === targetIdentity.sequence)
    if (sequenceMatch.length) return sequenceMatch
  }
  if (targetIdentity.code) {
    const codeMatch = candidates.filter((item) => previewRowIdentityFromDirectSources(item).code === targetIdentity.code)
    if (codeMatch.length) return codeMatch
  }
  return []
}

function sourceEntries(row = {}) {
  if (row && typeof row === 'object' && !Array.isArray(row)) {
    const cached = previewSourceEntriesCache.get(row)
    if (cached) return cached
  }
  const entries = []
  const queue = [{ source: row, priority: 3, order: 0 }]
  const seen = new Set()
  const targetIdentity = previewRowIdentityFromDirectSources(row)
  let nextOrder = 1
  while (queue.length && entries.length < 48) {
    queue.sort((left, right) => left.priority - right.priority || left.order - right.order)
    const current = queue.shift()
    const source = current?.source
    if (!source || typeof source !== 'object' || Array.isArray(source) || seen.has(source)) continue
    seen.add(source)
    entries.push({ source, priority: current.priority, order: current.order })
    DESIGN_UPLOAD_PREVIEW_NESTED_SOURCE_KEYS.forEach((key) => {
      const nested = sourceValue(source, key)
      const priority = Math.min(current.priority, previewSourcePriority(key))
      if (nested && typeof nested === 'object' && !Array.isArray(nested) && !seen.has(nested)) {
        queue.push({ source: nested, priority, order: nextOrder++ })
        return
      }
      if (!Array.isArray(nested)) return
      const nestedSources = isPreviewRowCollectionKey(key)
        ? selectPreviewRowSources(nested, targetIdentity)
        : nested
      nestedSources.forEach((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item) || seen.has(item)) return
        queue.push({ source: item, priority, order: nextOrder++ })
      })
    })
  }
  if (row && typeof row === 'object' && !Array.isArray(row)) {
    previewSourceEntriesCache.set(row, entries)
  }
  return entries
}

function sourceValues(row = {}) {
  return sourceEntries(row).map((entry) => entry.source)
}

export function designUploadPreviewRowValue(row = {}, ...keys) {
  const expandedKeys = expandedPreviewKeys(keys)
  const entries = sourceEntries(row)
  const orderedEntries = expandedKeys.some((key) => DESIGN_UPLOAD_PREVIEW_ENRICHED_KEY_PATTERN.test(key))
    ? entries.sort((left, right) => left.priority - right.priority || left.order - right.order)
    : entries.sort((left, right) => left.order - right.order)
  for (const entry of orderedEntries) {
    for (const key of expandedKeys) {
      const value = sourceValue(entry.source, key)
      if (value !== undefined && value !== null && text(value) !== '') return value
    }
  }
  return ''
}

function optionalNumber(value) {
  if (value === undefined || value === null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function firstPresent(row, keys) {
  const value = designUploadPreviewRowValue(row, ...keys)
  return value === '' ? null : value
}

function hasPreviewValue(value) {
  if (value === undefined || value === null) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  return true
}

function normalizedPreviewIdentity(value) {
  const normalized = text(value).toLowerCase()
  if (!normalized) return ''
  return /^\d+(?:\.0+)?$/.test(normalized) ? String(Number(normalized)) : normalized
}

function previewRowIdentity(row = {}) {
  return {
    sequence: normalizedPreviewIdentity(designUploadPreviewRowValue(row, 'rowIndex', 'row_index', 'rowNo', 'row_no', 'seq', '序号', 'NO.', 'NO')),
    code: normalizedPreviewIdentity(designUploadPreviewRowValue(row, 'item_code_full', 'itemCodeFull', 'item_code', 'itemCode', 'material_no', 'materialNo', 'part_no', 'partNo', 'code', '编号', '编码', '料号', '代码')),
  }
}

function previewValueRichness(key, value) {
  const normalized = text(value)
  if (!normalized) return 0
  if (!DESIGN_UPLOAD_PREVIEW_ENRICHED_KEY_PATTERN.test(key)) return 1
  const labelCount = (normalized.match(/价格来源|价格公式|有效已审批价|最终审批价|核算单价|核算金额|加工金额|总价|数量|图纸|供应商/g) || []).length
  const numberCount = (normalized.match(/[+-]?\d+(?:\.\d+)?/g) || []).length
  return normalized.length + labelCount * 24 + numberCount * 4
}

function mergePreviewObjects(base, incoming) {
  const merged = { ...base }
  Object.entries(incoming || {}).forEach(([key, value]) => {
    if (!hasPreviewValue(value)) return
    const current = merged[key]
    if (value && typeof value === 'object' && !Array.isArray(value) && current && typeof current === 'object' && !Array.isArray(current)) {
      merged[key] = mergePreviewObjects(current, value)
      return
    }
    if (!hasPreviewValue(current)
      || (DESIGN_UPLOAD_PREVIEW_ENRICHED_KEY_PATTERN.test(key)
        && previewValueRichness(key, value) >= previewValueRichness(key, current))) {
      merged[key] = value
    }
  })
  for (const containerKey of ['displayValues', 'display_values', 'values']) {
    const nested = merged[containerKey]
    if (!nested || typeof nested !== 'object' || Array.isArray(nested)) continue
    Object.entries(nested).forEach(([key, value]) => {
      if (!hasPreviewValue(value)) return
      const current = merged[key]
      if (!hasPreviewValue(current)
        || (DESIGN_UPLOAD_PREVIEW_ENRICHED_KEY_PATTERN.test(key)
          && previewValueRichness(key, value) > previewValueRichness(key, current))) {
        merged[key] = value
      }
    })
  }
  return merged
}

function matchingPreviewRowIndex(rows, incoming, sourceIndex) {
  const target = previewRowIdentity(incoming)
  const bothMatch = target.sequence && target.code
    ? rows.findIndex((row) => {
      const identity = previewRowIdentity(row)
      return identity.sequence === target.sequence && identity.code === target.code
    })
    : -1
  if (bothMatch >= 0) return bothMatch
  if (target.sequence) {
    const sequenceMatch = rows.findIndex((row) => previewRowIdentity(row).sequence === target.sequence)
    if (sequenceMatch >= 0) return sequenceMatch
  }
  if (target.code) {
    const codeMatch = rows.findIndex((row) => previewRowIdentity(row).code === target.code)
    if (codeMatch >= 0) return codeMatch
  }
  // An index is only a reliable fallback when both sides contain exactly one
  // anonymous row. Never assign an anonymous ERP result to one of several CSV
  // rows just because their array positions happen to line up.
  return !target.sequence && !target.code && rows.length === 1 && sourceIndex === 0 ? 0 : -1
}

/** 合并基础 CSV 行和后端增强行，避免价格/图纸字段被基础行遮蔽。 */
export function mergeDesignUploadPreviewRows(...values) {
  const merged = []
  values.forEach((value) => {
    if (!Array.isArray(value)) return
    const anonymousCollection = value.length > 1 && value.every((row) => {
      const identity = previewRowIdentity(row)
      return !identity.sequence && !identity.code
    })
    if (anonymousCollection && merged.length) return
    value.forEach((row, sourceIndex) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return
      const identity = previewRowIdentity(row)
      const matchIndex = matchingPreviewRowIndex(merged, row, sourceIndex)
      if (matchIndex >= 0) merged[matchIndex] = mergePreviewObjects(merged[matchIndex], row)
      else if (merged.length > 1 && !identity.sequence && !identity.code) return
      else merged.push(mergePreviewObjects({}, row))
    })
  })
  return merged
}

const DESIGN_UPLOAD_RESPONSE_CONTAINER_KEYS = [
  'data',
  'result',
  'payload',
  'state',
  'card',
  'parseResult',
  'parse_result',
  'designUpload',
  'design_upload',
  'pricing',
  'pricingResult',
  'pricing_result',
  'enriched',
  'enrichment',
  'enrichedRow',
  'enriched_row',
  'preview',
  'displayValues',
  'display_values',
  'values',
  'price',
  'priceInfo',
  'price_info',
  'calculation',
  'calculationResult',
  'calculation_result',
]

const DESIGN_UPLOAD_RESPONSE_ROW_KEYS = [
  'previewRows',
  'preview_rows',
  'rows',
  'items',
  'details',
  'materials',
]

function normalizedResponseKey(value) {
  return String(value ?? '').replace(/_/g, '').toLowerCase()
}

function isResponseContainerKey(key) {
  const normalized = normalizedResponseKey(key)
  return DESIGN_UPLOAD_RESPONSE_CONTAINER_KEYS.some((item) => normalizedResponseKey(item) === normalized)
}

function isResponseRowKey(key) {
  const normalized = normalizedResponseKey(key)
  return DESIGN_UPLOAD_RESPONSE_ROW_KEYS.some((item) => normalizedResponseKey(item) === normalized)
}

function designUploadResponseObjects(source = {}) {
  const queue = Array.isArray(source) ? [...source] : [source]
  const objects = []
  const seen = new Set()
  while (queue.length && objects.length < 64) {
    const item = queue.shift()
    if (!item || typeof item !== 'object' || seen.has(item)) continue
    seen.add(item)
    if (Array.isArray(item)) {
      item.forEach((child) => queue.push(child))
      continue
    }
    objects.push(item)
    DESIGN_UPLOAD_RESPONSE_CONTAINER_KEYS.forEach((key) => {
      const nested = sourceValue(item, key)
      if (nested && typeof nested === 'object' && !seen.has(nested)) queue.push(nested)
    })
  }
  return objects
}

function designUploadResponseWarningText(value) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'object') return text(value)
  return text(value.message ?? value.msg ?? value.text ?? value.content ?? value.warning)
}

function designUploadResponseWarnings(source = {}) {
  const warnings = []
  designUploadResponseObjects(source).forEach((item) => {
    ;['warnings', 'warning'].forEach((key) => {
      const value = sourceValue(item, key)
      const list = Array.isArray(value) ? value : [value]
      list.forEach((entry) => {
        const message = designUploadResponseWarningText(entry)
        if (message && !warnings.includes(message)) warnings.push(message)
      })
    })
  })
  return warnings
}

/** 从统一响应包装中提取设计上传预览行，兼容 Web/API 的历史字段命名。 */
export function resolveDesignUploadPreviewRows(source = {}) {
  const collections = []
  designUploadResponseObjects(source).forEach((item) => {
    DESIGN_UPLOAD_RESPONSE_ROW_KEYS.forEach((key) => {
      const value = sourceValue(item, key)
      if (Array.isArray(value) && value.length) collections.push(value)
    })
  })
  if (Array.isArray(source) && source.length) collections.unshift(source)
  return mergeDesignUploadPreviewRows(...collections)
}

/** 解析钢料重新核价响应，统一处理行、嵌套行集合和提示信息。 */
export function designUploadRepriceResult(source = {}) {
  const rows = resolveDesignUploadPreviewRows(source)
  return {
    row: rows[0] || null,
    rows,
    warnings: designUploadResponseWarnings(source),
  }
}

function calculationNumber(value, precision = 2) {
  const number = optionalNumber(value)
  return number === null ? '-' : number.toFixed(precision).replace(/\.?0+$/, '')
}

function calculationProcessLines(value) {
  const source = calculationProcessText(value)
  if (!source) return []
  return source
    .split(/[\r\n；;]+/)
    .flatMap((section) => section.split(/[，,](?=\s*(?:价格来源|价格公式|ERP五金价目表有效已审批价|ERP供应商最终审批价|供应商最终审批价|供应商审批报价|最终审批价|有效已审批价|ERP基础单价|核算单价|核算金额|加工金额|总价|总金额|材料金额|工艺金额|喷漆费用|最终单价|含喷漆总价|单件含加工价|单件加工费|主体单价|主体总价|核价单价|核价总价|加工数量|采购数量|请购数量|数量|quantity|qty|unit_price|total_price|不重复叠加ERP喷漆附加费))/))
    .flatMap((section) => section.split(/(?=\s*=\s*(?:单件含加工价|单件加工费))/))
    .map((line) => line.trim())
    .filter(Boolean)
}

const DESIGN_UPLOAD_STRUCTURED_CALCULATION_COLLECTION_KEYS = [
  'lines',
  'items',
  'steps',
  'details',
  'formulaLines',
  'formula_lines',
  'calculationLines',
  'calculation_lines',
  'calculationDetails',
  'calculation_details',
  'calculationSteps',
  'calculation_steps',
  'formulaDetails',
  'formula_details',
  'formulaItems',
  'formula_items',
]

const DESIGN_UPLOAD_STRUCTURED_CALCULATION_EXPRESSION_KEYS = [
  'formula',
  'formulaText',
  'formula_text',
  'expression',
  'equation',
  'value',
  'text',
  'content',
]

const DESIGN_UPLOAD_STRUCTURED_CALCULATION_RESULT_KEYS = [
  'result',
  'resultValue',
  'result_value',
  'output',
  'amount',
  'total',
  'totalPrice',
  'total_price',
]

function calculationDisplayLabel(value) {
  const raw = text(value)
  const normalized = raw.replace(/[\s_-]/g, '').toLowerCase()
  return {
    pricesource: '价格来源',
    priceformula: '价格公式',
    formulat: '价格公式',
    formulatext: '价格公式',
    formula: '价格公式',
    expression: '价格公式',
    equation: '价格公式',
    calculationprocess: '计算过程',
    calculationprocesstext: '计算过程',
    calculationresult: '计算结果',
    totalprice: '总价',
    totalamount: '总价',
    amount: '金额',
    unitprice: '单价',
    materialamount: '材料金额',
    processamount: '工艺金额',
  }[normalized] || raw
}

function firstStructuredValue(source, keys) {
  for (const key of keys) {
    const candidate = sourceValue(source, key)
    if (hasPreviewValue(candidate)) return { key, value: candidate }
  }
  return null
}

function calculationProcessText(value, seen = new Set()) {
  if (Array.isArray(value)) {
    return value
      .map((item) => calculationProcessText(item, new Set(seen)))
      .filter(Boolean)
      .join('；')
  }
  if (!value || typeof value !== 'object') return text(value)
  if (seen.has(value)) return ''
  const nextSeen = new Set(seen)
  nextSeen.add(value)

  const labelValue = firstStructuredValue(value, ['label', 'name', 'title', 'field', 'type'])
  const label = calculationDisplayLabel(labelValue?.value)
  const processValue = firstStructuredValue(value, DESIGN_UPLOAD_CALCULATION_PROCESS_PRIORITY)
  if (processValue) {
    const body = calculationProcessText(processValue.value, nextSeen)
    if (body) return label && !['计算过程', '说明'].includes(label) ? `${label}：${body}` : body
  }

  const collectionValue = firstStructuredValue(value, DESIGN_UPLOAD_STRUCTURED_CALCULATION_COLLECTION_KEYS)
  if (collectionValue) {
    const body = calculationProcessText(collectionValue.value, nextSeen)
    if (body) return label && !['计算过程', '说明'].includes(label) ? `${label}：${body}` : body
  }

  const expressionValue = firstStructuredValue(value, DESIGN_UPLOAD_STRUCTURED_CALCULATION_EXPRESSION_KEYS)
  if (expressionValue) {
    const expression = calculationProcessText(expressionValue.value, nextSeen)
    const resultValue = firstStructuredValue(value, DESIGN_UPLOAD_STRUCTURED_CALCULATION_RESULT_KEYS)
    const result = resultValue ? calculationProcessText(resultValue.value, nextSeen) : ''
    let body = expression
    if (result && expression && !new RegExp(`=\\s*${String(result).replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}\\s*$`).test(expression)) {
      body = `${expression} = ${result}`
    }
    if (body) return label ? `${label}：${body}` : body
  }

  const structuredParts = []
  const appendPart = (labelText, candidate) => {
    if (!hasPreviewValue(candidate)) return
    const body = calculationProcessText(candidate, nextSeen)
    if (body) structuredParts.push(`${labelText}：${body}`)
  }
  appendPart('价格来源', sourceValue(value, 'priceSource'))
  appendPart('价格来源', sourceValue(value, 'price_source'))
  appendPart('价格公式', sourceValue(value, 'priceFormula'))
  appendPart('价格公式', sourceValue(value, 'price_formula'))
  appendPart('价格公式', sourceValue(value, 'formulaText'))
  appendPart('价格公式', sourceValue(value, 'formula_text'))
  appendPart('总价', sourceValue(value, 'totalPrice'))
  appendPart('总价', sourceValue(value, 'total_price'))
  return structuredParts.join('；')
}

function calculationValueCandidates(row = {}, keys = []) {
  const entries = []
  // Field priority is intentional: enriched ERP fields must win over a legacy
  // calculation_process or a duplicated price_formula from the original CSV.
  const priority = keys.some((key) => DESIGN_UPLOAD_PRICE_FORMULA_PRIORITY.includes(key))
    && !keys.some((key) => DESIGN_UPLOAD_CALCULATION_PROCESS_PRIORITY.includes(key))
    ? DESIGN_UPLOAD_PRICE_FORMULA_PRIORITY
    : DESIGN_UPLOAD_CALCULATION_PROCESS_PRIORITY
  const orderedKeys = orderedCalculationKeys(keys, priority)
  const sources = sourceEntries(row)
  orderedKeys.forEach((key, keyIndex) => {
    const priorityIndex = priority.findIndex((item) => normalizedCalculationKey(item) === normalizedCalculationKey(key))
    const keyPriority = priorityIndex >= 0 ? priorityIndex : priority.length + keyIndex
    for (const entry of sources) {
      const candidate = sourceValue(entry.source, key)
      if (!hasPreviewValue(candidate)) continue
      const normalized = calculationProcessText(candidate)
      if (!normalized) continue
      entries.push({
        value: normalized,
        // A pricing/enrichment container is newer than the CSV row. Keep
        // that source priority ahead of field-name priority so a stale root
        // calculation_process cannot hide the current ERP result.
        score: entry.priority * 10000 + keyPriority * 100 + entry.order,
        order: entries.length,
      })
    }
  })
  entries.sort((left, right) => left.score - right.score || left.order - right.order)
  return entries.reduce((candidates, entry) => {
    if (!candidates.includes(entry.value)) candidates.push(entry.value)
    return candidates
  }, [])
}

function preferredCalculationValue(values = []) {
  return values.find((value) => text(value)) || ''
}

export function designUploadPreviewCalculationProcessValue(row = {}) {
  const processValues = calculationValueCandidates(row, DESIGN_UPLOAD_CALCULATION_PROCESS_KEYS)
  return processValues[0] || calculationValueCandidates(row, DESIGN_UPLOAD_PRICE_FORMULA_KEYS)[0] || ''
}

export function designUploadPreviewHardwareTypeValue(row = {}) {
  const materialType = text(designUploadPreviewRowValue(row, 'material_type', 'materialType'))
  if (materialType.includes('附图订购')) {
    const attachedShape = text(designUploadPreviewRowValue(
      row,
      'attached_order_material_shape',
      'attachedOrderMaterialShape',
    ))
    const manuallyEdited = ['1', 'true', 'yes'].includes(text(designUploadPreviewRowValue(
      row,
      'attachedOrderShapeManuallyEdited',
      'attached_order_shape_manually_edited',
    )).toLowerCase())
    const calculation = text(designUploadPreviewCalculationProcessValue(row))
    if (!manuallyEdited && calculation.includes('附图类型未识别')) return '未识别'
    return attachedShape || '未识别'
  }
  return text(designUploadPreviewRowValue(row, 'hardware_type', 'hardwareType'))
    || text(designUploadPreviewRowValue(row, 'drawing_part_category', 'drawingPartCategory'))
    || materialType
    || '-'
}

function hardwareCalculationText(row = {}) {
  // The ERP calculation process is authoritative.  Older CSV rows can still
  // carry a stale price_formula, so concatenating both sources makes price
  // extraction pick a historical number by accident.
  const process = calculationValueCandidates(row, DESIGN_UPLOAD_CALCULATION_PROCESS_KEYS)[0]
  if (process) return process
  return calculationValueCandidates(row, DESIGN_UPLOAD_PRICE_FORMULA_KEYS)[0] || ''
}

function formatCalculationProcessLine(value) {
  return text(value)
    .replace(/\s*([×x*÷+＝=−-])\s*/gi, ' $1 ')
    .replace(/(ERP五金价目表有效已审批价|ERP供应商最终审批价|供应商最终审批价|供应商审批报价|最终审批价|ERP基础单价|宽料时效费|有效已审批价|价格ID|核价单价|核价总价|核算单价|额外加工费|单件含加工价|核算金额|核价金额|加工金额|采购数量|请购数量|加工数量|数量|主体单价|主体总价|喷漆费用|最终单价|含喷漆总价|时效费|宽料费|附加费|小件费|总价|总金额|材料金额|工艺金额|金额)(?=\s*[:：]?\s*[+-]?\d)/g, '$1 ')
    .replace(/(\d)(KG|元\/KG|元)(?![A-Za-z])/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatCalculationProcess(value) {
  return text(value)
    .split(/\r?\n/)
    .map((line) => formatCalculationProcessLine(line))
    .filter(Boolean)
    .join('\n')
}

function isCalculationUnavailable(value) {
  return /^(?:正在|核价中|核算中|核价失败|核算失败|未匹配|重量无法|暂未生成|当前价格暂未)/.test(text(value))
}

function normalizeHardwarePriceFormula(value) {
  const normalized = formatCalculationProcessLine(value)
  if (!normalized) return ''
  const sourceMatch = splitCalculationSourceLine(normalized)
  const candidate = stripCalculationLabel(sourceMatch?.remainder || normalized, ['价格公式'])
  const result = calculationResultFromLine(candidate)
  const formula = result?.formula || candidate.replace(
    /\s*=\s*(?:总价|总金额|核算金额|核价金额|加工金额)\s*[:：]?\s*.+$/,
    '',
  )
  const formatted = formatCalculationProcessLine(formula)
  const approvedPriceIndex = formatted.search(/(?:有效已审批价|最终审批价)/)
  const formulaWithoutSource = approvedPriceIndex > 0
    ? formatted.slice(approvedPriceIndex)
    : formatted
  return formulaWithoutSource
    .replace(/(有效已审批价|最终审批价)\s+(?=[+-]?\d)/g, '$1')
    .replace(/(?:采购数量|请购数量|加工数量|数量|采购量)(?=\s*[:：]?\s*[+-]?\d)/g, '采购数量')
    .replace(/\b(?:purchase_quantity|purchasequantity|quantity|qty)\b(?=\s*[:：]?\s*[+-]?\d)/gi, '采购数量')
}

function calculationRow(label, formula) {
  const formatted = formatCalculationProcess(formula)
  return {
    label,
    formula: (label === '价格公式' ? compactCanonicalPriceFormula(formatted) : formatted) || '-',
  }
}

function calculationRowRaw(label, formula) {
  return { label, formula: calculationProcessText(formula) || '-' }
}

function calculationResultFromLine(value) {
  const normalized = formatCalculationProcessLine(value)
  const equalsIndex = normalized.lastIndexOf('=')
  if (equalsIndex < 0) return null
  const formula = normalized.slice(0, equalsIndex).trim()
  const resultText = normalized.slice(equalsIndex + 1).trim()
  if (!formula || !resultText) return null

  const labeledMatch = resultText.match(
    /^(总价|总金额|核算金额|核价金额|加工金额|单件含加工价|最终单价|含喷漆总价)\s*[:：]?\s*(.+)$/,
  )
  if (labeledMatch && labeledMatch[2].trim()) {
    return {
      formula,
      label: ['总金额', '含喷漆总价'].includes(labeledMatch[1])
        ? '总价'
        : ['核价金额'].includes(labeledMatch[1])
          ? '核算金额'
          : labeledMatch[1],
      value: labeledMatch[2].trim(),
    }
  }

  const numericMatch = resultText.match(
    /^([+-]?\d+(?:\.\d+)?)(?:\s*(?:元(?:\s*[\/／]\s*(?:件|个|KG))?|KG))?$/i,
  )
  if (!numericMatch) return null
  const assignment = formula.match(/^(单件毛重|金额)\s*=\s*/)
  return {
    formula,
    label: assignment?.[1] === '金额'
      ? '核算金额'
      : assignment?.[1] === '单件毛重'
        ? '单件毛重'
        : '总价',
    value: numericMatch[1].trim(),
  }
}

function stripCalculationLabel(value, labels = []) {
  const pattern = labels.join('|')
  return text(value).replace(new RegExp(`^(?:${pattern})\\s*[:：]?\\s*`), '')
}

function splitCalculationSourceLine(value) {
  let normalized = formatCalculationProcessLine(value)
  if (!normalized) return null
  if (/^价格来源\s*[:：]?/.test(normalized)) {
    normalized = stripCalculationLabel(normalized, ['价格来源'])
  }
  const match = normalized.match(
    /^(ERP五金价目表有效已审批价|ERP供应商最终审批价|供应商最终审批价|供应商审批报价|最终审批价)(\s*(?:（[^）]*）|\([^)]*\)))?\s*(?:[:：]\s*(.*))?$/,
  )
  if (!match) return null
  return {
    source: `${match[1]}${match[2] || ''}`.trim(),
    remainder: text(match[3]),
  }
}

function calculationSourceDisplay(value) {
  return formatCalculationProcess(value).replace(/\s*（/, '\n（')
}

function calculationLabelNumber(value, label) {
  const normalized = formatCalculationProcess(value)
  const labels = (Array.isArray(label) ? label : [label]).filter(Boolean).sort((left, right) => right.length - left.length)
  if (!labels.length) return null
  const escapedLabels = labels.map((item) => String(item).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const match = normalized.match(new RegExp('(?:^|[\\r\\n；;,，])\\s*(' + escapedLabels.join('|') + ')\\s*[:：]?\\s*([+-]?\\d+(?:\\.\\d+)?)'))
  if (match) return optionalNumber(match[2])
  const embeddedMatch = normalized.match(new RegExp('(' + escapedLabels.join('|') + ')\\s*[:：]?\\s*([+-]?\\d+(?:\\.\\d+)?)'))
  return embeddedMatch ? optionalNumber(embeddedMatch[2]) : null
}

function supplierFinalApprovalDetails(value, row = {}) {
  const normalized = formatCalculationProcess(value)
  const match = normalized.match(/(ERP供应商最终审批价|供应商最终审批价|供应商审批报价|最终审批价)\s*[:：]?\s*(?:单价\s*[:：]?\s*)?([+-]?\d+(?:\.\d+)?)\s*(?:元\s*[\/／]\s*(?:件|个)|元)?/)
  const source = text(firstPresent(row, [
    'final_price_source',
    'finalPriceSource',
    'supplier_final_price_source',
    'supplierFinalPriceSource',
    'supplier_source',
    'supplierSource',
    'price_source',
    'priceSource',
  ]))
  const sourceMatch = /erp_final_approved_price|supplier_quote_approval|final_approved_price|supplier_final_approved_price|supplier_approved_price/i.test(source)
  if (!match && !sourceMatch) return null
  const sourceLabel = match?.[1] || (sourceMatch && /supplier_quote_approval|supplier_approved_price/i.test(source) ? '供应商审批报价' : 'ERP供应商最终审批价')
  const explicitUnitPrice = optionalNumber(firstPresent(row, [
    'final_approved_unit_price',
    'finalApprovedUnitPrice',
    'supplier_final_approved_unit_price',
    'supplierFinalApprovedUnitPrice',
    'supplier_approved_unit_price',
    'supplierApprovedUnitPrice',
    'supplier_final_price',
    'supplierFinalPrice',
    'final_unit_price',
    'finalUnitPrice',
    'approved_unit_price',
    'approvedUnitPrice',
  ]))
  const genericUnitPrice = optionalNumber(firstPresent(row, ['unit_price', 'unitPrice']))
  // A supplier quote embedded in the calculation text is more specific than
  // the generic unit_price field, which can still contain the old ERP/base
  // price after a supplier approval has been applied.
  const unitPrice = explicitUnitPrice ?? optionalNumber(match?.[2]) ?? genericUnitPrice
  if (unitPrice === null) return null
  const includesPaintValue = firstPresent(row, ['approved_price_includes_paint', 'approvedPriceIncludesPaint'])
  const noDoublePaintValue = firstPresent(row, ['no_double_paint', 'noDoublePaint'])
  const purchaseQuantity = designUploadPurchaseQuantity(row)
  return {
    sourceLabel,
    unitPrice,
    quantity: purchaseQuantity > 0 || optionalNumber(firstPresent(row, [
      '_scrap_purchase_quantity_after_deduction',
      'purchaseQuantityAfterDeduction',
      'purchase_quantity_after_deduction',
      'purchase_quantity',
      'purchaseQuantity',
      'purchase_qty',
      'purchaseQty',
      '采购数量',
    ])) !== null
      ? purchaseQuantity
      : calculationLabelNumber(normalized, ['采购数量', '请购数量', '加工数量', '数量', 'quantity', 'qty']),
    totalPrice: optionalNumber(firstPresent(row, [
      'final_total_price',
      'finalTotalPrice',
      'supplier_final_approved_total_price',
      'supplierFinalApprovedTotalPrice',
      'supplier_approved_total_price',
      'supplierApprovedTotalPrice',
      'approved_total_price',
      'approvedTotalPrice',
    ]))
      ?? calculationResultValue(normalized, '总价')
      ?? optionalNumber(firstPresent(row, [
        'total_price',
        'totalPrice',
        'total_amount',
        'totalAmount',
        'hardwareTotalAmount',
      ])),
    includesPaint: /已包含喷漆(?:等全部工艺费用|费用)/.test(normalized)
      || includesPaintValue === true
      || includesPaintValue === 1
      || ['true', '1', 'yes', 'y'].includes(text(includesPaintValue).toLowerCase()),
    noDoublePaint: /不重复叠加ERP喷漆附加费/.test(normalized)
      || noDoublePaintValue === true
      || noDoublePaintValue === 1
      || ['true', '1', 'yes', 'y'].includes(text(noDoublePaintValue).toLowerCase()),
  }
}

function hardwareProcessFormula(value) {
  for (const line of calculationProcessLines(value)) {
    if (isCalculationUnavailable(line)) continue
    const sourceLine = splitCalculationSourceLine(line)
    const candidate = sourceLine?.remainder || line
    const result = calculationResultFromLine(candidate)
    if (result?.formula && /(?:有效已审批价|最终审批价|供应商审批报价|核算单价|单价|数量|采购数量|请购数量|quantity|qty)/i.test(result.formula)) {
      return result.formula
    }
    const formula = stripCalculationLabel(candidate, ['价格公式'])
    if (/[×x*]\s*(?:[+-]?\d|(?:采购数量|请购数量|加工数量|数量|quantity|qty)\b)|(?:有效已审批价|最终审批价|供应商审批报价|核算单价|主体单价).*?(?:×|x|\*)/i.test(formula)) {
      return formula.replace(/\s*=\s*(?:总价|核算金额|加工金额)\s*[:：]?\s*.+$/, '').trim()
    }
  }
  return ''
}

function compactCanonicalPriceFormula(value) {
  return text(value).replace(/(有效已审批价|最终审批价|采购数量|请购数量|加工数量|数量)\s+(?=[+-]?\d)/g, '$1')
}

function replacePriceFormulaQuantity(value, quantity) {
  const number = optionalNumber(quantity)
  if (number === null) return text(value)
  const formatted = calculationNumber(number, 3)
  return text(value)
    .replace(/(采购数量|请购数量|加工数量|数量)(\s*[:：]?\s*)[+-]?\d+(?:\.\d+)?/g, `$1$2${formatted}`)
    .replace(/\b(?:purchase_quantity|purchasequantity|quantity|qty)\b(\s*[:：]?\s*)[+-]?\d+(?:\.\d+)?/gi, `采购数量$1${formatted}`)
}

function mergeAttachedCalculationProcessLines(value) {
  const merged = []
  for (const line of calculationProcessLines(value)) {
    if (/^=\s*(?:单件含加工价|单件加工费)/.test(line) && merged.length) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${line}`
    } else {
      merged.push(line)
    }
  }
  return merged
}

function calculationAssignmentFromLine(value) {
  const match = text(value).match(/^(加工数量|主体单价|主体总价|喷漆费用|最终单价|含喷漆总价)\s*[:：]?\s*(.+)$/)
  if (!match) return null
  return {
    label: match[1] === '含喷漆总价' ? '总价' : match[1],
    formula: match[2],
  }
}

function calculationRowsFromValue(value, row = {}) {
  const rows = []
  const lines = designUploadIsAttachedOrderRow(row)
    ? mergeAttachedCalculationProcessLines(value)
    : calculationProcessLines(value)
  for (const line of lines) {
    const result = calculationRowFromLine(line, row)
    const nextRows = Array.isArray(result) ? result : [result]
    nextRows.forEach((item) => {
      if (!item || rows.some((existing) => existing.label === item.label && existing.formula === item.formula)) return
      rows.push(item)
    })
  }
  return rows
}

function calculationRowFromLine(line, row = {}) {
  const value = formatCalculationProcessLine(line)
  if (!value) return calculationRow('说明', '-')

  const sourceMatch = splitCalculationSourceLine(value)
  if (sourceMatch) {
    const sourceBody = sourceMatch.remainder
    const result = sourceBody ? calculationResultFromLine(sourceBody) : null
    const sourceRows = [calculationRow('价格来源', calculationSourceDisplay(sourceMatch.source))]
    if (result) {
      const attachedOrder = designUploadIsAttachedOrderRow(row)
      const isAccountingFormula = attachedOrder && /核算单价/.test(result.formula)
      const formula = normalizeHardwarePriceFormula(result.formula)
      sourceRows.push(
        calculationRow(
          isAccountingFormula ? '核算单价' : '价格公式',
          isAccountingFormula ? stripCalculationLabel(formula, ['核算单价']) : formula,
        ),
        calculationRow(result.label, result.value),
      )
      return sourceRows
    }
    if (sourceBody && sourceMatch.source.startsWith('ERP五金')) {
      const formula = hardwareProcessFormula(sourceBody)
      if (formula) sourceRows.push(calculationRow('价格公式', formula))
      const total = calculationResultValue(sourceBody, '总价')
      if (total !== null) sourceRows.push(calculationRow('总价', calculationNumber(total, 2)))
    }
    return sourceRows.length > 1 ? sourceRows : sourceRows[0]
  }

  if (/^价格公式\s*[:：]?/.test(value)) {
    const formula = stripCalculationLabel(value, ['价格公式'])
    const result = calculationResultFromLine(formula)
    return result
      ? [calculationRow('价格公式', normalizeHardwarePriceFormula(result.formula)), calculationRow(result.label, result.value)]
      : calculationRow('价格公式', normalizeHardwarePriceFormula(formula))
  }

  const assignment = calculationAssignmentFromLine(value)
  if (assignment) return calculationRow(assignment.label, assignment.formula)

  if (/^总价/.test(value)) return calculationRow('总价', value.replace(/^总价\s*[:：]?\s*/, ''))
  if (/^核算金额/.test(value)) return calculationRow('核算金额', value.replace(/^核算金额\s*[:：]?\s*/, ''))
  if (/^加工金额/.test(value)) return calculationRow('加工金额', value.replace(/^加工金额\s*[:：]?\s*/, ''))
  if (/^=\s*单件含加工价/.test(value)) return calculationRow('说明', value)

  const result = calculationResultFromLine(value)
  if (result) {
    const attachedOrder = designUploadIsAttachedOrderRow(row)
    const isAccountingFormula = /核算单价/.test(result.formula) && attachedOrder
    const isAttachedUnitPrice = attachedOrder && ['单件含加工价', '单件加工费'].includes(result.label)
    if (isAttachedUnitPrice) {
      return calculationRow('核算单价', value)
    }
    return [
      calculationRow(
        isAccountingFormula ? '核算单价' : '价格公式',
        isAccountingFormula
          ? stripCalculationLabel(normalizeHardwarePriceFormula(result.formula), ['核算单价'])
          : normalizeHardwarePriceFormula(result.formula),
      ),
      calculationRow(result.label, result.value),
    ]
  }

  if (/^核算单价/.test(value)) {
    const attachedOrder = designUploadIsAttachedOrderRow(row)
    return calculationRow(
      attachedOrder ? '核算单价' : '价格公式',
      attachedOrder ? stripCalculationLabel(value, ['核算单价']) : value,
    )
  }
  if (designUploadIsAttachedOrderRow(row) && value.includes('核算单价')) {
    return calculationRow('核算单价', normalizeHardwarePriceFormula(value))
  }
  if (/^(?:有效已审批价|材料单价|采购数量)/.test(value)) {
    return calculationRow('价格公式', normalizeHardwarePriceFormula(value))
  }
  return calculationRow('说明', value)
}

function isHardwareSystemPriceSource(value) {
  const normalized = text(value).replace(/\s+/g, '').toLowerCase()
  return DESIGN_UPLOAD_HARDWARE_SYSTEM_PRICE_SOURCE_PREFIXES.some((prefix) => normalized.startsWith(prefix.toLowerCase()))
}

function hardwarePriceSourceId(row) {
  const explicit = firstPresent(row, ['hardware_price_id', 'hardwarePriceId', 'price_id', 'priceId'])
  if (text(explicit)) return explicit
  const source = firstPresent(row, ['final_price_source', 'finalPriceSource', 'price_source', 'priceSource'])
  const process = hardwareCalculationText(row)
  return text(source).match(/(?:hardware|procure_hardware)_price:(\d+)/i)?.[1]
    || text(process).match(/价格ID\s*[:：]?\s*(\d+)/)?.[1]
    || ''
}

function hardwarePriceSupplierName(row) {
  const explicit = firstPresent(row, [
    'hardware_price_supplier_name',
    'hardwarePriceSupplierName',
    'supplier_name',
    'supplierName',
  ])
  if (text(explicit)) return text(explicit)
  const process = hardwareCalculationText(row)
  return process.match(/价格ID\s*[:：]?\s*\d+\s*[，,]\s*([^）)]+)/)?.[1]?.trim() || ''
}

function hardwarePriceSourceText(row) {
  const explicitSource = firstPresent(row, ['price_source', 'priceSource', 'price_source_label', 'priceSourceLabel'])
  const finalSource = firstPresent(row, ['final_price_source', 'finalPriceSource'])
  const process = preferredCalculationValue(calculationValueCandidates(row, DESIGN_UPLOAD_CALCULATION_PROCESS_KEYS))
  const supplierFinal = supplierFinalApprovalDetails(process, row)
  if (supplierFinal) {
    return supplierFinal.includesPaint
      ? 'ERP供应商最终审批价\n（已包含喷漆等全部工艺费用）'
      : 'ERP供应商最终审批价'
  }
  if (/erp_final_approved_price|supplier_quote_approval|final_approved_price/i.test(text(finalSource))) {
    return 'ERP供应商最终审批价'
  }
  const sourceCandidate = firstPresent(row, [
    'price_source',
    'priceSource',
    'price_source_label',
    'priceSourceLabel',
    'final_price_source',
    'finalPriceSource',
    'supplier_source',
    'supplierSource',
  ])
  if (text(explicitSource) && !isHardwareSystemPriceSource(explicitSource)) return text(explicitSource)
  if (text(sourceCandidate) && !isHardwareSystemPriceSource(sourceCandidate) && !/^attached_order_round_auto(?:\+|$)/.test(text(sourceCandidate))) {
    return text(sourceCandidate)
  }

  const priceId = hardwarePriceSourceId(row)
  const supplierName = hardwarePriceSupplierName(row)
  if (isHardwareSystemPriceSource(finalSource) || priceId || designUploadHardwareEffectiveApprovedUnitPrice(row) !== null) {
    return `ERP五金价目表有效已审批价${priceId ? `\n（价格ID ${priceId}${text(supplierName) ? `，${text(supplierName)}` : ''}）` : ''}`
  }
  return '内部核算'
}

function designUploadPurchaseQuantity(row = {}) {
  const explicit = optionalNumber(firstPresent(row, [
    '_scrap_purchase_quantity_after_deduction',
    'purchaseQuantityAfterDeduction',
    'purchase_quantity_after_deduction',
    'purchase_qty',
    'purchaseQty',
    '采购数量',
  ]))
  const quantity = optionalNumber(firstPresent(row, ['purchase_quantity', 'purchaseQuantity', 'purchase_qty', 'purchaseQty', 'qty', 'quantity', 'num', '请购数量', '数量', '数量(PCS)', '用量']))
  if (explicit !== null) return Math.max(0, explicit)
  if (quantity !== null) return quantity
  const processQuantity = calculationLabelNumber(
    hardwareCalculationText(row),
    ['采购数量', '请购数量', '加工数量', '数量'],
  )
  return processQuantity === null ? 0 : processQuantity
}

function designUploadPrefersAttachedInternalAccounting(row = {}) {
  if (!designUploadIsAttachedOrderRow(row)) return false
  const priceSource = text(firstPresent(row, ['final_price_source', 'finalPriceSource'])).toLowerCase()
  const isInternalSource = [
    'attached_order_round_auto',
    'attached_manual_costing',
  ].some((source) => priceSource === source || priceSource.startsWith(`${source}+paint_rule:`))
  if (!isInternalSource) return false
  const unitPrice = optionalNumber(firstPresent(row, [
    'accounting_unit_price',
    'accountingUnitPrice',
    'hardware_accounting_unit_price',
    'hardwareAccountingUnitPrice',
    'unit_price',
    'unitPrice',
  ]))
  return unitPrice !== null && unitPrice > 0
}

function designUploadHardwareEffectiveApprovedUnitPrice(row = {}) {
  const matchStatus = text(firstPresent(row, [
    'hardware_price_match_status',
    'hardwarePriceMatchStatus',
  ])).toLowerCase()
  if (matchStatus && matchStatus !== 'matched') return null
  if (designUploadPrefersAttachedInternalAccounting(row)) return null
  const explicitHardwarePrice = optionalNumber(firstPresent(row, [
    'hardware_effective_approved_unit_price',
    'hardwareEffectiveApprovedUnitPrice',
  ]))
  if (explicitHardwarePrice !== null) return explicitHardwarePrice
  const priceId = firstPresent(row, ['hardware_price_id', 'hardwarePriceId', 'price_id', 'priceId'])
  const finalSource = firstPresent(row, [
    'final_price_source',
    'finalPriceSource',
    'price_source',
    'priceSource',
    'price_source_label',
    'priceSourceLabel',
  ])
  const process = hardwareCalculationText(row)
  const processUnitPrice = optionalNumber(process.match(/(?:ERP五金价目表有效已审批价[\s\S]*?)?有效已审批价\s*[:：]?\s*([+-]?\d+(?:\.\d+)?)/)?.[1])
  const hasProcessPriceSource = /ERP五金价目表有效已审批价/i.test(process)
  if (!matchStatus && !text(priceId) && !isHardwareSystemPriceSource(finalSource) && !hasProcessPriceSource) return null
  return optionalNumber(firstPresent(row, [
    'effective_approved_unit_price',
    'effectiveApprovedUnitPrice',
    'effective_approved_price',
    'effectiveApprovedPrice',
    'approved_unit_price',
    'approvedUnitPrice',
  ]))
    ?? optionalNumber(firstPresent(row, ['unit_price', 'unitPrice']))
    ?? processUnitPrice
}

function designUploadHardwareAccountingUnitPrice(row = {}) {
  if (!designUploadIsAttachedOrderRow(row)) return null
  if (designUploadPrefersAttachedInternalAccounting(row)) {
    return optionalNumber(firstPresent(row, [
      'accounting_unit_price',
      'accountingUnitPrice',
      'hardware_accounting_unit_price',
      'hardwareAccountingUnitPrice',
      'unit_price',
      'unitPrice',
    ]))
  }
  if (designUploadHardwareEffectiveApprovedUnitPrice(row) !== null) return null
  return optionalNumber(firstPresent(row, [
    'accounting_unit_price',
    'accountingUnitPrice',
    'hardware_accounting_unit_price',
    'hardwareAccountingUnitPrice',
  ]))
}

export function designUploadPaintRequirementLabel(row = {}) {
  const value = firstPresent(row, ['paint_required', 'paintRequired'])
  const normalized = text(value).toLowerCase().replace(/\s+/g, '')
  if (!normalized) return '-'
  const explicitlyNotRequired = [
    'false',
    '0',
    'no',
    'n',
    '否',
    '不需要',
    '无需',
    '不喷漆',
    '无需喷漆',
    '不需要喷漆',
    '否喷漆',
    '未喷漆',
    '没有喷漆',
  ].includes(normalized) || /^(?:不|否|未|无需|不需要|非).*(?:喷漆|油漆)/.test(normalized)
  if (explicitlyNotRequired) return '-'
  const required = value === true
    || value === 1
    || ['true', '1', 'yes', 'y', '是', '需要', '喷漆', '需要喷漆', '含喷漆'].includes(normalized)
    || normalized.includes('喷漆')
  return required ? '喷漆' : '-'
}

export function designUploadHardwarePriceValue(row = {}, columnKey = '') {
  if (columnKey === 'hardware_effective_approved_unit_price') {
    return designUploadHardwareEffectiveApprovedUnitPrice(row)
  }
  if (columnKey === 'hardware_accounting_unit_price') {
    return designUploadHardwareAccountingUnitPrice(row)
  }
  if (columnKey === 'hardware_accounting_amount') {
    if (!designUploadIsAttachedOrderRow(row)) return null
    const explicit = optionalNumber(firstPresent(row, [
      'accounting_amount',
      'accountingAmount',
      'hardware_accounting_amount',
      'hardwareAccountingAmount',
      'accounting_total_price',
      'accountingTotalPrice',
      'hardwareAccountingAmount',
    ]))
    if (explicit !== null) return explicit
    const processAmount = calculationResultValue(
      hardwareCalculationText(row),
      '核算金额',
    )
    if (processAmount !== null) return processAmount
    const unitPrice = designUploadHardwareAccountingUnitPrice(row)
    return unitPrice === null
      ? null
      : Number((unitPrice * designUploadPurchaseQuantity(row)).toFixed(2))
  }
  if (columnKey === 'hardware_total_price') {
    const paintStatus = text(firstPresent(row, ['paint_pricing_status', 'paintPricingStatus']))
    if (designUploadPaintRequirementLabel(row) === '喷漆' && paintStatus === 'pending_reprice') return null
    // Match the Web preview: an ERP-approved hardware total is derived from
    // the current approved unit price and the actual purchase quantity.
    const effectiveUnitPrice = designUploadHardwareEffectiveApprovedUnitPrice(row)
    if (effectiveUnitPrice !== null) {
      return Number((effectiveUnitPrice * designUploadPurchaseQuantity(row)).toFixed(2))
    }
    if (!designUploadIsAttachedOrderRow(row)) return null
    const supplierFinal = supplierFinalApprovalDetails(hardwareCalculationText(row), row)
    if (supplierFinal?.unitPrice !== null && supplierFinal?.unitPrice !== undefined) {
      return Number((supplierFinal.unitPrice * designUploadPurchaseQuantity(row)).toFixed(2))
    }
    const explicit = optionalNumber(firstPresent(row, [
      'total_price',
      'totalPrice',
      'total_amount',
      'totalAmount',
      'hardware_total_price',
      'hardwareTotalPrice',
      'hardware_total_amount',
      'hardwareTotalAmount',
      'effective_approved_total_price',
      'effectiveApprovedTotalPrice',
      'hardware_effective_approved_total_price',
      'hardwareEffectiveApprovedTotalPrice',
      'effective_approved_total_amount',
      'effectiveApprovedTotalAmount',
      'final_total_price',
      'finalTotalPrice',
      'supplier_final_approved_total_price',
      'supplierFinalApprovedTotalPrice',
      'supplier_approved_total_price',
      'supplierApprovedTotalPrice',
      'approved_total_price',
      'approvedTotalPrice',
    ]))
    if (explicit !== null) return explicit
    const processTotal = calculationResultValue(
      hardwareCalculationText(row),
      '总价',
    )
    if (processTotal !== null) return processTotal
    const attachedUnitPrice = optionalNumber(firstPresent(row, [
      'attached_order_total_price',
      'attachedOrderTotalPrice',
    ]))
    return attachedUnitPrice === null
      ? null
      : Number((attachedUnitPrice * designUploadPurchaseQuantity(row)).toFixed(2))
  }
  return undefined
}

function explicitCalculationFormula(formulaValues = [], processValues = [], quantity = null) {
  // Try the authoritative calculation process in its declared order first.
  // A price_formula is only a fallback because older uploads may retain a
  // stale copy of that field after ERP repricing or scrap deduction.
  const sources = [
    ...processValues.filter((value) => text(value)).map((value) => ({ value })),
    ...formulaValues.filter((value) => text(value)).map((value) => ({ value })),
  ]
  if (isCalculationUnavailable(processValues.find((value) => text(value)))) return ''
  for (const { value } of sources) {
    for (const line of calculationProcessLines(value)) {
      if (isCalculationUnavailable(line)) continue
      const formula = hardwareProcessFormula(line)
      if (!formula) continue
      const normalized = normalizeHardwarePriceFormula(formula)
      const canonical = compactCanonicalPriceFormula(normalized)
      const result = replacePriceFormulaQuantity(canonical, quantity)
      if (result) return result
    }
  }
  return ''
}

function calculationResultValue(value, label) {
  const lines = calculationProcessLines(value)
  for (const line of lines) {
    const sourceLine = splitCalculationSourceLine(line)
    const candidate = sourceLine?.remainder || line
    const result = calculationResultFromLine(candidate)
    if (result?.label === label) {
      return optionalNumber(result.value)
        ?? optionalNumber(text(result.value).match(/^[+-]?\d+(?:\.\d+)?/)?.[0])
    }
    const match = formatCalculationProcessLine(candidate).match(new RegExp(`^${label}\\s*[:：]?\\s*([+-]?\\d+(?:\\.\\d+)?)`))
    if (match) return optionalNumber(match[1])
    if (label === '总价') {
      const paintTotal = formatCalculationProcessLine(candidate).match(/^含喷漆总价\s*[:：]?\s*.*?=\s*([+-]?\d+(?:\.\d+)?)/)
      if (paintTotal) return optionalNumber(paintTotal[1])
    }
  }
  return null
}

function steelStructuredPriceRows(row = {}) {
  const unitWeight = optionalNumber(firstPresent(row, ['unit_weight', 'unitWeight']))
  const baseUnitPrice = optionalNumber(firstPresent(row, ['steel_base_unit_price', 'steelBaseUnitPrice']))
  const unitPrice = optionalNumber(firstPresent(row, ['unit_price', 'unitPrice', 'material_unit_price', 'materialUnitPrice']))
  const materialAmount = optionalNumber(firstPresent(row, ['material_amount', 'materialAmount']))
  const processUnitPrice = optionalNumber(firstPresent(row, ['process_unit_price', 'processUnitPrice']))
  const processAmount = optionalNumber(firstPresent(row, ['process_amount', 'processAmount']))
  const totalPrice = optionalNumber(firstPresent(row, ['total_price', 'totalPrice', 'total_amount', 'totalAmount']))
  const quantity = designUploadPurchaseQuantity(row)
  if ([unitWeight, baseUnitPrice, unitPrice, materialAmount, processUnitPrice, processAmount, totalPrice].every((item) => item === null)) return []

  const rows = []
  const shape = designUploadCurrentShape(row, 'steel')
  const density = optionalNumber(firstPresent(row, ['density']))
  const height = optionalNumber(firstPresent(row, ['height', 'thickness']))
  const length = optionalNumber(firstPresent(row, ['length']))
  const width = optionalNumber(firstPresent(row, ['width']))
  const outer = optionalNumber(firstPresent(row, ['outer_diameter', 'outerDiameter']))
  const inner = optionalNumber(firstPresent(row, ['inner_diameter', 'innerDiameter']))
  if (unitWeight !== null) {
    let weightFormula = `单件毛重${calculationNumber(unitWeight, 4)}KG`
    if (density !== null && height !== null && shape === '方料' && length !== null && width !== null) {
      weightFormula = `单件毛重=${calculationNumber(length, 4)}×${calculationNumber(width, 4)}×${calculationNumber(height, 4)}×${calculationNumber(density, 4)}÷1000000=${calculationNumber(unitWeight, 4)}KG`
    } else if (density !== null && height !== null && shape === '圆料' && outer !== null) {
      weightFormula = `单件毛重=π×(${calculationNumber(outer, 4)}÷2)²×${calculationNumber(height, 4)}×${calculationNumber(density, 4)}÷1000000=${calculationNumber(unitWeight, 4)}KG`
    } else if (density !== null && height !== null && shape === '圆环料' && outer !== null && inner !== null) {
      weightFormula = `单件毛重=π×[(${calculationNumber(outer, 4)}÷2)²-(${calculationNumber(inner, 4)}÷2)²]×${calculationNumber(height, 4)}×${calculationNumber(density, 4)}÷1000000=${calculationNumber(unitWeight, 4)}KG`
    }
    rows.push(calculationRow('单件毛重', weightFormula))
  }

  if (unitPrice !== null || baseUnitPrice !== null) {
    let unitPriceFormula = baseUnitPrice === null
      ? `核算单价${calculationNumber(unitPrice, 4)}元/KG`
      : `ERP基础单价${calculationNumber(baseUnitPrice, 4)}`
    const agingFee = optionalNumber(firstPresent(row, ['steel_aging_unit_price', 'steelAgingUnitPrice']))
    const surchargeFee = optionalNumber(firstPresent(row, ['steel_surcharge_piece_fee', 'steelSurchargePieceFee']))
    if (agingFee !== null && agingFee !== 0) unitPriceFormula += `+时效费${calculationNumber(agingFee, 4)}`
    if (surchargeFee !== null && surchargeFee !== 0) unitPriceFormula += `+附加费${calculationNumber(surchargeFee, 4)}`
    if (baseUnitPrice !== null && unitPrice !== null) unitPriceFormula += `=核算单价${calculationNumber(unitPrice, 4)}元/KG`
    rows.push(calculationRow('核算单价', unitPriceFormula))
  }

  if (materialAmount !== null) {
    const amountFormula = unitPrice !== null && unitWeight !== null && quantity !== null
      ? `金额=${calculationNumber(unitPrice, 4)}×${calculationNumber(unitWeight, 4)}×${calculationNumber(quantity, 3)}=${calculationNumber(materialAmount, 2)}元`
      : calculationNumber(materialAmount, 2)
    rows.push(calculationRow('核算金额', amountFormula))
  }
  if (processUnitPrice !== null) {
    const processFormula = processAmount !== null && quantity !== null
      ? `${calculationNumber(processUnitPrice, 4)}×采购数量${calculationNumber(quantity, 3)}=${calculationNumber(processAmount, 2)}`
      : calculationNumber(processUnitPrice, 4)
    rows.push(calculationRow('工艺单价', processFormula))
  }
  if (processAmount !== null && !rows.some((item) => item.label === '工艺单价')) {
    rows.push(calculationRow('工艺金额', calculationNumber(processAmount, 2)))
  }
  if (totalPrice !== null) rows.push(calculationRow('总价', calculationNumber(totalPrice, 2)))
  return rows
}

function steelCalculationRowsFromValue(value, row = {}) {
  const rows = calculationProcessLines(value).map((line) => {
    const formatted = formatCalculationProcessLine(line)
    if (/^单件毛重\s*=/.test(formatted)) {
      return calculationRow('单件毛重', formatted.replace(/^单件毛重\s*=\s*/, ''))
    }
    if (/^ERP基础单价/.test(formatted) || /按单价\s*\d/.test(formatted)) {
      return calculationRow('核算单价', formatted)
    }
    if (/^金额\s*=/.test(formatted)) {
      return calculationRow('核算金额', formatted.replace(/^金额\s*=\s*/, ''))
    }
    if (/^总价/.test(formatted)) {
      return calculationRow('总价', formatted.replace(/^总价\s*[:：]?\s*/, ''))
    }
    return calculationRow('说明', formatted)
  })
  const structuredRows = steelStructuredPriceRows(row)
  if (!structuredRows.length) return rows
  const hasCalculationResult = rows.some((item) => item.label !== '说明')
  const hasPendingStatus = rows.some((item) => /^(?:正在|核价中|核算中|核价失败|核算失败|未匹配|重量无法)/.test(item.formula))
  if (hasCalculationResult || hasPendingStatus) return rows
  return structuredRows
}

/** 将上传预览中的计算过程整理为 Web 端的标签+公式布局。 */
export function designUploadCalculationProcessRows(row = {}, sheetType = 'hardware') {
  const processValues = calculationValueCandidates(row, DESIGN_UPLOAD_CALCULATION_PROCESS_KEYS)
  const formulaValues = calculationValueCandidates(row, DESIGN_UPLOAD_PRICE_FORMULA_KEYS)
  const explicitProcess = preferredCalculationValue(processValues)
  const explicitFormula = preferredCalculationValue(formulaValues)
  const explicitSource = firstPresent(row, [
    'price_source',
    'priceSource',
    'price_source_label',
    'priceSourceLabel',
    'final_price_source',
    'finalPriceSource',
    'supplier_source',
    'supplierSource',
    '价格来源',
  ])
  if (isSteelLikeSheetType(sheetType)) {
    return steelCalculationRowsFromValue(explicitProcess || explicitFormula, row)
  }
  if (sheetType !== 'hardware') {
    return calculationProcessLines(explicitProcess || explicitFormula).map((formula) => calculationRow('', formula))
  }

  const extractedFormula = explicitCalculationFormula(formulaValues, processValues, designUploadPurchaseQuantity(row))
  const processText = explicitProcess
    || (extractedFormula && !hardwareProcessFormula(explicitFormula) ? extractedFormula : explicitFormula)
  const supplierFinal = supplierFinalApprovalDetails(processText, row)
  const effectiveUnitPrice = designUploadHardwareEffectiveApprovedUnitPrice(row)
  const quantity = designUploadPurchaseQuantity(row)
  const totalPrice = designUploadHardwarePriceValue(row, 'hardware_total_price')
  const explicitTotal = calculationResultValue(processText, '总价')
  const explicitSourceText = text(explicitSource)
  const hasSupplierApprovalSource = /erp_final_approved_price|supplier_quote_approval|final_approved_price|supplier_final_approved_price|supplier_approved_price/i.test(explicitSourceText)
  const useSupplierFinal = Boolean(supplierFinal && (designUploadIsAttachedOrderRow(row) || hasSupplierApprovalSource))
  if (useSupplierFinal) {
    const finalQuantity = supplierFinal.quantity ?? quantity
    const calculatedTotal = supplierFinal.unitPrice !== null && finalQuantity !== null
      ? Number((supplierFinal.unitPrice * finalQuantity).toFixed(2))
      : null
    const finalTotal = calculatedTotal ?? supplierFinal.totalPrice ?? totalPrice ?? explicitTotal
    // The numeric supplier approval fields are newer than the free-form
    // process text. Rebuild the displayed formula from them so an old text
    // snapshot cannot leak a previous quote into the preview.
    const supplierFormula = `最终审批价${calculationNumber(supplierFinal.unitPrice, 4)} 元/件 × 采购数量${calculationNumber(finalQuantity, 3)}`
    const sourceFormula = supplierFinal.sourceLabel === '供应商审批报价'
      ? supplierFinal.sourceLabel
      : supplierFinal.includesPaint
        ? `${supplierFinal.sourceLabel || 'ERP供应商最终审批价'}\n（已包含喷漆等全部工艺费用）`
        : supplierFinal.sourceLabel || 'ERP供应商最终审批价'
    const rows = [
      calculationRowRaw('价格来源', sourceFormula),
      calculationRowRaw('价格公式', supplierFormula),
      calculationRowRaw('总价', calculationNumber(finalTotal, 2)),
    ]
    if (supplierFinal.noDoublePaint) rows.push(calculationRowRaw('说明', '不重复叠加ERP喷漆附加费'))
    return rows
  }

  if (effectiveUnitPrice !== null) {
    // Web derives this row from the current ERP unit price and purchase
    // quantity. Do not extract a possibly stale number from calculation text.
    const approvedFormula = `有效已审批价${calculationNumber(effectiveUnitPrice, 4)} × 采购数量${calculationNumber(quantity, 3)}`
    return [
      calculationRowRaw('价格来源', hardwarePriceSourceText(row)),
      calculationRowRaw('价格公式', approvedFormula),
      calculationRowRaw('总价', calculationNumber(totalPrice ?? explicitTotal, 2)),
    ]
  }

  const explicitRows = []
  const hasDisplayableExplicitSource = text(explicitSource)
    && !/^attached_order_round_auto(?:\+|$)/i.test(text(explicitSource))
  if (hasDisplayableExplicitSource) {
    explicitRows.push(calculationRow('价格来源', hardwarePriceSourceText(row)))
  }
  for (const item of calculationRowsFromValue(processText, row)) {
    if (!explicitRows.some((existing) => existing.label === item.label && existing.formula === item.formula)) explicitRows.push(item)
  }
  const hasDetailedCalculationRows = explicitRows.some((item) => [
    '主体单价',
    '主体总价',
    '喷漆费用',
    '最终单价',
    '总价',
    '核算金额',
    '加工金额',
  ].includes(item.label))
  if (extractedFormula
    && !hasDetailedCalculationRows
    && !explicitRows.some((item) => ['价格公式', '核算单价'].includes(item.label))) {
    explicitRows.push(calculationRow('价格公式', extractedFormula))
  }

  const accountingUnitPrice = designUploadHardwareAccountingUnitPrice(row)
  const accountingAmount = designUploadHardwarePriceValue(row, 'hardware_accounting_amount')
  const processAmount = optionalNumber(firstPresent(row, [
    'process_amount',
    'processAmount',
    'attached_order_process_amount',
    'attachedOrderProcessAmount',
  ]))
  if (explicitRows.length && (explicitRows.some((item) => !['价格来源', '说明'].includes(item.label))
    || (accountingUnitPrice === null && accountingAmount === null && totalPrice === null))) {
    return explicitRows
  }
  if (accountingUnitPrice !== null || accountingAmount !== null || processAmount !== null || totalPrice !== null) {
    const rows = []
    if (hasDisplayableExplicitSource) rows.push(calculationRow('价格来源', hardwarePriceSourceText(row)))
    explicitRows
      .filter((item) => item.label === '说明')
      .forEach((item) => rows.push(item))
    rows.push(
      calculationRowRaw('核算单价', `${calculationNumber(accountingUnitPrice, 4)} × 采购数量${calculationNumber(quantity, 3)}`),
      calculationRow('核算金额', calculationNumber(accountingAmount, 2)),
    )
    if (processAmount !== null) rows.push(calculationRow('加工金额', calculationNumber(processAmount, 2)))
    rows.push(calculationRow('总价', calculationNumber(totalPrice, 2)))
    return rows
  }

  if (explicitRows.length) return explicitRows

  return []
}

export function designUploadEditorNumber(value) {
  if (value === undefined || value === null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export function designUploadPreviewQuantityErrors(rows = []) {
  if (!Array.isArray(rows)) return []
  return rows
    .map((row, index) => {
      const value = designUploadPreviewRowValue(row, 'qty', 'quantity', 'num')
      const valid = /^\d+$/.test(text(value)) && Number(value) > 0
      return valid ? '' : `第 ${Number(row?.rowIndex ?? row?.row_index ?? index + 1)} 行请购数量必须为正整数。`
    })
    .filter(Boolean)
}

export function designUploadNormalizeShape(value) {
  const shape = text(value)
  if (shape === '圆环') return '圆环料'
  return shape
}

export function designUploadIsAttachedOrderRow(row = {}) {
  return text(designUploadPreviewRowValue(row, 'material_type', 'materialType', 'type')).includes('附图订购')
    || /attached_order/i.test(text(designUploadPreviewRowValue(row, 'material_category', 'materialCategory')))
    || text(designUploadPreviewRowValue(row, 'remark', 'note', '备注')).includes('附图订购')
}

export function designUploadCurrentShape(row = {}, sheetType = 'steel') {
  const attachedShape = designUploadIsAttachedOrderRow(row)
    ? designUploadPreviewRowValue(row, 'attached_order_material_shape', 'attachedOrderMaterialShape')
    : ''
  const explicit = designUploadNormalizeShape(attachedShape
    || designUploadPreviewRowValue(row, 'material_shape', 'materialShape')
    || (isSteelLikeSheetType(sheetType) ? designUploadPreviewRowValue(row, 'material_type', 'materialType') : ''))
  if (explicit) return explicit
  if (designUploadEditorNumber(designUploadPreviewRowValue(row, 'length')) !== null
    && designUploadEditorNumber(designUploadPreviewRowValue(row, 'width')) !== null) return '方料'
  if (designUploadEditorNumber(designUploadPreviewRowValue(row, 'outer_diameter', 'outerDiameter')) !== null) {
    return designUploadEditorNumber(designUploadPreviewRowValue(row, 'inner_diameter', 'innerDiameter')) !== null ? '圆环料' : '圆料'
  }
  return ''
}

function cloneRow(row = {}) {
  const next = { ...row }
  for (const key of ['displayValues', 'display_values', 'values']) {
    if (row[key] && typeof row[key] === 'object' && !Array.isArray(row[key])) next[key] = { ...row[key] }
  }
  return next
}

function setAlias(row, snakeKey, camelKey, value) {
  const targets = sourceValues(row)
  targets.forEach((target) => {
    target[snakeKey] = value
    if (camelKey) target[camelKey] = value
  })
}

function clearAlias(row, snakeKey, camelKey) {
  setAlias(row, snakeKey, camelKey, null)
}

function clearIncompatibleDimensions(row, shape) {
  if (shape === '方料') {
    clearAlias(row, 'outer_diameter', 'outerDiameter')
    clearAlias(row, 'inner_diameter', 'innerDiameter')
  } else if (shape === '圆料') {
    clearAlias(row, 'length', 'length')
    clearAlias(row, 'width', 'width')
    clearAlias(row, 'inner_diameter', 'innerDiameter')
  } else if (shape === '圆环料') {
    clearAlias(row, 'length', 'length')
    clearAlias(row, 'width', 'width')
  }
}

function syncQuantityDecision(row) {
  const quantity = Math.max(0, Number(designUploadPreviewRowValue(row, 'qty', 'quantity', 'num')) || 0)
  const status = text(designUploadPreviewRowValue(row, '_scrap_decision_status', 'scrapDecisionStatus', 'scrap_decision_status')).toLowerCase()
  if (status === 'active') {
    const reserved = Math.min(
      Math.max(0, Number(designUploadPreviewRowValue(row, '_scrap_reserved_quantity', 'scrapReservedQuantity', 'scrap_reserved_quantity', 'usedQuantity', 'used_quantity')) || 0),
      quantity,
    )
    row._scrap_reserved_quantity = reserved
    row._scrap_purchase_quantity_after_deduction = Math.max(0, quantity - reserved)
  } else if (status === 'skipped') {
    row._scrap_purchase_quantity_after_deduction = quantity
  }
}

function setNumericField(row, field, value) {
  const number = designUploadEditorNumber(value)
  if (field === 'outer_diameter') return setAlias(row, field, 'outerDiameter', number === null ? null : Math.max(0, number))
  if (field === 'inner_diameter') return setAlias(row, field, 'innerDiameter', number === null ? null : Math.max(0, number))
  if (field === 'height') {
    setAlias(row, 'height', 'thickness', number === null ? null : Math.max(0, number))
    return
  }
  setAlias(row, field, field, number === null ? null : Math.max(0, number))
}

export function designUploadPreviewEditorKind(columnKey, sheetType = 'steel', row = {}) {
  const field = COLUMN_FIELDS[columnKey]
  if (!field) return ''
  if (field === 'shape') return isSteelLikeSheetType(sheetType) || designUploadIsAttachedOrderRow(row) ? 'shape' : ''
  if (field === 'quantity') return 'quantity'
  if (['outer_diameter', 'inner_diameter', 'length', 'width', 'height', 'density'].includes(field)) return 'number'
  if (field === 'heat_treatment' || field === 'post_treatment') return 'select-text'
  if (field === 'brand') return 'brand'
  return ''
}

export function designUploadPreviewEditorField(columnKey) {
  return COLUMN_FIELDS[columnKey] || ''
}

export function applyDesignUploadPreviewFieldEdit(rows = [], rowIndex = -1, columnKey = '', value, sheetType = 'steel') {
  if (!Array.isArray(rows) || !rows[rowIndex]) return rows
  const source = rows[rowIndex]
  const field = designUploadPreviewEditorField(columnKey)
  const kind = designUploadPreviewEditorKind(columnKey, sheetType, source)
  if (!field || !kind) return rows
  const row = cloneRow(source)
  if (field === 'shape') {
    const shape = designUploadNormalizeShape(value)
    if (designUploadIsAttachedOrderRow(row) && !isSteelLikeSheetType(sheetType)) {
      setAlias(row, 'attached_order_material_shape', 'attachedOrderMaterialShape', shape)
      row.attachedOrderShapeManuallyEdited = true
    } else {
      setAlias(row, 'material_shape', 'materialShape', shape)
      if (isSteelLikeSheetType(sheetType)) setAlias(row, 'material_type', 'materialType', shape)
    }
    clearIncompatibleDimensions(row, shape)
  } else if (field === 'quantity') {
    const quantity = designUploadEditorNumber(value)
    setAlias(row, 'qty', 'quantity', quantity)
    setAlias(row, 'num', 'quantity', quantity)
    syncQuantityDecision(row)
  } else if (['outer_diameter', 'inner_diameter', 'length', 'width', 'height', 'density'].includes(field)) {
    setNumericField(row, field, value)
  } else if (field === 'heat_treatment') {
    setAlias(row, 'heat_treatment', 'heatTreatment', text(value))
  } else if (field === 'post_treatment') {
    setAlias(row, 'post_treatment', 'postTreatment', text(value))
  } else if (field === 'brand') {
    setAlias(row, 'brand', 'brand', text(value))
  }
  syncDrawingMatchFlags(row, sheetType)
  if (isSteelLikeSheetType(sheetType)) recalculateSteelPreviewRow(row)
  return rows.map((item, index) => index === rowIndex ? row : item)
}

export function recalculateSteelPreviewRow(row = {}) {
  const shape = designUploadCurrentShape(row, 'steel')
  const height = Number(designUploadPreviewRowValue(row, 'height', 'thickness')) || 0
  const density = Number(designUploadPreviewRowValue(row, 'density')) || 0
  let volume = 0
  if (shape === '方料') {
    volume = (Number(designUploadPreviewRowValue(row, 'length')) || 0) * (Number(designUploadPreviewRowValue(row, 'width')) || 0) * height
    setAlias(row, 'spec_raw', 'specRaw', `${Number(designUploadPreviewRowValue(row, 'length') || 0)}L*${Number(designUploadPreviewRowValue(row, 'width') || 0)}W*${height}T`)
  } else if (shape === '圆料') {
    const outer = Number(designUploadPreviewRowValue(row, 'outer_diameter', 'outerDiameter')) || 0
    volume = Math.PI * (outer / 2) ** 2 * height
    setAlias(row, 'spec_raw', 'specRaw', `Φ${outer}*${height}`)
  } else if (shape === '圆环料') {
    const outer = Number(designUploadPreviewRowValue(row, 'outer_diameter', 'outerDiameter')) || 0
    const inner = Number(designUploadPreviewRowValue(row, 'inner_diameter', 'innerDiameter')) || 0
    volume = Math.PI * ((outer / 2) ** 2 - (inner / 2) ** 2) * height
    setAlias(row, 'spec_raw', 'specRaw', `Φ${outer}*${inner}*${height}`)
  }
  const unitWeight = Math.max(0, volume * density / 1_000_000)
  setAlias(row, 'unit_weight', 'unitWeight', Number(unitWeight.toFixed(4)))
  setAlias(row, 'weight', 'weight', Number((unitWeight * (Number(designUploadPreviewRowValue(row, 'qty', 'quantity', 'num')) || 0)).toFixed(4)))
  return row
}
