import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('mobile material execution uses the same ERP contract as web', () => {
  const mobileApi = read('api/warehouse/materialCheck.js')
  const moldPage = read('pages/system/mold/index.vue')

  assert.match(mobileApi, /http\.post\(erpApiUrl\(`\/material\/check\/execute\/\$\{encodeURIComponent\(moldId\)\}`\)\)/)
  assert.match(moldPage, /materialCheckApi\.execute\(detail\.value\.id\)/)
  assert.match(moldPage, /await refreshDetailAfterCheck\(\)/)
  assert.match(moldPage, /物料齐套检查执行成功/)
})

test('interface exception becomes success only after a fresh completed record is verified', async () => {
  const source = read('api/checkExecution.js')
  const { reconcileCheckExecution } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  const startedAt = Date.now()
  const response = await reconcileCheckExecution({
    response: { code: 500, message: '接口异常', success: false },
    moldId: 921571,
    startedAt,
    loadRecords: async () => ({
      code: 200,
      rows: [{ id: 6, moldId: 921571, status: 1, checkTime: new Date(startedAt).toISOString(), checkNo: 'MC6' }],
    }),
  })

  assert.equal(response.code, 200)
  assert.equal(response.success, true)
  assert.equal(response.verifiedFromRecord, true)
  assert.equal(response.data.recordId, 6)
})

test('real failures and stale records are not reported as successful checks', async () => {
  const source = read('api/checkExecution.js')
  const { reconcileCheckExecution } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  let loadCount = 0
  const businessFailure = { code: 500, message: '模具不存在', success: false }
  const unchanged = await reconcileCheckExecution({
    response: businessFailure,
    moldId: 921571,
    loadRecords: async () => { loadCount += 1; return { code: 200, rows: [] } },
  })
  assert.equal(unchanged, businessFailure)
  assert.equal(loadCount, 0)

  const startedAt = Date.now()
  const stale = await reconcileCheckExecution({
    response: { code: 500, message: '接口异常', success: false },
    moldId: 921571,
    startedAt,
    loadRecords: async () => ({
      code: 200,
      rows: [{ id: 5, moldId: 921571, status: 1, checkTime: new Date(startedAt - 60000).toISOString() }],
    }),
  })
  assert.equal(stale.code, 500)
  assert.equal(stale.success, false)
})

test('H5 check APIs use the existing CORS proxy before sending mutations', () => {
  const request = read('api/request.js')
  const materialApi = read('api/warehouse/materialCheck.js')
  const partApi = read('api/production/partCheck.js')

  assert.match(request, /export function erpApiUrl\(path\)/)
  assert.match(request, /if \(import\.meta\.env\.DEV\)/)
  assert.match(request, /:19199\/erp-api\$\{normalizedPath\}/)
  assert.match(materialApi, /import \{ erpApiUrl, http \} from '\.\.\/request'/)
  assert.match(partApi, /import \{ erpApiUrl, http \} from '\.\.\/request'/)
  assert.doesNotMatch(materialApi, /http\.post\(`\/material\/check/)
  assert.doesNotMatch(partApi, /http\.post\(`\/part\/check/)
})

test('material and part check history operations share the CORS-safe endpoint resolver', () => {
  const materialApi = read('api/warehouse/materialCheck.js')
  const partApi = read('api/production/partCheck.js')

  for (const path of ['record/list', 'detail/list', 'record/', 'execute/']) {
    assert.match(materialApi, new RegExp(`erpApiUrl\\(.*material/check/${path}`))
  }
  for (const path of ['record/list', 'detail/list', 'execute/']) {
    assert.match(partApi, new RegExp(`erpApiUrl\\(.*part/check/${path}`))
  }
})
