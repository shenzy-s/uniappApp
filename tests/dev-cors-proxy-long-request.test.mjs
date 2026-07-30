import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import test from 'node:test'

const require = createRequire(import.meta.url)
const { proxyTimeoutMs, retryTargetUrls } = require('../scripts/dev-cors-proxy.js')
const designConversationApi = readFileSync(resolve('api/design/aiConversation.js'), 'utf8')

test('design upload parsing has enough time for the synchronous backend workflow', () => {
  const request = {
    method: 'POST',
    url: '/agent-api/api/sessions/session-1/procurement/design-upload/parse',
    headers: { host: 'localhost:19199' },
  }

  assert.equal(proxyTimeoutMs(request), 300000)
  assert.equal(proxyTimeoutMs({ ...request, url: '/agent-api/api/sessions/session-1' }), 30000)
})

test('non-idempotent requests are not replayed against fallback targets', () => {
  const targets = [new URL('http://127.0.0.1:19080/api'), new URL('http://localhost:19080/api')]

  assert.deepEqual(retryTargetUrls({ method: 'POST' }, targets), targets.slice(0, 1))
  assert.deepEqual(retryTargetUrls({ method: 'GET' }, targets), targets)
})

test('mobile design upload waits as long as the proxy', () => {
  assert.match(designConversationApi, /const DESIGN_UPLOAD_TIMEOUT = 300000/)
  assert.match(
    designConversationApi,
    /parseDesignUpload[\s\S]*?design-upload\/parse[\s\S]*?timeout: DESIGN_UPLOAD_TIMEOUT/,
  )
})
