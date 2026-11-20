const text = value => String(value ?? '').trim()
const truthy = value => value === true || value === 1 || value === 'true' || value === '1'

export function canAdjustOperation(row = {}) {
  if (!text(row.reference)) return false
  if (['read_only', 'readOnly', 'is_history', 'isHistory', 'is_outsourced', 'isOutsourced', 'requires_outsource', 'requiresOutsource'].some(key => truthy(row[key]))) return false
  if (row.actual_start || row.actualStart || row.actual_end || row.actualEnd || Number(row.quantity_completed || 0) > 0) return false
  const blocked = ['running', 'started', 'in_progress', 'paused', 'completed', 'finished', 'closed', 'canceled', 'cancelled', 'outsourced', 'outsource_in_progress']
  return ![row.business_status, row.db_status, row.status].some(value => blocked.includes(text(value).toLowerCase()))
}

export function reserveHours(row = {}) {
  return Number(row.reserve_hours ?? row.route_reserve_hours ?? 0) || 0
}

export function buildReservePayload(row, value, reason = '') {
  if (!canAdjustOperation(row)) throw new Error('已开工、已完成、已委外或历史工序不能调整')
  const hours = Number(value)
  const order = text(row.gongdan_id || row.order || row.work_order_no)
  if (!order) throw new Error('缺少正式工单编号，请刷新后重试')
  if (!text(value) || !Number.isFinite(hours) || hours < 0 || hours > 168) throw new Error('预留时间须在 0 到 168 小时之间')
  if (text(reason).length > 500) throw new Error('修改原因不能超过 500 字')
  return { order, part: text(row.part_code || row.item_id || row.item), operation_reference: text(row.reference),
    reserve_hours: Math.round(hours * 100) / 100, expected_reserve_hours: reserveHours(row), reason: text(reason) }
}

export function buildAlternatePayload(row) {
  if (!canAdjustOperation(row)) throw new Error('当前工序不能换台，请刷新后重试')
  const targetMachine = text(row.alternate_resource_id)
  if (!targetMachine) throw new Error('缺少目标机台，请刷新后重试')
  return { apsRequested: true, allowOversizeTravel: String(row.alternate_travel_fit) === 'false', moves: [{
    taskReference: text(row.reference), targetMachine,
    sourceMachine: text(row.resource_id || row.scheduled_resource), newStart: row.alternate_resource_start || undefined,
  }] }
}

export function outsourceDelayText(row = {}) {
  if (truthy(row.outsource_inbound_complete)) return ''
  const arrival = Number(row.outsource_arrival_delay_hours)
  const shipping = Number(row.outsource_ship_delay_hours)
  const hours = arrival > 0 ? arrival : shipping
  if (!Number.isFinite(hours) || hours <= 0) return ''
  const total = Math.max(1, Math.round(hours))
  const days = Math.floor(total / 24)
  const rest = total % 24
  return `委外${arrival > 0 ? '到货' : '发货'}延期 ${days ? `${days}天` : ''}${rest ? `${rest}时` : ''}`
}

export function formatPlanningTime(value) {
  return String(value || '').replace('T', ' ').slice(0, 16) || '-'
}

export function scanRemainingSeconds(state, now, receivedAt) {
  const server = Date.parse(state.server_now)
  const next = Date.parse(state.next_run_at)
  if (!Number.isFinite(next)) return null
  const skew = Number.isFinite(server) ? server - receivedAt : 0
  return Math.max(0, Math.ceil((next - skew - now) / 1000))
}
