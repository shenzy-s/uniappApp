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

test('采购待办页面渲染普通采购和委外采购两个独立面板', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const normalPanel = page.indexOf('class="panel purchase-todo-lite-panel purchase-todo-normal-panel"')
  const outsourcePanel = page.indexOf('class="panel purchase-todo-lite-panel purchase-todo-outsource-panel"')
  assert.ok(normalPanel >= 0)
  assert.ok(outsourcePanel > normalPanel)
  assert.match(page, /\{\{ normalPurchaseTodoCount \}\} 个普通采购待办/)
  assert.match(page, /\{\{ outsourcePurchaseTodoCount \}\} 个委外采购待办/)
  assert.match(page, /v-for="card in filteredNormalPurchaseTodoCards"/)
  assert.match(page, /v-for="card in filteredOutsourcePurchaseTodoCards"/)
  assert.match(page, /v-model="normalPurchaseTodoQuery"/)
  assert.match(page, /v-model="outsourcePurchaseTodoQuery"/)
  assert.doesNotMatch(page, /purchaseTodoDomain|purchaseTodoDomainFilters|filteredPurchaseTodoCards/)
  assert.match(page, /<view v-if="false" class="panel compact-panel">/)
  assert.match(page, /<text class="panel-title">\{\{ workbenchPanelTitle \}\}<\/text>/)
  assert.match(page, /<text class="panel-subtitle">\{\{ workbenchPanelSubtitle \}\}<\/text>/)
  assert.match(page, /class="workbench-tree"/)
  assert.match(page, /v-for="group in workbenchGroups"/)
  assert.match(page, /v-for="\(row, index\) in group\.rows"/)
})

test('采购 AI 页面样式不使用微信小程序不支持的子选择器', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const scopedStyle = page.slice(page.lastIndexOf('<style scoped>'))
  assert.doesNotMatch(scopedStyle, /\s>\s/)
})
