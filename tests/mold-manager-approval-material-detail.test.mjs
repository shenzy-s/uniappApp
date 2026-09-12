import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('模具总经理审批明细使用物料卡片且不提供修改入口', () => {
  const page = read('pages/design/moldManagerAiConversation/index.vue')
  const materialStart = page.indexOf('ref="approvalMaterialPopup"')
  const materialEnd = page.indexOf('ref="approvalItemEditPopup"')
  const materialPopup = page.slice(materialStart, materialEnd)
  const editabilityStart = page.indexOf('function approvalItemEditable')
  const editabilityEnd = page.indexOf('function approvalItemBlockedReason', editabilityStart)
  const editability = page.slice(editabilityStart, editabilityEnd)

  assert.notEqual(materialStart, -1)
  assert.notEqual(materialEnd, -1)
  assert.match(materialPopup, /class="approval-material-card-list"/)
  assert.match(materialPopup, /class="approval-material-card"/)
  assert.match(materialPopup, /approvalMaterialCardTitle\(row\)/)
  assert.match(materialPopup, /approvalMaterialCardColumns\(section\)/)
  assert.match(materialPopup, /class="approval-material-card-drawing download"/)
  assert.match(materialPopup, /downloadOrderDrawing\(row\)/)
  assert.doesNotMatch(materialPopup, /approval-material-table-scroll/)
  assert.doesNotMatch(materialPopup, /approval-material-action edit/)
  assert.match(editability, /if \(managerRoleKey\.value === 'mold_manager'\) return false/)
  assert.match(page, /function openApprovalMaterialItem\(row = \{\}\) \{[\s\S]*?if \(approvalItemEditable\(row\)\)/)
  assert.match(page, /function approvalMaterialCardColumns\(section = \{\}\)/)
  assert.doesNotMatch(page, /isApprovalMaterialCardAuxiliaryColumn/)
  assert.match(page, /\.approval-material-card-fields \{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
})
