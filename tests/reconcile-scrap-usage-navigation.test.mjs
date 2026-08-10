import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const statementPage = fs.readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')
const usagePage = fs.readFileSync(new URL('../pages/reconcile/statement/scrapUsage.vue', import.meta.url), 'utf8')
const statementApi = fs.readFileSync(new URL('../pages/reconcile/api/reconcile/statement.js', import.meta.url), 'utf8')
const pages = JSON.parse(fs.readFileSync(new URL('../pages.json', import.meta.url), 'utf8'))

test('闲置核查直接进入对账子包的使用记录，不再经过会丢参数的仓库分发页', () => {
  assert.match(statementPage, /\/pages\/reconcile\/statement\/scrapUsage\?inventoryType=idle&tab=usage&month=/)
  assert.doesNotMatch(statementPage, /\/pages\/warehouse\/inventory\/index\?inventoryType=idle&tab=usage/)

  const reconcilePackage = pages.subPackages.find((item) => item.root === 'pages/reconcile')
  assert.ok(reconcilePackage?.pages.some((item) => item.path === 'statement/scrapUsage'))
})

test('手机闲置核查复用网页端的权限、接口和对账月份范围', () => {
  assert.match(usagePage, /const ACCESS_PERMISSIONS = \['material:scrap:query'\]/)
  assert.match(usagePage, /authGuard\(ACCESS_PERMISSIONS\)/)
  assert.match(statementApi, /\/material\/scrap\/usage-record\/list/)
  assert.match(statementApi, /\/material\/scrap\/usage-record\/\$\{encodeURIComponent\(decisionId \|\| ''\)\}/)
  assert.match(usagePage, /operationStart: `\$\{month\}-01 00:00:00`/)
  assert.match(usagePage, /operationEnd: `\$\{month\}-\$\{String\(lastDay\)\.padStart\(2, '0'\)\} 23:59:59`/)
  assert.match(usagePage, /options\.month \|\| options\.statementMonth/)
})

test('手机闲置核查保留网页端列表筛选、证据字段与详情审批链', () => {
  for (const field of [
    'materialKeyword',
    'decisionOperatorUserId',
    'designerUploaderUserId',
    'moldNo',
    'requestNo',
    'status',
    'usedQuantity',
    'purchaseQuantityAfterDeduction',
    'designerUploaderName',
    'decisionOperatorName',
    'approvalSummary',
    'associationStatus',
    'approvalChain',
  ]) {
    assert.ok(usagePage.includes(field), `missing usage parity field: ${field}`)
  }
  assert.match(usagePage, /historical_association_missing/)
  assert.match(usagePage, /暂无可关联的审批记录/)
  assert.match(usagePage, /实际审批人/)
  assert.match(usagePage, /处理时间/)
  assert.match(usagePage, /意见/)
})
