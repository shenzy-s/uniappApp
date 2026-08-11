export const RECONCILE_CANDIDATE_SELECTION_LIMIT = 500

function candidateValue(row = {}, field) {
  const snakeField = String(field).replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
  return row?.[field] ?? row?.[snakeField]
}

export function reconcileCandidateIsReturn(row = {}) {
  const action = String(candidateValue(row, 'businessAction') || '').trim().toLowerCase()
  const direction = String(row?.direction || '').trim().toLowerCase()
  return action === 'supplier_return' || direction === 'out'
}

export function reconcileCandidateSignedNumber(row = {}, value) {
  const amount = Math.abs(Number(value) || 0)
  return reconcileCandidateIsReturn(row) ? -amount : amount
}

export function reconcileCandidateSignedValue(row = {}, field) {
  return reconcileCandidateSignedNumber(row, candidateValue(row, field))
}

export function reconcileCandidateActionText(row = {}) {
  if (reconcileCandidateIsReturn(row)) return '供应商退货'
  return candidateValue(row, 'inboundNo') ? '采购入库' : '入库'
}

export function reconcileCandidateDocumentNo(row = {}) {
  return String(
    reconcileCandidateIsReturn(row)
      ? candidateValue(row, 'returnNo') || ''
      : candidateValue(row, 'inboundNo') || ''
  ).trim()
}
