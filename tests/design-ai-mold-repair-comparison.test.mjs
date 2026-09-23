import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const pageSource = readFileSync(
  new URL('../pages/design/aiConversation/index.vue', import.meta.url),
  'utf8'
)
const apiSource = readFileSync(
  new URL('../api/design/aiConversation.js', import.meta.url),
  'utf8'
)

function assertIncludes(source, fragment, message) {
  assert.ok(source.includes(fragment), message || `missing source fragment: ${fragment}`)
}

function assertOrdered(source, fragments, message) {
  let offset = 0
  for (const fragment of fragments) {
    const index = source.indexOf(fragment, offset)
    assert.ok(index >= 0, message || `missing ordered source fragment: ${fragment}`)
    offset = index + fragment.length
  }
}

test('design AI DXF uploads always use the mold repair business contract', () => {
  assertIncludes(
    apiSource,
    "const businessType = ['mold_repair', 'stock_prepare'].includes(sheetType) ? 'repair_other' : requestedBusinessType",
    'DXF uploads should not inherit the default new-model business type'
  )
  assertOrdered(
    apiSource,
    ['return {', '...options,', 'sheetType,', 'businessType,', 'designOrderType,', 'designOrderSubType'],
    'normalized upload fields should override raw caller options'
  )
  assertOrdered(
    pageSource,
    ['function prepareRepairUpload()', "designBusinessType.value = 'repair_other'", "chooseDesignFile('mold_repair')"],
    'the modify-drawing shortcut should switch both visible form state and upload type'
  )
  assertIncludes(
    pageSource,
    "expectedWidgetType: isMoldRepairUpload ? MOLD_REPAIR_REPORT_WIDGET : ''",
    'DXF upload should wait for the mold repair report instead of stopping at the first message'
  )
})

test('design AI renders authenticated old and new drawing comparison images', () => {
  assertIncludes(pageSource, "MOLD_REPAIR_COMPARISON_WIDGET = 'mold_repair.drawing.comparison'")
  assertIncludes(
    pageSource,
    'messageWidgetList(message).filter((widget) => !isMoldRepairComparisonWidget(widget))',
    'comparison widgets should not also render as empty generic widgets'
  )
  assertIncludes(pageSource, 'moldRepairComparisonData(widget).parts')
  assertIncludes(pageSource, 'part.oldPngUrl, part.old_png_url')
  assertIncludes(pageSource, 'part.newPngUrl, part.new_png_url')
  assertIncludes(pageSource, "different: '检测到视觉差异'")
  assertIncludes(pageSource, "identical: '截图内容一致'")
  assertOrdered(
    pageSource,
    ['downloadDrawingFileCompat', 'Authorization: `Bearer ${token}`'],
    'comparison screenshots should reuse the authenticated drawing downloader'
  )
  assertOrdered(
    pageSource,
    ['MOLD_REPAIR_IMAGE_KINDS', '修改前', '修改后', 'mold-repair-comparison-image'],
    'the message should show stable old/new image panes'
  )
  assertOrdered(
    pageSource,
    ['uni.previewImage({', 'current,', 'urls,'],
    'tapping a screenshot should preview both available images'
  )
  assertOrdered(
    pageSource,
    ['messages.value = nextMessages', 'ensureMoldRepairComparisonImages(nextMessages)'],
    'new session messages should trigger screenshot loading'
  )
})

test('design AI keeps mold repair summaries and refreshes an active conversation', () => {
  assertIncludes(pageSource, 'v-if="widgetStats(widget).length" class="ai-result-stats"')
  assertIncludes(pageSource, 'normalizeList(widget.badges)[0]')
  assertOrdered(
    pageSource,
    ['onShow(() => {', "currentMode.value === 'chat' && sessionId.value", 'refreshCurrentSessionMessages()'],
    'returning to an active conversation should load delayed comparison results'
  )
})
