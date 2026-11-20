import { getBackendApiBaseUrl } from './config'
import { getCurrentUser, logout } from '../store/userStore'

const PERSON_MAP_KEY = 'zjx_agentback_person_map'
let expiredSessionHandled = false
let refreshSessionPromise = null

function handleExpiredSession() {
  if (expiredSessionHandled) return
  expiredSessionHandled = true
  logout()
  uni.removeStorageSync(PERSON_MAP_KEY)
  uni.showToast({ title: '账号已在其他设备登录，请重新登录', icon: 'none' })
  setTimeout(() => {
    uni.reLaunch({ url: '/agent/pages/login/login' })
    expiredSessionHandled = false
  }, 300)
}

function handleInvalidSession(reason = '') {
  if (expiredSessionHandled) return
  expiredSessionHandled = true
  logout()
  uni.removeStorageSync(PERSON_MAP_KEY)
  const message = String(reason || '').includes('\u5176\u4ed6\u8bbe\u5907')
    ? '\u8d26\u53f7\u5df2\u5728\u5176\u4ed6\u8bbe\u5907\u767b\u5f55\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55'
    : '\u767b\u5f55\u5df2\u5931\u6548\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55'
  uni.showToast({ title: message, icon: 'none' })
  setTimeout(() => {
    uni.reLaunch({ url: '/agent/pages/login/login' })
    expiredSessionHandled = false
  }, 300)
}

function storeAuthResult(result) {
  if (!result || !result.access_token) return
  uni.setStorageSync('zjx_token', result.access_token)
  if (result.expires_at) uni.setStorageSync('zjx_token_expires_at', result.expires_at)
}

function refreshAuthSession() {
  const token = uni.getStorageSync('zjx_token')
  if (!token) return Promise.reject(new Error('登录已失效，请重新登录'))
  if (refreshSessionPromise) return refreshSessionPromise
  refreshSessionPromise = new Promise((resolve, reject) => {
    uni.request({
      url: apiBase() + '/auth/refresh',
      method: 'POST',
      timeout: 20000,
      header: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.data && res.data.access_token) {
          storeAuthResult(res.data)
          resolve(res.data)
          return
        }
        const error = new Error(localizedRequestError(res.data, res.statusCode, '/auth/refresh'))
        error.statusCode = res.statusCode
        error.sessionReason = detailOf(res.data, '')
        reject(error)
      },
      fail: (error) => {
        console.error('[agentback] request transport failed', {
          url: apiBase() + '/auth/refresh',
          method: 'POST',
          errMsg: error && (error.errMsg || error.message) || ''
        })
        reject(new Error(localizedNetworkError()))
      }
    })
  })
  const current = refreshSessionPromise
  current.then(
    () => { if (refreshSessionPromise === current) refreshSessionPromise = null },
    () => { if (refreshSessionPromise === current) refreshSessionPromise = null }
  )
  return current
}

function apiBase() {
  return String(getBackendApiBaseUrl() || '').replace(/\/$/, '')
}

function readPersonMap() {
  try {
    return JSON.parse(uni.getStorageSync(PERSON_MAP_KEY) || '{}') || {}
  } catch (e) {
    return {}
  }
}

function savePersonMap(value) {
  uni.setStorageSync(PERSON_MAP_KEY, JSON.stringify(value))
}

function detailOf(data, fallback) {
  if (!data) return fallback
  if (typeof data === 'string') return data
  return data.detail || data.message || fallback
}

function hasChineseText(value) {
  return /[\u3400-\u9fff]/.test(String(value || ''))
}

function localizedRequestError(data, statusCode, path) {
  const detail = String(detailOf(data, '') || '').trim()
  const normalized = detail.toLowerCase()

  // Keep useful messages returned by the application, but never surface raw
  // English framework or network errors to mini-program users.
  if (hasChineseText(detail)) return detail

  if (statusCode === 404 || normalized.includes('not found')) {
    if (String(path || '').startsWith('/management/attendance-inactivity-policy')) {
      return '服务器暂未部署连续未出勤自动停用设置功能，请联系系统管理员更新后端服务'
    }
    return '请求的功能暂不可用，请联系系统管理员检查后端服务'
  }
  if (statusCode === 400) return '提交的信息不正确，请检查后重试'
  if (statusCode === 401) return '登录已失效，请重新登录'
  if (statusCode === 403) return '没有权限执行此操作'
  if (statusCode === 409) return '数据已存在或当前状态不允许此操作'
  if (statusCode === 422) return '填写信息不符合要求，请检查后重试'
  if (statusCode === 429) return '操作过于频繁，请稍后重试'
  if (statusCode >= 500) return '服务器异常，请稍后重试或联系系统管理员'
  return '请求失败，请稍后重试'
}

function localizedNetworkError() {
  return '网络请求失败，请检查网络或后端地址'
}

export function agentbackRequest(path, options = {}) {
  const base = apiBase()
  if (!base) return Promise.reject(new Error('后端地址未配置'))
  return new Promise((resolve, reject) => {
    uni.request({
      url: base + path,
      method: options.method || 'GET',
      timeout: options.timeout || 20000,
      header: {
        'Content-Type': 'application/json',
        ...(uni.getStorageSync('zjx_token') ? { Authorization: 'Bearer ' + uni.getStorageSync('zjx_token') } : {}),
        ...(options.header || {})
      },
      data: options.data,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          return resolve(options.includeResponse ? res : res.data)
        }
        if (res.statusCode === 401 && path !== '/auth/login' && path !== '/auth/refresh') {
          if (!options.sessionRefreshAttempted && uni.getStorageSync('zjx_token')) {
            refreshAuthSession().then(() => {
              agentbackRequest(path, { ...options, sessionRefreshAttempted: true })
                .then(resolve)
                .catch(reject)
            }).catch((refreshError) => {
              if (refreshError && refreshError.statusCode === 401) {
                handleInvalidSession(refreshError.sessionReason || refreshError.message)
              }
              reject(refreshError)
            })
            return
          }
          handleInvalidSession(detailOf(res.data, ''))
        }
        reject(new Error(localizedRequestError(res.data, res.statusCode, path)))
      },
      fail: (error) => {
        console.error('[agentback] request transport failed', {
          url: base + path,
          method: options.method || 'GET',
          errMsg: error && (error.errMsg || error.message) || ''
        })
        reject(new Error(localizedNetworkError()))
      }
    })
  })
}

export function authLogin(account, password) {
  return agentbackRequest('/auth/login', {
    method: 'POST',
    timeout: 30000,
    data: { account, password, client: 'wechat_mini_program' }
  }).then((result) => {
    storeAuthResult(result)
    return result
  })
}

export function refreshBackendSession() {
  return refreshAuthSession()
}

