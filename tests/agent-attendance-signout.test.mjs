import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const attendance = readFileSync(new URL('../agent/pages/attendance/attendance.vue', import.meta.url), 'utf8')
const api = readFileSync(new URL('../agent/api/agentback.js', import.meta.url), 'utf8')

test('attendance page keeps an active cross-day record available for sign-out', () => {
  assert.match(attendance, /result\.attendance \|\| result\.today_attendance \|\| null/)
  assert.match(attendance, /const activeAttendance = current\.attendance \|\| current\.today_attendance/)
  assert.match(attendance, /requestLocation\('签退'\)/)
  assert.match(attendance, /checkOutFromBackend\(await requestLocation\('签退'\), activeAttendance\.id\)/)
  assert.doesNotMatch(attendance, /loading\.value \|\| !checkInTime\.value \|\| checkOutTime\.value/)
})

test('sign-out requests location permission explicitly and retries after settings', () => {
  assert.match(attendance, /function requestLocation\(action = '签到'\)/)
  assert.match(attendance, /uni\.openSetting/)
  assert.match(attendance, /\$\{action\}需要当前位置以校验考勤范围/)
})

test('attendance API checks both current and compatibility attendance fields', () => {
  assert.match(api, /attendanceId \? \{ id: attendanceId \} : null/)
  assert.match(api, /attendance = current\.attendance \|\| current\.today_attendance/)
  assert.match(api, /attendance_id: attendance\.id/)
})
