import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

const roleSources = {
  quality: {
    api: read('api/quality/aiConversation.js'),
    runtimeApi: read('pages/quality/api/quality/aiConversation.js'),
    page: read('pages/quality/aiConversation/index.vue')
  },
  warehouse: {
    api: read('api/warehouse/aiConversation.js'),
    runtimeApi: read('pages/warehouse/api/warehouse/aiConversation.js'),
    page: read('pages/warehouse/aiConversation/index.vue')
  },
  finance: {
    api: read('api/finance/aiConversation.js'),
    runtimeApi: read('pages/finance/api/finance/aiConversation.js'),
    page: read('pages/finance/aiConversation/index.vue')
  },
  purchaseManager: {
    api: read('api/purchase/managerAiConversation.js'),
    runtimeApi: read('pages/purchase/api/purchase/managerAiConversation.js'),
    page: read('pages/purchase/managerAiConversation/index.vue')
  },
  generalManager: {
    api: read('api/generalManager/aiConversation.js'),
    runtimeApi: read('pages/generalManager/api/generalManager/aiConversation.js'),
    page: read('pages/generalManager/aiConversation/index.vue')
  }
}

test('internal reconcile previews download the formal Agent Excel and open it', () => {
  for (const [role, source] of Object.entries(roleSources)) {
    assert.equal(source.runtimeApi, source.api, `${role} runtime API mirror`)
    assert.match(source.api, /async downloadReconcileStatement\(statementId\)/, role)
    assert.match(source.api, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(String\(statementId\)\)\}\/export/, role)
    assert.match(source.api, /uni\.openDocument\(/, role)
    assert.match(source.page, /downloadReconcileStatement\(/, role)
  }
})

test('supplier archived reconcile download exposes progress and actionable failures', () => {
  const page = read('pages/supplier/residentAiConversation/index.vue')
  assert.match(page, /const reconcileDownloadBusy = ref\(false\)/)
  assert.match(page, /:disabled="reconcileDownloadBusy"/)
  assert.match(page, /if \(!result\?\.tempFilePath\) throw new Error\('ERP 未返回可打开的对账单文件'\)/)
  assert.match(page, /uni\.showToast\(\{ title: error\?\.message \|\| '下载对账单失败'/)
  assert.doesNotMatch(page, /download archived reconcile ignored/)
})

test('finance and general manager archives use Agent data and local filters only', () => {
  for (const role of ['finance', 'generalManager']) {
    const { api, page } = roleSources[role]
    const archiveMethod = api.match(/async listArchivedStatements\(\)[\s\S]*?(?=\n\s*async getStatementDetail)/)?.[0] || ''
    assert.doesNotMatch(api, /reconcileStatementApi/, role)
    assert.match(api, /archiveStatus: 'archived', pageNum: 1, pageSize: 200/, role)
    assert.match(api, /\/api\/reconcile\/statements\/by-no\//, role)
    assert.match(api, /buildQuery\(\{ roleKey: ROLE_CONTEXT\.key \}\)/, role)
    assert.doesNotMatch(archiveMethod, /periodMonth|keyword/, role)
    assert.match(page, /archivedAllRows\.value = normalizeList\(res\.data\)[\s\S]*applyArchiveFilters\(\)/, role)
    assert.match(page, /function applyArchiveFilters\(\)[\s\S]*archiveTotal\.value = archivedRows\.value\.length/, role)
    assert.doesNotMatch(page, /downloadUrl|download_url/, role)
  }
  assert.match(roleSources.finance.page, /const statementId = financeReconcileStatementId\(row\) \|\| financeStatementIdentity\(row\)\.id/)
  assert.match(roleSources.generalManager.page, /const statementId = generalManagerReconcileStatementId\(row\) \|\| Number\(firstValue\(statement,/)
  assert.match(
    roleSources.generalManager.page,
    /firstValue\(statementRecord\(matched\.data\), \['id', 'statementId', 'statement_id'\]\)/
  )
})

test('purchase generation opens the first generated reconcile session after refresh', () => {
  const page = read('pages/purchase/managerAiConversation/index.vue')
  assert.match(page, /let firstGeneratedSessionId = ''/)
  assert.match(page, /if \(!firstGeneratedSessionId\) firstGeneratedSessionId = createdSessionId/)
  assert.match(page, /reconcileStatementDrawer\.value\?\.refresh\?\.\(\)[\s\S]*await openReconcileStatementSession\(\{ sessionId: firstGeneratedSessionId \}\)/)
})
