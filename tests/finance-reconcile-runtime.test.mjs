import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'

const source = readFileSync(new URL('../pages/finance/aiConversation/index.vue', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const ref = (value) => ({ value })
const deferred = () => {
  let resolve
  let reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function runtime(names, values = {}) {
  const context = vm.createContext({ ...values })
  for (const name of names) {
    const marker = `function ${name}(`
    let start = source.indexOf(marker)
    assert.ok(start >= 0, name)
    if (source.slice(start - 6, start) === 'async ') start -= 6
    const end = source.indexOf('\n}\n', start) + 2
    vm.runInContext(source.slice(start, end), context)
  }
  return context
}

function detailRuntime(getReconcileStatement) {
  return runtime(['ensureFinanceReconcileTaskDetail', 'fetchFinanceReconcileTaskDetail'], {
    financeReconcileTaskStateKey: (task) => String(task.id),
    financeReconcileStatementId: (task) => task.id,
    financeReconcileDetailRequests: new Map(),
    financeReconcileTaskDetails: ref({}),
    financeReconcileLoadingState: ref({}),
    financeReconcileErrors: ref({}),
    API_CODE_SUCCESS: 200,
    financeAiConversationApi: { getReconcileStatement }
  })
}

test('finance details share pending reads and force refresh replaces cached revisions', async () => {
  const pending = deferred()
  let count = 0
  const ctx = detailRuntime(async () => {
    count += 1
    return count === 1 ? pending.promise : { code: 200, data: { statement: { statementRevision: 2 } } }
  })
  const first = ctx.ensureFinanceReconcileTaskDetail({ id: 1 })
  const second = ctx.ensureFinanceReconcileTaskDetail({ id: 1 })
  assert.equal(count, 1)
  pending.resolve({ code: 200, data: { statement: { statementRevision: 1 } } })
  await Promise.all([first, second])
  assert.equal(ctx.financeReconcileDetailRequests.size, 0)
  const updated = await ctx.ensureFinanceReconcileTaskDetail({ id: 1 }, true)
  assert.equal(updated.statement.statementRevision, 2)
  assert.equal(count, 2)
})

test('failed forced refresh invalidates stale approval details and permits retry', async () => {
  let fail = true
  const ctx = detailRuntime(async () => {
    if (fail) throw new Error('offline')
    return { code: 200, data: { statement: { statementRevision: 2 } } }
  })
  ctx.financeReconcileTaskDetails.value['1'] = { statement: { statementRevision: 1 } }
  await assert.rejects(ctx.ensureFinanceReconcileTaskDetail({ id: 1 }, true), /offline/)
  assert.equal(ctx.financeReconcileTaskDetails.value['1'], undefined)
  assert.equal(ctx.financeReconcileLoadingState.value['1'], false)
  fail = false
  await ctx.ensureFinanceReconcileTaskDetail({ id: 1 })
  assert.equal(ctx.financeReconcileTaskDetails.value['1'].statement.statementRevision, 2)
})

function approvalRuntime({ freshRevision = 1, authorityRevision = 1, reviewed = true } = {}) {
  const messages = []
  const submissions = []
  const task = { id: 1 }
  const ctx = runtime(['submitActiveFinanceReconcileAction'], {
    activeFinanceReconcileTask: ref(task),
    activeFinanceReconcileDetail: ref({ statement: { statementRevision: 1 } }),
    financeReconcileWorkflowTaskId: () => '7',
    financeReconcileStatementId: () => 1,
    financeReconcileStatementRevision: (detail) => detail.statement.statementRevision,
    financeReconcileTaskSubmitting: () => false,
    financeReconcileSubmittedTaskIds: new Set(),
    setFinanceReconcileTaskSubmitting: () => {},
    ensureFinanceReconcileTaskDetail: async () => ({ statement: { statementRevision: freshRevision } }),
    financeReconcileTaskReviewed: () => reviewed,
    openFinanceReconcileReview: () => { ctx.openedReview = true },
    assertAgentReconcileAction: async () => ({ businessRevision: authorityRevision }),
    financeAiConversationApi: { submitReconcileWorkflowTask: async (...args) => {
      submissions.push(args)
      return { code: 200 }
    } },
    API_CODE_SUCCESS: 200,
    financeReconcileTaskStateKey: () => '1',
    financeReconcileTaskDetails: ref({}),
    financeReconcilePreviewPopup: ref(null),
    closeFinanceReconcilePreview: () => {},
    financeReconcileReviewPopup: ref(null),
    financeReconcileRejectPopup: ref(null),
    financeReconcileRejectReason: ref(''),
    todoItems: ref([task]),
    loadTodo: async () => {},
    toast: { showErrorToast: (message) => messages.push(message), showSuccessToast: () => {} },
    reconcileWorkflowErrorMessage: (error) => error.message
  })
  return { ctx, messages, submissions }
}

test('finance approval never submits a newer revision than the reviewed version', async () => {
  for (const options of [{ freshRevision: 2 }, { authorityRevision: 2 }]) {
    const { ctx, messages, submissions } = approvalRuntime(options)
    assert.equal(await ctx.submitActiveFinanceReconcileAction('approve', '同意'), false)
    assert.equal(submissions.length, 0)
    assert.match(messages[0], /版本已变化/)
  }
})

test('finance approval rechecks the entire current statement, including other groups', async () => {
  const { ctx, messages, submissions } = approvalRuntime({ reviewed: false })
  assert.equal(await ctx.submitActiveFinanceReconcileAction('approve', '同意'), false)
  assert.equal(submissions.length, 0)
  assert.equal(ctx.openedReview, true)
  assert.match(messages[0], /逐条复核/)
})

test('finance approved current revision submits once and removes the completed task', async () => {
  const { ctx, submissions } = approvalRuntime()
  assert.equal(await ctx.submitActiveFinanceReconcileAction('approve', '同意'), true)
  assert.equal(submissions.length, 1)
  assert.equal(submissions[0][2].businessRevision, 1)
  assert.equal(ctx.todoItems.value.length, 0)
  ctx.activeFinanceReconcileTask.value = { id: 1 }
  assert.equal(await ctx.submitActiveFinanceReconcileAction('approve', '同意'), false)
  assert.equal(submissions.length, 1)
})

test('entering finance review clears a previous preview group', () => {
  const ctx = runtime(['openFinanceReconcileReview'], {
    activeFinanceReconcileGroupKey: ref('purchase-order:A'),
    activeFinanceReconcileRows: ref([{ id: 1 }, { id: 2 }]),
    activeFinanceReconcileDetail: ref({}),
    financeReconcileRemarks: ref({}),
    financeReconcileReviewPopup: ref(null),
    financeReconcileLatestReview: () => null,
    financeReconcileDetailId: (row) => row.id,
    displayText: (value, fallback) => value || fallback
  })
  ctx.openFinanceReconcileReview()
  assert.equal(ctx.activeFinanceReconcileGroupKey.value, '')
  assert.equal(Object.keys(ctx.financeReconcileRemarks.value).length, 2)
})

test('closing a finance chain invalidates a late response from the previous statement', async () => {
  const pending = deferred()
  const ctx = runtime(['openFinanceReconcileDocumentChain', 'closeFinanceReconcileDocumentChain'], {
    financeReconcileChainRequest: 0,
    financeReconcileStatementId: () => 1,
    activeFinanceReconcileTask: ref({}),
    financeReconcileDetailId: (row) => row.id,
    financeReconcileChainRow: ref(null),
    financeReconcileChainNodes: ref([]),
    financeReconcileChainError: ref(''),
    financeReconcileChainLoading: ref(false),
    financeReconcileInlineChainId: ref('1'),
    financeReconcileChainPopup: ref(null),
    financeAiConversationApi: { getReconcileStatementDetailDocumentChain: () => pending.promise }
  })
  const request = ctx.openFinanceReconcileDocumentChain({ id: 1 })
  ctx.closeFinanceReconcileDocumentChain()
  pending.resolve({ code: 200, data: { nodes: [{ id: 'old' }] } })
  await request
  assert.equal(ctx.financeReconcileChainNodes.value.length, 0)
  assert.equal(ctx.financeReconcileChainRow.value, null)
  assert.equal(ctx.financeReconcileChainLoading.value, false)
})

test('finance queue failure preserves existing tasks and exposes a retryable error', async () => {
  const task = { id: 1 }
  const ctx = runtime(['loadTodo'], {
    todoLoading: ref(false), todoError: ref(''), todoItems: ref([task]),
    ensureResidentSession: async () => {},
    financeAiConversationApi: { getRoleQueueSummary: async () => { throw new Error('offline') } },
    loadArchivedStatements: () => {}
  })
  await ctx.loadTodo()
  assert.equal(ctx.todoItems.value[0], task)
  assert.equal(ctx.todoError.value, 'offline')
  assert.equal(ctx.todoLoading.value, false)
})

test('finance queue refresh cannot restore an already submitted task from a delayed response', async () => {
  const task = { taskId: '7' }
  const ctx = runtime(['loadTodo'], {
    todoLoading: ref(false), todoError: ref(''), todoItems: ref([]),
    ensureResidentSession: async () => {},
    API_CODE_SUCCESS: 200,
    financeAiConversationApi: { getRoleQueueSummary: async () => ({ code: 200, data: { activeTasks: [task] } }) },
    normalizeRoleQueueSummary: (data) => data,
    financeReconcileSubmittedTaskIds: new Set(['7']),
    financeReconcileWorkflowTaskId: (row) => row.taskId,
    financeReconcileOpen: ref(false),
    loadArchivedStatements: () => {}
  })
  await ctx.loadTodo()
  assert.equal(ctx.todoItems.value.length, 0)
  assert.equal(ctx.todoError.value, '')
})

test('finance batch review stops when the user changes to another statement', async () => {
  const pending = deferred()
  const original = { id: 1 }
  let count = 0
  const ctx = runtime(['confirmAllFinanceReconcileRows'], {
    activeFinanceReconcileTask: ref(original),
    financeReconcileTaskSubmitting: () => false,
    activeFinanceReconcileConfirmableRows: ref([{ id: 11 }, { id: 12 }]),
    setFinanceReconcileTaskSubmitting: () => {},
    saveFinanceReconcileRow: async () => { count += 1; return pending.promise }
  })
  const request = ctx.confirmAllFinanceReconcileRows()
  ctx.activeFinanceReconcileTask.value = { id: 2 }
  pending.resolve(true)
  await request
  assert.equal(count, 1)
})

function downloadRuntime(h5, values) {
  let code = readFileSync(new URL('../pages/finance/api/finance/aiConversation.js', import.meta.url), 'utf8')
  code = code.replace(/^\uFEFF?import[^\n]+\n/, '').replace('export const financeAiConversationApi', 'globalThis.api')
  code = code.replace(/\/\/ #ifdef H5[\s\S]*?\/\/ #endif/g, (block) => h5 ? block : '')
  code = code.replace(/\/\/ #ifndef H5[\s\S]*?\/\/ #endif/g, (block) => h5 ? '' : block)
  const context = vm.createContext({ CAIGOU_API_URL: 'https://example.invalid', STORAGE_KEY_TOKEN: 'token', TIMEOUT: 1000, ...values })
  vm.runInContext(code, context)
  return context.api
}

test('finance groups expand inline independently by statement without opening a preview', () => {
  const ctx = runtime(['financeReconcileGroupExpanded', 'toggleFinanceReconcileDetailGroup'], {
    financeReconcileExpandedGroups: ref({}),
    financeReconcileTaskStateKey: (task) => String(task.id)
  })
  const task = { id: 1 }
  const group = { key: 'PO-1' }
  assert.equal(ctx.financeReconcileGroupExpanded(task, group), false)
  ctx.toggleFinanceReconcileDetailGroup(task, group)
  ctx.toggleFinanceReconcileDetailGroup(task, { key: 'PO-2' })
  assert.equal(ctx.financeReconcileGroupExpanded(task, group), true)
  assert.equal(ctx.financeReconcileGroupExpanded(task, { key: 'PO-2' }), true)
  assert.equal(ctx.financeReconcileGroupExpanded({ id: 2 }, group), false)
  ctx.toggleFinanceReconcileDetailGroup(task, group)
  assert.equal(ctx.financeReconcileGroupExpanded(task, group), false)
  assert.equal(ctx.financeReconcileGroupExpanded(task, { key: 'PO-2' }), true)
  assert.doesNotMatch(source, /openFinanceReconcileGroup/)
  assert.match(source, /class="finance-reconcile-overview-row" @click\.stop/)
  assert.match(source, /v-if="financeReconcileGroupExpanded\(task, group\)"/)
})

test('inline finance rows use their own statement business type instead of the last preview', () => {
  const ctx = runtime(['financeReconcileRowIsOutsource', 'financeReconcileRowMeta'], {
    activeFinanceReconcileDetail: ref({ statement: { bizType: 'material' } }),
    displayText: (value, fallback = '-') => value == null || value === '' ? fallback : String(value),
    financeReconcileMoney: (value) => String(value)
  })
  const text = ctx.financeReconcileRowMeta({ partNo: 'P1', partName: '零件A' }, { statement: { bizType: 'part_outsource' } })
  assert.match(text, /零件号 P1/)
  assert.match(text, /零件名称 零件A/)
})

test('finance H5 exports authenticated Excel with the server filename and cleans up its blob', async () => {
  const headers = {}
  const events = []
  let anchor
  const api = downloadRuntime(true, {
    uni: { getStorageSync: () => 'test-token' },
    XMLHttpRequest: class {
      open(method, url) { assert.equal(method, 'GET'); assert.match(url, /statements\/12\/export$/) }
      setRequestHeader(key, value) { headers[key] = value }
      getResponseHeader() { return "attachment; filename*=UTF-8''%E5%AF%B9%E8%B4%A6.xlsx" }
      send() { this.status = 200; this.response = {}; this.onload() }
    },
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: (url) => events.push(url) },
    document: {
      createElement: () => (anchor = { click: () => events.push('click'), remove: () => events.push('remove') }),
      body: { appendChild: () => {} }
    },
    setTimeout: (callback) => callback()
  })
  const result = await api.downloadReconcileStatement(12)
  assert.equal(result.code, 200)
  assert.equal(headers.Authorization, 'Bearer test-token')
  assert.equal(anchor.download, '对账.xlsx')
  assert.deepEqual(events, ['click', 'remove', 'blob:test'])
})

test('finance App and mini-program exports open the downloaded file as xlsx', async () => {
  let opened
  const api = downloadRuntime(false, {
    uni: {
      getStorageSync: () => '',
      downloadFile: ({ success }) => success({ statusCode: 200, tempFilePath: '/temp/statement' }),
      openDocument: (options) => { opened = options; options.success() }
    }
  })
  assert.equal((await api.downloadReconcileStatement(12)).code, 200)
  assert.equal(opened.fileType, 'xlsx')
  assert.equal(opened.showMenu, true)
})

test('finance H5 failed exports do not create a downloadable error document', async () => {
  const api = downloadRuntime(true, {
    uni: { getStorageSync: () => '' },
    XMLHttpRequest: class {
      open() {}
      setRequestHeader() {}
      send() { this.status = 403; this.onload() }
    }
  })
  const result = await api.downloadReconcileStatement(12)
  assert.equal(result.code, 500)
  assert.match(result.message, /403/)
})
