import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const uploadSource = read('pages/design/upload/index.vue')
const aiSource = read('pages/design/aiConversation/index.vue')
const managerSource = read('pages/design/managerAiConversation/index.vue')
const messagesSource = read('pages/design/utils/designUploadMessages.js')
const editorSource = read('pages/design/utils/designUploadPreviewEditor.js')

test('design upload feedback groups and deduplicates Web-style notices', async () => {
  const messages = await import(`data:text/javascript,${encodeURIComponent(messagesSource)}`)
  const groups = messages.buildDesignUploadIssueGroups({
    errors: ['图纸异常：线型无法编码', '其他提示'],
    missingItems: ['缺少材质'],
    warnings: ['自动修正：已补齐数量', '第 1 行料单尺寸与图纸不一致，请核对尺寸', '其他提示'],
    issuePreviewLimit: 1,
  })

  assert.deepEqual(groups.map((group) => group.key), ['drawing-anomaly', 'automatic', 'drawing', 'other'])
  assert.equal(groups.find((group) => group.key === 'other').items.length, 2)
  assert.equal(messages.designUploadIssueCount(groups), 5)
  assert.equal(messages.designUploadHiddenIssueCount(groups, 1), 1)
  assert.equal(groups.find((group) => group.key === 'other').visibleItems.length, 1)
  assert.match(
    messages.designUploadUploadFeedback({ fileName: '五金.xlsx', rowCount: 4, groups }),
    /五金\.xlsx已解析 4 条明细，发现 5 条提示/,
  )
})

test('design upload assistant messages are merged into concise status notices', async () => {
  const messages = await import(`data:text/javascript,${encodeURIComponent(messagesSource)}`)

  assert.equal(
    messages.normalizeDesignUploadAssistantContent('设计文件 五金.xlsx 已解析完成，识别 4 条明细，请确认后导入生成采购申请。'),
    '设计文件 五金.xlsx 已解析完成，可提交设计审批。',
  )
  assert.equal(
    messages.normalizeDesignUploadAssistantContent('设计文件 0123456789abcdef0123456789abcdef_五金.xlsx 已解析完成，识别 4 条明细，请确认后导入生成采购申请。'),
    '设计文件 五金.xlsx 已解析完成，可提交设计审批。',
  )
  assert.equal(
    messages.normalizeDesignUploadAssistantContent('已生成采购申请，requestId：8，requestNo：CG-008。'),
    '设计上传申请已发起：CG-008。',
  )
  assert.match(
    messages.normalizeDesignUploadAssistantContent('设计文件 五金.xlsx 已解析，但存在 1 个异常：duplicate upload: CG-001。请修正后再上传。'),
    /检测到重复上传[\s\S]*已存在采购申请：CG-001/,
  )
})

test('preview editor updates hardware aliases, quantities, and steel weights', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const hardware = [{
    rowIndex: 2,
    material_type: '附图订购',
    attached_order_material_shape: '方料',
    qty: 2,
    brand: '国产',
    length: 10,
    width: 20,
    height: 3,
  }]

  let next = editor.applyDesignUploadPreviewFieldEdit(hardware, 0, 'hardware_qty', '3', 'hardware')
  assert.equal(next[0].qty, 3)
  assert.equal(next[0].quantity, 3)
  next = editor.applyDesignUploadPreviewFieldEdit(next, 0, 'hardware_brand', '进口', 'hardware')
  assert.equal(next[0].brand, '进口')
  next = editor.applyDesignUploadPreviewFieldEdit(next, 0, 'hardware_length', '12', 'hardware')
  assert.equal(next[0].length, 12)
  next = editor.applyDesignUploadPreviewFieldEdit(next, 0, 'hardware_type', '圆料', 'hardware')
  assert.equal(next[0].attached_order_material_shape, '圆料')
  assert.equal(next[0].length, null)

  const steel = [{
    rowIndex: 1,
    material_shape: '方料',
    material_type: '方料',
    qty: 2,
    length: 10,
    width: 20,
    height: 3,
    density: 7.85,
  }]
  const editedSteel = editor.applyDesignUploadPreviewFieldEdit(steel, 0, 'length', 12, 'steel')[0]
  assert.equal(editedSteel.length, 12)
  assert.equal(editedSteel.spec_raw, '12L*20W*3T')
  assert.equal(editedSteel.unit_weight, 0.0057)
  assert.equal(editedSteel.weight, 0.0113)
})

test('hardware type follows Web field priority and attached-order display rules', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({
      hardware_type: '厂内标准',
      drawing_part_category: '导向件',
      material_type: '米思米',
    }),
    '厂内标准',
  )
  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({
      drawing_part_category: '导向件',
      material_type: '米思米',
    }),
    '导向件',
  )
  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({ material_type: '米思米' }),
    '米思米',
  )
  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({
      material_type: '附图订购',
      attached_order_material_shape: '方料',
    }),
    '方料',
  )
  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({ material_type: '附图订购' }),
    '未识别',
  )
  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({
      material_type: '附图订购',
      attached_order_material_shape: '方料',
      calculation_process: '附图类型未识别，需人工确认',
    }),
    '未识别',
  )
  assert.equal(
    editor.designUploadPreviewHardwareTypeValue({
      material_type: '附图订购',
      attached_order_material_shape: '方料',
      calculation_process: '附图类型未识别，需人工确认',
      attachedOrderShapeManuallyEdited: true,
    }),
    '方料',
  )
})

