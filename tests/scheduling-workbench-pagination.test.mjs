import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/scheduling/workbench/index.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../pages/scheduling/api/scheduling/workbench.js', import.meta.url), 'utf8')

test('排产工作台使用模具级接口并关闭滚动加载更多', () => {
  assert.match(api, /orderMolds\(query = \{\}\)[\s\S]*?\/scheduling\/api\/dashboard\/order-molds\//)
  assert.match(page, /:loading-more-enabled="false"/)
  assert.match(page, /async function requestMoldPage\(pageNo, pageSizeValue = pageSize\)/)
  assert.match(page, /const result = await requestMoldPage\(pageNo, pageSizeValue \|\| pageSize\)/)
  assert.doesNotMatch(page, /pagingRef\.value\?\.completeByTotal/)
})

test('排产工作台分页按模具总数展示并展开完整模具子工序', () => {
  assert.match(page, /function normalizeMoldRows\(data\)/)
  assert.match(page, /return rows\.flatMap\(\(group\) => \(Array\.isArray\(group\?\.rows\)/)
  assert.match(page, /const totalMoldCount = ref\(0\)/)
  assert.match(page, /const totalPageCount = computed\(\(\) => Math\.max\(1, Math\.ceil\(totalMoldCount\.value \/ pageSize\)\)\)/)
  assert.match(page, /@tap="changeOrderPage\(currentPage - 1\)"/)
  assert.match(page, /@tap="changeOrderPage\(currentPage \+ 1\)"/)
})

test('展开模具时只渲染当前工序页，工序页大小为 10', () => {
  assert.match(page, /v-for="item in visibleMoldOrderRows\(group\)"/)
  assert.match(page, /const moldOrderPageSize = 10/)
  assert.match(page, /function visibleMoldOrderRows\(group = \{\}\)[\s\S]*?return rows\.slice\(start, start \+ moldOrderPageSize\)/)
  assert.match(page, /v-if="moldOrderPageCount\(group\) > 1" class="mold-order-pagination"/)
  assert.match(page, /@tap\.stop\.prevent="changeMoldOrderPage\(group, moldOrderCurrentPage\(group\) - 1\)"/)
  assert.match(page, /@tap\.stop\.prevent="changeMoldOrderPage\(group, moldOrderCurrentPage\(group\) \+ 1\)"/)
})

test('模具内工序分页支持首页、末页和指定页跳转', () => {
  assert.match(page, /@tap\.stop\.prevent="openMoldOrderPageJump\(group, groupIndex\)"/)
  assert.match(page, /function openMoldOrderPageJump\(group = \{\}, groupIndex = 0\)/)
  assert.match(page, /@tap="setMoldOrderPageJump\(1\)"/)
  assert.match(page, /@tap="setMoldOrderPageJump\(moldOrderPageJumpPageCount\)"/)
  assert.match(page, /function confirmMoldOrderPageJump\(\)[\s\S]*?page < 1 \|\| page > total/)
  assert.match(page, /scrollToMoldOrderList\(target\.groupIndex\)/)
})

test('排产工作台模具业务类型默认全部，并提供全部、新模和修模改模筛选', () => {
  assert.match(page, /const orderMoldBusinessType = ref\(''\)/)
  assert.match(page, /const moldBusinessOptions = \[[\s\S]*?\{ label: '全部', value: '' \}[\s\S]*?\{ label: '新模', value: 'new_mold' \}[\s\S]*?\{ label: '修模改模', value: 'repair_modify' \}/)
  assert.match(page, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
})

test('排产工作台工单列表不显示没有来源的面别明细', () => {
  const orderFields = page.slice(
    page.indexOf('<view class="mold-order-fields">'),
    page.indexOf('<view class="mold-order-actions">')
  )
  assert.doesNotMatch(orderFields, /面别明细|item\.faceDetail/)
})
