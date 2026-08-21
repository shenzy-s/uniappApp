import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const purchasePage = read('pages/purchase/aiConversation/index.vue')
const managerPage = read('pages/purchase/managerAiConversation/index.vue')
const amountTreePopup = read('components/ai/ProcurementAmountTreePopup.vue')

test('采购类移动端新对话同步 Web 金额与费用查询入口', () => {
  for (const source of [purchasePage, managerPage]) {
    assert.match(source, /金额与费用查询/)
    assert.match(source, /查询 M250238 项目总金额/)
    assert.match(source, /查询 PO20260814001 采购订单金额/)
    assert.match(source, /费用查询/)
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

test('金额树弹窗默认展开项目和模具并支持 children 层级', () => {
  assert.match(amountTreePopup, /normalizeList\(source\.children\)\.map/)
  assert.match(amountTreePopup, /rowDefaultExpanded\(row = \{\}\)[\s\S]*?\['project', 'mold'\]\.includes/)
  assert.match(amountTreePopup, /flattenRows\(row\.children, result\)/)
  assert.match(amountTreePopup, /amountTreeRowExpanded\(row\)/)
  assert.match(amountTreePopup, /formatMoney\(value\)/)
  assert.match(amountTreePopup, /¥\$\{numberValue\.toLocaleString/)
})