test('design workbench brand pickers follow Web options and preserve existing values', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(editor.DESIGN_UPLOAD_EDITOR_BRAND_OPTIONS, ['国产', '进口'])
  assert.deepEqual(editor.designUploadPreviewBrandOptions('MISUMI'), ['MISUMI', '国产', '进口'])
  assert.deepEqual(editor.designUploadPreviewBrandOptions('国产'), ['国产', '进口'])

  for (const source of [aiSource, managerSource]) {
    assert.match(source, /v-else-if="designImportCellEditorKind\(message\.interaction, row, column\) === 'brand'"/)
    assert.match(source, /:range="designImportCellBrandOptions\(message\.interaction, row\)"/)
    assert.match(source, /:value="designImportCellBrandIndex\(message\.interaction, row\)"/)
    assert.match(source, /editorKind === 'brand'[\s\S]*designImportCellBrandOptions\(interaction, row\)/)
    assert.match(source, /\.design-import-table-editor,\.design-import-table-picker \{[^}]*height:54rpx;[^}]*min-height:54rpx;[^}]*padding:0 8rpx;/)
  }
})

test('design upload calculation process matches the Web labeled layout', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      effectiveApprovedUnitPrice: 1,
      effectiveApprovedTotalPrice: 7,
      qty: 7,
      finalPriceSource: 'hardware_price:120',
    }, 'hardware'),
    [
      { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 120）' },
      { label: '价格公式', formula: '有效已审批价1 × 采购数量7' },
      { label: '总价', formula: '7' },
    ],
  )
  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      calculationProcess: '核算单价2 × 采购数量3 = 核算金额6；总价6',
      materialType: '附图订购',
    }, 'hardware'),
    [
      { label: '核算单价', formula: '2 × 采购数量 3' },
      { label: '核算金额', formula: '6' },
      { label: '总价', formula: '6' },
    ],
  )
})

test('design upload price formula extraction supports explicit fields and mixed separators', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      priceSource: 'hardware_price:88',
      priceFormula: '有效已审批价12.5 × 数量4 = 总价50',
    }, 'hardware'),
    [
      { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 88）' },
      { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
      { label: '总价', formula: '50' },
    ],
  )

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      priceSource: 'hardware_price:88',
      priceFormula: '有效已审批价12.5 × 数量4 = 总价50',
      calculationProcess: 'ERP五金价目表有效已审批价（价格ID 88）：有效已审批价12.5 × 数量4 = 总价50',
      effectiveApprovedUnitPrice: 12.5,
      effectiveApprovedTotalPrice: 50,
      qty: 4,
    }, 'hardware'),
    [
      { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 88）' },
      { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
      { label: '总价', formula: '50' },
    ],
  )

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      material_type: '附图订购',
      qty: 4,
      accounting_unit_price: 6,
      accounting_amount: 24,
      process_amount: 32,
      total_price: 56,
      calculation_process: '45# Φ25.273×67.287核算单价6 + 额外加工费8 = 单件含加工价14；核算金额24；加工金额32；总价56',
    }, 'hardware'),
    [
      { label: '核算单价', formula: '45# Φ25.273 × 67.287核算单价 6 + 额外加工费 8 = 单件含加工价 14' },
      { label: '核算金额', formula: '24' },
      { label: '加工金额', formula: '32' },
      { label: '总价', formula: '56' },
    ],
  )

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      priceSource: 'hardware_price:88',
    }, 'hardware'),
    [
      { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 88）' },
    ],
  )

  assert.equal(editor.designUploadPaintRequirementLabel({ paint_required: '喷漆' }), '喷漆')

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      material_type: '附图订购',
      calculation_process: '核算单价2×数量3=核算金额6, 加工金额4; 总价10',
    }, 'hardware'),
    [
      { label: '核算单价', formula: '2 × 采购数量 3' },
      { label: '核算金额', formula: '6' },
      { label: '加工金额', formula: '4' },
      { label: '总价', formula: '10' },
    ],
  )
})

test('design upload formula extraction prefers the authoritative ERP process', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    qty: 12,
    finalPriceSource: 'hardware_price:176',
    calculation_process: '历史公式：有效已审批价99 × 数量12 = 总价1188',
    price_formula: '有效已审批价99 × 数量12 = 总价1188',
    hardwareCalculationProcess: 'ERP五金价目表有效已审批价（价格ID 176，ERP最低价供应商）：有效已审批价23 × 数量12 = 总价276',
  }

  assert.equal(editor.designUploadPreviewCalculationProcessValue(row).includes('价格ID 176'), true)
  assert.deepEqual(editor.designUploadCalculationProcessRows(row, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 176，ERP最低价供应商）' },
    { label: '价格公式', formula: '有效已审批价23 × 采购数量12' },
    { label: '总价', formula: '276' },
  ])
})

test('design upload formula extraction checks every ERP candidate before falling back', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  const rows = editor.designUploadCalculationProcessRows({
    qty: 4,
    finalPriceSource: 'hardware_price:23',
    pricing: {
      priceFormula: '当前价格暂未生成公式',
      formulaDetails: [
        {
          label: '价格公式',
          formula: '有效已审批价12.5 × 数量4',
          result: 50,
        },
      ],
    },
  }, 'hardware')

  assert.deepEqual(rows, [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 23）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
  ])
})

