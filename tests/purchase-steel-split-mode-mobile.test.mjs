import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('采购人员移动端同步网页端钢料拆单和不拆单处理方式', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const component = read('pages/purchase/components/purchase-agent-split-workbench/purchase-agent-split-workbench.vue')
  const api = read('api/purchase/aiWorkbench.js')
  const subApi = read('pages/purchase/api/purchase/aiWorkbench.js')

  for (const source of [api, subApi]) {
    assert.match(source, /async previewSplitMode\(payload = \{\}\)/)
    assert.match(source, /\/purchase\/workbench\/split\/mode-preview/)
    assert.match(source, /splitMode: payload\.splitMode \|\| 'auto_split'/)
    assert.match(source, /splitMode === 'no_split' \? \[\] : buyerSplitConfirmAssignments\(payload\.groups\)/)
    assert.match(source, /receiveSiteId: splitMode === 'no_split' \? Number\(payload\.receiveSiteId\) : undefined/)
    assert.match(source, /expectedSplitModeVersion: payload\.expectedSplitModeVersion \?\? undefined/)
  }

  assert.match(component, /钢料处理方式/)
  assert.match(component, />\s*拆单\s*<\/button>/)
  assert.match(component, />\s*不拆单\s*<\/button>/)
  assert.match(component, /ERP 整单候选/)
  assert.match(component, /整单收货点/)
  assert.match(component, /steelBlockingReasons\(\)/)
  assert.match(component, /v-if="!isSteel \|\| steelMode === 'auto_split'"/)
  assert.match(component, /props\.steelMode === 'no_split'\) return !firstText\(props\.noSplitReceiveSiteId\)/)

  assert.match(page, /const steelSplitMode = ref\('auto_split'\)/)
  assert.match(page, /const publishInquiryIsSteel = computed/)
  assert.match(page, /function isSteelPurchaseTodo\(todo = \{\}, splitDetail = \{\}, groups = \[\]\)/)
  assert.match(page, /purchaseAiWorkbenchApi\.previewSplitMode/)
  assert.match(page, /@select-steel-mode="selectSteelSplitMode"/)
  assert.match(page, /@select-no-split-site="selectSteelNoSplitReceiveSite"/)
  assert.match(page, /splitMode: steelSplitMode\.value/)
  assert.match(page, /expectedSplitModeVersion: splitDetailModeVersion\(publishSplitDetail\.value\)/)
  assert.match(page, /receiveSiteId: steelSplitMode\.value === 'no_split' \? steelNoSplitReceiveSiteId\.value : undefined/)
  assert.match(page, /请先选择整单收货点/)
  assert.match(page, /当前钢料处理方式 ERP 预览不可提交/)
})
