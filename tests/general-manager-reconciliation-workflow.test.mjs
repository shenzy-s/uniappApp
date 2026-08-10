import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('general manager mobile separates reconciliation tasks like the web role queue', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /const generalManagerReconcileTasks = computed/)
  assert.match(page, /<text>对账待处理<\/text>/)
  assert.match(page, /generalManagerReconcileTasks\.length \}\} 项对账任务，展开后处理/)
  assert.match(page, /v-for="item in generalManagerOtherTasks"/)
  assert.match(page, /function isGeneralManagerReconcileTask/)
  assert.match(page, /当前节点相关明细/)
  assert.match(page, /请核对完整对账明细及审批流程后，完成总经理确认/)
})

test('general manager reconciliation uses the formal role-scoped workflow endpoints', () => {
  const api = read('api/generalManager/aiConversation.js')
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(api, /\/api\/reconcile\/statements\/\$\{encodeURIComponent\(String\(statementId\)\)\}\$\{buildQuery\(\{ roleKey: ROLE_CONTEXT\.key \}\)\}/)
  assert.match(api, /\/details\/\$\{encodeURIComponent\(String\(detailId\)\)\}\/document-chain/)
  assert.match(api, /\/api\/reconcile\/workflow\/tasks\/\$\{encodeURIComponent\(String\(taskId\)\)\}\/\$\{encodeURIComponent\(action\)\}/)
  assert.match(page, /generalManagerReconcileStatementRevision/)
  assert.match(page, /businessRevision/)
  assert.match(page, /comment/)
})

test('general manager preview renders all formal rows, workflow nodes and document chains', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /activeGeneralManagerReconcileRows/)
  assert.match(page, /activeGeneralManagerReconcileApprovalSteps/)
  assert.match(page, /查看单据链/)
  assert.match(page, /openGeneralManagerReconcileDocumentChain/)
  assert.match(page, /generalManagerReconcileChainNodes/)
  assert.match(page, /零件号/)
  assert.match(page, /零件名称/)
  assert.match(page, /物料/)
  assert.doesNotMatch(page, /activeGeneralManagerReconcileRows\.slice/)
})

test('general manager approval mirrors web direct approve and whole-statement reject', () => {
  const page = read('pages/generalManager/aiConversation/index.vue')

  assert.match(page, /@click\.stop="approveGeneralManagerReconcile\(task\)">确认通过/)
  assert.match(page, /@click\.stop="openGeneralManagerReconcileReject\(task\)">整单退回/)
  const previewFooter = page.match(/<view class="gm-reconcile-dialog-footer">([\s\S]*?)<\/view>/)?.[1] || ''
  assert.doesNotMatch(previewFooter, /approveGeneralManagerReconcile/)
  assert.match(previewFooter, /closeGeneralManagerReconcilePreview/)
  assert.match(previewFooter, /downloadStatement/)
  assert.match(page, /请输入整单退回原因/)
  assert.match(page, /submitGeneralManagerReconcileAction\(task, 'approve', '同意'\)/)
  assert.match(page, /submitGeneralManagerReconcileAction\(activeGeneralManagerReconcileTask\.value, 'reject', reason\)/)
})