test('design upload parses structured formula objects and steel price fields', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    finalPriceSource: 'hardware_price:42',
    calculation: {
      priceFormula: {
        expression: '有效已审批价12.5 × 数量4',
        result: 50,
      },
    },
  }, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 42）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
    { label: '总价', formula: '50' },
  ])

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    materialCategory: 'steel_plate',
    qty: 1,
    unit_weight: 1.5586,
    unit_price: 6.2,
    material_amount: 9.67,
    process_unit_price: 0.8,
    process_amount: 1.25,
    total_price: 10.92,
  }, 'steel'), [
    { label: '单件毛重', formula: '单件毛重1.5586 KG' },
    { label: '核算单价', formula: '核算单价 6.2 元/KG' },
    { label: '核算金额', formula: '金额 = 6.2 × 1.5586 × 1 = 9.67 元' },
    { label: '工艺单价', formula: '0.8 × 采购数量 1 = 1.25' },
    { label: '总价', formula: '10.92' },
  ])
})

test('design upload rebuilds the ERP price formula when legacy formulas disagree', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    qty: 12,
    purchase_quantity: 12,
    finalPriceSource: 'hardware_price:176',
    effectiveApprovedUnitPrice: 23,
    effectiveApprovedTotalPrice: 276,
    calculation_process: '历史公式：有效已审批价9 × 数量12 = 总价1088',
    price_formula: '有效已审批价99 × 数量12 = 总价1188',
    hardwareCalculationProcess: 'ERP五金价目表有效已审批价（价格ID 176，ERP最低价供应商）：有效已审批价9 × 数量12 = 总价108',
  }, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 176，ERP最低价供应商）' },
    { label: '价格公式', formula: '有效已审批价23 × 采购数量12' },
    { label: '总价', formula: '276' },
  ])
})

test('design upload uses the current supplier quote and actual purchase quantity', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    materialType: '附图订购',
    qty: 5,
    purchaseQuantity: 2,
    finalPriceSource: 'supplier_quote_approval',
    unitPrice: 9,
    calculationProcess: '供应商审批报价：单价76元/件；数量：5；总价：380元',
  }, 'hardware'), [
    { label: '价格来源', formula: '供应商审批报价' },
    { label: '价格公式', formula: '最终审批价76 元/件 × 采购数量2' },
    { label: '总价', formula: '152' },
  ])
})

test('design upload does not manufacture a price formula while ERP pricing is pending or failed', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  for (const statusText of ['正在核价，请稍候', '核价失败，请重新选择时效处理或修改尺寸后重试']) {
    const rows = editor.designUploadCalculationProcessRows({
      qty: 4,
      finalPriceSource: 'hardware_price:23',
      hardwarePriceMatchStatus: 'pricing',
      unitPrice: 99,
      calculationProcess: statusText,
    }, 'hardware')
    assert.equal(rows.some((row) => row.label === '价格公式'), false)
    assert.equal(rows.some((row) => row.formula.includes('99')), false)
  }
})

test('design upload prefers the authoritative nested display calculation process', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    qty: 4,
    finalPriceSource: 'hardware_price:88',
    calculationProcess: '历史公式：有效已审批价99 × 数量4 = 总价396',
    displayValues: {
      effectiveApprovedUnitPrice: 12.5,
      calculation_process: 'ERP五金价目表有效已审批价：有效已审批价12.5 × 数量4 = 总价50',
    },
  }

  assert.equal(editor.designUploadPreviewCalculationProcessValue(row).includes('有效已审批价12.5'), true)
  assert.deepEqual(editor.designUploadCalculationProcessRows(row, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 88）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
    { label: '总价', formula: '50' },
  ])
})

test('design upload prefers nested pricing results over root CSV pricing snapshots', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    qty: 4,
    calculation_process: 'CSV历史公式：有效已审批价99 × 数量4 = 总价396',
    price_formula: '有效已审批价99 × 数量4 = 总价396',
    preview: {
      pricing: {
        effectiveApprovedUnitPrice: 12.5,
        effectiveApprovedTotalPrice: 50,
        hardwarePriceId: 23,
        calculationProcess: 'ERP五金价目表有效已审批价（价格ID 23）：有效已审批价12.5 × 数量4 = 总价50',
      },
    },
  }

  assert.equal(editor.designUploadPreviewRowValue(row, 'effective_approved_unit_price'), 12.5)
  assert.equal(editor.designUploadPreviewCalculationProcessValue(row).includes('有效已审批价12.5'), true)
  assert.deepEqual(editor.designUploadCalculationProcessRows(row, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 23）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
    { label: '总价', formula: '50' },
  ])
})

test('design upload matches nested ERP pricing to the current preview row', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    rowIndex: 2,
    item_code_full: 'B-02',
    qty: 4,
    purchase_quantity: 2,
    calculation_process: 'CSV历史公式：有效已审批价99 × 数量4 = 总价396',
    parseResult: {
      previewRows: [
        {
          rowIndex: 1,
          item_code_full: 'A-01',
          pricing: {
            effectiveApprovedUnitPrice: 7,
            effectiveApprovedTotalPrice: 7,
            hardwarePriceId: 11,
            hardwareCalculationProcess: 'ERP五金价目表有效已审批价（价格ID 11）：有效已审批价7 × 采购数量1 = 总价7',
          },
        },
        {
          rowIndex: 2,
          item_code_full: 'B-02',
          pricing: {
            effectiveApprovedUnitPrice: 12.5,
            effectiveApprovedTotalPrice: 25,
            hardwarePriceId: 23,
            hardwareCalculationProcess: 'ERP五金价目表有效已审批价（价格ID 23）：有效已审批价12.5 × 采购数量2 = 总价25',
          },
        },
      ],
    },
  }

  assert.equal(editor.designUploadPreviewRowValue(row, 'effective_approved_unit_price'), 12.5)
  assert.equal(editor.designUploadHardwarePriceValue(row, 'hardware_total_price'), 25)
  assert.deepEqual(editor.designUploadCalculationProcessRows(row, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 23）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量2' },
    { label: '总价', formula: '25' },
  ])

  const ambiguous = {
    qty: 1,
    parse_result: {
      preview_rows: [
        { pricing: { effectiveApprovedUnitPrice: 7 } },
        { pricing: { effectiveApprovedUnitPrice: 12.5 } },
      ],
    },
  }
  assert.equal(editor.designUploadPreviewRowValue(ambiguous, 'effective_approved_unit_price'), '')
})

