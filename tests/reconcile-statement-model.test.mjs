import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../pages/reconcile/statement/model.js', import.meta.url), 'utf8')
const model = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

test('merged ERP candidates submit every unique related ledger id', () => {
  const rows = [
    { ledgerId: 13, ledgerIds: [13, 12, 11, 12] },
    { ledger_id: 21, ledger_ids: [22, 21] },
  ]

  assert.deepEqual(model.candidateLedgerIds(rows[0]), [11, 12, 13])
  assert.deepEqual(model.selectedCandidateLedgerIds(rows), [11, 12, 13, 21, 22])
  assert.deepEqual(model.candidateLedgerIds({ ledger_ids: '[31, 30, 31]' }), [30, 31])
  assert.deepEqual(model.candidateLedgerIds({ ledger_id: '41', primary_ledger_id: 42 }), [41, 42])
  assert.deepEqual(model.candidateLedgerIds({ primaryLedgerId: '52' }), [52])
})

test('whole-statement final amount validation preserves reason-only disputes and rejects malformed values', () => {
  assert.deepEqual(model.parseDisputeAmount(''), { provided: false, valid: true, value: undefined })
  assert.deepEqual(model.parseDisputeAmount('1200.25'), { provided: true, valid: true, value: 1200.25 })
  assert.deepEqual(model.parseDisputeAmount('-80.50'), { provided: true, valid: true, value: -80.5 })
  assert.equal(model.parseDisputeAmount('12.345').valid, false)
  assert.equal(model.parseDisputeAmount('not-a-number').valid, false)
  assert.equal(model.parseDisputeAmount('-1', { nonNegative: true }).valid, false)
})
