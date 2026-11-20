import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

import { http, schedulingHttp } from '../request'

const ROLE_CONTEXT = {
  key: 'production_planner',
  label: '排产人员',
  title: '排产人员待办事项'
}

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function readableMessage(value, fallback = '') {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'string') return value.trim() || fallback
  if (Array.isArray(value)) {
    return value.map((item) => readableMessage(item)).filter(Boolean).join('; ') || fallback
  }
  if (typeof value === 'object') {
    const nested = readableMessage(value.detail)
      || readableMessage(value.message)
      || readableMessage(value.msg)
      || readableMessage(value.error)
      || readableMessage(value.reason)
    if (nested) return nested
    if (Array.isArray(value.loc)) {
      const location = value.loc.map((item) => readableMessage(item)).filter(Boolean).join('.')
      const message = readableMessage(value.msg || value.message)
      if (location || message) return [location, message].filter(Boolean).join('：')
    }
    try {
      return JSON.stringify(value)
    } catch (error) {
      return fallback
    }
  }
  return String(value)
}

function caigouErrorMessage(payload, fallback) {
  return readableMessage(payload?.detail)
    || readableMessage(payload?.message)
    || readableMessage(payload?.msg)
    || readableMessage(payload?.error)
    || readableMessage(payload, fallback)
    || fallback
}

function parseUploadPayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { message: data }
  }
}

function isMissingUploadFileField(payload) {
  const detail = Array.isArray(payload?.detail) ? payload.detail : []
  return detail.some((item) => {
    const location = Array.isArray(item?.loc) ? item.loc.map((value) => String(value)).join('.') : ''
    const message = String(item?.msg || item?.message || '').toLowerCase()
    return /(^|\.)file$/.test(location) && /field required|required|missing/.test(message)
  })
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header,
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const message = caigouErrorMessage(res.data, `CAI_GOU 请求失败 (${res.statusCode})`)
        const error = new Error(String(message))
        error.payload = res.data
        error.statusCode = res.statusCode
        reject(error)
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
}

