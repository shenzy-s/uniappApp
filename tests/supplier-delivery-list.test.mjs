import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const page = readFileSync(resolve(root, 'pages/supplier/delivery/index.vue'), 'utf8')

test('供应商发货单页面在关闭分页自动加载时主动查询列表', () => {
  assert.match(page, /:auto="false"/)
  assert.match(
    page,
    /onLoad\(async \(\) => \{[\s\S]*?await nextTick\(\)[\s\S]*?refreshList\(\)/
  )
  assert.doesNotMatch(page, /if \(!paging\.value\) refreshList\(\)/)
  assert.match(page, /supplierApi\.listDeliveries\(buildQuery\(pageNo, pageSize\)\)/)
})
