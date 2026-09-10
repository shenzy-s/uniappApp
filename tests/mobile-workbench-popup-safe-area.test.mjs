import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

function assertBottomPopupOwnsSafeArea(page, ref) {
  const pattern = new RegExp(`<uni-popup\\s+ref="${ref}"\\s+type="bottom"[^>]*:safe-area="false"`)
  assert.match(page, pattern)
}

test('三个工作台底部弹窗不使用 uni-popup 的透明安全区', () => {
  const chairmanPage = read('pages/generalManager/aiConversation/index.vue')
  const moldManagerPage = read('pages/design/moldManagerAiConversation/index.vue')
  const designManagerPage = read('pages/design/managerAiConversation/index.vue')

  ;['priceApprovalPopup', 'priceApprovalMaterialPopup', 'chairmanMaterialItemEditPopup']
    .forEach((ref) => assertBottomPopupOwnsSafeArea(chairmanPage, ref))
  ;['designImportConfirmPopup', 'approvalPopup', 'approvalMaterialPopup', 'approvalItemEditPopup']
    .forEach((ref) => assertBottomPopupOwnsSafeArea(moldManagerPage, ref))
  ;['designImportConfirmPopup', 'approvalPopup', 'approvalMaterialPopup', 'approvalItemEditPopup']
    .forEach((ref) => assertBottomPopupOwnsSafeArea(designManagerPage, ref))

  assert.doesNotMatch(moldManagerPage, /ref="designImportConfirmPopup" type="bottom" background-color="transparent"/)
  assert.doesNotMatch(designManagerPage, /ref="designImportConfirmPopup" type="bottom" background-color="transparent"/)
})
