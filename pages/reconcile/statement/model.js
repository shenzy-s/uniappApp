export function uniqueSortedLedgerIds(values = []) {
  return [...new Set((Array.isArray(values) ? values : [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0))]
    .sort((left, right) => left - right)
}

export function candidateLedgerIds(row = {}) {
  const related = row.ledgerIds || row.ledger_ids
  return uniqueSortedLedgerIds([
    ...(Array.isArray(related) ? related : []),
    row.ledgerId ?? row.ledger_id,
  ])
}

export function selectedCandidateLedgerIds(rows = []) {
  return uniqueSortedLedgerIds((Array.isArray(rows) ? rows : []).flatMap(candidateLedgerIds))
}

export function parseDisputeAmount(value, { nonNegative = false } = {}) {
  if (value === '' || value === null || value === undefined) {
    return { provided: false, valid: true, value: undefined }
  }
  const text = String(value).trim()
  const decimalPattern = /^-?(?:\d+|\d*\.\d{1,2})$/
  const amount = Number(text)
  const valid = Boolean(text)
    && decimalPattern.test(text)
    && Number.isFinite(amount)
    && (!nonNegative || amount >= 0)
  return { provided: true, valid, value: valid ? amount : undefined }
}
