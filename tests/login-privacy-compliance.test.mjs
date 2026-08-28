import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const loginPath = new URL('../pages/login/login.vue', import.meta.url)
const pagesPath = new URL('../pages.json', import.meta.url)
const userAgreementPath = new URL('../pages/legal/user-agreement.vue', import.meta.url)
const privacyPolicyPath = new URL('../pages/legal/privacy-policy.vue', import.meta.url)
const profilePath = new URL('../pages/profile/index.vue', import.meta.url)
const manifestPath = new URL('../manifest.json', import.meta.url)

test('login requires agreement consent before requesting user credentials', async () => {
  const source = await readFile(loginPath, 'utf8')

  assert.match(source, /agreementAccepted/)
  assert.match(source, /请先阅读并同意用户服务协议和隐私政策/)
  assert.match(source, /openLegalPage\('\/pages\/legal\/user-agreement'\)/)
  assert.match(source, /openLegalPage\('\/pages\/legal\/privacy-policy'\)/)
  assert.match(source, /<checkbox-group[\s\S]*@change="handleAgreementChange"[\s\S]*<checkbox[\s\S]*value="accepted"[\s\S]*:checked="agreementAccepted"/)
  assert.match(source, /const handleAgreementChange = \(event = \{\}\) => \{[\s\S]*values\.includes\("accepted"\)/)
  assert.ok(source.indexOf('if (!agreementAccepted.value)') < source.indexOf('userApi.login('))
  assert.doesNotMatch(source, /password:\s*form\.value\.password/)
})

test('legal pages are registered and describe personal-information handling', async () => {
  const [pages, userAgreement, privacyPolicy, profile, manifest] = await Promise.all([
    readFile(pagesPath, 'utf8'),
    readFile(userAgreementPath, 'utf8'),
    readFile(privacyPolicyPath, 'utf8'),
    readFile(profilePath, 'utf8'),
    readFile(manifestPath, 'utf8'),
  ])

  assert.match(pages, /pages\/legal\/user-agreement/)
  assert.match(pages, /pages\/legal\/privacy-policy/)
  assert.match(userAgreement, /用户服务协议/)
  assert.match(privacyPolicy, /个人信息处理者/)
  assert.match(privacyPolicy, /相机、相册和图片/)
  assert.match(profile, /goUserAgreement/)
  assert.match(profile, /goPrivacyPolicy/)
  assert.equal(JSON.parse(manifest)['mp-weixin'].__usePrivacyCheck__, true)
})
