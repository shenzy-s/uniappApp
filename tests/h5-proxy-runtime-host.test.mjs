import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const appConfig = readFileSync(resolve('constants/app.js'), 'utf8')

test('H5 API endpoints follow the current page host instead of hard-coded localhost', () => {
  assert.doesNotMatch(
    appConfig,
    /H5_PROXY_URL\s*=\s*['"]http:\/\/localhost:19199['"]/,
    'H5 API must not be pinned to localhost because mobile devices cannot reach the dev machine through their own localhost',
  )
  assert.doesNotMatch(
    appConfig,
    /return\s+resolveRuntimeUrl\(H5_PROXY_PORT\)/,
    'H5 API must not force every request through the dev proxy port',
  )
  assert.match(
    appConfig,
    /resolvedBaseUrl\s*=\s*resolveRuntimeUrl\(9099\)/,
    'H5 ERP API should follow the current page host',
  )
  assert.match(
    appConfig,
    /resolvedCaiGouApiUrl\s*=\s*resolveRuntimeUrl\(19080\)/,
    'H5 Agent API should follow the current page host',
  )
})