export function clearBackendAgentConversations() {
  return agentbackRequest('/agent/conversations', {
    method: 'DELETE',
    timeout: 30000
  })
}

export function authSendSmsCode(phone) {
  return agentbackRequest('/auth/sms/send', {
    method: 'POST',
    timeout: 30000,
    data: { phone, purpose: 'registration' }
  })
}

export function authRegister(data = {}) {
  return agentbackRequest('/auth/register', {
    method: 'POST',
    timeout: 30000,
    data: {
      account: data.account,
      name: data.name || data.account,
      password: data.password,
      phone: data.phone,
      role: data.role || 'employee',
      department_name: data.departmentName || '组装车间',
      line_code: data.lineCode || null,
      verification_code: data.verificationCode || null,
      client: data.client || 'web'
    }
  })
}

function identityHeaders(personId) {
  const user = getCurrentUser()
  if (!user) return {}
  const headers = { 'X-Assembly-Role': backendRole(user.role) }
  if (personId != null) headers['X-Assembly-User-Id'] = String(personId)
  return headers
}

export function getBackendBootstrap() {
  return Promise.all([
    getBackendLines(),
    getBackendWorkstations(),
    getBackendShifts(),
    getBackendProducts()
  ]).then(([lines, workstations, shifts, products]) => ({
    lines: lines || [],
    workstations: workstations || [],
    shifts: shifts || [],
    products: products || []
  }))
}

export function registerEmployeeApplication(data = {}) {
  return authRegister({
    account: data.account || data.name,
    name: data.name,
    password: data.password,
    phone: data.phone,
    role: data.role || 'employee',
    lineCode: data.lineCode || data.line
  })
}

export async function registerBackendManagedPerson(data = {}) {
  const personId = await ensureBackendPerson()
  return agentbackRequest('/people', {
    method: 'POST',
    header: identityHeaders(personId),
    data: {
      name: data.name,
      phone: data.phone,
      role: data.role || 'manager',
      line_id: data.lineId,
      default_coefficient: 1,
      pay_eligible: true
    }
  })
}

export function createBackendTestPerson(data = {}) {
  return managementRequest('/people/test-entry', { method: 'POST', data })
}

const AGENT_TASK_TERMINAL_STATUSES = new Set([
  'waiting_input',
  'waiting_confirmation',
  'paused',
  'completed',
  'failed',
  'cancelled'
])
const AGENT_TASK_TIMEOUT = 180000

function agentTaskPath(taskId) {
  return '/agent/tasks/' + encodeURIComponent(String(taskId || ''))
}

function notifyAgentTaskUpdate(callback, snapshot) {
  if (typeof callback !== 'function' || !snapshot) return
  try {
    callback(snapshot)
  } catch (error) {
    console.warn('[agent-task] update callback failed', error)
  }
}

export function startBackendAgentTask(message, options = {}) {
  return agentbackRequest('/agent/tasks', {
    method: 'POST',
    timeout: 30000,
    data: {
      message,
      conversation_id: options.conversationId || null,
      resume_task_id: options.resumeTaskId || null,
      preferred_tool: options.preferredTool || null,
      thinking_enabled: options.thinking == null ? null : !!options.thinking,
      allow_db_write: !!options.allowDbWrite,
      confirmed_action: options.confirmedAction || null,
      location: options.location || null
    }
  })
}

export function getBackendAgentTask(taskId) {
  return agentbackRequest(agentTaskPath(taskId), {
    method: 'GET',
    timeout: 20000
  })
}

export function listBackendAgentConversations(limit = 80, offset = 0) {
  return agentbackRequest(
    '/agent/conversations?limit=' + encodeURIComponent(String(limit))
      + '&offset=' + encodeURIComponent(String(offset)),
    {
      method: 'GET',
      timeout: 30000
    }
  )
}

export function getBackendAgentConversation(conversationId) {
  return agentbackRequest('/agent/conversations/' + encodeURIComponent(String(conversationId || '')), {
    method: 'GET',
    timeout: 30000
  })
}

export function deleteBackendAgentConversation(conversationId) {
  return agentbackRequest('/agent/conversations/' + encodeURIComponent(String(conversationId || '')), {
    method: 'DELETE',
    timeout: 30000
  })
}

function parseSocketPayload(message) {
  if (typeof message === 'string') {
    try {
      return JSON.parse(message)
    } catch (error) {
      return null
    }
  }
  if (!message || typeof message !== 'object') return null

  const data = message.data
  if (data && typeof data === 'object') return data
  if (typeof data !== 'string' || !data.trim()) return null
  try {
    return JSON.parse(data)
  } catch (error) {
    return null
  }
}

function openBackendSocket(socketUrl, handlers = {}) {
  if (!socketUrl || typeof uni.connectSocket !== 'function') return () => {}

  let closed = false
  let socket = null
  const reportError = (error) => {
    if (closed || typeof handlers.onError !== 'function') return
    try {
      handlers.onError(error)
    } catch (callbackError) {
      console.warn('[backend-socket] error callback failed', callbackError)
    }
  }

  try {
    socket = uni.connectSocket({
      url: socketUrl,
      header: uni.getStorageSync('zjx_token')
        ? { Authorization: 'Bearer ' + uni.getStorageSync('zjx_token') }
        : {}
    })
  } catch (error) {
    reportError(error)
    return () => { closed = true }
  }

  // Some released WeChat runtimes return a SocketTask without event methods.
  // Realtime updates are optional because the task polling path is authoritative.
  let onMessage = null
  try {
    onMessage = socket && socket.onMessage
  } catch (error) {
    reportError(error)
  }
  if (typeof onMessage !== 'function') {
    console.warn('[backend-socket] realtime channel unavailable; using task polling')
    return () => { closed = true }
  }

  try {
    onMessage.call(socket, (event) => {
      if (typeof handlers.onMessage !== 'function') return
      try {
        handlers.onMessage(event)
      } catch (error) {
        reportError(error)
      }
    })
    if (typeof socket.onError === 'function') socket.onError(reportError)
  } catch (error) {
    reportError(error)
  }

  return () => {
    closed = true
    if (!socket || typeof socket.close !== 'function') return
    try { socket.close({ code: 1000 }) } catch (error) {}
  }
}

export function connectBackendAgentTask(taskId, handlers = {}) {
  const base = apiBase()
  if (!base || !taskId || typeof uni.connectSocket !== 'function') return () => {}
  const socketUrl = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:')
    + agentTaskPath(taskId) + '/events'
  return openBackendSocket(socketUrl, {
    onMessage: (message) => {
      const payload = parseSocketPayload(message)
      if (!payload) return
      if (payload.event === 'task_snapshot') {
        notifyAgentTaskUpdate(handlers.onSnapshot, payload.data)
      } else if (payload.event === 'task_trace') {
        notifyAgentTaskUpdate(handlers.onEvent, payload.data)
      } else if (payload.event === 'error' && typeof handlers.onError === 'function') {
        handlers.onError(new Error(String(payload.message || 'agent task websocket error')))
      }
    },
    onError: handlers.onError
  })
}

