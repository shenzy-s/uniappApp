import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const pages = [
  readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8'),
  readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')
]

for (const [index, page] of pages.entries()) {
  test(`design AI approval page ${index + 1} requires a delivery date only for normal imports`, () => {
    assert.match(page, /<picker mode="date" :value="designImportExpectedDate" @change="changeDesignImportExpectedDate">/)
    assert.match(page, /values\.expectedDate,[\s\S]*values\.deliveryDate,[\s\S]*values\.requiredDeliveryDate/)
    assert.match(page, /expectedDate: designImportExpectedDate\.value,[\s\S]*deliveryDate: designImportExpectedDate\.value/)
    assert.match(page, /const changeSubmit = designImportIsChangeSubmit\(interaction\)/)
    assert.match(page, /if \(!changeSubmit && !designImportExpectedDate\.value\) \{[\s\S]*请选择交付日期后再提交[\s\S]*return/)
  })
}
