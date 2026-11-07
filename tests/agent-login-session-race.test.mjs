import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const loginPage = readFileSync(new URL('../agent/pages/login/login.vue', import.meta.url), 'utf8')
const setup = loginPage.split('<script setup>')[1]?.split('</script>')[0] || ''

test('Agent login does not refresh a stale session while the login page starts', () => {
  assert.doesNotMatch(setup, /getCurrentBackendAttendance|isLoggedIn\(\)/)
  assert.match(setup, /async function doLogin\(\)[\s\S]*?initUserStore\(\)[\s\S]*?authLogin\(a, p\)/)
})
