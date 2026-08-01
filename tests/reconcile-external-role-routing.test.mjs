import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function source(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8')
}

const statementPage = source('../pages/reconcile/statement/index.vue')
const homePage = source('../pages/index/index.vue')
const statementApis = [
  source('../api/reconcile/statement.js'),
  source('../pages/reconcile/api/reconcile/statement.js'),
]

test('supplier and processor entries take precedence over overlapping internal permissions', () => {
  assert.match(statementPage, /const entryActorType = computed\(\(\) => \{[\s\S]*?entry === 'supplier' \|\| entry === 'processor'/)
  assert.match(statementPage, /if \(entry === 'internal' \|\| hasAnyRole\(\['admin'\]\)\) return ''/)
  assert.match(statementPage, /hasAnyRole\(\['processor'\]\)[\s\S]*?hasAnyRole\(\['supplier'\]\)/)
  assert.match(statementPage, /const isInternalUser = computed\(\(\) => !isExternalPortalUser\.value && hasAnyPermission/)
  assert.match(statementPage, /const isExternalUser = computed\(\(\) => isExternalPortalUser\.value \|\| !isInternalUser\.value\)/)
  assert.match(statementPage, /const externalActorType = computed\(\(\) => entryActorType\.value \|\| trimText/)
})

test('all supplier and processor menu routes preserve the external actor entry', () => {
  assert.match(homePage, /name: '供应商对账'[\s\S]*?path: '\/pages\/reconcile\/statement\/index\?entry=supplier'/)
  assert.match(homePage, /name: '加工方对账'[\s\S]*?path: '\/pages\/reconcile\/statement\/index\?entry=processor'/)
  assert.match(homePage, /\['processorReconcile', '\/pages\/reconcile\/statement\/index\?entry=processor'\]/)
  assert.match(homePage, /\['supplierReconcile', '\/pages\/reconcile\/statement\/index\?entry=supplier'\]/)
  assert.match(homePage, /function ensureRoleScopedReconcilePath[\s\S]*?roleKeys\.value\.includes\(PROCESSOR_ROLE_KEY\)[\s\S]*?roleKeys\.value\.includes\('supplier'\)/)
  assert.match(homePage, /return ensureRoleScopedReconcilePath\(mappedItem\.path\)/)
  assert.match(homePage, /return ensureRoleScopedReconcilePath\(aliasPath\)/)
  assert.match(homePage, /return ensureRoleScopedReconcilePath\(directPath\)/)
})

test('external list, detail, continuation, timeline, chain and export share the external endpoint prefix', () => {
  for (const api of statementApis) {
    assert.match(api, /supplierMode \? '\/reconcile\/statement\/supplier\/list' : '\/reconcile\/statement\/list'/)
    for (const method of ['detail', 'detailByNo', 'continuation', 'timeline', 'detailDocumentChain', 'exportPath']) {
      assert.match(api, new RegExp(`${method}\\([\\s\\S]*?supplierMode \\? '\\/reconcile\\/statement\\/supplier' : '\\/reconcile\\/statement'`))
    }
  }
  assert.match(statementPage, /reconcileStatementApi\.list\(buildParams\(pageNo, pageSize\), isExternalUser\.value\)/)
  assert.match(statementPage, /reconcileStatementApi\.detail\(row\.id, isExternalUser\.value/)
  assert.match(statementPage, /reconcileStatementApi\.continuation\(row\.id, isExternalUser\.value/)
  assert.match(statementPage, /reconcileStatementApi\.timeline\(row\.id, isExternalUser\.value\)/)
  assert.match(statementPage, /reconcileStatementApi\.detailDocumentChain\(detailStatement\.value\.id, row\.id, isExternalUser\.value\)/)
  assert.match(statementPage, /reconcileStatementApi\.downloadExport\(row\.id, isExternalUser\.value/)
})
