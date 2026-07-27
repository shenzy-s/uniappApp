import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const appConfig = readFileSync(resolve('constants/app.js'), 'utf8')

test('H5 API proxy is opt-in instead of forcing every request through a local proxy', () => {
  assert.doesNotMatch(
    appConfig,
    /H5_PROXY_URL\s*=\s*['"]http:\/\/localhost:19199['"]/,
    'H5 proxy must not be pinned to localhost because mobile devices cannot reach the dev machine through their own localhost',
  )
  assert.match(
    appConfig,
    /function\s+resolveH5ProxyUrl\s*\(/,
    'H5 proxy should be resolved at runtime',
  )
  assert.match(
    appConfig,
    /if\s*\(\s*h5ProxyUrl\s*\)\s*\{/,
    'H5 proxy should only be used when it is explicitly configured',
  )
  assert.doesNotMatch(
    appConfig,
    /return\s+resolveRuntimeUrl\(H5_PROXY_PORT\)/,
    'H5 proxy must not be enabled by default because missing proxy service makes every API unavailable',
  )
})

