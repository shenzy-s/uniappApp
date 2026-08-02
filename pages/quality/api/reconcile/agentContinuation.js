import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

function text(value) {
  return value == null ? '' : String(value).trim()
}

function positiveInteger(value) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : 0
}

function requestContinuation(statementId, taskId, roleKey) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  const query = []
  if (positiveInteger(taskId)) query.push(`taskId=${encodeURIComponent(String(positiveInteger(taskId)))}`)
  if (text(roleKey)) query.push(`roleKey=${encodeURIComponent(text(roleKey))}`)
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const authorization = token ? `Bearer ${token}` : ''
  return new Promise((resolve, reject) => uni.request({
    url: `${base}/api/reconcile/statements/${encodeURIComponent(String(statementId))}/continuation${query.length ? `?${query.join('&')}` : ''}`,
    method: 'GET',
    timeout: TIMEOUT,
    header: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'x-client-surface': 'uniapp',
      ...(authorization ? {
        Authorization: authorization,
        'x-procurement-token': authorization,
        'x-erp-token': authorization,
        'x-erp-authorization': authorization,
      } : {}),
    },
    success: (response) => {
      if (Number(response.statusCode) >= 200 && Number(response.statusCode) < 300) {
        resolve(response.data?.data ?? response.data ?? {})
        return
      }
      reject(new Error(response.data?.message || response.data?.msg || response.data?.detail?.message || '读取 ERP 对账续办状态失败'))
    },
    fail: (error) => reject(new Error(error?.errMsg || '读取 ERP 对账续办状态失败')),
  }))
}

export async function assertAgentReconcileAction({ statementId, taskId, roleKey, action, actionContext = '' } = {}) {
  if (!positiveInteger(statementId) || !positiveInteger(taskId)) throw new Error('当前对账任务缺少正式单据或任务编号')
  const continuation = await requestContinuation(statementId, taskId, roleKey)
  const currentTaskId = positiveInteger(continuation.currentTaskId ?? continuation.current_task_id)
  const businessRevision = positiveInteger(continuation.businessRevision ?? continuation.business_revision)
  const allowedActions = Array.isArray(continuation.allowedActions ?? continuation.allowed_actions)
    ? (continuation.allowedActions ?? continuation.allowed_actions).map(text).filter(Boolean)
    : []
  if (continuation.readOnly === true) throw new Error('当前任务已只读，请刷新待办后处理 ERP 最新任务')
  if (continuation.staleTask === true || currentTaskId !== positiveInteger(taskId)) throw new Error('当前任务已失效，请刷新待办后处理 ERP 最新任务')
  if (!businessRevision) throw new Error('ERP 未返回当前业务版本，请刷新后重试')
  if (!allowedActions.includes(action)) throw new Error('ERP 当前流程不允许执行此操作，请刷新待办')
  const currentContext = text(continuation.actionContext ?? continuation.action_context)
  if (text(actionContext) && currentContext !== text(actionContext)) throw new Error('ERP 当前已不在供应商异议处理阶段，请刷新待办')
  return { continuation, taskId: currentTaskId, businessRevision }
}