test('design upload resolves nested reprice responses without anonymous multi-row misassignment', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  const nestedResult = editor.designUploadRepriceResult({
    data: {
      result: {
        payload: {
          preview_rows: [{ rowIndex: 2, item_code_full: 'B-02', unit_price: 5.4 }],
          warnings: [{ message: '未匹配有效时效处理价格：45# 方料' }],
        },
      },
    },
  })
  assert.equal(nestedResult.row.item_code_full, 'B-02')
  assert.equal(nestedResult.row.unit_price, 5.4)
  assert.deepEqual(nestedResult.warnings, ['未匹配有效时效处理价格：45# 方料'])

  const rows = editor.resolveDesignUploadPreviewRows({
    data: {
      previewRows: [
        { rowIndex: 1, item_code_full: 'A-01', item_name: '第一行' },
        { rowIndex: 2, item_code_full: 'B-02', item_name: '第二行' },
      ],
      result: {
        payload: {
          items: [
            { unit_price: 7 },
            { unit_price: 12.5 },
          ],
        },
      },
    },
  })
  assert.equal(rows.length, 2)
  assert.equal(rows[0].unit_price, undefined)
  assert.equal(rows[1].unit_price, undefined)

  const singleRow = editor.mergeDesignUploadPreviewRows(
    [{ rowIndex: 1, item_code_full: 'A-01' }],
    [{ unit_price: 5.4 }],
  )
  assert.equal(singleRow.length, 1)
  assert.equal(singleRow[0].unit_price, 5.4)
})

test('design upload keeps current nested steel pricing and parses square, round, and ring formulas', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const steelRow = {
    materialCategory: 'steel_plate',
    unit_price: 99,
    material_amount: 999,
    total_price: 999,
    calculation_process: '旧公式：95×95×22×7.85÷1000000=99KG',
    enriched: {
      unitPrice: 5.4,
      materialAmount: 8.42,
      processUnitPrice: 0.8,
      processAmount: 1.25,
      totalAmount: 9.67,
      calculationProcess: '单件毛重=95×95×22×7.85÷1000000=1.5586KG；ERP基础单价5.4+时效费0.8=核算单价6.2元/KG；金额=6.2×1.5586×1=9.67元',
    },
  }

  assert.equal(editor.designUploadPreviewRowValue(steelRow, 'unit_price'), 5.4)
  assert.equal(editor.designUploadPreviewRowValue(steelRow, 'total_price'), 9.67)
  assert.equal(editor.designUploadPreviewCalculationProcessValue(steelRow).includes('ERP基础单价5.4'), true)
  assert.deepEqual(editor.designUploadCalculationProcessRows(steelRow, 'steel'), [
    { label: '单件毛重', formula: '95 × 95 × 22 × 7.85 ÷ 1000000 = 1.5586 KG' },
    { label: '核算单价', formula: 'ERP基础单价 5.4 + 时效费 0.8 = 核算单价 6.2 元/KG' },
    { label: '核算金额', formula: '6.2 × 1.5586 × 1 = 9.67 元' },
  ])

  const shapeFormulas = [
    [
      '单件毛重=π×(50÷2)²×10×7.85÷1000000=0.0154KG',
      'π × (50 ÷ 2)² × 10 × 7.85 ÷ 1000000 = 0.0154 KG',
    ],
    [
      '单件毛重=π×[(200.5÷2)²-(100÷2)²]×10×7.85÷1000000=0.024KG',
      'π × [(200.5 ÷ 2)² - (100 ÷ 2)²] × 10 × 7.85 ÷ 1000000 = 0.024 KG',
    ],
  ]
  shapeFormulas.forEach(([formula, expectedFormula]) => {
    assert.deepEqual(editor.designUploadCalculationProcessRows({ calculationProcess: formula }, 'steel'), [
      { label: '单件毛重', formula: expectedFormula },
    ])
  })
})

test('design upload parses supplier approval quotes and continuous steel equations', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    materialType: '附图订购',
    qty: 2,
    finalPriceSource: 'supplier_quote_approval',
    calculationProcess: '供应商审批报价：76元/件，已包含喷漆费用；数量：2；总价：152元；不重复叠加ERP喷漆附加费',
  }, 'hardware'), [
    { label: '价格来源', formula: '供应商审批报价' },
    { label: '价格公式', formula: '最终审批价76 元/件 × 采购数量2' },
    { label: '总价', formula: '152' },
    { label: '说明', formula: '不重复叠加ERP喷漆附加费' },
  ])

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    materialCategory: 'steel_plate',
    displayValues: {
      calculationProcess: '单件毛重=95×95×22×7.85÷1000000=1.5586KG；ERP基础单价4+时效费0.8=核算单价4.8元/KG；金额=4.8×0.2×5=4.8元',
    },
  }, 'steel'), [
    { label: '单件毛重', formula: '95 × 95 × 22 × 7.85 ÷ 1000000 = 1.5586 KG' },
    { label: '核算单价', formula: 'ERP基础单价 4 + 时效费 0.8 = 核算单价 4.8 元/KG' },
    { label: '核算金额', formula: '4.8 × 0.2 × 5 = 4.8 元' },
  ])
})

