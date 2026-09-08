import assert from 'node:assert/strict'
import test from 'node:test'
import { read } from './helpers/entrust-source.mjs'

const source = read('pages/purchase/utils/purchaseTodoDisplay.js')
const model = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

test('委外六阶段映射为业务状态、责任方和下一步', () => {
  const expected = {
    pending_buyer_quote: ['待填报价', '我处理'],
    pending_inquiry_send: ['待发询价', '我处理'],
    pending_supplier_quote: ['等待加工商报价', '等待加工商'],
    pending_final_price: ['报价超区间', '我处理'],
    pending_order_approval: ['下单审批中', '审批中'],
    pending_processor_accept: ['等待加工商接单', '等待加工商'],
  }
  for (const [status, labels] of Object.entries(expected)) {
    const presentation = model.outsourceFlowPresentation(status)
    assert.equal(presentation.statusLabel, labels[0])
    assert.equal(presentation.responsibilityLabel, labels[1])
    assert.ok(presentation.nextActionLabel)
  }
})

test('待办卡片压缩长单号并限制三个摘要指标', () => {
  const card = model.createPurchaseTodoCard({
    domain: 'outsource',
    projectLabel: 'M250238-P4',
    itemSummary: '下垫脚等13项',
    businessNo: 'ENT-BATCH-57E2E2392878EC69CF1B',
    statusLabel: '待填报价',
    responsibilityLabel: '我处理',
    metrics: [
      { label: '零件', value: '13项' },
      { label: '交期', value: '08-28' },
      { label: '核算价', value: '¥4114.15' },
      { label: '多余', value: '不展示' },
    ],
  })
  assert.equal(card.title, 'M250238-P4 · 下垫脚等13项')
  assert.match(card.compactBusinessNo, /^ENT-BATCH-.+…EC69CF1B$/)
  assert.equal(card.metrics.length, 3)
})

test('同一业务记录只保留一张卡片并合并操作数据', () => {
  const base = model.createPurchaseTodoCard({
    key: 'workbench:1',
    identityKey: 'outsource-inquiry:88',
    domain: 'outsource',
    projectLabel: 'M250238-P4',
    statusLabel: '待填报价',
    responsibilityLabel: '我处理',
    metrics: [{ label: '零件', value: '13项' }],
    raw: { id: 1 },
  })
  const pending = model.createPurchaseTodoCard({
    key: 'pending:88',
    identityKey: 'outsource-inquiry:88',
    domain: 'outsource',
    projectLabel: 'M250238-P4',
    statusLabel: '待填报价',
    responsibilityLabel: '我处理',
    primaryAction: 'outsource_buyer_quote',
    pendingRow: { inquiryId: 88 },
  })
  const cards = model.mergePurchaseTodoCards([base, pending])
  assert.equal(cards.length, 1)
  assert.equal(cards[0].primaryAction, 'outsource_buyer_quote')
  assert.deepEqual(cards[0].raw, { id: 1 })
})

test('共用询价单的不同委外记录仍各自保留', () => {
  const first = model.createPurchaseTodoCard({
    key: 'workbench:1', identityKey: 'outsource-workbench:1', domain: 'outsource', projectLabel: 'M1', inquiryId: 88,
  })
  const second = model.createPurchaseTodoCard({
    key: 'workbench:2', identityKey: 'outsource-workbench:2', domain: 'outsource', projectLabel: 'M1', inquiryId: 88,
  })
  const action = model.createPurchaseTodoCard({
    key: 'pending:88', identityKey: 'outsource-workbench:1', domain: 'outsource', projectLabel: 'M1', primaryAction: 'outsource_buyer_quote',
  })
  const cards = model.mergePurchaseTodoCards([action, first, second])
  assert.equal(cards.length, 2)
  assert.equal(cards.find((item) => item.identityKey === 'outsource-workbench:1').primaryAction, 'outsource_buyer_quote')
})

test('列表按责任筛选且不暴露未知英文状态', () => {
  const unknown = model.outsourceFlowPresentation('new_backend_state')
  assert.equal(unknown.statusLabel, '状态同步中')
  const cards = [
    model.createPurchaseTodoCard({ key: '1', responsibilityKey: 'mine', projectLabel: 'M1' }),
    model.createPurchaseTodoCard({ key: '2', responsibilityKey: 'waiting', projectLabel: 'M2' }),
  ]
  assert.deepEqual(model.filterPurchaseTodoCards(cards, { responsibility: 'mine' }).map((item) => item.key), ['1'])
})

