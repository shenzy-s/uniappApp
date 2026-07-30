import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('设计订单移动端使用与桌面端一致的物料明细修改接口', () => {
  const api = read('api/design/order.js')
  assert.match(api, /updateItem\(detailId, data = \{\}\)/)
  assert.match(api, /http\.put\(`\/design\/order\/item\/\$\{encodeURIComponent\(detailId\)\}`, data\)/)
})

test('设计订单物料明细按后端可编辑状态开放修改并提交完整载荷', () => {
  const page = read('pages/design/order/index.vue')
  assert.match(page, /editable: booleanValue\(item\.editable\) === true/)
  assert.match(page, /v-if="item\.editable \|\| hasText\(item\.editBlockedReason\)"/)
  assert.match(page, /v-else class="material-edit-btn" @click="openItemEdit\(item\)"/)
  assert.match(page, /v-model="itemEditForm\.materialMark"/)
  assert.match(page, /v-model="itemEditForm\.specification"/)
  assert.match(page, /v-model="itemEditForm\.modifyReason"/)
  assert.match(page, /if \(!modifyReason\)[\s\S]*请填写修改原因/)
  assert.match(page, /materialMark === trimText\(item\.materialMark\)[\s\S]*specification === trimText\(item\.specification\)/)
  assert.match(page, /designOrderApi\.updateItem\(item\.id, \{[\s\S]*materialMark,[\s\S]*specification,[\s\S]*modifyReason,/)
  assert.match(page, /await refreshCurrentDetail\(\)/)
})
