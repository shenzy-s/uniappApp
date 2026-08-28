import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
}

const designerPage = read('pages/design/aiConversation/index.vue')
const managerPage = read('pages/design/managerAiConversation/index.vue')

function sourceSlice(source, startText, endText) {
  const start = source.indexOf(startText)
  const end = source.indexOf(endText, start + startText.length)
  assert.notEqual(start, -1, `${startText} should exist`)
  assert.notEqual(end, -1, `${endText} should exist after ${startText}`)
  return source.slice(start, end)
}

test('设计人员图纸异常面板默认展开并保留已加载空状态', () => {
  assert.match(designerPage, /const DRAWING_ANOMALY_DEFAULT_EXPANDED = true/)
  assert.match(designerPage, /const drawingAnomalyExpanded = ref\(DRAWING_ANOMALY_DEFAULT_EXPANDED\)/)
  assert.match(designerPage, /v-if="drawingAnomalySummary\.panelVisible"/)
  assert.match(designerPage, /expanded: drawingAnomalyExpanded\.value/)
})

test('设计人员和主管刷新失败时保留上一次有效图纸异常快照', () => {
  for (const page of [designerPage, managerPage]) {
    const loader = sourceSlice(page, 'async function loadDrawingAnomalyTodos()', 'async function markDrawingAnomalyRead')
    assert.match(loader, /const erpLoaded = .*code === API_CODE_SUCCESS/)
    assert.match(loader, /if \(erpLoaded \|\| \(!drawingAnomalyLoaded\.value && nextRows\.length > 0\)\)/)
    assert.doesNotMatch(loader, /catch \(error\) \{\s*drawingAnomalyRows\.value = \[\]/)
  }
})

test('设计主管图纸异常面板同步可见数、总数并保持常开', () => {
  assert.match(managerPage, /visibleRows: filteredDrawingAnomalyRows\.value/)
  assert.match(managerPage, /当前可见 \$\{summary\.visibleCount\} \/ 共 \$\{summary\.totalCount\}/)
  assert.match(managerPage, /expanded: true/)
  assert.doesNotMatch(managerPage, /drawingAnomalyExpanded = !drawingAnomalyExpanded/)
})