export function waitForBackendAgentTask(initialTask, options = {}) {
  const taskId = initialTask && (initialTask.public_id || initialTask.task_id)
  if (!taskId) return Promise.resolve(initialTask)

  const onTaskUpdate = options.onTaskUpdate
  const maxWaitMs = Number(options.maxWaitMs) > 0 ? Number(options.maxWaitMs) : AGENT_TASK_TIMEOUT

  return new Promise((resolve, reject) => {
    let settled = false
    let pollTimer = null
    let deadlineTimer = null
    let closeSocket = () => {}

    const cleanup = () => {
      if (pollTimer) clearTimeout(pollTimer)
      if (deadlineTimer) clearTimeout(deadlineTimer)
      pollTimer = null
      deadlineTimer = null
      closeSocket()
      closeSocket = () => {}
    }

    const finish = (snapshot, error = null) => {
      if (settled) return
      settled = true
      cleanup()
      if (error) reject(error)
      else resolve(snapshot)
    }

    const processSnapshot = (snapshot) => {
      if (!snapshot || settled) return
      notifyAgentTaskUpdate(onTaskUpdate, snapshot)
      if (AGENT_TASK_TERMINAL_STATUSES.has(String(snapshot.status || ''))) {
        finish(snapshot)
      }
    }

    const poll = async () => {
      if (settled) return
      try {
        processSnapshot(await getBackendAgentTask(taskId))
      } catch (error) {
        if (typeof options.onPollError === 'function') {
          try { options.onPollError(error) } catch (callbackError) {}
        }
      }
      if (!settled) pollTimer = setTimeout(poll, 900)
    }

    processSnapshot(initialTask)
    if (settled) return

    // The HTTP task snapshot is authoritative. Some released WeChat
    // runtimes expose an incompatible SocketTask API, so realtime updates
    // stay opt-in and cannot block Agent completion.
    if (options.useRealtime === true) {
      closeSocket = connectBackendAgentTask(taskId, {
        onSnapshot: processSnapshot,
        onEvent: options.onTaskEvent,
        onError: options.onSocketError
      })
    }
    deadlineTimer = setTimeout(() => {
      finish(
        null,
        new Error('\u4efb\u52a1\u6267\u884c\u8d85\u65f6\uff0c\u8bf7\u7a0d\u540e\u5728\u5bf9\u8bdd\u8bb0\u5f55\u4e2d\u91cd\u8bd5')
      )
    }, maxWaitMs)
    poll()
  })
}

function agentTaskResponse(started, task) {
  const snapshot = task || started.task || {}
  const toolCalls = Array.isArray(snapshot.tool_calls) ? snapshot.tool_calls : []
  const payrollReport = toolCalls.find((call) => (
    call && ['payroll', 'payroll_report'].includes(call.name)
  ))?.result || null
  const personalWageReport = toolCalls.find((call) => (
    call && call.name === 'my_work_summary'
  ))?.result || null
  const auditReport = toolCalls.find((call) => call && call.name === 'audit_log_report')?.result || null
  return {
    conversation_id: started.conversation_id || null,
    message: snapshot.final_message
      || snapshot.error_message
      || snapshot.paused_reason
      || started.message
      || '',
    used_placeholder_api_key: !!started.used_placeholder_api_key,
    thinking_enabled: !!started.thinking_enabled,
    thinking_fallback: !!started.thinking_fallback,
    tool_calls: toolCalls,
    reasoning_steps: [],
    retrieved_context: Array.isArray(snapshot.retrieved_context) ? snapshot.retrieved_context : [],
    pending_confirmation: snapshot.pending_confirmation || started.pending_confirmation || null,
    payroll_report: payrollReport,
    personal_wage_report: personalWageReport,
    audit_report: auditReport,
    task_id: snapshot.public_id
      || snapshot.task_id
      || started.task?.public_id
      || started.task?.task_id
      || null,
    task_status: snapshot.status || null,
    ui_action: snapshot.ui_action || started.ui_action || null,
    task_events: Array.isArray(snapshot.events) ? snapshot.events : []
  }
}

export function sendBackendAgentMessage(message, options = {}) {
  // The mini-program and Web client share the same task-oriented Agent flow.
  return startBackendAgentTask(message, options).then((started) => {
    const initialTask = started && started.task
    notifyAgentTaskUpdate(options.onTaskUpdate, initialTask)
    return waitForBackendAgentTask(initialTask, {
      maxWaitMs: options.maxWaitMs,
      onTaskUpdate: options.onTaskUpdate,
      onTaskEvent: options.onTaskEvent,
      onPollError: options.onPollError,
      onSocketError: options.onSocketError,
      useRealtime: options.useRealtime !== false
    }).then((task) => agentTaskResponse(started, task))
  })
}

function backendRole(role) {
  if (role === 'admin' || role === 'system_admin') return 'system_admin'
  if (role === 'planner') return 'planner'
  return role === 'manager' ? 'manager' : 'employee'
}

function lineIndex(line) {
  return { A: 0, B: 1, C: 2 }[line] == null ? 0 : { A: 0, B: 1, C: 2 }[line]
}

function findLine(lines, localLine) {
  const target = String(localLine || '').toUpperCase()
  const direct = lines.find((item) => String(item.code || '').toUpperCase() === target)
  if (direct) return direct
  const numeric = lineIndex(target) + 1
  return lines.find((item) => String(item.code || '').toUpperCase() === 'L' + numeric)
    || lines[lineIndex(target)]
    || null
}

function currentShift(shifts) {
  const now = new Date()
  const minute = now.getHours() * 60 + now.getMinutes()
  const inShift = shifts.find((item) => {
    const start = String(item.starts_at || '00:00').split(':')
    const end = String(item.ends_at || '23:59').split(':')
    const startMinute = Number(start[0]) * 60 + Number(start[1])
    const endMinute = Number(end[0]) * 60 + Number(end[1])
    return endMinute >= startMinute
      ? minute >= startMinute && minute < endMinute
      : minute >= startMinute || minute < endMinute
  })
  return inShift || shifts[0] || null
}

