function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function responseRows(response = {}) {
  const rows = response?.rows ?? response?.data?.rows ?? response?.data?.list ?? response?.data ?? []
  if (Array.isArray(rows)) return rows
  if (Array.isArray(rows?.records)) return rows.records
  if (Array.isArray(rows?.list)) return rows.list
  return []
}

function recordTimestamp(record = {}) {
  const value = record.checkTime ?? record.check_time ?? record.createdAt ?? record.created_at
  const timestamp = Date.parse(normalizeText(value))
  return Number.isFinite(timestamp) ? timestamp : 0
}

function isMatchingRecentRecord(record = {}, moldId, startedAt) {
  const recordMoldId = record.moldId ?? record.mold_id
  if (String(recordMoldId ?? '') !== String(moldId ?? '')) return false
  if (Number(record.status ?? 1) !== 1) return false
  const timestamp = recordTimestamp(record)
  return timestamp >= startedAt - 5000 && timestamp <= Date.now() + 5000
}

function isInterfaceException(response = {}) {
  const message = normalizeText(response.message || response.msg)
  return Number(response.code) >= 500 && /接口异常|interface\s+error/i.test(message)
}

export async function reconcileCheckExecution({
  response = {},
  moldId,
  startedAt = Date.now(),
  loadRecords,
  successMessage = '检查完成',
} = {}) {
  if (Number(response.code ?? 200) === 200 && response.success !== false) return response
  if (!isInterfaceException(response) || typeof loadRecords !== 'function') return response

  try {
    const recordsResponse = await loadRecords()
    if (Number(recordsResponse?.code ?? 200) !== 200 || recordsResponse?.success === false) return response
    const record = responseRows(recordsResponse).find((item) => isMatchingRecentRecord(item, moldId, startedAt))
    if (!record) return response
    return {
      ...response,
      code: 200,
      msg: successMessage,
      message: successMessage,
      success: true,
      data: {
        recordId: record.id,
        checkNo: record.checkNo ?? record.check_no,
      },
      verifiedFromRecord: true,
    }
  } catch (error) {
    return response
  }
}
