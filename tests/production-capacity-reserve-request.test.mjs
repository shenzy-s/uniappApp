import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const constants = readFileSync(new URL('../constants/app.js', import.meta.url), 'utf8')
const pageApi = readFileSync(new URL('../pages/production/api/scheduling/capacityReserve.js', import.meta.url), 'utf8')
const schedulingPageApi = readFileSync(new URL('../pages/scheduling/api/scheduling/capacityReserve.js', import.meta.url), 'utf8')
const rootApi = readFileSync(new URL('../api/scheduling/capacityReserve.js', import.meta.url), 'utf8')

test('WeChat mini program scheduling API uses localhost development backend', () => {
  assert.match(constants, /\/\/ #ifdef MP-WEIXIN[\s\S]*resolvedBaseUrl = 'http:\/\/localhost:9099'[\s\S]*resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL \|\| resolvedBaseUrl[\s\S]*\/\/ #endif/)
})

test('capacity reserve policy sends empty category instead of undefined string', () => {
  for (const source of [pageApi, schedulingPageApi, rootApi]) {
    assert.match(source, /function queryCategory\(value\)/)
    assert.match(source, /value === undefined \|\| value === null \|\| value === 'undefined'/)
    assert.match(source, /category: queryCategory\(input\.category\)/)
    assert.doesNotMatch(source, /category: input\.category \|\| undefined/)
    assert.match(source, /reserve_percent: input\.reservePercent/)
  }
})
