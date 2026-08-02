import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (file) => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')

test('微信分包页面不再从主包加载对账续办模块', () => {
  const shared = read('api/reconcile/agentContinuation.js')
  const packages = [
    ['finance', 'pages/finance/aiConversation/index.vue'],
    ['generalManager', 'pages/generalManager/aiConversation/index.vue'],
    ['purchase', 'pages/purchase/managerAiConversation/index.vue'],
    ['quality', 'pages/quality/aiConversation/index.vue'],
    ['warehouse', 'pages/warehouse/aiConversation/index.vue'],
  ]

  for (const [packageName, pageFile] of packages) {
    assert.match(read(pageFile), /from '\.\.\/api\/reconcile\/agentContinuation'/)
    assert.equal(read(`pages/${packageName}/api/reconcile/agentContinuation.js`), shared)
  }
})

test('委外页面从委外分包加载共享格式化模块', () => {
  const shared = read('utils/processorShared.js')
  const pages = ['inquiry', 'myOrder', 'production', 'quotation']

  for (const page of pages) {
    assert.match(read(`pages/entrust/${page}/index.vue`), /from '\.\.\/utils\/processorShared'/)
  }
  assert.equal(read('pages/entrust/utils/processorShared.js'), shared)
})

test('微信上传清单排除已迁入分包的主包副本', () => {
  const manifest = JSON.parse(read('manifest.json'))
  const ignoredFiles = new Set(
    manifest['mp-weixin'].packOptions.ignore
      .filter((item) => item.type === 'file')
      .map((item) => item.value),
  )

  assert.ok(ignoredFiles.has('api/reconcile/agentContinuation.js'))
  assert.ok(ignoredFiles.has('utils/processorShared.js'))
})
