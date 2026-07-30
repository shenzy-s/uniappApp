import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('登录状态检查超时时保留本地登录态', () => {
  const userStore = read('store/user.js')

  assert.match(userStore, /function isTransientRequestError\(error\)/)
  assert.match(userStore, /function keepCachedLoginState\(\)/)
  assert.match(userStore, /isTransientRequestError\(error\) && keepCachedLoginState\(\)/)
  assert.match(userStore, /return true/)
  assert.doesNotMatch(userStore, /removeStorageSync\(STORAGE_KEY_TOKEN\)[\s\S]*?request:fail/)
})

test('登录页对 ERP 超时给出友好提示且不反复刷新验证码', () => {
  const loginPage = read('pages/login/login.vue')

  assert.match(loginPage, /ERP 服务响应超时，请确认后端已启动后重试/)
  assert.match(loginPage, /let redirectCheckInFlight = null/)
  assert.match(loginPage, /if \(redirectCheckInFlight\) \{[\s\S]*return redirectCheckInFlight/)
  assert.match(loginPage, /if \(captchaEnabled\.value && !isTransientRequestError\(error\)\)/)
  assert.doesNotMatch(loginPage, /toast\.showErrorToast\(error\.message \|\| "登录失败"\)/)
})

test('App Show 不强制绕过工作台提醒缓存', () => {
  const app = read('App.vue')
  const reminderStore = read('store/workbenchReminder.js')

  assert.match(app, /workbenchReminderStore\.refresh\(\)/)
  assert.doesNotMatch(app, /workbenchReminderStore\.refresh\(\{ force: true \}\)/)
  assert.match(reminderStore, /if \(loading\.value\) return false/)
})
