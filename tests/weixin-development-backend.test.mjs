import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const source = readFileSync(resolve('constants/app.js'), 'utf8')

test('WeChat uses the same explicitly selected environment as other platforms', () => {
  assert.match(source, /export const ACTIVE_ENV = '(?:test|production)'/)
  assert.match(source, /erpWeb: 8815/)
  assert.match(source, /agentWeb: 8817/)
  assert.match(source, /test:[\s\S]*?erpApi: 9099,[\s\S]*?caigouApi: 19080,[\s\S]*?erpWeb: 18080/)
  assert.match(source, /test:[\s\S]*?host: '192\.168\.10\.110'/)
  assert.match(source, /export const ERP_WEB_URL = createServiceUrl\(activeConfig\.ports\.erpWeb\)/)
  assert.match(source, /export const SERVICE_ENDPOINTS = Object\.freeze\(createServiceEndpoints\(activeConfig\)\)/)
  assert.doesNotMatch(source, /WEIXIN_DEV_(?:ERP|CAIGOU)_API_URL/)
  assert.doesNotMatch(source, /#ifdef MP-WEIXIN[\s\S]*?resolved(?:Base|CaiGouApi)Url\s*=/)
})
