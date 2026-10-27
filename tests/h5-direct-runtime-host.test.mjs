import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const appConfig = readFileSync(resolve('constants/app.js'), 'utf8')
const request = readFileSync(resolve('api/request.js'), 'utf8')
const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))

test('all platforms use the explicitly selected environment', () => {
  assert.match(appConfig, /export const ACTIVE_ENV = '(?:test|production)'/)
  assert.match(appConfig, /test:[\s\S]*?protocol: 'http'[\s\S]*?host: '192\.168\.10\.110'/)
  assert.match(appConfig, /production:[\s\S]*?protocol: 'https'[\s\S]*?host: 'www\.2007rlj\.com'/)
  assert.match(appConfig, /SERVICE_ENDPOINTS = Object\.freeze\(createServiceEndpoints\(activeConfig\)\)/)
  assert.doesNotMatch(appConfig, /#ifdef H5|isLocalDevelopmentHost|globalThis\?\.location/)
  assert.doesNotMatch(appConfig, /h5ProxyUrl|\/erp-api|\/agent-api/)
  assert.doesNotMatch(request, /\/erp-api/)
})

test('the retired development CORS proxy cannot be started accidentally', () => {
  assert.equal(packageJson.scripts['dev:proxy'], undefined)
})
