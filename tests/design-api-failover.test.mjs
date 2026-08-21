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
const managerApi = read('api/design/managerAiConversation.js')
const uploadApi = read('api/design/upload.js')
const standardHardwareApi = read('api/design/standardHardware.js')
const rootAgentNotification = read('api/common/agentNotification.js')
const subpackageAgentNotification = read('pages/design/api/common/agentNotification.js')

test('ERP and Agent expose independent primary and LAN fallback endpoints', () => {
  assert.match(constants, /export const SERVICE_ENDPOINTS = Object\.freeze\(createServiceEndpoints\(activeConfig\)\)/)
  assert.match(constants, /fallback:[\s\S]*?host: '192\.168\.3\.21'[\s\S]*?erpApi: 9099[\s\S]*?caigouApi: 19080/)
  assert.match(constants, /erp: configs\.map\(\(item\) => createServiceUrl\(item\.ports\.erpApi, item\)\)/)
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
  for (const source of [designerApi, managerApi]) {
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

test('Agent notification requests stay on the Agent service', () => {
  for (const source of [rootAgentNotification, subpackageAgentNotification]) {
    assert.match(source, /http\.get\([\s\S]*?service: 'agent'/)
    assert.match(source, /http\.post\([\s\S]*?service: 'agent'/)
    assert.match(source, /http\.post\('\/api\/ai\/agent-notification\/read-all'[\s\S]*?service: 'agent'/)
  }
  for (const source of [designerApi, read('pages/design/api/design/aiConversation.js')]) {
    assert.match(source, /const config = \{[\s\S]*?service: 'agent'/)
  }
})

test('design H5, App, and mini-program drawing reads share the failover selector', () => {
  assert.match(drawingResource, /const service = inferServiceForUrl\(resolvedUrl\)/)
  assert.match(drawingResource, /response = await fetch\(requestUrl, \{ headers: header, cache: 'no-store' \}\)/)
  assert.match(drawingResource, /requestOnce = \(requestUrl, allowFailover\)/)
  assert.match(drawingResource, /uni\.downloadFile\(\{[\s\S]*?markServiceNetworkFailure\(service, requestUrl\)/)
  assert.match(drawingPreview, /export function downloadDrawingFile\(/)
  assert.match(drawingPreview, /fetch\(requestUrl, \{/)
  assert.match(drawingPreview, /markServiceNetworkFailure\(service, requestUrl\)/)
})
