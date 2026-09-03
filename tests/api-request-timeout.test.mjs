import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const timeoutConstants = readFileSync(new URL('../constants/requestTimeout.js', import.meta.url), 'utf8')
const appConstants = readFileSync(new URL('../constants/app.js', import.meta.url), 'utf8')
const requestSource = readFileSync(new URL('../api/request.js', import.meta.url), 'utf8')
const schedulingWorkbenchApi = readFileSync(new URL('../pages/scheduling/api/scheduling/workbench.js', import.meta.url), 'utf8')
const productionSchedulingDashboardApi = readFileSync(new URL('../pages/production/api/scheduling/dashboard.js', import.meta.url), 'utf8')
const capacityReserveApis = [
  readFileSync(new URL('../api/scheduling/capacityReserve.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/production/api/scheduling/capacityReserve.js', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/scheduling/api/scheduling/capacityReserve.js', import.meta.url), 'utf8'),
]

test('API request timeout is managed separately and defaults to 30 minutes', () => {
  assert.match(timeoutConstants, /export const API_REQUEST_TIMEOUT = 30 \* 60 \* 1000/)
  assert.match(timeoutConstants, /export const TIMEOUT = API_REQUEST_TIMEOUT/)
  assert.match(timeoutConstants, /export function resolveApiRequestTimeout\(timeout\)/)
  assert.match(timeoutConstants, /return Number\.isFinite\(value\) && value > API_REQUEST_TIMEOUT \? value : API_REQUEST_TIMEOUT/)
  assert.match(appConstants, /export const API_REQUEST_TIMEOUT = 30 \* 60 \* 1000/)
  assert.match(appConstants, /export const TIMEOUT = API_REQUEST_TIMEOUT/)
  assert.match(appConstants, /export function resolveApiRequestTimeout\(timeout\)/)
  assert.doesNotMatch(appConstants, /from '\.\/requestTimeout'/)
  assert.match(requestSource, /resolveApiRequestTimeout/)
  assert.match(requestSource, /const timeout = resolveApiRequestTimeout\(config\.timeout \|\| TIMEOUT\)/)
})

test('scheduling APIs rely on the shared 30 minute request timeout', () => {
  for (const source of [schedulingWorkbenchApi, productionSchedulingDashboardApi, ...capacityReserveApis]) {
    assert.doesNotMatch(source, /timeout:\s*(15000|20000|120000|600000)/)
  }
})
