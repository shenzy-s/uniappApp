import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const constantsSource = readFileSync(resolve('constants/app.js'), 'utf8')
const requestSource = readFileSync(resolve('api/request.js'), 'utf8')

assert.match(constantsSource, /export const ACTIVE_ENV = 'production'/)
assert.match(constantsSource, /test:[\s\S]*?host: '192\.168\.3\.56'[\s\S]*?erpApi: 9099[\s\S]*?caigouApi: 19080/)
assert.match(constantsSource, /production:[\s\S]*?host: 'www\.2007rlj\.com'[\s\S]*?erpApi: 8816[\s\S]*?caigouApi: 8818/)
assert.match(constantsSource, /export const BASE_URL = createServiceUrl\(activeConfig\.ports\.erpApi\)/)
assert.match(constantsSource, /export const CAIGOU_API_URL = createServiceUrl\(activeConfig\.ports\.caigouApi\)/)
assert.doesNotMatch(constantsSource, /resolveRuntimeUrl\(19199\)/)
assert.doesNotMatch(requestSource, /:19199|\/erp-api|\/agent-api/)

console.log('backend requests use the direct ERP and Agent ports on every platform')
