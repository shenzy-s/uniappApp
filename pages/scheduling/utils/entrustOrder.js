export const ORDER_STATUS_LABELS = {
  open: '进行中',
  closed: '已结案',
  cancelled: '已取消',
  rejected: '已拒绝',
  returning: '退货中',
}

export const ORDER_STAGE_LABELS = {
  pending_match: '待匹配加工商',
  pending_approval: '审批中',
  pending_accept: '待接单',
  accepted: '已接单',
  material_receiving: '原料收货',
  producing: '生产中',
  shipping: '成品在途',
  delivered: '已交付',
}

/** 委外方原料供料发货状态（加工商工单列表在原料阶段展示） */
export const MATERIAL_SUPPLY_STATUS_LABELS = {
  not_shipped: '原料待发货',
  partial: '原料部分发货',
  shipped: '原料已发货',
}

export function shouldShowMaterialSupplyStatus(row) {
  if (row?.material_preparation === 'supplier') return false
  const status = row?.material_supply_status
  if (!status || status === 'not_required') return false
  if (['accepted', 'material_receiving'].includes(row.stage)) return true
  if (['producing', 'shipping'].includes(row.stage) && ['not_shipped', 'partial'].includes(status)) return true
  return false
}

export function displayOrderStatus(row) {
  if (row.status === 'rejected') return '已拒绝'
  if (row.status === 'cancelled') return '已取消'
  if (row.status === 'returning') return '退货中'
  if (row.status === 'closed' || row.stage === 'delivered') return '已交付'
  if (shouldShowMaterialSupplyStatus(row)) {
    return MATERIAL_SUPPLY_STATUS_LABELS[row.material_supply_status] || row.material_supply_status
  }
  return ORDER_STAGE_LABELS[row.stage] || row.stage || row.status || '-'
}