export async function ensureBackendPerson(existingPeople = null) {
  const user = getCurrentUser()
  if (!user) throw new Error('请先登录')
  const map = readPersonMap()

  const people = existingPeople || await agentbackRequest('/people')
  const knownPersonId = user.backendPersonId || map[user.id]
  const cached = (people || []).find((item) => Number(item.id) === Number(knownPersonId))
  if (cached) return cached.id

  // A database deletion can leave an old device mapping behind. Remove it
  // before finding or creating the current user's backend record.
  if (map[user.id]) {
    delete map[user.id]
    savePersonMap(map)
  }
  const identityValues = new Set(
    [user.account, user.name]
      .map((value) => String(value || '').trim())
      .filter(Boolean)
  )
  const found = (people || []).find((item) => (
    identityValues.has(String(item.account || '').trim())
  )) || (people || []).find((item) => (
    identityValues.has(String(item.name || '').trim())
  )) || (people || []).find((item) => (
    user.phone
      && String(item.phone || '').trim() === String(user.phone).trim()
  )) || (user.role === 'admin'
    ? (people || []).find((item) => item.role === 'system_admin')
    : null)
  if (found) {
    map[user.id] = found.id
    savePersonMap(map)
    return found.id
  }

  throw new Error('账号尚未同步到后端，请通过人员注册提交申请并等待审核')
}

export async function getCurrentBackendAttendance() {
  return agentbackRequest('/people/self/attendance/current')
}

export async function updateMyBackendProfile(data = {}) {
  const personId = await ensureBackendPerson()
  return agentbackRequest('/people/self/profile', {
    method: 'PATCH',
    header: identityHeaders(personId),
    data
  })
}

export async function checkInToBackend(location, lineCode = '') {
  const people = await agentbackRequest('/people')
  const personId = await ensureBackendPerson(people)
  const person = (people || []).find((item) => Number(item.id) === Number(personId)) || {}
  if (person.status === 'disabled') throw new Error('账号已停用，无法签到')
  if (person.status === 'cancelled') throw new Error('账号已注销，无法签到')
  if (person.status === 'pending_review') throw new Error('账号审核中，无法签到')
  const isEmployee = person.role === 'employee'
  const canBindLine = ['employee', 'manager', 'planner', 'system_admin'].includes(String(person.role || ''))
  let selectedLine = null
  if (canBindLine && String(lineCode || '').trim()) {
    const lines = await getBackendLines()
    const target = String(lineCode).trim().toUpperCase().replace(/^LINE[-_ ]?/, '')
    selectedLine = (lines || []).find((item) => {
      const code = String(item.code || '').trim().toUpperCase().replace(/^LINE[-_ ]?/, '')
      const name = String(item.name || '').trim().toUpperCase()
      return code === target || name === target + '产线' || name.includes(target + '产线')
    }) || findLine(lines || [], target)
    if (!selectedLine || selectedLine.id == null) throw new Error('所选产线不存在或已停用')
    if (String(selectedLine.status || 'active').toLowerCase() !== 'active') {
      throw new Error('所选产线已停用，无法签到')
    }
  }
  const assignedLineId = selectedLine ? selectedLine.id : (person.line_id || null)
  return agentbackRequest('/people/self/attendance/check-in', {
    method: 'POST',
    header: identityHeaders(personId),
    data: {
      person_id: personId,
      line_id: canBindLine ? assignedLineId : null,
      // Selecting only A/B deliberately clears the previous station binding;
      // the backend keeps the selected line on the employee profile.
      workstation_id: canBindLine && !selectedLine ? (person.default_workstation_id || null) : null,
      // The backend resolves the actual active shift at the sign-in time;
      // this is only a fallback when no shift time range matches.
      shift_id: person.default_shift_id || null,
      location: location || null
    }
  })
}

export async function checkOutFromBackend(location, attendanceId = null) {
  let attendance = attendanceId ? { id: attendanceId } : null
  if (!attendance) {
    const current = await getCurrentBackendAttendance()
    attendance = current.attendance || current.today_attendance
  }
  if (!attendance || attendance.check_out_at) throw new Error('当前没有可签退的签到记录')
  return agentbackRequest('/people/self/attendance/check-out', {
    method: 'POST',
    data: { attendance_id: attendance.id, location: location || null }
  })
}

export async function switchBackendAttendanceLine(lineCode, location) {
  const [personId, lines] = await Promise.all([ensureBackendPerson(), getBackendLines()])
  const target = String(lineCode || '').trim().toUpperCase().replace(/^LINE[-_ ]?/, '')
  const line = (lines || []).find((item) => {
    const code = String(item.code || '').trim().toUpperCase().replace(/^LINE[-_ ]?/, '')
    const name = String(item.name || '').trim().toUpperCase()
    return code === target || name === target + '产线' || name.includes(target + '产线')
  }) || findLine(lines || [], target)
  if (!line || line.id == null) throw new Error('所选产线不存在或已停用')
  if (String(line.status || 'active').toLowerCase() !== 'active') {
    throw new Error('所选产线已停用，无法切换')
  }
  return agentbackRequest('/people/self/attendance/switch-line', {
    method: 'POST',
    header: identityHeaders(personId),
    data: {
      line_id: Number(line.id),
      location: location || null
    }
  })
}

export async function getTransferWorkstations() {
  const bootstrap = await getBackendBootstrap()
  const lines = bootstrap.lines || []
  return (bootstrap.workstations || []).map((station) => {
    const line = lines.find((item) => Number(item.id) === Number(station.line_id))
    return {
      ...station,
      line_code: line ? line.code : '',
      line_name: line ? line.name : ''
    }
  })
}

export async function transferToWorkstation(workstation, location) {
  const [personId, current] = await Promise.all([ensureBackendPerson(), getCurrentBackendAttendance()])
  return agentbackRequest('/management/work-segments', {
    method: 'POST',
    header: identityHeaders(personId),
    data: {
      person_id: personId,
      line_id: workstation.line_id,
      shift_id: current.attendance ? current.attendance.shift_id : null,
      workstation_id: workstation.id,
      location: location || null
    }
  })
}

export function calculateDailyPayroll(data = {}) {
  return ensureBackendPerson().then((personId) => agentbackRequest('/payroll/daily', {
    method: 'POST',
    header: identityHeaders(personId),
    data
  }))
}