function caigouUploadFile({ url, filePath, fileName = '', name = 'file', formData = {}, timeout = 120000 }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json'
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
  }

  function uploadOnce(currentFilePath) {
    return new Promise((resolve, reject) => {
      uni.uploadFile({
        url: caigouUrl(url),
        filePath: currentFilePath,
        fileName,
        name,
        formData,
        header,
        timeout,
        success: (res) => {
          const statusCode = Number(res.statusCode || 0)
          let payload = res.data
          if (typeof payload === 'string') {
            try {
              payload = JSON.parse(payload)
            } catch (error) {
              payload = { message: payload }
            }
          }
          if (statusCode >= 200 && statusCode < 300) {
            resolve(payload)
            return
          }
          const message = caigouErrorMessage(payload, `CAI_GOU 上传失败 (${statusCode})`)
          const error = new Error(String(message))
          error.fromServer = true
          error.retryUploadPath = isMissingUploadFileField(payload)
          error.payload = payload
          reject(error)
        },
        fail: (error) => {
          reject(new Error(error.errMsg || 'CAI_GOU 文件上传失败'))
        }
      })
    })
  }

  function uploadPathCandidates(value = '') {
    const text = String(value || '').trim()
    if (!text) return [text]
    if (/^file:\/\//i.test(text)) return [text, text.replace(/^file:\/\//i, '')]
    if (/^\//.test(text)) return [`file://${text}`, text]
    return [text]
  }

  return new Promise((resolve, reject) => {
    const candidates = uploadPathCandidates(filePath)
    let index = 0
    let lastError = null
    const tryNext = () => {
      uploadOnce(candidates[index])
        .then(resolve)
        .catch((error) => {
          lastError = error
          index += 1
          if ((!error?.fromServer || error?.retryUploadPath) && index < candidates.length) {
            tryNext()
            return
          }
          reject(lastError)
        })
    }
    tryNext()
  })
}

function caigouUploadFiles({ url, files = [], name = 'files', formData = {}, timeout = 120000 }) {
  const uploadItems = (Array.isArray(files) ? files : [])
    .map((file) => ({
      filePath: typeof file === 'string' ? file : firstText(file?.path, file?.tempFilePath, file?.url),
      fileName: firstText(file?.name, file?.fileName),
      file: file?.file || file?.rawFile || (typeof file?.arrayBuffer === 'function' ? file : null)
    }))
    .filter((file) => file.filePath || file.file)
  if (!uploadItems.length) return Promise.reject(new Error('请选择需要处理的核算清单'))

  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = { Accept: 'application/json' }
  if (hasText(token)) header['x-procurement-token'] = `Bearer ${token}`
  const uploadPath = (value) => String(value || '').replace(/^file:\/\//i, '')
  const plusUploader = typeof plus !== 'undefined' && plus.uploader && typeof plus.uploader.createUpload === 'function'

  if (plusUploader) {
    return new Promise((resolve, reject) => {
      let settled = false
      const finish = (callback, value) => {
        if (settled) return
        settled = true
        callback(value)
      }
      const fail = (message, extra = {}) => {
        const error = new Error(message || '文件上传失败')
        Object.assign(error, extra)
        finish(reject, error)
      }
      try {
        const task = plus.uploader.createUpload(
          caigouUrl(url),
          { method: 'POST', timeout: Math.max(1, Math.ceil(Number(timeout) / 1000)) },
          (upload, statusCode) => {
            const numericStatus = Number(statusCode || 0)
            const payload = parseUploadPayload(upload?.responseText)
            if (numericStatus >= 200 && numericStatus < 300) {
              finish(resolve, payload)
              return
            }
            fail(caigouErrorMessage(payload, `CAI_GOU 上传失败 (${numericStatus})`), { statusCode: numericStatus, payload })
          }
        )
        if (!task) {
          fail('无法创建文件上传任务')
          return
        }
        uploadItems.forEach((file) => {
          const path = uploadPath(file.filePath)
          if (!path || !task.addFile(path, { key: name || 'files', name: file.fileName || path.split('/').pop() })) {
            throw new Error(`无法读取所选文件：${file.fileName || '核算清单'}`)
          }
        })
        Object.keys(formData || {}).forEach((key) => task.addData(key, String(formData[key] ?? '')))
        Object.keys(header).forEach((key) => task.setRequestHeader(key, header[key]))
        task.start()
      } catch (error) {
        fail(error?.message || '文件上传失败', { cause: error })
      }
    })
  }

  const info = uni.getSystemInfoSync?.() || {}
  const runtime = String(info.uniPlatform || info.platform || '').toLowerCase()
  const isMiniProgram = runtime.startsWith('mp-') || (typeof wx !== 'undefined' && typeof document === 'undefined')
  if (!isMiniProgram && typeof uni.uploadFile === 'function') {
    return new Promise((resolve, reject) => {
      uni.uploadFile({
        url: caigouUrl(url),
        files: uploadItems.map((file) => ({ name, uri: file.filePath, file: file.file })),
        formData,
        header,
        timeout,
        success: (res) => {
          const statusCode = Number(res.statusCode || 0)
          const payload = parseUploadPayload(res.data)
          if (statusCode >= 200 && statusCode < 300) resolve(payload)
          else reject(new Error(caigouErrorMessage(payload, `CAI_GOU 上传失败 (${statusCode})`)))
        },
        fail: (error) => reject(new Error(error.errMsg || 'CAI_GOU 文件上传失败'))
      })
    })
  }

  return Promise.all(uploadItems.map(async (file) => ({
    fileName: file.fileName,
    response: await caigouUploadFile({ url, filePath: file.filePath, fileName: file.fileName, name, formData, timeout })
  }))).then((results) => ({ batchPreviews: results }))
}

function success(data, defaults = {}) {
  return {
    code: 200,
    message: 'success',
    ...defaults,
    data
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: error?.message || fallback,
    data: error?.payload,
    ...defaults
  }
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.data?.tasks)) return response.data.tasks
  if (Array.isArray(response?.data?.list)) return response.data.list
  if (Array.isArray(response?.data?.records)) return response.data.records
  if (Array.isArray(response?.data?.assignments)) return response.data.assignments
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.tasks)) return response.tasks
  if (Array.isArray(response?.list)) return response.list
  if (Array.isArray(response?.records)) return response.records
  if (Array.isArray(response?.assignments)) return response.assignments
  return []
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function cleanQuery(params = {}) {
  const next = {}
  Object.keys(params).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && value !== '') next[key] = value
  })
  return next
}

