import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from './helpers/entrust-source.mjs'

test('采购端具备填报价、选加工商和发询价完整待办', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const panel = read('components/purchase/OutsourceBuyerQuoteTodoPanel.vue')
  const sheet = read('components/entrust/OutsourceBuyerQuoteSheet.vue')
  assert.match(page, /OutsourceBuyerQuoteTodoPanel/)
  assert.match(page, /@open-row="openOutsourceQuoteSheet"/)
  assert.match(page, /v-if="activeOutsourceQuoteRow" class="outsource-quote-layer"/)
  assert.match(page, /<outsource-buyer-quote-sheet/)
  assert.match(page, /function openOutsourceQuoteSheet\(row = \{\}\)/)
  for (const method of ['pendingBuyerQuoteList', 'pendingInquirySendList', 'pendingFinalPriceList']) assert.match(panel, new RegExp(method))
  for (const actionType of ['outsource.buyer_quote.open', 'outsource.buyer_quote.submit', 'outsource.buyer_quote.send']) assert.match(page, new RegExp(actionType.replaceAll('.', '\\.')))
  assert.match(panel, /routeQuery\.inquiryId/)
  assert.match(panel, /matches\.length !== 1/)
  assert.match(sheet, /validateBuyerQuoteValues/)
  assert.match(sheet, /saveBuyerQuote/)
  assert.match(sheet, /sendInquiry/)
  assert.match(sheet, /selectedSupplierIds/)
  assert.match(sheet, /inquiryStatus/)
  assert.doesNotMatch(sheet, /直接接单区间下限/)
  assert.doesNotMatch(sheet, /handlePriceInput\('autoAcceptMinAmount'/)
  assert.match(sheet, /直接接单区间上限/)

  const manifest = JSON.parse(read('manifest.json'))
  const ignoredFiles = manifest['mp-weixin'].packOptions.ignore.map((item) => item.value)
  assert.equal(ignoredFiles.includes('api/entrust/project.js'), false)
})

test('采购价格归一化兼容蛇形字段且空金额保持 null', async () => {
  const source = read('utils/entrustBuyerQuote.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const result = adapter.normalizeBuyerQuoteView({ data: {
    inquiry_id: 8,
    project_no: 'P-8',
    outsource_type: 'part',
    reference_total_amount: null,
    our_quote_amount: '120.50',
    auto_accept_min_amount: null,
    parts: [{ part_no: 'A', reference_total_amount: null }],
  } })
  assert.equal(result.inquiryId, 8)
  assert.equal(result.referenceTotalAmount, null)
  assert.equal(result.ourQuoteAmount, 120.5)
  assert.equal(result.autoAcceptMinAmount, null)
  assert.equal(result.parts[0].referenceTotalAmount, null)
  const fallbackParts = adapter.normalizeBuyerQuoteParts({ data: [
    {
      part_no: 'B',
      mold_no: 'M-1',
      reference_total_amount: null,
      total_amount: '18.50',
      processes_json: [{ name: 'CNC' }],
    },
  ] })
  assert.deepEqual(fallbackParts[0], {
    partNo: 'B',
    partName: '',
    moldCode: 'M-1',
    quantity: 1,
    material: '',
    spec: '',
    lengthVal: null,
    widthVal: null,
    thicknessVal: null,
    processes: ['CNC'],
    referenceTotalAmount: 18.5,
  })
  assert.equal(adapter.buyerQuoteAmountInputText('2e-1'), '0.2')
  assert.equal(adapter.buyerQuoteAmountInputText(null), '0')
  assert.equal(adapter.buyerQuoteAmountInputText(''), '0')
  assert.equal(adapter.buyerQuoteAmountInputText('1000.500'), '1000.5')
  assert.equal(adapter.buyerQuoteDecimalInputText('12.34'), '12.34')
  assert.equal(adapter.buyerQuoteDecimalInputText('12.345'), '12.34')
  assert.equal(adapter.buyerQuoteDecimalInputText('2e-1'), '0.2')
  assert.equal(adapter.buyerQuoteDecimalInputText('￥1a2.3-4'), '12.34')
  assert.equal(adapter.buyerQuoteDecimalInputText(''), '')
  assert.deepEqual(adapter.validateBuyerQuoteValues({ ourQuoteAmount: '12.3', autoAcceptMaxAmount: '20' }), {
    valid: true,
    values: { ourQuoteAmount: 12.3, autoAcceptMaxAmount: 20 },
  })
  assert.equal(adapter.validateBuyerQuoteValues({ ourQuoteAmount: '12.3', autoAcceptMaxAmount: '' }).valid, false)
})
