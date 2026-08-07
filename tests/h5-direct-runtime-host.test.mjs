import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const appConfig = readFileSync(resolve('constants/app.js'), 'utf8')
const request = readFileSync(resolve('api/request.js'), 'utf8')
const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))

test('local H5 uses local services while production keeps public defaults', () => {
  assert.match(appConfig, /const ERP_API_URL = 'https:\/\/www\.2007rlj\.com:8816'/)
  assert.match(appConfig, /const CAIGOU_BACKEND_URL = 'https:\/\/www\.2007rlj\.com:8818'/)
  assert.match(
    appConfig,
    /#ifdef H5[\s\S]*?isLocalDevelopmentHost\(\)[\s\S]*?resolvedBaseUrl = resolveRuntimeUrl\(9099\)[\s\S]*?resolvedCaiGouApiUrl = resolveRuntimeUrl\(19080\)[\s\S]*?#endif/,
  )
  assert.doesNotMatch(appConfig, /h5ProxyUrl|\/erp-api|\/agent-api/)
  assert.doesNotMatch(request, /\/erp-api/)
})

test('the retired development CORS proxy cannot be started accidentally', () => {
  assert.equal(packageJson.scripts['dev:proxy'], undefined)
})
