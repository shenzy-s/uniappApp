export function groupWorkerWageRows(rows) {
  const groups = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const key = JSON.stringify([
      row.work_date, row.person_id ?? row.account, row.line_id ?? row.line_code, row.shift_id
    ])
    if (!groups.has(key)) {
      groups.set(key, { ...row, key, products: [], settled: true, calculated_amount: 0 })
    }
    const group = groups.get(key)
    group.products.push({
      name: row.product_name || '未关联产品',
      quantity: Number(row.quantity || 0),
      unitPrice: Number(row.unit_price || 0)
    })
    group.settled = group.settled && row.settled === true
    if (row.settled === true) {
      group.calculated_amount += Number(row.calculated_amount || 0)
    }
  }
  return Array.from(groups.values()).map((row) => ({
    ...row,
    productNames: row.products.map((product) => product.name).join(' | '),
    quantities: row.products.map((product) => `${product.quantity} 件`).join(' | '),
    unitPrices: row.products.map((product) => `${product.unitPrice.toFixed(2)} 元/件`).join(' | ')
  }))
}

export function formatWorkerWageTime(value) {
  if (!value) return '--'
  const text = String(value)
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(text)) return text.replace('T', ' ').slice(0, 19)
  const timestamp = Date.parse(text)
  if (!Number.isFinite(timestamp)) return '--'
  return new Date(timestamp + 8 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ')
}

export function workerWageLabel(row) {
  if (!row.settled) return '当前班次未结算'
  const amount = Number(row.calculated_amount || 0)
  return `${Number.isFinite(amount) ? amount.toFixed(2) : '0.00'} 元`
}
