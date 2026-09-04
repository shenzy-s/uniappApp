import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const workerCoverage = readFileSync(
  new URL('../pages/scheduling/resource/worker-coverage/index.vue', import.meta.url),
  'utf8'
)
const supplierWorkbook = readFileSync(
  new URL('../pages/supplier/utils/supplierDeliveryWorkbook.js', import.meta.url),
  'utf8'
)

test('Android App-Plus uses a static XLSX dependency without removing H5 lazy loading', () => {
  assert.match(workerCoverage, /#ifdef APP-PLUS[\s\S]*import \* as XLSXModule from 'xlsx-js-style'/)
  assert.match(workerCoverage, /#ifndef APP-PLUS[\s\S]*const XLSXModule = await import\('xlsx-js-style'\)/)
})

test('Android App-Plus statically bundles supplier workbook dependencies', () => {
  assert.match(supplierWorkbook, /#ifdef APP-PLUS[\s\S]*import \* as QRCodeModule from 'qrcode'/)
  assert.match(supplierWorkbook, /import \* as ExcelJSModule from 'exceljs\/dist\/exceljs\.min\.js'/)
  assert.match(supplierWorkbook, /#ifndef APP-PLUS[\s\S]*const QRCodeModule = await import\('qrcode'\)/)
  assert.match(supplierWorkbook, /#ifndef APP-PLUS[\s\S]*const ExcelJSModule = await import\('exceljs\/dist\/exceljs\.min\.js'\)/)
})
