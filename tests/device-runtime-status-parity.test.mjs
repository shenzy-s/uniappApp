import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pageSource = readFileSync(
  new URL('../pages/scheduling/production/device-status/index.vue', import.meta.url),
  'utf8',
)

test('device status exposes the web real-time refresh controls', () => {
  assert.match(pageSource, /const autoRefresh = ref\(true\)/)
  assert.match(pageSource, /const autoSyncEnabled = ref\(true\)/)
  assert.match(pageSource, /const refreshInterval = ref\(3\)/)
  assert.match(pageSource, /3秒[\s\S]*5秒[\s\S]*10秒/)
  assert.match(pageSource, /auto_sync: autoSyncEnabled\.value \? '1' : '0'/)
  assert.match(pageSource, /setInterval\(\(\) => \{[\s\S]*reloadData\(true, 'database'\)[\s\S]*refreshInterval\.value \* 1000/)
  assert.match(pageSource, /onHide\(stopPolling\)/)
  assert.match(pageSource, /onUnload\(stopPolling\)/)
  assert.match(pageSource, /if \(silent\) \{[\s\S]*syncVisibleRows\(\)/)
  assert.match(pageSource, /function refreshRuntimeStatus\(\) \{[\s\S]*reloadData\(false, 'database'\)/)
})

test('device cards include runtime fields available on the web page', () => {
  assert.match(pageSource, /item\.cycle_no/)
  assert.match(pageSource, /item\.raw_status_code/)
  assert.match(pageSource, /item\.device_time/)
  assert.match(pageSource, /item\.server_time/)
  assert.match(pageSource, />历史件数</)
})

test('device output history uses the same three aggregate ranges as the web page', () => {
  assert.match(pageSource, /type="datetimerange"/)
  assert.match(pageSource, /const \[todayResponse, sevenDayResponse, rangeResponse\] = await Promise\.all/)
  assert.match(pageSource, /group_by: 'hour'/)
  assert.match(pageSource, /group_by: 'day'/)
  assert.match(pageSource, /group_by: historyGroupBy\.value/)
  assert.match(pageSource, /todayQuantity: Number\(todayData\.total_quantity \|\| 0\)/)
  assert.match(pageSource, /rangeQuantity: Number\(rangeData\.total_quantity \|\| 0\)/)
  assert.match(pageSource, /sevenDayQuantity: Number\(sevenDayData\.total_quantity \|\| 0\)/)
  assert.match(pageSource, /lastSampleTime: rangeData\.last_sample_time/)
  assert.match(pageSource, />近7天趋势</)
  assert.match(pageSource, />当前筛选范围明细</)
})

test('device status keeps backend failures visible without discarding current rows', () => {
  assert.match(pageSource, /const errorText = ref\(''\)/)
  assert.match(pageSource, /v-if="errorText" class="error-box"/)
  assert.match(pageSource, /if \(response\.code !== API_CODE_SUCCESS\) \{[\s\S]*errorText\.value = response\.msg/)
  assert.doesNotMatch(pageSource, /async function reloadData[\s\S]{0,160}rows\.value = \[\]/)
})
