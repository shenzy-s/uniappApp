function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) {
      return String(value).trim()
    }
  }
  return ''
}

function numericValue(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return null
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function reconcileWorkflowErrorMessage(error, fallback = '对账审批提交失败') {
  const message = firstText(error?.message, fallback)
  const matched = message.match(
    /(?:GET|POST|PUT|DELETE|PATCH)\s+\S+\s+failed\s*\(\d+\)\s*:\s*(.+)$/i
  )
  return firstText(matched?.[1], message, fallback)
}

export function reconcileApprovalAmountIssue(detail = {}) {
  const statement = record(detail?.statement)
  const amountWithTax = numericValue(
    statement.amountWithTax,
    statement.amount_with_tax,
    detail.amountWithTax,
    detail.amount_with_tax
  )
  const adjustmentAmount = numericValue(
    statement.adjustmentAmount,
    statement.adjustment_amount,
    detail.adjustmentAmount,
    detail.adjustment_amount,
    0
  )
  const invoiceAmount = numericValue(
    statement.invoiceAmount,
    statement.invoice_amount,
    detail.invoiceAmount,
    detail.invoice_amount
  )
  if (amountWithTax === null || adjustmentAmount === null || invoiceAmount === null) return ''

  const baseAmount = amountWithTax - adjustmentAmount
  const roundingAmount = baseAmount > 0
    ? Number((((baseAmount % 10) + 10) % 10).toFixed(2))
    : 0
  const expectedInvoiceAmount = Number((baseAmount - roundingAmount).toFixed(2))
  if (Math.abs(expectedInvoiceAmount - invoiceAmount) < 0.005) return ''

  const money = (value) => `¥${Number(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
  return `当前开票金额为${money(invoiceAmount)}，按网页端审批口径应为${money(expectedInvoiceAmount)}，请先在对账单中完成金额修订后再审批`
}
