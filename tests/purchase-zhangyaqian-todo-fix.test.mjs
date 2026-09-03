import assert from 'node:assert/strict'
import test from 'node:test'
import { read } from './helpers/entrust-source.mjs'

const page = read('pages/purchase/aiConversation/index.vue')

test('张亚倩按姓名精确识别且委外待办面板按账号隐藏', () => {
  assert.match(page, /function isZhangYaqianName\(value = \{\}\)/)
  assert.match(page, /source\.userName[\s\S]*?source\.displayName[\s\S]*?source\.nickName[\s\S]*?source\.realName[\s\S]*?source\.name/)
  assert.match(page, /firstText\(item\) === '张亚倩'/)
  assert.match(page, /const isZhangYaqianBuyer = computed\(\(\) => \([\s\S]*?isZhangYaqianName\(procurementContext\.value\)/)
  assert.match(page, /<view v-if="!isZhangYaqianBuyer" class="panel purchase-todo-lite-panel purchase-todo-outsource-panel">/)
  assert.match(page, /<outsource-buyer-quote-todo-panel[\s\S]*?v-if="!isZhangYaqianBuyer"/)
})

test('张亚倩待办加载跳过委外数据并清理残留', () => {
  assert.match(page, /const skipOutsourceTodos = isZhangYaqianBuyer\.value/)
  assert.match(page, /skipOutsourceTodos\) \{[\s\S]*?outsourcePendingRows\.value = \[\][\s\S]*?outsourceAwardRows\.value = \[\]/)
  assert.match(page, /skipOutsourceTodos \? Promise\.resolve\(\) : \(buyerQuoteTodoPanel\.value\?\.reload\?\.\(\) \|\| Promise\.resolve\(\)\)/)
  assert.match(page, /skipOutsourceTodos \? Promise\.resolve\(\) : \(awardTodoPanel\.value\?\.load\?\.\(\) \|\| Promise\.resolve\(\)\)/)
})

test('采购待办 groupId 读取对 null 输入安全', () => {
  assert.match(page, /function todoGroupId\(todo = \{\}\) \{[\s\S]*?const source = record\(todo\)[\s\S]*?source\.groupId[\s\S]*?source\.group_id/)
})

test('采购订单 ID 读取对 null 待办安全', () => {
  assert.match(page, /function todoPurchaseOrderId\(todo = \{\}\) \{[\s\S]*?const source = record\(todo\)[\s\S]*?source\.purchaseOrder[\s\S]*?source\.sourceOrder/)
})

test('普通采购待办恢复 Web 同款树形工作台', () => {
  assert.match(page, /<view v-if="activeTodoTab === 'workbench' && !isOutsourceOnlyBuyer" class="panel compact-panel purchase-workbench-primary">/)
  assert.match(page, /arrayLength\(normalWorkbenchGroups\)/)
  assert.match(page, /v-for="group in normalWorkbenchGroups"/)
  assert.match(page, /当前显示 \$\{normalWorkbenchRequestCount\.value\} 个普通采购待办/)
})
