import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('总经理 ERP 审批与 AI 待办使用独立权威接口', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')
  const api = read('api/generalManager/aiConversation.js')

  assert.match(api, /\/api\/erp-approvals\/me\?profile=general_manager/)
  assert.match(api, /\/api\/sessions\/role-queue\/\$\{encodeURIComponent\(ROLE_CONTEXT\.key\)\}\?itemLimit=200/)
  assert.match(api, /\/api\/erp-approvals\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}\?profile=general_manager/)
  assert.match(api, /submitErpApprovalAction/)
  assert.match(api, /'x-client-surface': 'uniapp'/)
  assert.match(api, /errorDetailMessage\(payload\?\.detail\)/)
  assert.match(api, /errorCode: error\?\.code \|\| null/)
  assert.match(page, /<text class="panel-title">ERP审批<\/text>/)
  assert.match(page, /generalManagerAiConversationApi\.listErpApprovals\(\)/)
  assert.match(page, /generalManagerAiConversationApi\.listAiTodos\(\)/)
  assert.match(page, /generalManagerAiConversationApi\.getErpApprovalDetail\(taskId\)/)
  assert.match(page, /generalManagerAiConversationApi\.submitErpApprovalAction\(todoId, action, payload\)/)
  assert.match(page, /ERP_APPROVAL_FORBIDDEN: '当前 ERP 账号无权访问总经理审批/)
  assert.match(page, /throw erpApprovalResponseError\(response/)
})

test('总经理审批区允许委外流程任务且不再按价格审批过滤', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /outsource_order: '委外下单审批'/)
  assert.match(page, /rows: normalizeList\(summary\.items \|\| summary\.rows \|\| summary\.activeTasks\)/)
  assert.doesNotMatch(
    page,
    /return normalizeList\(source\.rows \|\| source\.items \|\| source\.tasks \|\| inbox\.rows\)\s*\.filter\(isGeneralManagerPriceApprovalTodo\)/,
  )
})

test('总经理 ERP 审批保留 FastAPI 结构化错误且不会显示 object Object', async () => {
  const source = read('api/generalManager/aiConversation.js')
    .replace(/import \{[\s\S]*?\} from '\.\.\/\.\.\/constants\/app'\r?\n/, '')
    .replace(/import \{ reconcileStatementApi \} from '\.\.\/reconcile\/statement'\r?\n/, '')
    .replace('export const generalManagerAiConversationApi =', 'const generalManagerAiConversationApi =')
    .concat('\nglobalThis.__generalManagerApi = generalManagerAiConversationApi')
  let requestHeader
  const sandbox = {
    API_CODE_TOKEN_EXPIRED: 401,
    CAIGOU_API_URL: 'https://agent.example.test',
    STORAGE_KEY_TOKEN: 'token',
    STORAGE_KEY_USER_INFO: 'user',
    TIMEOUT: 30000,
    reconcileStatementApi: {},
    setTimeout,
    uni: {
      getStorageSync: () => 'erp-token',
      removeStorageSync: () => {},
      redirectTo: () => {},
      request: (options) => {
        requestHeader = options.header
        options.success({
          statusCode: 403,
          data: {
            detail: {
              code: 'ERP_APPROVAL_FORBIDDEN',
              message: 'ERP 审批读取或提交失败，请稍后重试。',
              traceId: 'trace-403'
            }
          }
        })
      }
    }
  }
  runInNewContext(source, sandbox)

  const result = await sandbox.__generalManagerApi.listErpApprovals()

  assert.equal(requestHeader['x-client-surface'], 'uniapp')
  assert.equal(result.code, 403)
  assert.equal(result.errorCode, 'ERP_APPROVAL_FORBIDDEN')
  assert.equal(result.message, 'ERP 审批读取或提交失败，请稍后重试。')
  assert.equal(result.traceId, 'trace-403')
  assert.doesNotMatch(result.message, /\[object Object\]/)
})