test('design upload calculation rows normalize canonical ERP and supplier pricing text', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      effectiveApprovedUnitPrice: 12.5,
      effectiveApprovedTotalPrice: 50,
      qty: 4,
      finalPriceSource: 'hardware_price:23',
      hardwarePriceId: 23,
      hardwarePriceSupplierName: '示例供应商',
      calculationProcess: 'ERP五金价目表有效已审批价（价格ID 23，示例供应商）：有效已审批价12.5 × 数量4 = 总价50',
    }, 'hardware'),
    [
      { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 23，示例供应商）' },
      { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
      { label: '总价', formula: '50' },
    ],
  )

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      materialType: '附图订购',
      unitPrice: 76,
      totalPrice: 152,
      calculationProcess: 'ERP供应商最终审批价：76元/件，已包含喷漆等全部工艺费用；数量：2；总价：152元；不重复叠加ERP喷漆附加费',
    }, 'hardware'),
    [
      { label: '价格来源', formula: 'ERP供应商最终审批价\n（已包含喷漆等全部工艺费用）' },
      { label: '价格公式', formula: '最终审批价76 元/件 × 采购数量2' },
      { label: '总价', formula: '152' },
      { label: '说明', formula: '不重复叠加ERP喷漆附加费' },
    ],
  )
})

test('design upload calculation rows split paint pricing labels from the final total', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(
    editor.designUploadCalculationProcessRows({
      material_type: '附图订购',
      paint_required: true,
      accounting_unit_price: 10,
      total_price: 52,
      qty: 4,
      calculation_process: '主体单价：10元（ERP）；主体总价：10×4=40元；喷漆费用：附加价3元/件×数量4=12元（计价高度20mm）；最终单价10+3=13元，含喷漆总价40+12=52元',
    }, 'hardware'),
    [
      { label: '主体单价', formula: '10 元（ERP）' },
      { label: '主体总价', formula: '10 × 4 = 40 元' },
      { label: '喷漆费用', formula: '附加价3 元/件 × 数量 4 = 12 元（计价高度20mm）' },
      { label: '最终单价', formula: '10 + 3 = 13 元' },
      { label: '总价', formula: '40 + 12 = 52 元' },
    ],
  )
})

test('design upload calculation rows preserve attached-order operation labels', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  assert.deepEqual(editor.designUploadCalculationProcessRows({
    materialType: '附图订购',
    qty: 4,
    accountingUnitPrice: 6,
    accountingAmount: 24,
    totalPrice: 36,
    calculationProcess: '加工数量：沉头0个、槽0个、侧面孔0个、攻牙2个；主体单价：6元；主体总价：6×4=24元；喷漆费用：附加价3元/件×数量4=12元；最终单价6+3=9元；含喷漆总价24+12=36元',
  }, 'hardware'), [
    { label: '加工数量', formula: '沉头0个、槽0个、侧面孔0个、攻牙2个' },
    { label: '主体单价', formula: '6 元' },
    { label: '主体总价', formula: '6 × 4 = 24 元' },
    { label: '喷漆费用', formula: '附加价3 元/件 × 数量 4 = 12 元' },
    { label: '最终单价', formula: '6 + 3 = 9 元' },
    { label: '总价', formula: '24 + 12 = 36 元' },
  ])
})

test('hardware preview price columns keep ERP and internal accounting values separate', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const approved = {
    material_type: '标准件',
    hardware_price_match_status: 'matched',
    hardware_price_id: 23,
    unit_price: 12.5,
    accounting_unit_price: 12.5,
    accounting_amount: 50,
    total_price: 50,
    qty: 4,
  }
  assert.equal(editor.designUploadHardwarePriceValue(approved, 'hardware_effective_approved_unit_price'), 12.5)
  assert.equal(editor.designUploadHardwarePriceValue(approved, 'hardware_accounting_unit_price'), null)
  assert.equal(editor.designUploadHardwarePriceValue(approved, 'hardware_accounting_amount'), null)
  assert.equal(editor.designUploadHardwarePriceValue(approved, 'hardware_total_price'), 50)

  const attached = {
    material_type: '附图订购',
    final_price_source: 'attached_order_round_auto',
    accounting_unit_price: 6,
    accounting_amount: 24,
    attached_order_total_price: 14,
    total_price: 56,
    qty: 4,
  }
  assert.equal(editor.designUploadHardwarePriceValue(attached, 'hardware_effective_approved_unit_price'), null)
  assert.equal(editor.designUploadHardwarePriceValue(attached, 'hardware_accounting_unit_price'), 6)
  assert.equal(editor.designUploadHardwarePriceValue(attached, 'hardware_accounting_amount'), 24)
  assert.equal(editor.designUploadHardwarePriceValue(attached, 'hardware_total_price'), 56)

  assert.equal(editor.designUploadHardwarePriceValue({
    material_type: '附图订购',
    paint_required: true,
    paint_pricing_status: 'pending_reprice',
    total_price: 99,
    qty: 1,
  }, 'hardware_total_price'), null)
})

