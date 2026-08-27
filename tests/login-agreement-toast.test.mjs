import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/login/login.vue', import.meta.url), 'utf8')

test('agreement reminder is a text-only toast without an error icon', () => {
  assert.match(page, /if \(!agreementAccepted\.value\) \{[\s\S]*toast\.showToast\("请先阅读并同意用户服务协议和隐私政策"\)/)
  assert.doesNotMatch(page, /if \(!agreementAccepted\.value\) \{[\s\S]*toast\.showErrorToast\("请先阅读并同意用户服务协议和隐私政策"\)/)
})