test('采购待办页面恢复普通采购与委外采购拆分视图', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  assert.match(page, /<template v-if="activeTodoTab === 'workbench'">/)
  assert.match(page, /\{\{ normalPurchaseTodoCount \}\} 个普通采购待办/)
  assert.match(page, /\{\{ outsourcePurchaseTodoCount \}\} 个委外采购待办/)
  assert.match(page, /v-for="card in filteredNormalPurchaseTodoCards"/)
  assert.match(page, /v-for="card in filteredOutsourcePurchaseTodoCards"/)
  assert.match(page, /<view v-if="activeTodoTab === 'workbench' && !isOutsourceOnlyBuyer" class="panel compact-panel purchase-workbench-primary">/)
  assert.match(page, /todoOnly: true/)
  assert.doesNotMatch(page, /erpTodoRows\.value = .*\.filter\(\(item\) => item\.todoVisible !== false\)/)
})

test('采购 AI 页面样式不使用微信小程序不支持的子选择器', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const scopedStyle = page.slice(page.lastIndexOf('<style scoped>'))
  const workbenchStyle = scopedStyle.match(/\.purchase-workbench-primary[\s\S]*?(?=\n\.[A-Za-z_-]|$)/)?.[0] || ''
  assert.doesNotMatch(workbenchStyle, /\s>\s/)
})


test('普通采购状态兜底翻译英文码并保留中文标签', () => {
  assert.equal(model.purchaseStatusDisplayLabel('pending_supplier_quote'), '待供应商报价')
  assert.equal(model.purchaseStatusDisplayLabel('PENDING_SUPPLIER_ACCEPTANCE'), '待供应商接单')
  assert.equal(model.purchaseStatusDisplayLabel('待提交价格审批'), '待提交价格审批')
  assert.equal(model.purchaseStatusDisplayLabel('new_unknown_status'), '状态同步中')
  assert.equal(model.purchaseStatusDisplayLabel(null), '状态同步中')
  assert.equal(model.purchaseStatusDisplayLabel('constructor'), '状态同步中')
})


test('019 已完成报价或进入供应商确认阶段，不再允许提醒报价', () => {
  const candidates = [{ supplierId: '920217', hasQuote: true, statusTone: 'quoted', dispatchId: '19' }]
  assert.equal(model.buildPurchaseQuoteReminder({ groupId: '019', candidates, states: ['quote_pending'] }), null)
  assert.equal(model.buildPurchaseQuoteReminder({ groupId: '019', candidates: [{ ...candidates[0], hasQuote: false }], states: ['pending_supplier_confirm'] }), null)
  assert.equal(model.purchaseStatusDisplayLabel('pending_supplier_confirm'), '待确认供应商')
})

test('部分供应商未报价时，仅提醒未报价者并使用其自身派发 ID', () => {
  const candidates = [
    { supplierId: '1', hasQuote: true, dispatchId: 'quoted-dispatch' },
    { supplierId: '2', hasQuote: false, statusTone: 'inquired', dispatchId: 'pending-dispatch' },
    { supplierId: '3', hasQuote: true },
  ]
  assert.deepEqual(model.buildPurchaseQuoteReminder({ groupId: '005', candidates, states: ['quote_collecting'] }), {
    groupId: '005', supplierId: '2', dispatchId: 'pending-dispatch',
  })
})

test('审批、接单、跟单阶段以及无派发或无供应商数据均不可提醒报价', () => {
  const candidates = [{ supplierId: '2', hasQuote: false, status: 'quote_pending' }]
  for (const state of ['price_approval_required', 'price_approval_pending', 'pending_acceptance', 'purchase', 'followup', '待总经理审批']) {
    assert.equal(model.buildPurchaseQuoteReminder({ groupId: '1', candidates, states: [state] }), null, state)
  }
  assert.equal(model.buildPurchaseQuoteReminder({ groupId: '1', candidates: [] }), null)
  assert.equal(model.buildPurchaseQuoteReminder({ groupId: '1', candidates: [{ supplierId: '2', hasQuote: false, status: 'pending' }] }), null)
  assert.equal(model.buildPurchaseQuoteReminder({ candidates }), null)
})
