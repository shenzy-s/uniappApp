import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const source = readFileSync(resolve('constants/app.js'), 'utf8')

test('WeChat development uses LAN services while production keeps public defaults', () => {
  assert.match(source, /const WEIXIN_DEV_ERP_API_URL = 'http:\/\/192\.168\.3\.99:9099'/)
  assert.match(source, /const WEIXIN_DEV_CAIGOU_API_URL = 'http:\/\/192\.168\.3\.99:19080'/)
  assert.match(source, /#ifdef MP-WEIXIN[\s\S]*?process\.env\.NODE_ENV === 'development'[\s\S]*?resolvedBaseUrl = WEIXIN_DEV_ERP_API_URL[\s\S]*?resolvedCaiGouApiUrl = WEIXIN_DEV_CAIGOU_API_URL[\s\S]*?#endif/)
  assert.match(source, /const ERP_API_URL = 'https:\/\/www\.2007rlj\.com:8816'/)
  assert.match(source, /const CAIGOU_BACKEND_URL = 'https:\/\/www\.2007rlj\.com:8818'/)
  assert.match(source, /export const ERP_WEB_URL = 'https:\/\/www\.2007rlj\.com:8815'/)
})
