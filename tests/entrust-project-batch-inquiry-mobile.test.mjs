import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('移动端委外项目提供与 Web 端对应的批量询价入口', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /批量询价（\{\{ noPriceSuppliers\.length \}\}个无价格加工方）/)
  assert.match(page, /const noPriceSuppliers = computed/)
  assert.match(page, /selectedSupplierIds/)
  assert.match(page, /function canSelectSupplier/)
  assert.match(page, /inquiryStatus === 'quoted'/)
  assert.match(page, /inquiryStatus === 'declined'/)
})

test('移动端批量询价提交后刷新候选加工商状态', () => {
  const api = read('api/entrust/project.js')
  const page = read('pages/entrust/project/index.vue')

  assert.match(api, /\/entrust\/project\/\$\{encodeURIComponent\(projectId \|\| ''\)\}\/batch-inquiry/)
  assert.match(page, /entrustProjectApi\.batchInquiry\(detail\.value\.id/)
  assert.match(page, /const supplierIds = \[\.\.\.new Set\(selectedSupplierIds\.value\)\]/)
  assert.match(page, /supplier_ids: supplierIds/)
  assert.match(page, /skipped_supplier_ids/)
  assert.match(page, /await loadMatch\(detail\.value\.id\)/)
  assert.match(page, /row\.base_price \?\? row\.reference_price/)
  assert.match(page, /row\.coverage_ratio \?\? row\.coverage_rate/)
})

test('移动端批量询价表单和 Web 端使用相同的业务字段', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /inquiryForm\.customerName/)
  assert.match(page, /inquiryForm\.customerContact/)
  assert.match(page, /inquiryForm\.customerPhone/)
  assert.match(page, /inquiryForm\.inquiryDate/)
  assert.match(page, /inquiryForm\.materialPreparation/)
  assert.match(page, /customer_name: customerName/)
  assert.match(page, /customer_contact:/)
  assert.match(page, /customer_phone:/)
  assert.match(page, /inquiry_date:/)
  assert.match(page, /material_preparation:/)
})

test('移动端项目状态优先采用 Web 端使用的流程状态字段', () => {
  const page = read('pages/entrust/project/index.vue')

  assert.match(page, /flowStatusLabel: row\.flow_status_label \?\? row\.flowStatusLabel/)
  assert.match(page, /flowPhase: row\.flow_phase \?\? row\.flowPhase/)
  assert.match(page, /if \(row\.flowStatusLabel\) return row\.flowStatusLabel/)
  assert.match(page, /statusText\(item\)/)
  assert.match(page, /statusText\(detail\)/)
})
