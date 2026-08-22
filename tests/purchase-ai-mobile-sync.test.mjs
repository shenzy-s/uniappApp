import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const purchasePage = read('pages/purchase/aiConversation/index.vue')
const managerPage = read('pages/purchase/managerAiConversation/index.vue')
const amountTreePopup = read('components/ai/ProcurementAmountTreePopup.vue')
const partStatusPopup = read('components/ai/PartStatusTimelinePopup.vue')

test('采购类移动端新对话提示词与 Web 采购端保持一致', () => {
  for (const source of [purchasePage, managerPage]) {
    assert.match(source, /项目全流程查询/)
    assert.match(source, /查询 M250238 项目总览/)
    assert.match(source, /采购状态查询/)
    assert.match(source, /查 M250238-P4 采购状态/)
    assert.match(source, /查看我负责的采购订单/)
    assert.match(source, /金额与费用查询/)
    assert.match(source, /查询 M250238 项目总金额/)
    assert.match(source, /零件状态查询/)
    assert.match(source, /查 M250238-P4 U2-13 当前状态/)
    assert.match(source, /查 M250238-P4 U2-13 供应商及交期/)
    assert.match(source, /M250238-P4 U2-13 会不会延期？/)
    assert.match(source, /库存查询/)
    assert.match(source, /查看仓库列表/)
    assert.match(source, /查 M250238-P4 在哪些仓库，有多少库存/)
    assert.match(source, /查看物料库 M250238-P4 的零件明细/)
    assert.doesNotMatch(source, />费用查询</)
    assert.doesNotMatch(source, /<text>费用查询<\/text>/)
  }
})

test('采购类移动端新对话不混入非 Web 采购端提示词', () => {
  for (const source of [purchasePage, managerPage]) {
    assert.doesNotMatch(source, /title: '项目对话'/)
    assert.doesNotMatch(source, /title: '通用对话'/)
    assert.doesNotMatch(source, /查询 M250238 设计订单、批次和采购订单金额/)
    assert.doesNotMatch(source, /查询 PO20260814001 采购订单金额/)
    assert.doesNotMatch(source, /查看 M250238-P4 未下单物料/)
    assert.doesNotMatch(source, /查看 M250238-P4 待审批未下单/)
    assert.doesNotMatch(source, /查看 M250238-P4 已审批未下单/)
    assert.doesNotMatch(source, /查看 M250238-P4 待拆单物料/)
    assert.doesNotMatch(source, /查看 M250238-P4 待接单订单/)
    assert.doesNotMatch(source, /查看半成品库 M250238-P4 的库存明细/)
  }
})

test('采购类移动端支持 Web procurement amount tree 富消息', () => {
  for (const source of [purchasePage, managerPage]) {
    assert.match(source, /ProcurementAmountTreePopup/)
    assert.match(source, /ref="amountTreePopup"/)
    assert.match(source, /isProcurementAmountTreeWidget\(widget = \{\}\)[\s\S]*?procurement\.amount\.tree/)
    assert.match(source, /isProcurementAmountTreeWidget\(widget\)[\s\S]*?实时数据/)
    assert.match(source, /widgetActionLabel\(widget = \{\}\)[\s\S]*?查看明细/)
    assert.match(source, /handleWidgetAction\(widget = \{\}\)[\s\S]*?amountTreePopup\.value\?\.open\(widget\)/)
  }
  assert.match(managerPage, /raw\.widgets \|\| raw\.uiWidgets \|\| raw\.ui_widgets \|\| meta\.widgets/)
})

test('采购类移动端支持 Web 零件状态流程富消息', () => {
  for (const source of [purchasePage, managerPage]) {
    assert.match(source, /PartStatusTimelinePopup/)
    assert.match(source, /ref="partStatusPopup"/)
    assert.match(source, /isPartStatusTimelineWidget\(widget = \{\}\)[\s\S]*?s14\.mold_full_chain\.part_status/)
    assert.match(source, /widgetActionLabel\(widget = \{\}\)[\s\S]*?查看流程/)
    assert.match(source, /handleWidgetAction\(widget = \{\}\)[\s\S]*?partStatusPopup\.value\?\.open\(widget\)/)
  }
  assert.match(partStatusPopup, /supplierName/)
  assert.match(partStatusPopup, /requiredDeliveryDate/)
  assert.match(partStatusPopup, /supplierPromisedDeliveryDate/)
  assert.match(partStatusPopup, /currentExpectedDate/)
  assert.match(partStatusPopup, /delayFlag/)
  assert.match(partStatusPopup, /delayReason/)
  assert.match(partStatusPopup, /delayFlag === '是'/)
  assert.match(partStatusPopup, /已延期/)
  assert.match(partStatusPopup, /preferredExpandedKeys/)
  assert.match(partStatusPopup, /!\['-', '—', 'null', 'undefined'\]\.includes/)
})

test('金额树弹窗默认展开项目和模具并支持 children 层级', () => {
  assert.match(amountTreePopup, /AMOUNT_TREE_FALLBACK_COLUMNS/)
  assert.match(amountTreePopup, /supplierStatus/)
  assert.match(amountTreePopup, /amountSource/)
  assert.match(amountTreePopup, /reconciliationStatus/)
  assert.match(amountTreePopup, /reconciliationProgress/)
  assert.match(amountTreePopup, /reconcileStatementNo/)
  assert.match(amountTreePopup, /normalizeList\(source\.children\)\.map/)
  assert.match(amountTreePopup, /rowDefaultExpanded\(row = \{\}\)[\s\S]*?\['project', 'mold'\]\.includes/)
  assert.match(amountTreePopup, /flattenRows\(row\.children, result\)/)
  assert.match(amountTreePopup, /amountTreeRowExpanded\(row\)/)
  assert.match(amountTreePopup, /formatMoney\(value\)/)
  assert.match(amountTreePopup, /¥\$\{numberValue\.toLocaleString/)
})