test('hardware preview keeps approved prices visible and does not invent paint requirements', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  const missingPaint = {}
  assert.equal(editor.designUploadPaintRequirementLabel(missingPaint), '-')
  assert.equal(Object.prototype.hasOwnProperty.call(missingPaint, 'paint_required'), false)
  assert.equal(editor.designUploadPaintRequirementLabel({ paintRequired: '不需要喷漆' }), '-')
  assert.equal(editor.designUploadPaintRequirementLabel({ paintRequired: true }), '喷漆')

  const attachedErp = {
    material_type: '附图订购',
    hardware_price_match_status: 'matched',
    unit_price: 12.5,
    accounting_unit_price: 6,
    accounting_amount: 12,
    qty: 2,
  }
  assert.equal(editor.designUploadHardwarePriceValue(attachedErp, 'hardware_effective_approved_unit_price'), 12.5)
  assert.equal(editor.designUploadHardwarePriceValue(attachedErp, 'hardware_accounting_unit_price'), null)

  const attachedInternal = {
    material_type: '附图订购',
    final_price_source: 'attached_order_round_auto+paint_rule:3',
    unit_price: 12.5,
    accounting_unit_price: 6,
    qty: 2,
  }
  assert.equal(editor.designUploadHardwarePriceValue(attachedInternal, 'hardware_effective_approved_unit_price'), null)
  assert.equal(editor.designUploadHardwarePriceValue(attachedInternal, 'hardware_accounting_unit_price'), 6)

  assert.equal(editor.designUploadHardwarePriceValue({
    material_type: '标准件',
    hardware_price_match_status: 'unmatched',
    hardware_effective_approved_unit_price: 12.5,
    unit_price: 12.5,
  }, 'hardware_effective_approved_unit_price'), null)
})

test('design upload preview reads CSV headers and Agent pricing aliases', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)

  const csvRow = {
    序号: '001',
    编号: 'SGPH 25-140',
    名称: '内导柱',
    规格: 'SGPH 25-140',
    '数量(PCS)': '8',
    品牌: 'MISUMI',
    备注: '',
  }
  assert.equal(editor.designUploadPreviewRowValue(csvRow, 'rowIndex'), '001')
  assert.equal(editor.designUploadPreviewRowValue(csvRow, 'item_code_full'), 'SGPH 25-140')
  assert.equal(editor.designUploadPreviewRowValue(csvRow, 'item_name'), '内导柱')
  assert.equal(editor.designUploadPreviewRowValue(csvRow, 'spec_raw'), 'SGPH 25-140')
  assert.equal(editor.designUploadPreviewRowValue(csvRow, 'qty'), '8')
  assert.equal(editor.designUploadPreviewRowValue(csvRow, 'brand'), 'MISUMI')
  assert.deepEqual(editor.designUploadPreviewQuantityErrors([csvRow]), [])

  const agentRow = {
    materialType: '标准件',
    quantity: 4,
    hardwareEffectiveApprovedUnitPrice: 12.5,
    hardwareEffectiveApprovedTotalPrice: 50,
    hardwareCalculationProcess: 'ERP五金价目表有效已审批价（价格ID 23，示例供应商）：有效已审批价12.5 × 数量4 = 总价50',
    finalPriceSource: 'hardware_price:23',
  }
  assert.deepEqual(editor.designUploadCalculationProcessRows(agentRow, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 23，示例供应商）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量4' },
    { label: '总价', formula: '50' },
  ])

  const supplierRow = {
    materialType: '附图订购',
    quantity: 2,
    supplierFinalApprovedUnitPrice: 76,
    supplierFinalApprovedTotalPrice: 152,
    finalPriceSource: 'erp_final_approved_price',
    calculationProcess: 'ERP供应商最终审批价：76元/件，已包含喷漆等全部工艺费用；数量：2；总价：152元；不重复叠加ERP喷漆附加费',
  }
  assert.deepEqual(editor.designUploadCalculationProcessRows(supplierRow, 'hardware'), [
    { label: '价格来源', formula: 'ERP供应商最终审批价\n（已包含喷漆等全部工艺费用）' },
    { label: '价格公式', formula: '最终审批价76 元/件 × 采购数量2' },
    { label: '总价', formula: '152' },
    { label: '说明', formula: '不重复叠加ERP喷漆附加费' },
  ])
})

test('design upload keeps the complete pricing projection and actual purchase quantity', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    materialCategoryLabel: '五金',
    qty: 4,
    purchase_quantity: 2,
    hardwareEffectiveApprovedUnitPrice: 12.5,
    hardwareEffectiveApprovedTotalPrice: 50,
    hardwareTotalAmount: 50,
    calculation_process: '有效已审批价9 × 数量4 = 总价36',
    hardwareCalculationProcess: 'ERP五金价目表有效已审批价（价格ID 23，示例供应商）：有效已审批价12.5 × 数量4 = 总价50',
    hardwareRemark: 'ERP 命中',
  }

  assert.equal(editor.designUploadHardwarePriceValue(row, 'hardware_effective_approved_unit_price'), 12.5)
  assert.equal(editor.designUploadHardwarePriceValue(row, 'hardware_total_price'), 25)
  assert.equal(editor.designUploadPreviewRowValue(row, 'remark'), 'ERP 命中')
  assert.equal(editor.designUploadPreviewCalculationProcessValue(row).includes('价格ID 23'), true)
  assert.deepEqual(editor.designUploadCalculationProcessRows(row, 'hardware'), [
    { label: '价格来源', formula: 'ERP五金价目表有效已审批价\n（价格ID 23，示例供应商）' },
    { label: '价格公式', formula: '有效已审批价12.5 × 采购数量2' },
    { label: '总价', formula: '25' },
  ])
})

