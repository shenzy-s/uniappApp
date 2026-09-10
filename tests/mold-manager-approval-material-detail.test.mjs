import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('模具总经理审批明细不提供物料修改入口', () => {
  const page = read('pages/design/moldManagerAiConversation/index.vue')
  const materialStart = page.indexOf('ref="approvalMaterialPopup"')
  const materialEnd = page.indexOf('ref="approvalItemEditPopup"')
  const materialPopup = page.slice(materialStart, materialEnd)
  const editabilityStart = page.indexOf('function approvalItemEditable')
  const editabilityEnd = page.indexOf('function approvalItemBlockedReason', editabilityStart)
  const editability = page.slice(editabilityStart, editabilityEnd)

  assert.notEqual(materialStart, -1)
  assert.notEqual(materialEnd, -1)
  assert.match(materialPopup, /managerRoleKey !== 'mold_manager' && approvalItemEditable\(row\)/)
  assert.match(editability, /if \(managerRoleKey\.value === 'mold_manager'\) return false/)
  assert.match(page, /function openApprovalMaterialItem\(row = \{\}\) \{[\s\S]*?if \(approvalItemEditable\(row\)\)/)
})
