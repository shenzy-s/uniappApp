import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const constants = read('constants/app.js')
const endpointHelper = read('utils/serviceEndpoint.js')
const request = read('api/request.js')
const drawingResource = read('utils/drawingPreviewResource.js')
const drawingPreview = read('pages/design/utils/drawingPreview.js')
const designerApi = read('api/design/aiConversation.js')
const subpackageDesignerApi = read('pages/design/api/design/aiConversation.js')
const managerApi = read('api/design/managerAiConversation.js')
const uploadApi = read('api/design/upload.js')
const standardHardwareApi = read('api/design/standardHardware.js')
const rootAgentNotification = read('api/common/agentNotification.js')
const subpackageAgentNotification = read('pages/design/api/common/agentNotification.js')

test('ERP and Agent keep separate endpoints, and production ERP stays on the Docker site', () => {
  assert.match(constants, /export const SERVICE_ENDPOINTS = Object\.freeze\(createServiceEndpoints\(activeConfig\)\)/)
  assert.match(constants, /erpApi: 8815[\s\S]*?caigouApi: 8818[\s\S]*?erpApiBasePath: '\/prod-api'/)
  assert.doesNotMatch(constants, /fallback:[\s\S]*?host: '192\.168\.10\.110'/)
  assert.match(constants, /erp: configs\.map\(\(item\) => createServiceUrl\(item\.ports\.erpApi, item, item\.erpApiBasePath\)\)/)
  assert.match(constants, /agent: configs\.map\(\(item\) => createServiceUrl\(item\.ports\.caigouApi, item\)/)
  assert.match(endpointHelper, /SERVICE_ENDPOINT_FAILOVER_TTL = 5 \* 60 \* 1000/)
  assert.match(endpointHelper, /export function inferServiceForUrl\(/)
  assert.match(endpointHelper, /state\.fallbackUntil = Date\.now\(\) \+ SERVICE_ENDPOINT_FAILOVER_TTL/)
  assert.match(endpointHelper, /state\.index = 0[\s\S]*?state\.fallbackUntil = 0/)
})

test('network failures can switch GETs once but business responses and writes are never replayed', () => {
  assert.match(request, /const canRetryAfterNetworkFailure = method === 'GET' \|\| \(config\.retryOnNetworkError === true && config\.idempotent === true\)/)
  assert.match(request, /const nextBaseUrl = markServiceNetworkFailure\(service, targetUrl\)/)
  assert.match(request, /if \(allowFailover && canRetryAfterNetworkFailure && nextBaseUrl && nextBaseUrl !== targetUrl\)/)
  assert.match(request, /if \(res\.statusCode >= 200 && res\.statusCode < 300\)/)
  assert.doesNotMatch(request, /markServiceNetworkFailure\(service, targetUrl\)[\s\S]*?res\.statusCode/)
  assert.match(request, /schedulingHttp = \{[\s\S]*?return request\(\{ url, method: 'GET'/)
})

test('design Agent and ERP uploads use the current endpoint without automatic write replay', () => {
  for (const source of [designerApi, subpackageDesignerApi, managerApi]) {
    assert.match(source, /resolveServiceUrl\('agent', path\)/)
    assert.match(source, /request\(\{ url, method, data, header, timeout, service: 'agent' \}\)/)
    assert.match(source, /markServiceNetworkFailure\('agent', uploadUrl\)/)
    assert.doesNotMatch(source, /markServiceNetworkFailure\('agent', uploadUrl\)[\s\S]*?uploadMultipartFile\(/)
  }
  assert.match(uploadApi, /resolveServiceUrl\('erp', path\)/)
  assert.match(uploadApi, /markServiceNetworkFailure\('erp', uploadUrl\)/)
  assert.match(standardHardwareApi, /resolveServiceUrl\('erp', normalized\)/)
  assert.match(standardHardwareApi, /markServiceNetworkFailure\('erp', uploadUrl\)/)
})

test('Agent notification data stays on the ERP service', () => {
  for (const source of [rootAgentNotification, subpackageAgentNotification]) {
    assert.equal((source.match(/service: 'erp'/g) || []).length, 3)
    assert.doesNotMatch(source, /service: 'agent'/)
    assert.match(source, /agent-notification\/read-all\$\{queryString\(\{[\s\S]*?role_resident: roleResident[\s\S]*?\}\)\}`[\s\S]*?null, \{ service: 'erp' \}/)
  }
  for (const source of [designerApi, subpackageDesignerApi]) {
    assert.match(source, /async function agentNotificationRequest\([\s\S]*?const config = \{[^\n]*service: 'erp' \}/)
  }
})

test('design H5, App, and mini-program drawing reads share the failover selector', () => {
  assert.match(drawingResource, /const service = inferServiceForUrl\(resolvedUrl, transport === 'agent' \? 'agent' : 'erp'\)/)
  assert.match(drawingResource, /response = await fetch\(requestUrl, \{ headers: header, cache: 'no-store' \}\)/)
  assert.match(drawingResource, /requestOnce = \(requestUrl, requestIndex = 0\)/)
  assert.match(drawingResource, /uni\.downloadFile\(\{[\s\S]*?markServiceNetworkFailure\(service, requestUrl\)/)
  assert.match(drawingPreview, /export function downloadDrawingFile\(/)
  assert.match(drawingPreview, /fetch\(requestUrl, \{/)
  assert.match(drawingPreview, /markServiceNetworkFailure\(service, requestUrl\)/)
})