function schedulingKeyword(params = {}) {
  return params.keyword || params.search || params.q || ''
}

function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}

function normalizeSchedulingAssignmentRow(row = {}, index = 0) {
  const orderNo = firstText(row.orderNo, row.order_no, row.order, row.workOrderNo, row.work_order_no, row.workOrder, row.work_order)
  const equipmentName = firstText(row.equipmentName, row.equipment_name, row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)
  const plannedStartTime = firstText(row.plannedStartTime, row.planned_start_time, row.startTime, row.start_time)
  const plannedEndTime = firstText(row.plannedEndTime, row.planned_end_time, row.endTime, row.end_time)
  const statusText = firstText(row.statusLabel, row.status_label, row.status, row.state)
  const moldNo = firstText(row.moldNo, row.mold_no, row.mold, row.moldCode, row.mold_code)
  const partText = firstText(row.partName, row.part_name, row.partNo, row.part_no, row.item, row.itemName, row.item_name)
  const detailId = firstText(row.detailId, row.detail_id, row.scheduleDetailId, row.schedule_detail_id)
  const workOrderId = firstText(row.workOrderId, row.work_order_id)
  const assignmentId = firstText(row.assignmentId, row.assignment_id)
    || (detailId ? `detail:${detailId}` : workOrderId ? `work_order:${workOrderId}` : `assignment:${index + 1}`)
  return {
    ...row,
    id: assignmentId,
    assignmentId,
    assignmentType: firstText(row.assignmentType, row.assignment_type),
    detailId,
    workOrderId,
    workOrder: orderNo,
    orderNo,
    moldNo,
    partNo: firstText(row.partNo, row.part_no),
    partName: partText,
    operationName: firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation),
    machineName: equipmentName,
    deviceName: equipmentName,
    planTime: [plannedStartTime, plannedEndTime].filter(Boolean).join(' ~ '),
    startTime: plannedStartTime,
    endTime: plannedEndTime,
    statusLabel: statusText,
    canUndo: row.canUndo ?? row.can_undo
  }
}

function schedulingSuccess(response = {}, rows = [], defaults = {}) {
  return {
    code: response?.code ?? 200,
    message: response?.msg || response?.message || 'success',
    ...defaults,
    data: rows
  }
}

