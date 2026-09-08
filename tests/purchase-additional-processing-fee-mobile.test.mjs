import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('手机端注册额外加工费页面和采购价目表入口', () => {
  const pages = read('pages.json')
  const home = read('pages/index/index.vue')

  assert.match(pages, /"path": "additionalProcessingFee\/index"/)
  assert.match(pages, /"navigationBarTitleText": "额外加工费"/)
  assert.match(home, /name: '额外加工费'/)
  assert.match(home, /parentName: '价目表'/)
  assert.match(home, /path: '\/pages\/purchase\/additionalProcessingFee\/index'/)
  assert.match(home, /permissions: \['purchase:additionalProcessingFee:list'\]/)
  assert.match(home, /\['purchase\/additionalProcessingFee', '\/pages\/purchase\/additionalProcessingFee\/index'\]/)
})

test('手机端额外加工费 API 与 Web 服务端契约一致', () => {
  const rootApi = read('api/purchase/additionalProcessingFee.js')
  const subApi = read('pages/purchase/api/purchase/additionalProcessingFee.js')

  for (const api of [rootApi, subApi]) {
    assert.match(api, /http\.get\('\/purchase\/additional-processing-fees'/)
    assert.match(api, /http\.get\('\/purchase\/additional-processing-fees\/supplier-options'\)/)
    assert.match(api, /http\.post\('\/purchase\/additional-processing-fees', data\)/)
    assert.match(api, /http\.put\(`\/purchase\/additional-processing-fees\/\$\{encodeURIComponent\(id\)\}`/)
    assert.match(api, /http\.delete\(`\/purchase\/additional-processing-fees\/\$\{encodeURIComponent\(id\)\}`/)
  }
})

test('手机端额外加工费同步 Web 字段、权限和计费模式', () => {
  const page = read('pages/purchase/additionalProcessingFee/index.vue')

  assert.match(page, /const ACCESS_PERMISSIONS = \['purchase:additionalProcessingFee:list'\]/)
  assert.match(page, /purchase:additionalProcessingFee:add/)
  assert.match(page, /purchase:additionalProcessingFee:edit/)
  assert.match(page, /purchase:additionalProcessingFee:remove/)
  assert.match(page, /value: 'per_count'/)
  assert.match(page, /value: 'height_interval_per_piece'/)
  assert.match(page, /dimensionField: heightMode \? 'paint_height' : null/)
  assert.match(page, /dimensionMinInclusive: 0/)
  assert.match(page, /dimensionMaxInclusive: 1/)
  assert.match(page, /supplierId: heightMode \? form\.supplierId : null/)
  assert.match(page, /effectiveDate: datePayloadValue\(form\.effectiveDate\)/)
  assert.match(page, /expireDate: datePayloadValue\(form\.expireDate\)/)
  assert.match(page, /additionalProcessingFeeApi\.update\(form\.id, payload\)/)
  assert.match(page, /additionalProcessingFeeApi\.remove\(item\.id\)/)
})
