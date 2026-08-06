import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const appConfig = readFileSync(resolve('constants/app.js'), 'utf8')
const request = readFileSync(resolve('api/request.js'), 'utf8')
const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))

test('H5 connects directly to the configured backend hosts without a proxy', () => {
  // H5 used to derive the host from the current page, which sent local dev
  // servers to their own machine where no backend listens. Every platform now
  // uses the explicit ERP (9099) and Agent (19080) addresses.
  assert.match(appConfig, /const ERP_API_URL = 'https?:\/\/[^']+:9099'/)
  assert.match(appConfig, /const CAIGOU_BACKEND_URL = 'https?:\/\/[^']+:19080'/)
  assert.doesNotMatch(appConfig, /#ifdef H5[\s\S]*?resolveRuntimeUrl\([\s\S]*?#endif/)
  assert.doesNotMatch(appConfig, /h5ProxyUrl|\/erp-api|\/agent-api/)
  assert.doesNotMatch(request, /\/erp-api/)
})

test('the retired development CORS proxy cannot be started accidentally', () => {
  assert.equal(packageJson.scripts['dev:proxy'], undefined)
})