test('design upload preserves steel enhanced pricing aliases', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    materialCategoryLabel: '钢料',
    steelMaterialUnitPrice: 4,
    steelMaterialAmount: 20,
    steelProcessUnitPrice: 2,
    steelProcessAmount: 10,
    steelTotalAmount: 30,
    steelCalculationProcess: 'ERP基础单价4 × 数量5 = 总金额20',
    steelMaterialMark: 'S45C',
  }

  assert.equal(editor.designUploadPreviewRowValue(row, 'unit_price'), 4)
  assert.equal(editor.designUploadPreviewRowValue(row, 'material_amount'), 20)
  assert.equal(editor.designUploadPreviewRowValue(row, 'process_unit_price'), 2)
  assert.equal(editor.designUploadPreviewRowValue(row, 'process_amount'), 10)
  assert.equal(editor.designUploadPreviewRowValue(row, 'total_price'), 30)
  assert.equal(editor.designUploadPreviewRowValue(row, 'material_mark'), 'S45C')
  assert.equal(editor.designUploadPreviewCalculationProcessValue(row).includes('ERP基础单价4'), true)
})

test('design upload preview reads steel aliases from nested display values', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    displayValues: {
      steelMaterialUnitPrice: 4,
      steelMaterialAmount: 20,
      steelProcessUnitPrice: 2,
      steelProcessAmount: 10,
      steelTotalAmount: 30,
      steelCalculationProcess: 'ERP基础单价4 × 数量5 = 总金额20',
      millingSurfaceRequired: '是',
      grindingRequired: '否',
      chamferCRequired: '是',
      hardnessValue: 'HRC48',
      unitWeightKg: 0.2,
      weightValue: 1,
      angleValue: 45,
      deepCoolingRequired: '否',
      processingTechnology: '精铣',
      toleranceLevel: '500(含)以下',
      lengthToleranceRange: '10.3～10.6',
      widthToleranceRange: '20.3～20.6',
      thicknessToleranceRange: '3.3～3.5',
      diagonalToleranceValue: '0～0.5',
    },
  }

  assert.equal(editor.designUploadPreviewRowValue(row, 'unit_price'), 4)
  assert.equal(editor.designUploadPreviewRowValue(row, 'milling_surface'), '是')
  assert.equal(editor.designUploadPreviewRowValue(row, 'grinding'), '否')
  assert.equal(editor.designUploadPreviewRowValue(row, 'chamfer_c'), '是')
  assert.equal(editor.designUploadPreviewRowValue(row, 'hardness'), 'HRC48')
  assert.equal(editor.designUploadPreviewRowValue(row, 'unit_weight'), 0.2)
  assert.equal(editor.designUploadPreviewRowValue(row, 'weight'), 1)
  assert.equal(editor.designUploadPreviewRowValue(row, 'angle_degree'), 45)
  assert.equal(editor.designUploadPreviewRowValue(row, 'deep_cooling'), '否')
  assert.equal(editor.designUploadPreviewRowValue(row, 'processing_technology'), '精铣')
  assert.equal(editor.designUploadPreviewRowValue(row, 'tolerance_tier'), '500(含)以下')
  assert.equal(editor.designUploadPreviewRowValue(row, 'length_allowed_range'), '10.3～10.6')
  assert.equal(editor.designUploadPreviewRowValue(row, 'width_allowed_range'), '20.3～20.6')
  assert.equal(editor.designUploadPreviewRowValue(row, 'thickness_allowed_range'), '3.3～3.5')
  assert.equal(editor.designUploadPreviewRowValue(row, 'diagonal_tolerance'), '0～0.5')
})

test('design upload preview reads the full steel pricing projection aliases', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const row = {
    displayValues: {
      finalPriceSource: 'steel_price:42',
      steelPriceId: 42,
      steelBaseUnitPrice: 4,
      steelBaseAmount: 12.4,
      steelSurchargePieceFee: 0.8,
      steelSurchargeAmount: 2.4,
      steelPriceSupplierBindingId: 9,
      steelSurchargeRuleIds: [3, 4],
      steelAgingPriceId: 7,
      steelAgingUnitPrice: 0.6,
      steelAgingAmount: 1.8,
      steelAgingPartnerId: 5,
      steelAgingPartnerName: '时效供应商',
      steelLongFeeRuleId: 6,
      steelLongFeePrice: 1.2,
      steelLongFeeAmount: 3.6,
      steelSplitWeight: 2.25,
    },
  }

  const expected = {
    final_price_source: 'steel_price:42',
    steel_price_id: 42,
    steel_base_unit_price: 4,
    steel_base_amount: 12.4,
    steel_surcharge_piece_fee: 0.8,
    steel_surcharge_amount: 2.4,
    steel_price_supplier_binding_id: 9,
    steel_surcharge_rule_ids: [3, 4],
    steel_aging_price_id: 7,
    steel_aging_unit_price: 0.6,
    steel_aging_amount: 1.8,
    steel_aging_partner_id: 5,
    steel_aging_partner_name: '时效供应商',
    steel_long_fee_rule_id: 6,
    steel_long_fee_price: 1.2,
    steel_long_fee_amount: 3.6,
    steel_split_weight: 2.25,
  }
  Object.entries(expected).forEach(([key, value]) => {
    assert.deepEqual(editor.designUploadPreviewRowValue(row, key), value)
  })
})