export function getBackendPayrollReport(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.shiftId != null) query.push('shift_id=' + encodeURIComponent(params.shiftId))
  if (params.scope) query.push('scope=' + encodeURIComponent(params.scope))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  return managementRequest('/reports/payroll' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendWorkerWageReport(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.personId != null) query.push('person_id=' + encodeURIComponent(params.personId))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  if (params.includeNotCheckedIn === true) query.push('include_not_checked_in=true')
  return managementRequest('/reports/worker-wages' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendAttendanceReport(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  if (params.attendanceStatus) query.push('attendance_status=' + encodeURIComponent(params.attendanceStatus))
  if (params.personId != null) query.push('person_id=' + encodeURIComponent(params.personId))
  if (params.personName) query.push('person_name=' + encodeURIComponent(params.personName))
  if (params.personAccount) query.push('person_account=' + encodeURIComponent(params.personAccount))
  return managementRequest('/reports/attendance' + (query.length ? '?' + query.join('&') : ''))
}

// 班次盈亏是只读报表。日期均按中国自然日传给后端。
export function getBackendShiftProfitLoss(params = {}) {
  const query = []
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  return managementRequest('/reports/shift-profit-loss' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendPeople(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.personName) query.push('person_name=' + encodeURIComponent(params.personName))
  if (params.status) query.push('status=' + encodeURIComponent(params.status))
  return managementRequest('/people' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendAttendanceNotices() {
  return ensureBackendPerson().then((personId) => agentbackRequest('/people/self/attendance/notices', {
    header: identityHeaders(personId)
  }))
}

export function getBackendPeopleCoefficients(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.personName) query.push('person_name=' + encodeURIComponent(params.personName))
  if (params.personAccount) query.push('person_account=' + encodeURIComponent(params.personAccount))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  return managementRequest('/people/coefficients' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendProductionReport(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.scope) query.push('scope=' + encodeURIComponent(params.scope))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  return managementRequest('/reports/production' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendProductionPlanReport(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.shiftId != null) query.push('shift_id=' + encodeURIComponent(params.shiftId))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  return managementRequest('/reports/production-plans' + (query.length ? '?' + query.join('&') : ''))
}

function reportQuery(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.shiftId != null) query.push('shift_id=' + encodeURIComponent(params.shiftId))
  if (params.scope) query.push('scope=' + encodeURIComponent(params.scope))
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  return query.length ? '?' + query.join('&') : ''
}

export async function downloadBackendReport(type, params = {}) {
  if (!['production', 'payroll'].includes(type)) throw new Error('不支持的报表类型')
  const personId = await ensureBackendPerson()
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url: apiBase() + '/reports/' + type + '/export' + reportQuery(params),
      header: {
        ...identityHeaders(personId),
        ...(uni.getStorageSync('zjx_token') ? { Authorization: 'Bearer ' + uni.getStorageSync('zjx_token') } : {})
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) return resolve(res.tempFilePath)
        reject(new Error(localizedRequestError(null, res.statusCode, '/reports/' + type + '/export')))
      },
      fail: () => reject(new Error(localizedNetworkError()))
    })
  })
}

export async function downloadBackendTableExcel(table = {}, preferredFileName = '') {
  const personId = await ensureBackendPerson()
  return new Promise((resolve, reject) => {
    uni.request({
      url: apiBase() + '/reports/table/export',
      method: 'POST',
      timeout: 30000,
      responseType: 'arraybuffer',
      header: {
        'Content-Type': 'application/json',
        ...identityHeaders(personId),
        ...(uni.getStorageSync('zjx_token') ? { Authorization: 'Bearer ' + uni.getStorageSync('zjx_token') } : {})
      },
      data: {
        title: table.title || '报表',
        headers: Array.isArray(table.headers) ? table.headers : [],
        rows: Array.isArray(table.rows) ? table.rows : []
      },
      success: (res) => {
        if (res.statusCode < 200 || res.statusCode >= 300 || !res.data) {
          reject(new Error(localizedRequestError(res.data, res.statusCode, '/reports/table/export')))
          return
        }
        const fileName = preferredFileName || 'assembly-report-' + Date.now() + '.xlsx'
        const userDataPath = typeof wx !== 'undefined' && wx.env ? wx.env.USER_DATA_PATH : ''
        if (!userDataPath || !uni.getFileSystemManager) {
          reject(new Error('当前环境不支持保存Excel文件'))
          return
        }
        uni.getFileSystemManager().writeFile({
          filePath: userDataPath + '/' + fileName,
          data: res.data,
          success: () => resolve(userDataPath + '/' + fileName),
          fail: () => reject(new Error('Excel文件保存失败，请稍后重试'))
        })
      },
      fail: () => reject(new Error(localizedNetworkError()))
    })
  })
}

export function getBackendUiConfig() {
  return agentbackRequest('/ui-config')
}

export function updateBackendQuickPrompts(prompts) {
  return managementRequest('/ui-config/quick-prompts', {
    method: 'PUT',
    data: { action: 'replace', prompts }
  })
}

export function updateBackendChatTabs(tabs) {
  return managementRequest('/ui-config/chat-tabs', {
    method: 'PUT',
    data: { tabs }
  })
}

export function connectBackendUiConfig(onUpdate) {
  const base = apiBase()
  if (!base || typeof uni.connectSocket !== 'function') return () => {}
  const socketUrl = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:') + '/ui-config/ws'
  return openBackendSocket(socketUrl, {
    onMessage: (message) => {
      const payload = parseSocketPayload(message)
      const config = payload && payload.data
      if (config && typeof config === 'object' && typeof onUpdate === 'function') onUpdate(config)
    },
    onError: (error) => {
      console.warn('[ui-config] realtime connection failed', error)
    }
  })
}

export function connectBackendProductionPlans(onChange) {
  const base = apiBase()
  if (!base || typeof uni.connectSocket !== 'function') return () => {}
  const socketUrl = base.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:') + '/production-plans/ws'
  return openBackendSocket(socketUrl, {
    onMessage: (message) => {
      const payload = parseSocketPayload(message)
      if (payload?.event === 'production_plans_changed' && typeof onChange === 'function') {
        onChange(payload.data || {})
      }
    },
    onError: (error) => {
      console.warn('[production-plans] realtime connection failed', error)
    }
  })
}

export function getManagementOverview() {
  return ensureBackendPerson().then((personId) => agentbackRequest('/management/overview?refresh=' + Date.now(), {
    header: {
      ...identityHeaders(personId),
      'Cache-Control': 'no-cache'
    }
  }))
}

