import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('三个内部审批入口展示完整委外价格依据', () => {
  const detail = read('components/entrust/OutsourcePricingDetail.vue')
  for (const label of ['工单号', '加工商', '要求交期', '计价模式', '核算价', '采购报价', '加工商报价', '成交价', '直接接单区间']) assert.match(detail, new RegExp(label))
  assert.match(read('pages/workflow/todo/index.vue'), /OutsourcePricingDetail/)
  const manager = read('pages/purchase/managerAiConversation/index.vue')
  assert.match(manager, /OutsourcePricingDetail/)
  assert.equal(manager.match(/<OutsourcePricingDetail :data="outsourceApprovalPricing"/g)?.length, 1)
  assert.ok(manager.indexOf('ref="approvalMaterialPopup"') < manager.indexOf('<OutsourcePricingDetail :data="outsourceApprovalPricing"'))
  assert.match(manager, /<OutsourcePricingDetail :data="outsourceApprovalPricing" :show-rows="false"/)
  assert.match(manager, /委外价格汇总（内部可见）/)
  assert.match(manager, /'委外采购明细' : '采购明细'/)
  assert.match(detail, /showRows: \{ type: Boolean, default: true \}/)
  assert.match(detail, /<template v-if="props\.showRows">/)
  const generalManager = read('pages/generalManager/aiConversation/index.vue')
  assert.match(generalManager, /isOutsourceOrderApprovalDetail/)
  assert.match(generalManager, /<OutsourcePricingDetail :data="priceApprovalDetail"/)
  assert.match(generalManager, /ref="priceApprovalMaterialPopup"/)
  assert.ok(generalManager.indexOf('ref="priceApprovalMaterialPopup"') < generalManager.indexOf('<OutsourcePricingDetail :data="priceApprovalDetail"'))
})

test('整单金额仅在订单汇总展示，明细只保留审批所需的八个字段', () => {
  const detail = read('components/entrust/OutsourcePricingDetail.vue')
  const normalizer = read('utils/entrustBuyerQuote.js')
  for (const label of ['整单采购报价', '整单加工商报价', '整单最终成交价']) assert.match(detail, new RegExp(label))
  for (const label of ['模具号', '零件编号', '零件名称', '材料', '规格', '数量', '所需工艺', '核算价']) assert.match(detail, new RegExp(`<text>${label}</text>`))
  assert.doesNotMatch(detail, /报价口径/)
  assert.doesNotMatch(detail, /orderLevel/)
  for (const alias of ['materialNo', 'materialName', 'materialMark', 'specification', 'quantity']) assert.match(normalizer, new RegExp(alias))
})

test('委外明细兼容 ERP 物料字段并保留完整零件信息', async () => {
  const source = read('utils/entrustBuyerQuote.js')
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
  const { normalizeOutsourceApprovalDetail } = await import(moduleUrl)
  const detail = normalizeOutsourceApprovalDetail({
    rows: [{
      moldCode: 'M260132-P1',
      materialNo: 'PH-01',
      materialName: '上夹板',
      materialMark: '45#',
      specification: '950×433.5×27',
      quantity: 1,
      processes: ['CNC开粗', { processName: '钻床' }],
      schedulingReferenceAmount: 1000
    }]
  })

  assert.deepEqual(detail.rows[0], {
    moldCode: 'M260132-P1',
    partNo: 'PH-01',
    partName: '上夹板',
    material: '45#',
    qty: 1,
    spec: '950×433.5×27',
    processes: 'CNC开粗、钻床',
    schedulingReferenceAmount: 1000,
    buyerQuoteAmount: null,
    quoteUnitPrice: null,
    quoteTotalPrice: null,
    finalDealAmount: null
  })
})

test('整单加工商报价只在外层汇总展示，不写入首个零件', async () => {
  const source = read('utils/entrustBuyerQuote.js')
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
  const { isOutsourceLumpSumPricing } = await import(moduleUrl)
  assert.equal(isOutsourceLumpSumPricing({ meta: { isLumpSum: true } }), true)
  assert.equal(isOutsourceLumpSumPricing({ header: { pricingMode: 'lump_sum' } }), true)
  assert.equal(isOutsourceLumpSumPricing({ header: { pricingModeLabel: '整单总价' } }), true)
  assert.equal(isOutsourceLumpSumPricing({ header: { pricingMode: 'item' } }), false)

  const manager = read('pages/purchase/managerAiConversation/index.vue')
  assert.match(manager, /outsourceApprovalLumpSum\.value && isOutsourceSupplierQuoteColumn\(column\)/)
  assert.match(manager, /quoteTotalPrice/)
  assert.match(manager, /加工商报价\|供应商报价/)
})
