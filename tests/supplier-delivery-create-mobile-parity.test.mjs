import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const page = readFileSync(resolve(root, 'pages/supplier/delivery/detail.vue'), 'utf8')

test('供应商移动端新增发货不向整型订单参数传递空字符串', () => {
  assert.match(page, /function buildAvailableDeliveryQuery\(extra = \{\}\)[\s\S]*?const orderId = toOptionalInteger\(sourceOrderId\.value\)[\s\S]*?if \(orderId !== undefined\) query\.orderId = orderId/)
  assert.match(page, /listAvailableDeliveryDetails\(buildAvailableDeliveryQuery\(\{[\s\S]*?destinationKey: selectedDestinationKey\.value/)
  assert.doesNotMatch(page, /orderId: sourceOrderId\.value/)
})

test('供应商移动端新增发货保持管理端地址确认和整型明细契约', () => {
  assert.match(page, /deliveryInstructionId: item\.deliveryInstructionId \?\? item\.delivery_instruction_id/)
  assert.match(page, /item\.canShip === false \|\| !trimText\(item\.receiverAddress\)/)
  assert.match(page, /deliveryInstructionId: toOptionalInteger\(item\.deliveryInstructionId\)/)
  assert.match(page, /receiveSiteId: toOptionalInteger\(item\.receiveSiteId \?\? receiveSiteId\)/)
})