export function getBackendAuditLogs(params = {}) {
  const query = []
  if (params.tableName) query.push('table_name=' + encodeURIComponent(params.tableName))
  if (params.recordId) query.push('record_id=' + encodeURIComponent(params.recordId))
  if (params.actorName) query.push('actor_name=' + encodeURIComponent(params.actorName))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  if (params.limit) query.push('limit=' + encodeURIComponent(params.limit))
  return managementRequest('/audit-logs' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendAttendanceRule() {
  return managementRequest('/management/attendance-rule')
}

export function updateBackendAttendanceRule(data = {}) {
  return managementRequest('/management/attendance-rule', { method: 'PATCH', data })
}

export function getBackendAttendanceInactivityPolicy() {
  return managementRequest('/management/attendance-inactivity-policy')
}

export function updateBackendAttendanceInactivityPolicy(inactiveAfterDays, dailyWorkHours) {
  const data = { inactive_after_days: Number(inactiveAfterDays) }
  if (dailyWorkHours !== undefined && dailyWorkHours !== null && dailyWorkHours !== '') {
    data.daily_work_hours = Number(dailyWorkHours)
  }
  return managementRequest('/management/attendance-inactivity-policy', {
    method: 'PATCH',
    data
  })
}

export function getBackendPayrollRule() {
  return managementRequest('/management/payroll-rule')
}

export function updateBackendPayrollRule(data = {}) {
  return managementRequest('/management/payroll-rule', { method: 'PATCH', data })
}

function managementRequest(path, options = {}) {
  return ensureBackendPerson().then((personId) => agentbackRequest(path, {
    ...options,
    header: {
      ...identityHeaders(personId),
      ...(options.header || {})
    }
  }))
}

export function getBackendLines() {
  return managementRequest('/lines')
}

export function getBackendProductionAdjustmentOptions(lineId, workDate = '') {
  const dateQuery = workDate ? '&work_date=' + encodeURIComponent(workDate) : ''
  return managementRequest('/adjustments/options?line_id=' + encodeURIComponent(lineId) + dateQuery)
}

export function submitBackendProductionAdjustments(data = {}) {
  return managementRequest('/adjustments', {
    method: 'POST',
    data: {
      line_id: Number(data.lineId),
      shift_id: data.shiftId == null ? null : Number(data.shiftId),
      work_date: data.workDate || null,
      adjustment_id: data.adjustmentId || null,
      adjustments: Array.isArray(data.adjustments) ? data.adjustments.map((item) => ({
        product_code: item.productCode,
        is_unassigned: !!item.isUnassigned,
        quantity: Number(item.quantity),
        direction: item.direction,
        note: item.note || null
      })) : []
    }
  })
}

export function assignBackendUnassignedProductCode(data = {}) {
  return managementRequest('/adjustments/unassigned-product', {
    method: 'POST',
    data: {
      line_id: Number(data.lineId),
      shift_id: data.shiftId == null ? null : Number(data.shiftId),
      work_date: data.workDate || null,
      product_code: data.productCode || ''
    }
  })
}

export function cancelBackendProductionAdjustment(eventId) {
  return managementRequest('/adjustments/' + encodeURIComponent(eventId) + '/cancel', {
    method: 'POST'
  })
}

export function createBackendLine(data = {}) {
  return managementRequest('/lines', { method: 'POST', data })
}

export function updateBackendLine(lineId, data = {}) {
  return managementRequest('/lines/' + lineId, { method: 'PATCH', data })
}

export function deleteBackendLine(lineId) {
  return managementRequest('/lines/' + lineId, { method: 'DELETE' })
}

export function getBackendWorkstations(lineId) {
  const query = lineId == null ? '' : '?line_id=' + encodeURIComponent(lineId)
  return managementRequest('/workstations' + query)
}

export function createBackendWorkstation(data = {}) {
  return managementRequest('/workstations', { method: 'POST', data })
}

export function updateBackendWorkstation(workstationId, data = {}) {
  return managementRequest('/workstations/' + workstationId, { method: 'PATCH', data })
}

export function deleteBackendWorkstation(workstationId) {
  return managementRequest('/workstations/' + workstationId, { method: 'DELETE' })
}

export function getBackendProducts() {
  return managementRequest('/products')
}

export function createBackendProduct(data = {}) {
  return managementRequest('/products', { method: 'POST', data })
}

export function deleteBackendProduct(productId) {
  return managementRequest('/products/' + productId, { method: 'DELETE' })
}

export function updateBackendProduct(productId, data = {}) {
  return managementRequest('/products/' + productId, { method: 'PATCH', data })
}

export async function downloadBackendProductBarcodes() {
  const personId = await ensureBackendPerson()
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url: apiBase() + '/products/export',
      header: {
        ...identityHeaders(personId),
        ...(uni.getStorageSync('zjx_token') ? { Authorization: 'Bearer ' + uni.getStorageSync('zjx_token') } : {})
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) return resolve(res.tempFilePath)
        reject(new Error(localizedRequestError(null, res.statusCode, '/products/export')))
      },
      fail: () => reject(new Error(localizedNetworkError()))
    })
  })
}

export function getBackendShifts() {
  return managementRequest('/shifts')
}

export function createBackendShift(data = {}) {
  return managementRequest('/shifts', { method: 'POST', data })
}

export function updateBackendShift(shiftId, data = {}) {
  return managementRequest('/shifts/' + shiftId, { method: 'PATCH', data })
}

export function deleteBackendShift(shiftId) {
  return managementRequest('/shifts/' + shiftId, { method: 'DELETE' })
}

export function closeBackendShift(shiftId) {
  return managementRequest('/management/shifts/' + shiftId + '/close', { method: 'POST' })
}

export function cancelBackendShiftSettlement(shiftId, workDate) {
  const query = workDate ? '?work_date=' + encodeURIComponent(workDate) : ''
  return managementRequest('/management/shifts/' + shiftId + '/cancel-settlement' + query, { method: 'POST' })
}

