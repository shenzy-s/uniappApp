import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const constantsSource = readFileSync(resolve('constants/app.js'), 'utf8')
const requestSource = readFileSync(resolve('api/request.js'), 'utf8')

assert.match(constantsSource, /resolvedBaseUrl\s*=\s*resolveRuntimeUrl\(9099\)/)
assert.match(constantsSource, /resolvedCaiGouApiUrl\s*=\s*resolveRuntimeUrl\(19080\)/)
assert.doesNotMatch(constantsSource, /resolveRuntimeUrl\(19199\)/)
assert.doesNotMatch(requestSource, /:19199|\/erp-api|\/agent-api/)

console.log('H5 backend requests use direct ERP and Agent ports')
