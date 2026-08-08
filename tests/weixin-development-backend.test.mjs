import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const source = readFileSync(resolve('constants/app.js'), 'utf8')

test('WeChat development and production use the public backends', () => {
  assert.match(source, /const ERP_API_URL = 'https:\/\/www\.2007rlj\.com:8816'/)
  assert.match(source, /const CAIGOU_BACKEND_URL = 'https:\/\/www\.2007rlj\.com:8818'/)
  assert.match(source, /export const ERP_WEB_URL = 'https:\/\/www\.2007rlj\.com:8815'/)
  assert.doesNotMatch(source, /192\.168\.3\.99/)
  assert.doesNotMatch(source, /WEIXIN_DEV_(?:ERP|CAIGOU)_API_URL/)
  assert.doesNotMatch(source, /#ifdef MP-WEIXIN[\s\S]*?resolved(?:Base|CaiGouApi)Url\s*=/)
})
