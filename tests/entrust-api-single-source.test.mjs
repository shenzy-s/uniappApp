import test from 'node:test'
import assert from 'node:assert/strict'
import { exists, read } from './helpers/entrust-source.mjs'

test('委外询价接口统一由根目录 API 提供并覆盖价格流程', () => {
  const api = read('api/entrust/inquiry.js')
  for (const endpoint of ['/buyer-quote', '/pending-buyer-quote-list', '/pending-inquiry-send-list', '/pending-final-price-list', '/final-deal-price', '/dispatch-attempts', '/approval-detail', '/outsource-approval-detail']) {
    assert.match(api, new RegExp(endpoint.replaceAll('/', '\\/')))
  }
  assert.equal(exists('pages/entrust/api/entrust/inquiry.js'), false)
  assert.equal(exists('pages/entrust/api/entrust/project.js'), false)
  assert.equal(exists('pages/entrust/api/entrust/myOrder.js'), false)
  for (const file of ['pages/entrust/project/index.vue', 'pages/entrust/inquiry/index.vue', 'pages/entrust/myOrder/index.vue']) {
    assert.match(read(file), /@\/api\/entrust\//)
  }
})
