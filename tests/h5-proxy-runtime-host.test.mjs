import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const appConfig = readFileSync(resolve('constants/app.js'), 'utf8')

test('H5 development API endpoints use the current page host through the CORS proxy', () => {
  assert.doesNotMatch(
    appConfig,
    /H5_PROXY_URL\s*=\s*['"]http:\/\/localhost:19199['"]/,
    'H5 API must not be pinned to localhost because mobile devices cannot reach the dev machine through their own localhost',
  )
  assert.match(
    appConfig,
    /if \(import\.meta\.env\.DEV\)[\s\S]*?resolveRuntimeUrl\(19199\)[\s\S]*?resolvedBaseUrl = `\$\{h5ProxyUrl\}\/erp-api`/,
    'H5 development ERP requests should use the current host proxy',
  )
  assert.match(
    appConfig,
    /resolvedCaiGouApiUrl = `\$\{h5ProxyUrl\}\/agent-api`/,
    'H5 development Agent requests should use the same CORS proxy',
  )
  assert.match(
    appConfig,
    /else \{[\s\S]*?resolvedBaseUrl = resolveRuntimeUrl\(9099\)[\s\S]*?resolvedCaiGouApiUrl = resolveRuntimeUrl\(19080\)/,
    'production H5 should continue to resolve the deployed ERP and Agent ports',
  )
})

