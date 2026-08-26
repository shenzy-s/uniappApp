export function uniqueSortedLedgerIds(values = []) {
  return [...new Set(parseLedgerValues(values)
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0))]
    .sort((left, right) => left - right)
}

function parseLedgerValues(value) {
  if (Array.isArray(value)) return value.flatMap(parseLedgerValues)
  if (value === undefined || value === null || value === '') return []
  if (typeof value === 'number') return [value]
  const text = String(value).trim()
  if (!text) return []
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return parsed.flatMap(parseLedgerValues)
    } catch (error) {
      // Fall through to delimiter parsing for legacy payloads.
    }
  }
  return text.split(/[\s,;|]+/).filter(Boolean)
}

export function candidateLedgerIds(row = {}) {
  const related = row.ledgerIds ?? row.ledger_ids
  const relatedIds = uniqueSortedLedgerIds(related)
  if (relatedIds.length) return relatedIds
  return uniqueSortedLedgerIds([
    row.ledgerId ?? row.ledger_id,
    row.primaryLedgerId ?? row.primary_ledger_id,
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
