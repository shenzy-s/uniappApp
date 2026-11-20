import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const constantsSource = readFileSync(resolve('constants/app.js'), 'utf8')
const requestSource = readFileSync(resolve('api/request.js'), 'utf8')

assert.match(constantsSource, /export const ACTIVE_ENV = '(?:test|production)'/)
assert.match(constantsSource, /test:[\s\S]*?host: '192\.168\.10\.105'[\s\S]*?erpApi: 9099[\s\S]*?caigouApi: 19080/)
assert.match(constantsSource, /production:[\s\S]*?host: 'www\.2007rlj\.com'[\s\S]*?erpApi: 8815[\s\S]*?caigouApi: 8818[\s\S]*?erpWeb: 8815[\s\S]*?erpApiBasePath: '\/prod-api'/)
assert.doesNotMatch(constantsSource, /fallback:[\s\S]*?192\.168\.10\.110/)
assert.match(constantsSource, /export const SERVICE_ENDPOINTS = Object\.freeze\(createServiceEndpoints\(activeConfig\)\)/)
assert.match(constantsSource, /export const BASE_URL = SERVICE_ENDPOINTS\.erp\[0\] \|\| ''/)
assert.match(constantsSource, /export const CAIGOU_API_URL = SERVICE_ENDPOINTS\.agent\[0\] \|\| ''/)
assert.doesNotMatch(constantsSource, /resolveRuntimeUrl\(19199\)/)
assert.doesNotMatch(requestSource, /:19199|\/erp-api|\/agent-api/)

console.log('backend requests use the direct ERP and Agent ports on every platform')
