/** 物料/仓储确认只以 ERP 明确回执为准，HTTP 成功不等于全部待办处理成功。 */
function positiveIds(values) {
  return [...new Set((Array.isArray(values) ? values : [])
    .filter(value => typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value)))
    .map(Number).filter(value => Number.isSafeInteger(value) && value > 0))]
}

export function normalizeConfirmationPayload(response) {
  let data = response
  let message = ''
  for (let depth = 0; depth < 8 && data && typeof data === 'object'; depth++) {
    message = data.message || data.msg || message
    const code = data.code == null ? 200 : Number(data.code)
    if (code !== 200 || data.success === false) {
      return { code: code === 200 ? 500 : code, message: message || '业务确认失败', data: {} }
    }
    if (!data.data || typeof data.data !== 'object' || Array.isArray(data.data)) break
    data = data.data
  }
  return { code: 200, message, data: data && typeof data === 'object' ? data : {} }
}

export function normalizeHandoffConfirmation(response, requestedIds) {
  const result = normalizeConfirmationPayload(response)
  const requested = positiveIds(requestedIds)
  if (result.code !== 200) return result
  const data = result.data
  const details = Array.isArray(data.taskResults) ? data.taskResults : []
  const skipped = new Set(positiveIds(data.skippedTaskIds))
  details.filter(row => row.success === false || row.status === 'skipped')
    .forEach(row => skipped.add(Number(row.taskId)))
  // 显式空数组也代表零成功，不能回退成请求提交的 taskIds。
  const explicit = Array.isArray(data.processedTaskIds) ? data.processedTaskIds
    : details.filter(row => row.success === true || (row.status === 'processed' && row.success !== false)).map(row => row.taskId)
  const allowed = new Set(requested)
  const processedTaskIds = positiveIds(explicit).filter(id => allowed.has(id) && !skipped.has(id))
  const processed = new Set(processedTaskIds)
  const skippedTaskIds = requested.filter(id => !processed.has(id))
  const reasons = details.filter(row => allowed.has(Number(row.taskId)) && !processed.has(Number(row.taskId)))
    .map(row => row.message).filter(Boolean)
  if (skippedTaskIds.length && !reasons.length) reasons.push(result.message || '后端未明确确认处理结果，请刷新核对后再操作')
  return { code: 200, message: result.message, data: {
    ...data, processedTaskIds, skippedTaskIds, reasons: [...new Set(reasons)],
  } }
}

/** 成品入库后端逐项提交；手机端也逐项请求，避免中途失败吞掉前面已成功的结果。 */
export async function confirmFinishedInboundBatch(requestOne, inventoryIds) {
  const requested = positiveIds(inventoryIds)
  const processedInventoryIds = []
  const results = []
  const reasons = []
  let failureCode = 500
  for (const id of requested) {
    try {
      const response = normalizeConfirmationPayload(await requestOne(id))
      if (response.code !== 200) {
        failureCode = response.code
        reasons.push(response.message || '成品入库确认失败')
        break
      }
      const rows = Array.isArray(response.data.results) ? response.data.results : [response.data]
      const acknowledged = rows.find(row => Number(row.inventoryId) === id && row.success === true)
      if (!acknowledged) {
        reasons.push('后端未明确确认成品入库结果，请刷新核对')
        break
      }
      processedInventoryIds.push(id)
      results.push(acknowledged)
    } catch (error) {
      failureCode = Number(error?.statusCode) || 500
      reasons.push(error?.message || '请求失败，请刷新核对结果')
      break
    }
  }
  return { code: processedInventoryIds.length ? 200 : failureCode,
    message: reasons.join('；'), data: { results, processedInventoryIds,
      skippedInventoryIds: requested.filter(id => !processedInventoryIds.includes(id)), reasons } }
}

export function handoffConfirmationMessage(stage, processedCount, pendingCount, reasons = []) {
  const actor = stage === 'warehouse' ? '仓储' : '物料'
  const next = stage === 'warehouse' ? '开工仍以 ERP 全部条件校验结果为准' : '需仓储复核的事项继续等待二次确认'
  const summary = `${actor}已处理 ${processedCount} 项${pendingCount ? `，${pendingCount} 项未处理` : ''}`
  return [summary, next, ...new Set(reasons.filter(Boolean))].join('；')
}
