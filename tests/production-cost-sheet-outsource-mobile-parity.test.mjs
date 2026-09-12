import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const testDir = path.dirname(fileURLToPath(import.meta.url))
const pagePath = path.resolve(testDir, '../pages/production/aiConversation/index.vue')
const source = fs.readFileSync(pagePath, 'utf8')

test('提前零件委外列表使用 Web 同源的零件键和主子板分页规则', () => {
  assert.match(source, /const key = moldNo && partNo \? `\$\{moldNo\}::\$\{partNo\}`\.toUpperCase\(\) : ''/)
  assert.match(source, /const activeInspectionTopLevelItems = computed\(\(\) => activeInspectionItems\.value\.filter\(\(item\) => !costSheetInspectionIsSharedChild\(item\)\)\)/)
  assert.match(source, /costSheetInspectionItemsIncludingSharedChildren\(activeInspectionPageItems\.value\)/)
  assert.match(source, /partOutsourceKeys: costSheetSelectedPartKeys\.value/)
})

test('提前零件委外列表展示 Web 端核算总价和拼料子件字段', () => {
  assert.match(source, /<text>核算总价<\/text>/)
  assert.match(source, /<text>拼料子件<\/text>/)
  assert.match(source, /costSheetInspectionSharedChildCount\(item\)/)
  assert.match(source, /referenceTotalAmount/)
})
