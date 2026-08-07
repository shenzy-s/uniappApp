import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const constantsSource = readFileSync(resolve('constants/app.js'), 'utf8')
const requestSource = readFileSync(resolve('api/request.js'), 'utf8')

assert.match(constantsSource, /const ERP_API_URL = 'https:\/\/www\.2007rlj\.com:8816'/)
assert.match(constantsSource, /const CAIGOU_BACKEND_URL = 'https:\/\/www\.2007rlj\.com:8818'/)
assert.match(constantsSource, /resolvedBaseUrl = ERP_API_URL \|\| resolveRuntimeUrl\(ERP_API_PORT\)/)
assert.match(constantsSource, /resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL \|\| resolveRuntimeUrl\(CAIGOU_API_PORT\)/)
assert.doesNotMatch(constantsSource, /resolveRuntimeUrl\(19199\)/)
assert.doesNotMatch(requestSource, /:19199|\/erp-api|\/agent-api/)

console.log('backend requests use the direct ERP and Agent ports on every platform')
