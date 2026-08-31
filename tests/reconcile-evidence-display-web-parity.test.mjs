import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const page = readFileSync(new URL('../pages/reconcile/statement/index.vue', import.meta.url), 'utf8')

function extractFunction(name, nextName) {
  const pattern = new RegExp(`function ${name}\\([^]*?(?=\\nfunction ${nextName}\\()`)
  return page.match(pattern)?.[0] || ''
}

test('reconcile evidence display localizes web business codes and embedded ISO timestamps', () => {
  assert.match(page, /refund_return:\s*'退款\/退货'/)
  assert.match(page, /approve:\s*'通过'/)
  assert.match(page, /reject:\s*'驳回'/)
  assert.match(page, /acknowledged:\s*'已确认'/)
  assert.match(page, /pending:\s*'待确认'/)
  assert.match(page, /CNY:\s*'人民币'/)
  assert.match(page, /normalizeEvidenceDisplayText/)
  assert.match(page, /dateTimeText\(matched\)/)
  assert.doesNotMatch(extractFunction('evidenceTypeText', 'evidenceSpeakerText'), /displayText\(value,\s*'其他'\)/)
})

test('reconcile timestamps are readable and retain seconds', () => {
  const source = page.slice(
    page.indexOf('const SHANGHAI_UTC_OFFSET_MS'),
    page.indexOf('function trimText'),
  )
  const dateTimeText = Function(`${source}; return dateTimeText`)()
  const utcTime = Date.parse('2026-08-25T02:29:15Z')

  assert.equal(dateTimeText('2026-08-25T10:29:15.123+08:00'), '2026-08-25 10:29:15')
  assert.equal(dateTimeText('2026-08-25T02:29:15Z'), '2026-08-25 10:29:15')
  assert.equal(dateTimeText('2026-08-25T02:29:15+00:00'), '2026-08-25 10:29:15')
  assert.equal(dateTimeText('2026-08-25T18:29:15Z'), '2026-08-26 02:29:15')
  assert.equal(dateTimeText('2026-08-25 10:29'), '2026-08-25 10:29:00')
  assert.equal(dateTimeText(utcTime), '2026-08-25 10:29:15')
  assert.equal(dateTimeText(String(utcTime / 1000)), '2026-08-25 10:29:15')
  assert.equal(dateTimeText(''), '-')
})

test('reconcile currency names are localized instead of exposing English codes', () => {
  const source = extractFunction('currencyName', 'currencyMoney')
  const trimText = (value) => value == null ? '' : String(value).trim()
  const frozenConfigValue = (record, camel, snake) => record[camel] ?? record[snake]
  const currencyName = Function('trimText', 'frozenConfigValue', `${source}; return currencyName`)(trimText, frozenConfigValue)

  assert.equal(currencyName({ currencyCode: 'CNY' }), '人民币（CNY）')
  assert.equal(currencyName({ currency_code: 'USD' }), '美元（USD）')
  assert.equal(currencyName({ currency: 'HKD' }), '港币（HKD）')
  assert.equal(currencyName({ currency: 'ABC' }), '其他币种')
})
