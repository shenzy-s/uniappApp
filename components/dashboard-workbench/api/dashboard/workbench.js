import { API_CODE_SUCCESS } from '../../../../constants/app'
import { http, schedulingHttp } from '../request'

function text(value, fallback) {
  const content = value == null ? '' : String(value).trim()
  return content || fallback
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
    }
    return result
  }, {})
}

function success(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: text(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: text(error?.message, fallback),
    ...defaults,
  }
}

async function execute(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return success(response, defaults)
  } catch (error) {
    return failure(error, fallback, defaults)
  }
}

export const dashboardWorkbenchApi = {
  overview() {
    return execute(
      () => Promise.resolve({ data: {} }),
      '加载排产工作台概览失败',
      { data: {} }
    )
  },

  orders(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/dashboard/orders/', cleanQuery(query)),
      '加载排产工作台任务失败',
      { rows: [], total: 0 }
    )
  },

  orderAction(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/dashboard/order-action/', payload),
      '工序动作执行失败'
    )
  },

  workflowTodos(query = {}) {
    return execute(
      () => http.get('/workflow/myTodo', cleanQuery(query)),
      '加载审批待办失败',
      { rows: [], total: 0 }
    )
  },

  approveWorkflow(payload = {}) {
    return execute(
      () => http.post('/workflow/approve', payload),
      '审批处理失败'
    )
  },

  purchaseSummary() {
    return execute(
      () => http.get('/purchase/workbench/summary'),
      '加载采购工作台失败',
      { data: {} }
    )
  },

  purchaseSplitRows() {
    return execute(
      () => http.get('/purchase/workbench/split/list'),
      '鍔犺浇閲囪喘鎷嗗崟寰呭姙澶辫触',
      { data: [] }
    )
  },

  workOrderOverview(query = {}) {
    return execute(
      () => http.get('/production/workOrder/overview', cleanQuery(query)),
      '加载生产工单概览失败',
      { data: {} }
    )
  },

  workOrderBomOverview() {
    return execute(
      () => http.get('/production/workOrder/bom-overview'),
      '加载工单缺料概览失败',
      { data: {} }
    )
  },

  systemMessages(query = {}) {
    return execute(
      () => http.get('/system/message/list', cleanQuery(query)),
      '加载近期动态失败',
      { rows: [], total: 0 }
    )
  },
}
