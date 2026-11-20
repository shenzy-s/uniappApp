import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const constants = readFileSync(new URL('../constants/app.js', import.meta.url), 'utf8')
const pageApi = readFileSync(new URL('../pages/production/api/scheduling/capacityReserve.js', import.meta.url), 'utf8')
const schedulingPageApi = readFileSync(new URL('../pages/scheduling/api/scheduling/capacityReserve.js', import.meta.url), 'utf8')
const rootApi = readFileSync(new URL('../api/scheduling/capacityReserve.js', import.meta.url), 'utf8')

test('WeChat mini program scheduling API uses the explicitly selected production backend', () => {
  assert.match(constants, /export const ACTIVE_ENV = 'production'/)
  assert.match(constants, /export const SCHEDULING_API_URL = BASE_URL/)
  assert.doesNotMatch(constants, /localhost:9099/)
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