test('design upload merges base CSV rows with enriched pricing rows', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  const rows = editor.mergeDesignUploadPreviewRows(
    [
      { 序号: '001', 编号: 'SGPH 25-140', 名称: '内导柱', '数量(PCS)': '8' },
      { 序号: '002', 编号: 'SGPH 30-160', 名称: '外导柱', '数量(PCS)': '4' },
    ],
    [
      {
        rowIndex: 1,
        item_code_full: 'SGPH 25-140',
        effectiveApprovedUnitPrice: 12.5,
        effectiveApprovedTotalPrice: 100,
        calculationProcess: 'ERP五金价目表有效已审批价（价格ID 23）：有效已审批价12.5 × 数量8 = 总价100',
      },
      {
        rowIndex: 2,
        item_code_full: 'SGPH 30-160',
        price_formula: '有效已审批价10 × 数量4 = 总价40',
      },
      {
        rowIndex: 3,
        item_code_full: 'SGPH 35-180',
        displayValues: {
          effectiveApprovedUnitPrice: 8,
          effectiveApprovedTotalPrice: 24,
          calculationProcess: 'ERP五金价目表有效已审批价（价格ID 31）：有效已审批价8 × 数量3 = 总价24',
        },
      },
    ],
  )

  assert.equal(rows.length, 3)
  assert.equal(rows[0].名称, '内导柱')
  assert.equal(rows[0].effectiveApprovedUnitPrice, 12.5)
  assert.equal(rows[0].calculationProcess.includes('总价100'), true)
  assert.equal(rows[1].名称, '外导柱')
  assert.equal(rows[1].price_formula, '有效已审批价10 × 数量4 = 总价40')
  assert.equal(rows[2].effectiveApprovedUnitPrice, 8)
  assert.equal(rows[2].calculationProcess.includes('总价24'), true)
})

test('preview quantity validation rejects non-positive and fractional values', async () => {
  const source = editorSource.replace(
    /^import \{ syncDrawingMatchFlags \} from '\.\/drawingCorrection'\r?\n/m,
    'const syncDrawingMatchFlags = () => {}\n',
  )
  const editor = await import(`data:text/javascript,${encodeURIComponent(source)}`)
  assert.deepEqual(
    editor.designUploadPreviewQuantityErrors([{ rowIndex: 1, qty: 2 }, { rowIndex: 3, qty: 0 }, { rowIndex: 4, qty: 1.5 }]),
    ['第 3 行请购数量必须为正整数。', '第 4 行请购数量必须为正整数。'],
  )
})

test('all three design upload surfaces expose grouped notices and editable preview rows', () => {
  for (const source of [aiSource, managerSource]) {
    assert.match(source, /class="design-import-issues"/)
    assert.doesNotMatch(source, /class="design-import-hardware-editor"/)
    assert.match(source, /class="design-import-table-editor"/)
    assert.match(source, /key: 'outer_diameter', label: '外直径\(∅\)'/)
    assert.match(source, /designImportCanEdit\(message\.interaction\)/)
    assert.match(source, /designImportCanApplyDrawingCorrection\(message\.interaction, warning\)/)
    assert.match(source, /:disabled="!designImportCanEdit\(message\.interaction\)"/)
    assert.match(source, /normalizeDesignUploadAssistantContent/)
    assert.match(source, /previewRows:\s*designImportPreviewRows\(interaction\)/)
    assert.match(source, /designImportCalculationProcessRows\(row, message\.interaction\)/)
  }
  assert.match(uploadSource, /class="upload-issue-panel"/)
  assert.match(uploadSource, /class="hardware-editor"/)
  assert.match(uploadSource, /:disabled="!canEditCurrentPreview"/)
  assert.match(uploadSource, /canApplyDrawingCorrection\(message\)/)
  assert.match(uploadSource, /previewRows:\s*currentCard\.previewRows/)
})

test('design workbench calculation columns use Web width and labeled rows', () => {
  for (const source of [aiSource, managerSource]) {
    assert.match(source, /column\.key === 'calculation_process'[\s\S]*class="design-import-calculation-process-cell"/)
    assert.match(source, /design-import-calculation-process-label/)
    assert.match(source, /designImportColumnWidths[\s\S]*column\.key === 'calculation_process' \? 500 : 150/)
    assert.match(source, /designImportTableStyle[\s\S]*widths\.reduce\(\(total, width\) => total \+ width, 0\)/)
  }
})

test('design AI preview uses the defined row accessor and keeps nested widget rows', () => {
  for (const source of [aiSource, managerSource]) {
    assert.doesNotMatch(source, /\bdesignImportPreviewRowValue\b/)
    assert.match(source, /function designImportRowValue\(row = \{\}, \.\.\.keys\)/)
    assert.match(source, /function firstNonEmptyDesignImportList\(\.\.\.values\)/)
    assert.match(source, /findArrayDeep\(widget, \['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials'\]\)/)
    assert.match(source, /findArrayDeep\(interaction, \['previewRows', 'preview_rows', 'rows', 'items', 'details', 'materials'\]\)/)
  }
})

test('all design steel reprice callers send mold scope and use shared response parsing', () => {
  assert.match(uploadSource, /moldCode:\s*(?:stockPrepare\s*\?\s*null\s*:\s*)?designUploadMoldCode\(currentCard\)/)
  for (const source of [aiSource, managerSource]) {
    assert.match(source, /moldCode:\s*(?:sheetType === 'stock_prepare'\s*\?\s*null\s*:\s*)?firstText\(authority\.moldNo, values\.moldCode, values\.mold_code, values\.moldNo, values\.mold_no\)/)
    assert.match(source, /designUploadRepriceResult\(response\)/)
  }
  assert.match(uploadSource, /designUploadRepriceResult\(response\)/)
})
