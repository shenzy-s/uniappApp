import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('手机端采购人员待办展示与 Web 同源的委外定标工具', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const component = read('components/purchase/OutsourceAwardTodoPanel.vue')
  const inquiryApi = read('api/entrust/inquiry.js')

  assert.match(page, /<outsource-award-todo-panel/)
  assert.match(page, /v-if="isOutsourceOnlyBuyer"/)
  assert.match(page, /ref="awardTodoPanel"/)
  assert.match(page, /awardTodoPanel\.value\?\.load\?\.\(\)/)
  assert.match(component, /<text>定标工具<\/text>/)
  assert.match(component, /<text>待定标询价<\/text>/)
  assert.match(component, /点击单据选择加工商并下单/)
  assert.match(component, /entrustInquiryApi\.pendingAwardList/)
  assert.match(inquiryApi, /\/entrust\/inquiry\/pending-award-list/)
  assert.ok(page.indexOf('<outsource-buyer-quote-todo-panel') < page.indexOf('<outsource-award-todo-panel'))
})

test('手机端待定标卡片支持加工商比价、延期审核和正式定标审批', () => {
  const component = read('components/purchase/OutsourceAwardTodoPanel.vue')
  const inquiryApi = read('api/entrust/inquiry.js')
  const adapter = read('api/entrust/outsourceAward.js')

  assert.match(component, /报价加工商/)
  assert.match(component, /采购明细/)
  assert.match(component, /entrustInquiryApi\.launchConfig\('outsource_order_approval'\)/)
  assert.match(component, /approverOverrides/)
  assert.match(component, /entrustInquiryApi\.reviewDelivery\(supplier\.quotationId, true\)/)
  assert.match(component, /entrustInquiryApi\.reviewDelivery\(supplier\.quotationId, false\)/)
  assert.match(component, /entrustInquiryApi\.award\(/)
  assert.match(inquiryApi, /\/delivery-review/)
  assert.match(inquiryApi, /selectedPartNos/)
  assert.match(adapter, /invitationStatus/)
  assert.match(adapter, /hasEffectiveOrder/)
  assert.match(adapter, /awardBlockedReason/)
  assert.match(adapter, /supplierDeliveryNeedsReview/)
})

test('待定标适配器只保留 Web 端可定标的有效报价', async () => {
  const source = read('api/entrust/outsourceAward.js')
  const adapter = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const rows = adapter.normalizeOutsourceAwardRows({
    rows: [{
      project_id: 18,
      project_no: 'E26-0018',
      project_name: '零件委外-M250238-P4',
      has_order: false,
      inquiries: [{
        id: 41,
        title: '零件委外-M250238-P4 / PU-04',
        scope_json: [{ mold_no: 'M250238-P4', part_no: 'PU-04', qty: 1 }]
      }],
      suppliers: [
        {
          supplier_id: 7,
          supplier_name: '有效加工商',
          quotation_id: 71,
          request_id: 41,
          invitation_status: 'quoted',
          unit_price: 40,
          tax_included: true,
          lines_json: [{ part_no: 'PU-04', qty: 1, unit_price: 40, total_price: 40 }]
        },
        {
          supplier_id: 8,
          supplier_name: '尚未报价加工商',
          request_id: 41,
          invitation_status: 'sent'
        }
      ]
    }]
  })

  assert.equal(rows.length, 1)
  assert.equal(rows[0].projectNo, 'E26-0018')
  assert.equal(rows[0].suppliers.length, 1)
  assert.equal(rows[0].suppliers[0].supplierName, '有效加工商')
  assert.deepEqual(
    adapter.buildOutsourceAwardDetailLines(rows[0], rows[0].suppliers[0]).map((line) => line.partNo),
    ['PU-04']
  )
})
