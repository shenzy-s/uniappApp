import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const read = (file) => readFileSync(resolve(file), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')

const uploadApi = read('api/design/upload.js')
const uploadPage = read('pages/design/upload/index.vue')
const orderPage = read('pages/design/order/index.vue')

test('设计订单审批状态映射为中文', () => {
  assert.match(orderPage, /function approvalStatusLabel\(value\)/)
  assert.match(orderPage, /approvalStatusLabel\(detail\.approvalStatus\)/)
  for (const label of [
    '草稿',
    '待设计主管审批',
    '审批中',
    '设计审批已通过',
    '已通过',
    '已驳回',
    '无需审批',
    '已完成',
    '已取消',
  ]) {
    assert.match(orderPage, new RegExp(label), `缺少审批状态文案：${label}`)
  }
})

test('图纸预览不再请求已下线的端点', () => {
  // The backend removed both preview routes; only the server-provided URL is used.
  assert.doesNotMatch(uploadPage, /design\/upload\/standard-drawing-preview/)
  assert.doesNotMatch(uploadPage, /design\/upload\/misumi-drawing-preview/)
  assert.match(uploadPage, /rowValue\(item, 'drawing_preview_url', 'drawingPreviewUrl'\)/)
})

test('图纸预览门槛与网页端三条件一致', () => {
  assert.match(uploadPage, /drawingStatus && drawingStatus !== 'has_drawing'\) return false/)
  assert.match(uploadPage, /accessStatus === 'unavailable'\) return false/)
  assert.match(uploadPage, /return Boolean\(absoluteDrawingUrl\(item\)\)/)
})

test('钢料重新核价接口对齐 /design/upload/reprice', () => {
  assert.match(uploadApi, /\/design\/upload\/reprice/)
  assert.match(uploadApi, /async reprice\(data = \{\}\)/)
})

test('核价按行提交并回填后端返回的价格', () => {
  assert.match(uploadPage, /sheetType: (?:stockPrepare \? 'stock_prepare' : )?'steel',\s*previewRows: \[payload\]/)
  assert.match(uploadPage, /data\.previewRows \|\| data\.preview_rows/)
  assert.match(uploadPage, /if \(pricedRow\) Object\.assign\(item, pricedRow\)/)
})

test('核价带请求令牌防竞态与加载态', () => {
  assert.match(uploadPage, /const repriceTokens = new WeakMap\(\)/)
  assert.match(uploadPage, /if \(repriceTokens\.get\(item\) !== token\) return/)
  assert.match(uploadPage, /item\._steel_price_loading = true/)
  assert.match(uploadPage, /_steel_price_loading = false/)
})

test('核价失败清空后端负责的价格字段', () => {
  assert.match(uploadPage, /const STEEL_PRICE_FIELDS = \[/)
  for (const field of [
    'final_price_source',
    'steel_surcharge_amount',
    'steel_base_unit_price',
    'steel_surcharge_piece_fee',
    'steel_aging_unit_price',
    'steel_aging_partner_name',
  ]) {
    assert.match(uploadPage, new RegExp(field), `清价字段缺失：${field}`)
  }
  assert.match(uploadPage, /核价失败，请重新选择时效处理或修改尺寸后重试/)
})

test('时效处理缺省为否并触发一次核价', () => {
  assert.match(uploadPage, /_requires_default_aging_reprice = true/)
  assert.match(uploadPage, /function repriceDefaultedAgingRows\(\)/)
  assert.match(uploadPage, /repriceDefaultedAgingRows\(\)\n\}/)
  assert.match(uploadPage, /正在按ERP基础价格核算/)
})

test('尺寸与数量变更后向后端重新核价', () => {
  assert.match(uploadPage, /recalculateSteelPricing\(item\)\s*\n\s*requestSteelReprice\(item\)/)
  assert.match(uploadPage, /正在按ERP价格重新核算/)
})

test('钢料行展示核算价格与计算过程', () => {
  assert.match(uploadPage, /isSteelLikeSheetType\(sheetType\)" class="pricing-fields"/)
  assert.match(uploadPage, /item\._steel_price_loading \? '核算中'/)
  assert.match(uploadPage, /isSteelLikeSheetType\(sheetType\)" class="calculation-field"/)
})

test('逐行钢料公差按网页端算法推导', () => {
  assert.match(uploadPage, /function calculateSteelTolerance\(item = \{\}\)/)
  // Only square stock, and the tier boundaries are 500 / 800.
  assert.match(uploadPage, /materialShape\(item\) !== '方料'\) return EMPTY_STEEL_TOLERANCE/)
  assert.match(uploadPage, /specification <= 500 \? 1 : specification <= 800 \? 2 : 3/)
  // Width deliberately reuses the length tolerance.
  assert.match(uploadPage, /widthRange: formatAllowedRange\(width, lengthTolerance\)/)
  assert.match(uploadPage, /thicknessRange: formatAllowedRange\(item\.height, thicknessTolerance\)/)
  assert.match(uploadPage, /rules\.find\(\(rule\) => Number\(rule\?\.seq\) === sequence\) \|\| rules\[sequence - 1\]/)
})

test('公差区间由标称值加减公差得出', () => {
  assert.match(uploadPage, /function parseToleranceRange\(value\)/)
  // Takes the first two signed numbers out of a tolerance string like "-0/+0.5".
  assert.ok(
    uploadPage.includes('values.slice(0, 2).map(Number)'),
    '未取公差字符串里的前两个数值',
  )
  assert.ok(
    uploadPage.includes('dimensionText(nominal + range[0])'),
    '下限未按标称值加公差计算',
  )
  assert.ok(
    uploadPage.includes('dimensionText(nominal + range[1])'),
    '上限未按标称值加公差计算',
  )
})

test('公差仅在可推导时展示', () => {
  assert.match(uploadPage, /v-if="isSteelLikeSheetType\(sheetType\) && hasSteelTolerance\(item\)"/)
  assert.match(uploadPage, /function hasSteelTolerance\(item = \{\}\)/)
})