export function getBackendShiftSettlementReport(params = {}) {
  const query = []
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  if (params.settledHour != null && params.settledHour !== '') query.push('settled_hour=' + encodeURIComponent(params.settledHour))
  return managementRequest('/management/shift-settlements/report' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendRecentShiftSettlementNotifications(limit = 20) {
  return managementRequest('/management/shift-settlements/recent?limit=' + encodeURIComponent(limit))
}

export function getBackendShiftAutomation() {
  return managementRequest('/management/shift-automation')
}

export function updateBackendShiftAutomation(data = {}) {
  return managementRequest('/management/shift-automation', { method: 'PATCH', data })
}

// These are read-only U9 report endpoints. They intentionally stay behind the
// assembly backend so the mini-program never receives database credentials.
export function getBackendMaterialIssueReport(params = {}) {
  const query = []
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.docNo) query.push('doc_no=' + encodeURIComponent(params.docNo))
  if (params.moNo) query.push('mo_no=' + encodeURIComponent(params.moNo))
  if (params.itemCode) query.push('item_code=' + encodeURIComponent(params.itemCode))
  return managementRequest('/management/u9/material-issues' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendWarehouseReceiptReport(params = {}) {
  const query = []
  if (params.workDate) query.push('work_date=' + encodeURIComponent(params.workDate))
  if (params.allDates) query.push('all_dates=true')
  for (const moNo of [...new Set(params.moNos || [])]) {
    if (moNo) query.push('mo_nos=' + encodeURIComponent(moNo))
  }
  if (params.docNo) query.push('doc_no=' + encodeURIComponent(params.docNo))
  if (params.moNo) query.push('mo_no=' + encodeURIComponent(params.moNo))
  if (params.itemCode) query.push('item_code=' + encodeURIComponent(params.itemCode))
  return managementRequest('/management/u9/warehouse-receipts' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendPendingWarehouseReceipts(params = {}) {
  const query = params.workDate ? '?work_date=' + encodeURIComponent(params.workDate) : ''
  return managementRequest('/management/warehouse-receipts/pending' + query)
}

export function getBackendGeneratedWarehouseReceipts(params = {}) {
  const query = params.workDate ? '?work_date=' + encodeURIComponent(params.workDate) : ''
  return managementRequest('/management/warehouse-receipts' + query)
}

export function syncBackendScannedWarehouseReceipts(workDate) {
  const query = workDate ? '?work_date=' + encodeURIComponent(workDate) : ''
  return managementRequest('/management/warehouse-receipts/sync-scans' + query, {
    method: 'POST'
  })
}

export function generateBackendWarehouseReceipts(data = {}) {
  return managementRequest('/management/warehouse-receipts/generate', { method: 'POST', data })
}

export function updateBackendWarehouseReceipt(receiptId, data = {}) {
  return managementRequest('/management/warehouse-receipts/' + encodeURIComponent(receiptId), {
    method: 'PATCH',
    data
  })
}

export function createBackendU9WarehouseReceiptLaunch(receiptIds = []) {
  return managementRequest('/management/warehouse-receipts/u9-launch', {
    method: 'POST',
    data: receiptIds
  })
}

export function createBackendU9LoginTask(receiptIds = []) {
  return managementRequest('/management/warehouse-receipts/u9-login-tasks', {
    method: 'POST',
    data: receiptIds
  })
}

export function getBackendU9LoginTask(taskId) {
  return managementRequest(
    '/management/warehouse-receipts/u9-login-tasks/' + encodeURIComponent(taskId)
  )
}

export function createBackendU9UploadTask(receiptIds) {
  return managementRequest('/management/warehouse-receipts/u9-upload-tasks', {
    method: 'POST',
    data: { receipt_ids: receiptIds }
  })
}

export function getBackendU9UploadTask(taskId) {
  return managementRequest('/management/warehouse-receipts/u9-upload-tasks/' + encodeURIComponent(taskId))
}

export function createBackendU9CancelTask(receiptId) {
  return managementRequest(
    '/management/warehouse-receipts/' + encodeURIComponent(receiptId) + '/u9-cancel-tasks',
    { method: 'POST' }
  )
}

export function getBackendU9CancelTask(taskId) {
  return managementRequest('/management/warehouse-receipts/u9-cancel-tasks/' + encodeURIComponent(taskId))
}

export function getBackendPlans(status = '') {
  const query = status ? '?status=' + encodeURIComponent(status) : ''
  return managementRequest('/plans' + query)
}

export function getBackendSchedulePlans(view = 'active', lineCode = '') {
  const query = ['refresh_sources=false']
  if (view) query.push('view=' + encodeURIComponent(view))
  if (lineCode) query.push('line_code=' + encodeURIComponent(lineCode))
  query.push('_t=' + Date.now())
  // Keep reads on the same authenticated identity chain as the standalone
  // mini-program and all schedule writes.
  return managementRequest('/schedule/plans?' + query.join('&'), {
    header: { 'Cache-Control': 'no-cache' }
  })
    .then(extractBackendSchedulePlanRows)
}

export function syncBackendU9ScheduleSource() {
  return managementRequest('/schedule/sync-u9', { method: 'POST', timeout: 190000 })
}

export function getBackendScheduleOperationLogs(startDate = '', endDate = '') {
  const query = []
  if (startDate) query.push('start_date=' + encodeURIComponent(startDate))
  if (endDate) query.push('end_date=' + encodeURIComponent(endDate))
  return managementRequest('/schedule/operation-logs' + (query.length ? '?' + query.join('&') : ''))
}

export function getBackendExceptionReports(workDate, status = '') {
  const query = ['work_date=' + encodeURIComponent(workDate)]
  if (status) query.push('status=' + encodeURIComponent(status))
  return managementRequest('/exception-reports?' + query.join('&'))
}

export function getBackendExceptionReportDateState(workDate) {
  return managementRequest('/exception-reports/date-state?work_date=' + encodeURIComponent(workDate))
}

export function createBackendExceptionReport(data = {}) {
  return managementRequest('/exception-reports', { method: 'POST', data })
}

export function deleteBackendExceptionReport(entryId) {
  return managementRequest('/exception-reports/' + encodeURIComponent(entryId), { method: 'DELETE' })
}

export function getBackendSchedulePlansPage(view = 'releasable', page = 1, pageSize = 10, keyword = '', createdOrder = '', createdStart = '', createdEnd = '') {
  const query = [
    'view=' + encodeURIComponent(view || 'releasable'),
    'page=' + encodeURIComponent(String(Math.max(1, Number(page) || 1))),
    'page_size=' + encodeURIComponent(String(Math.max(1, Number(pageSize) || 10))),
    'refresh_sources=false',
    '_t=' + Date.now()
  ]
  const normalizedKeyword = String(keyword || '').trim()
  if (normalizedKeyword) query.push('keyword=' + encodeURIComponent(normalizedKeyword))
  if (createdOrder === 'asc' || createdOrder === 'desc') query.push('created_order=' + encodeURIComponent(createdOrder))
  if (createdStart) query.push('created_start=' + encodeURIComponent(createdStart))
  if (createdEnd) query.push('created_end=' + encodeURIComponent(createdEnd))
  return managementRequest('/schedule/plans?' + query.join('&'), {
    header: { 'Cache-Control': 'no-cache' },
    includeResponse: true
  }).then((response) => {
    const rows = extractBackendSchedulePlanRows(response && response.data)
    const headers = response && response.header && typeof response.header === 'object'
      ? response.header
      : {}
    const rawTotal = headers['X-Total-Count'] ?? headers['x-total-count']
    const total = Number(rawTotal)
    return {
      rows,
      total: Number.isFinite(total) && total >= 0 ? total : rows.length
    }
  })
}

function extractBackendSchedulePlanRows(response) {
  let value = response
  for (let depth = 0; depth < 4; depth += 1) {
    if (Array.isArray(value)) return value
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value)
        continue
      } catch (error) {
        break
      }
    }
    if (!value || typeof value !== 'object') break
    const rows = value.items || value.plans || value.rows || value.records || value.results
    if (Array.isArray(rows)) return rows
    value = value.data
  }
  throw new Error('排产计划接口返回格式异常')
}

export function issueBackendSchedulePlan(planId, data = {}) {
  return managementRequest('/schedule/plans/' + encodeURIComponent(planId) + '/issue', {
    method: 'POST',
    data: {
      quantity: Number(data.quantity),
      line_code: data.lineCode || 'A',
      planned_time: data.plannedTime || null
    }
  })
}

export function issueBackendSchedulePlansBatch(items = []) {
  return managementRequest('/schedule/plans/issue-batch', {
    method: 'POST',
    data: {
      items: (Array.isArray(items) ? items : []).map((item) => ({
        schedule_plan_id: Number(item.schedulePlanId),
        quantity: Number(item.quantity),
        line_code: item.lineCode || 'A',
        planned_time: item.plannedTime || null,
        ...(item.orderQuantity == null ? {} : { order_quantity: Number(item.orderQuantity) })
      }))
    }
  })
}

// Update a single schedule row before release. Multi-row releases use the
// batch API above so the backend can preserve one-click merge boundaries.
export function assignBackendSchedulePlan(planId, data = {}) {
  return managementRequest('/schedule/plans/' + encodeURIComponent(planId) + '/assign', {
    method: 'POST',
    data: {
      line_code: data.lineCode || 'A',
      planned_time: data.plannedTime || null,
      order_quantity: data.orderQuantity == null ? null : Number(data.orderQuantity)
    }
  })
}

export function confirmBackendSchedulePlan(planId) {
  return managementRequest('/schedule/plans/' + encodeURIComponent(planId) + '/confirm', {
    method: 'POST'
  })
}

export function cancelBackendSchedulePlan(planId) {
  return managementRequest('/schedule/plans/' + encodeURIComponent(planId) + '/cancel', {
    method: 'POST'
  })
}

export function stopBackendSchedulePlan(planId) {
  return managementRequest('/schedule/plans/' + encodeURIComponent(planId) + '/stop', {
    method: 'POST'
  })
}

export function updateBackendScheduleDispatchCompletionStatus(dispatchIds = [], completionStatus = 'uncompleted') {
  return managementRequest('/schedule/dispatches/completion-status', {
    method: 'POST',
    data: {
      dispatch_ids: (Array.isArray(dispatchIds) ? dispatchIds : []).map(Number),
      completion_status: completionStatus === 'completed' ? 'completed' : 'uncompleted'
    }
  })
}

export function createBackendPlan(data = {}) {
  return managementRequest('/plans', { method: 'POST', data })
}

export function createBackendPlanBatch(data = []) {
  return managementRequest('/plans/batch', { method: 'POST', data })
}

export function stopBackendPlan(planId) {
  return managementRequest('/plans/' + planId + '/stop', { method: 'POST' })
}

export function resumeBackendPlan(planId) {
  return managementRequest('/plans/' + planId + '/resume', { method: 'POST' })
}

export function deleteBackendPlan(planId) {
  return managementRequest('/plans/' + planId, { method: 'DELETE' })
}

export function createBackendRun(data = {}) {
  return managementRequest('/runs', { method: 'POST', data })
}

export function countBackendProduction(data = {}) {
  return managementRequest('/events/count', { method: 'POST', data })
}

export function stopBackendRun(runId) {
  return managementRequest('/runs/' + runId + '/stop', { method: 'POST' })
}

export function getBackendDefectCategories() {
  return managementRequest('/defect-categories')
}

export function getBackendDefects(params = {}) {
  const query = []
  if (params.lineId != null) query.push('line_id=' + encodeURIComponent(params.lineId))
  if (params.status) query.push('status=' + encodeURIComponent(params.status))
  if (params.kind) query.push('kind=' + encodeURIComponent(params.kind))
  if (params.recordedDate) query.push('recorded_date=' + encodeURIComponent(params.recordedDate))
  if (params.startDate) query.push('start_date=' + encodeURIComponent(params.startDate))
  if (params.endDate) query.push('end_date=' + encodeURIComponent(params.endDate))
  return managementRequest('/defects' + (query.length ? '?' + query.join('&') : ''))
}

export function submitBackendFeedback(content) {
  return managementRequest('/feedback', {
    method: 'POST',
    data: { content: String(content || '').trim() }
  })
}

export function listBackendFeedback() {
  return managementRequest('/feedback')
}

export function updateBackendFeedback(feedbackId, content) {
  return managementRequest('/feedback/' + encodeURIComponent(feedbackId), {
    method: 'PATCH',
    data: { content: String(content || '').trim() }
  })
}

export function createBackendDefect(data = {}) {
  return managementRequest('/defects', { method: 'POST', data })
}

export function writeOffBackendDefect(data = {}) {
  return managementRequest('/defects/write-off', { method: 'POST', data })
}

function uploadBackendFile(path, filePath) {
  return ensureBackendPerson().then((personId) => new Promise((resolve, reject) => {
    uni.uploadFile({
      url: apiBase() + path,
      filePath,
      name: 'file',
      header: identityHeaders(personId),
      success: (res) => {
        let data = null
        try { data = JSON.parse(res.data || '{}') } catch (e) { data = null }
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve(data)
        reject(new Error(localizedRequestError(data, res.statusCode, path)))
      },
      fail: () => reject(new Error(localizedNetworkError()))
    })
  }))
}

export function previewBackendProductImport(filePath) {
  return uploadBackendFile('/management/imports/products/preview', filePath)
}

export function confirmBackendProductImport(batchId) {
  return managementRequest('/management/imports/products/' + batchId + '/confirm', { method: 'POST' })
}

export async function updateBackendPerson(personId, data = {}) {
  const currentPersonId = await ensureBackendPerson()
  return agentbackRequest('/management/people/' + personId, {
    method: 'PATCH',
    header: identityHeaders(currentPersonId),
    data
  })
}

export async function deleteBackendPerson(personId) {
  const currentPersonId = await ensureBackendPerson()
  return agentbackRequest('/management/people/' + personId, {
    method: 'DELETE',
    header: identityHeaders(currentPersonId)
  })
}

export async function updateBackendPersonCoefficients(personId, data = {}) {
  const payload = {}
  if (data.defaultCoefficient !== undefined) payload.default_coefficient = data.defaultCoefficient
  if (data.todayCoefficient !== undefined) payload.today_coefficient = data.todayCoefficient
  if (data.payEligible !== undefined) payload.pay_eligible = data.payEligible
  return updateBackendPerson(personId, payload)
}

export async function updateBackendPersonTodayCoefficient(personIdOrName, value) {
  const directId = Number(personIdOrName)
  if (Number.isInteger(directId) && directId > 0) {
    return updateBackendPerson(directId, { today_coefficient: value })
  }
  const personName = String(personIdOrName || '').trim()
  const people = await getBackendPeople({ personName })
  const person = (people || []).find((item) => item && item.name === personName)
  if (!person) throw new Error('没有找到员工“' + personName + '”')
  return updateBackendPerson(person.id, { today_coefficient: value })
}
