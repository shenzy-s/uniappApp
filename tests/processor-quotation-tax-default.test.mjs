import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const entrustApi = readFileSync(resolve(root, 'api/entrust/quotation.js'), 'utf8')
const processorApi = readFileSync(resolve(root, 'api/processor/processor.js'), 'utf8')
const quotationPage = readFileSync(resolve(root, 'pages/entrust/quotation/index.vue'), 'utf8')
const processorInquiryPage = readFileSync(resolve(root, 'pages/processor/inquiry/index.vue'), 'utf8')

test('mobile legacy quotation APIs default every submitted quote to tax included', () => {
  for (const source of [entrustApi, processorApi]) {
    assert.match(source, /tax_included:\s*true,\s*\.\.\.data/)
    assert.match(source, /\/entrust\/inquiry\/invitation\/\$\{invitationId\}\/quote/)
  }
})

test('both mobile processor quotation forms disclose the default 13% tax rate', () => {
  assert.match(quotationPage, /<view class="erp-quote-tip">\s*当前报价按含税价提交，默认税率 13%/)
  assert.doesNotMatch(quotationPage, /v-if="isErpQuoteTask\(currentItem\)" class="erp-quote-tip"/)
  assert.match(processorInquiryPage, /<view class="tax-quote-tip">\s*当前报价按含税价提交，默认税率 13%/)
})