export const productionPlannerAiConversationApi = {
  async moldManagerConfirmedTodos() {
    const response = await http.get('/production/moldpilot-lane-todos/mold-manager-confirmed')
    if (response?.code != null && Number(response.code) !== 200) {
      throw new Error(response.msg || response.message || '加载模具主管确认待办失败')
    }
    return response?.data ?? response
  },

  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '排产人员对话') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: ROLE_CONTEXT.title
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建排产人员工作台失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载排产人员工作台失败', { state: {} })
    }
  },

  async getDirectoryMonitorSession() {
    try {
      const data = await caigouRequest({
        url: '/api/sessions/production-directory-monitor'
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载排产目录监测失败', { state: {} })
    }
  },

  async getRoleQueueSummary(roleContext = ROLE_CONTEXT, options = {}) {
    const roleKey = typeof roleContext === 'string' ? roleContext : (roleContext?.key || ROLE_CONTEXT.key)
    const itemLimit = Math.min(Math.max(Number(options.itemLimit || options.limit || 100) || 100, 1), 200)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(roleKey)}${buildQuery({
          itemLimit,
          syncErpState: options.syncErpState === false ? 'false' : 'true',
          forceRefresh: options.forceRefresh ? 'true' : undefined
        })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载排产人员待办失败')
    }
  },

  async listAgentTasks(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(params.roleContextKey || params.role_context_key || ROLE_CONTEXT.key)}${buildQuery({
          itemLimit: params.itemLimit || params.limit || params.pageSize || params.page_size
        })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载当前待办任务失败', { data: [] })
    }
  },

  async listPendingQualityDispatch(limit = 50) {
    try {
      const data = await http.get('/system/repair/quality/pending', { limit })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载品质分发待办失败', { data: [] })
    }
  },

  async getQualityDispatchContext(repairOrderId) {
    try {
      const data = await http.get(`/system/repair/${encodeURIComponent(repairOrderId)}/quality/context`)
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '加载品质分发上下文失败')
    }
  },

  async listSidebarSummaries() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载历史会话失败', { data: [] })
    }
  },

  async listProductionOrders(params = {}) {
    try {
      const data = await schedulingHttp.get('/scheduling/api/scheduled-assignments/', cleanQuery({
        keyword: schedulingKeyword(params),
        pageSize: params.pageSize || params.page_size || params.limit || 120
      }))
      const rows = normalizeList(data).map(normalizeSchedulingAssignmentRow)
      return schedulingSuccess(data, rows, { raw: data })
    } catch (error) {
      return failure(error, '加载排产工单中心失败', { data: [], raw: {} })
    }
  },

  async undoSchedulingAssignments(payload = {}) {
    try {
      const data = await schedulingHttp.post('/scheduling/api/schedule-assignment/undo/', payload)
      return schedulingSuccess(data, data?.data || data || {}, { raw: data })
    } catch (error) {
      return failure(error, '撤销排产失败')
    }
  },

  async getSession(sessionId) {
    try {
      const data = await caigouRequest({ url: `/api/sessions/${encodeURIComponent(sessionId)}` })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载会话失败', { state: {} })
    }
  },

  async deleteSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}`,
        method: 'DELETE'
      })
      return success(data)
    } catch (error) {
      return failure(error, '删除会话失败')
    }
  },

  async archiveSession(sessionId, archived = true) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/archive`,
        method: 'PATCH',
        data: { archived }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, archived ? '归档会话失败' : '取消归档失败')
    }
  },

  async sendMessage(sessionId, content, attachments = []) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: { content, attachments },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送排产人员 AI 消息失败')
    }
  },

  async persistLocalMessage(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages/local`,
        method: 'POST',
        data: payload,
        timeout: 60000
      })
      return success(data)
    } catch (error) {
      return failure(error, '保存排产人员 AI 消息失败')
    }
  },

  async checkMoldZipImport(sessionId, moldNo) {
    if (!sessionId || !moldNo) return { code: 500, message: '会话或模具编号不存在', data: {} }
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/mold-zip/check`,
        method: 'POST',
        data: { moldNo },
        timeout: 60000
      })
      return success(data)
    } catch (error) {
      return failure(error, '模具 ZIP 导入检查失败')
    }
  },

  async importMoldZip(sessionId, filePath) {
    try {
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/mold-zip/import`,
        filePath,
        timeout: 600000
      })
      return success(data)
    } catch (error) {
      return failure(error, '模具 ZIP 上传失败')
    }
  },

  async previewCostSheet(sessionId, filePath, options = {}) {
    try {
      const moldBusinessType = firstText(options.moldBusinessType, options.mold_business_type)
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/preview`,
        filePath,
        fileName: options.fileName || '',
        formData: {
          fileName: options.fileName || '',
          sheetScope: options.sheetScope || 'first',
          previewLimit: String(options.previewLimit || 200),
          ...(moldBusinessType ? { moldBusinessType } : {})
        },
        timeout: 600000
      })
      return success(data)
    } catch (error) {
      return failure(error, '核算清单上传失败')
    }
  },

  async inspectCostSheet(sessionId, filePath, options = {}) {
    try {
      const moldBusinessType = firstText(options.moldBusinessType, options.mold_business_type)
      const files = Array.isArray(filePath) ? filePath : []
      if (files.length > 1) {
        const data = await caigouUploadFiles({
          url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/inspect`,
          files,
          name: 'files',
          formData: {
            ...(moldBusinessType ? { moldBusinessType } : {})
          },
          timeout: 600000
        })
        return success(data)
      }
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/inspect`,
        filePath: files[0] || filePath,
        fileName: options.fileName || '',
        name: 'files',
        formData: {
          ...(moldBusinessType ? { moldBusinessType } : {})
        },
        timeout: 600000
      })
      return success(data)
    } catch (error) {
      return failure(error, '核算清单上传失败')
    }
  },

  async listCostSheetDirectoryOptions(sessionId) {
    if (!sessionId) return { code: -1, message: '会话不存在', data: {} }
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/directory/options`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取核算清单目录失败', { data: {} })
    }
  },

  async listCostSheetDirectoryChildren(sessionId, selection = {}) {
    if (!sessionId) return { code: -1, message: '会话不存在', data: {} }
    try {
      const query = buildQuery(cleanQuery({
        sourceType: selection.sourceType || selection.source_type,
        year: selection.year,
        moldPrefix: selection.moldPrefix || selection.mold_prefix,
        businessDate: selection.businessDate || selection.business_date
      }))
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/directory/children${query}`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取下一级目录失败', { data: {} })
    }
  },

  async listCostSheetDirectoryFiles(sessionId, selection = {}) {
    if (!sessionId) return { code: -1, message: '会话不存在', data: {} }
    try {
      const query = buildQuery(cleanQuery({
        sourceType: selection.sourceType || selection.source_type,
        year: selection.year,
        moldPrefix: selection.moldPrefix || selection.mold_prefix,
        businessDate: selection.businessDate || selection.business_date,
        childDirectory: selection.childDirectory || selection.child_directory
      }))
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/directory/files${query}`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取目录内核算清单失败', { data: {} })
    }
  },

  async inspectCostSheetDirectory(sessionId, selection = {}) {
    if (!sessionId) return { code: -1, message: '会话不存在', data: {} }
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/directory/inspect`,
        method: 'POST',
        data: {
          sourceType: selection.sourceType || selection.source_type,
          year: selection.year,
          moldPrefix: selection.moldPrefix || selection.mold_prefix,
          businessDate: selection.businessDate || selection.business_date,
          childDirectory: selection.childDirectory || selection.child_directory,
          fileKeys: Array.isArray(selection.fileKeys) ? selection.fileKeys : []
        },
        timeout: 600000
      })
      return success(data)
    } catch (error) {
      return failure(error, '核算清单目录校验失败')
    }
  },

  async launchCostSheetPreplan(sessionId, uploadId, options = {}) {
    if (!sessionId || !uploadId) return { code: -1, message: '会话或核算清单上传记录不存在', data: {} }
    try {
      const moldDueOverrides = options.moldDueOverrides && typeof options.moldDueOverrides === 'object' && !Array.isArray(options.moldDueOverrides)
        ? options.moldDueOverrides
        : (options.mold_due_overrides && typeof options.mold_due_overrides === 'object' && !Array.isArray(options.mold_due_overrides) ? options.mold_due_overrides : {})
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/staged/${encodeURIComponent(uploadId)}/preplan`,
        method: 'POST',
        data: {
          partOutsourceKeys: Array.isArray(options.partOutsourceKeys) ? options.partOutsourceKeys : [],
          part_outsource_keys: Array.isArray(options.partOutsourceKeys) ? options.partOutsourceKeys : [],
          plannedDueTime: options.plannedDueTime || options.planned_due_time || '',
          planned_due_time: options.plannedDueTime || options.planned_due_time || '',
          moldDueOverrides,
          mold_due_overrides: moldDueOverrides,
          preplanGranularity: options.preplanGranularity || options.preplan_granularity || 'operation',
          preplan_granularity: options.preplanGranularity || options.preplan_granularity || 'operation'
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '启动核算清单自动预排产失败')
    }
  },

  async launchCostSheetPartOutsource(sessionId, uploadId, options = {}) {
    if (!sessionId || !uploadId) return { code: -1, message: '会话或核算清单上传记录不存在', data: {} }
    try {
      const selectedPartKeys = Array.isArray(options.selectedPartKeys) ? options.selectedPartKeys : []
      const plannedDueTime = options.plannedDueTime || options.planned_due_time || ''
      const partOutsourceDueTimes = options.partOutsourceDueTimes || options.part_outsource_due_times || {}
      const moldDueTimes = options.moldDueTimes || options.mold_due_times || {}
      // 整套模具全部委外的模具号：这类模具不做内制排产，委外交期不受
      // 「不能晚于模具交期」约束，需显式回传给 Agent/ERP 以同步口径
      // （对齐 PC 端 CostSheetPartOutsourceBody.wholeOutsourceMoldNos）。
      const wholeOutsourceMoldNos = Array.isArray(options.wholeOutsourceMoldNos)
        ? options.wholeOutsourceMoldNos
        : (Array.isArray(options.whole_outsource_mold_nos) ? options.whole_outsource_mold_nos : [])
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/staged/${encodeURIComponent(uploadId)}/part-outsource`,
        method: 'POST',
        data: {
          selectedPartKeys,
          selected_part_keys: selectedPartKeys,
          plannedDueTime: plannedDueTime,
          planned_due_time: plannedDueTime,
          partOutsourceDueTimes,
          part_outsource_due_times: partOutsourceDueTimes,
          moldDueTimes,
          mold_due_times: moldDueTimes,
          partPricing: Array.isArray(options.partPricing) ? options.partPricing : [],
          part_pricing: Array.isArray(options.partPricing) ? options.partPricing : [],
          wholeOutsourceMoldNos,
          whole_outsource_mold_nos: wholeOutsourceMoldNos
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '提前零件委外失败')
    }
  },

  async getCostSheetDrawingReceipt(sessionId, uploadId, confirm = false) {
    if (!sessionId || !uploadId) return { code: -1, message: '会话或核算清单上传记录不存在', data: {} }
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/staged/${encodeURIComponent(uploadId)}/drawings`,
        method: confirm ? 'POST' : 'GET',
        timeout: 15000,
      })
      return success(data)
    } catch (error) {
      return failure(error, confirm ? '提交拆图失败，请刷新状态后重试' : '读取拆图状态失败')
    }
  },

  async saveCostSheetDueTimes(sessionId, uploadId, options = {}) {
    if (!sessionId || !uploadId) return { code: -1, message: '会话或核算清单上传记录不存在', data: {} }
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/staged/${encodeURIComponent(uploadId)}/due-times`,
        method: 'POST',
        data: {
          plannedDueTime: options.plannedDueTime || options.planned_due_time || '',
          planned_due_time: options.plannedDueTime || options.planned_due_time || '',
          moldDueTimes: options.moldDueTimes || options.mold_due_times || {},
          mold_due_times: options.moldDueTimes || options.mold_due_times || {},
          partOutsourceDueTimes: options.partOutsourceDueTimes || options.part_outsource_due_times || {},
          part_outsource_due_times: options.partOutsourceDueTimes || options.part_outsource_due_times || {}
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '确认提前零件委外交期失败')
    }
  },

  async getMoldZipImportTask(sessionId, taskId) {
    if (!sessionId || !taskId) return { code: -1, message: '会话或任务不存在', data: {} }
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/mold-zip/import-task/${encodeURIComponent(taskId)}`,
        timeout: 60000
      })
      return success(data)
    } catch (error) {
      return failure(error, '查询模具 ZIP 导入进度失败')
    }
  },

  async getCostSheetPreplanTask(sessionId, taskId) {
    if (!sessionId || !taskId) return { code: -1, message: '会话或任务不存在', data: {} }
    let sessionRouteError = null
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/preplan-task/${encodeURIComponent(taskId)}`,
        timeout: 60000
      })
      return success(data)
    } catch (error) {
      sessionRouteError = error
    }
    try {
      // 预排产任务由 ERP 独立持久化；会话服务暂时不可用时仍可读取任务结果。
      const data = await http.get(`/production/preplanOrder/cost-sheet/auto-preplan/task/${encodeURIComponent(taskId)}`)
      return success(data)
    } catch (error) {
      return failure(sessionRouteError || error, '查询核算清单预排产进度失败')
    }
  },

  async previewCostSheetOutsourceSuggestions(payload = {}) {
    try {
      const data = await http.post('/production/preplanOrder/cost-sheet/outsource-suggestions/preview', payload)
      return success(data?.data || data, {
        code: data?.code ?? 200,
        message: data?.msg || data?.message || '委外建议已刷新'
      })
    } catch (error) {
      return failure(error, '按新交期重新计算委外建议失败')
    }
  },

  async confirmCostSheetOutsourceDue(payload = {}) {
    try {
      const data = await http.post('/production/preplanOrder/cost-sheet/outsource-due/confirm/async', payload)
      return success(data?.data || data, {
        code: data?.code ?? 200,
        message: data?.msg || data?.message || '委外交期确认任务已提交'
      })
    } catch (error) {
      return failure(error, '提交委外交期确认失败')
    }
  },

  async approveCostSheetOutsourceAndSchedule(payload = {}) {
    try {
      const data = await http.post('/production/preplanOrder/cost-sheet/outsource-due/confirm/async', payload)
      return success(data?.data || data, {
        code: data?.code ?? 200,
        message: data?.msg || data?.message || '确认审批并批量排程任务已提交'
      })
    } catch (error) {
      return failure(error, '提交确认审批并批量排程失败')
    }
  },

  async getCostSheetOutsourceApprovalTask(taskId) {
    try {
      const data = await http.get(`/production/preplanOrder/cost-sheet/outsource-approval/task/${encodeURIComponent(taskId)}`)
      return success(data?.data || data, {
        code: data?.code ?? 200,
        message: data?.msg || data?.message || 'success'
      })
    } catch (error) {
      return failure(error, '查询委外交期确认进度失败')
    }
  },

  async getMaterialHandoffReminderConfig() {
    try {
      const data = await http.get('/production/preplanOrder/material-handoff/reminder-config')
      return success(data?.data || data, {
        code: data?.code ?? 200,
        message: data?.msg || data?.message || 'success'
      })
    } catch (error) {
      return failure(error, '读取备料提醒时间失败')
    }
  },

  async updateMaterialHandoffReminderConfig(reminderTime) {
    try {
      const data = await http.put('/production/preplanOrder/material-handoff/reminder-config', { reminderTime })
      return success(data?.data || data, {
        code: data?.code ?? 200,
        message: data?.msg || data?.message || '备料提醒时间已保存'
      })
    } catch (error) {
      return failure(error, '保存备料提醒时间失败')
    }
  },

  async submitSchedulingAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/scheduling/actions`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '提交排产交互失败', { state: {} })
    }
  },

  async confirmOutsourceAward(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/outsource/award/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '提交委外定标失败', { state: {} })
    }
  }
}
