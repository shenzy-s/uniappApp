const normalize = (value) => String(value ?? '').trim().toUpperCase()

// 同时最多读取三组项目，保持输入顺序，避免响应先后决定零件的新旧版本。
export async function mapProjects(projects, load, isCurrent = () => true) {
  const results = new Array(projects.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(3, projects.length) }, async () => {
    while (cursor < projects.length && isCurrent()) {
      const index = cursor++
      results[index] = await load(projects[index])
    }
  }))
  return results.filter(Boolean)
}

export async function loadPages(request, params) {
  const pageSize = 100
  const first = await request({ ...params, page_num: 1, page_size: pageSize })
  const rows = [...(first.rows || [])]
  for (let page = 2; page <= Math.ceil(Number(first.total || 0) / pageSize); page += 1) {
    const response = await request({ ...params, page_num: page, page_size: pageSize })
    rows.push(...(response.rows || []))
  }
  return rows
}

export function buildMoldOutsourceRows(batches, mold, statusLabel) {
  const moldCode = normalize(mold)
  const byPart = new Map()
  const newest = (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || Number(b.id) - Number(a.id)
  for (const { project, parts, orders } of [...batches].sort((a, b) => newest(a.project, b.project))) {
    if (project.outsource_type && project.outsource_type !== 'part') continue
    const projectOrders = orders.filter(order => String(order.project_id) === String(project.id)
      && (!order.outsource_type || order.outsource_type === 'part')).sort(newest)
    for (const part of parts) {
      const partCode = normalize(part.part_no)
      if (!partCode || normalize(part.mold_no) !== moldCode || byPart.has(partCode)) continue
      const matching = projectOrders.filter(order =>
        (order.part_id != null && String(order.part_id) === String(part.id))
        || (order.scope_items || []).some(item => normalize(item.part_no) === partCode
          && normalize(item.mold_code || item.mold_no) === moldCode))
      const activeOrders = matching.filter(item => !['cancelled', 'canceled', 'rejected'].includes(item.status))
      const order = activeOrders[0]
      const statuses = [...new Set(activeOrders.map(statusLabel))]
      const orderNos = [...new Set(activeOrders.map(item => item.order_no).filter(Boolean))]
      byPart.set(partCode, {
        partCode, partNo: part.part_no, partName: part.part_name || '—', qty: part.qty ?? '—',
        status: order ? statuses.join(' / ') : matching.length ? '待重新委外'
          : ['pending_decision', 'drafted'].includes(project.status) ? '待决策' : '待下单',
        supplier: [...new Set(activeOrders.map(item => item.supplier_name).filter(Boolean))].join(' / ') || '—',
        orderNo: orderNos.join(' / ') || undefined, orderNos,
        // 业务要求交期优先；加工商计划交付时间不能替代约定交期。
        dueTime: order?.required_receive_date || part.required_receive_date || project.deadline
          || order?.delivery_date || order?.plan_delivery_date || '',
      })
    }
  }
  return [...byPart.values()].sort((a, b) => a.partNo.localeCompare(b.partNo, undefined, { numeric: true }))
}
