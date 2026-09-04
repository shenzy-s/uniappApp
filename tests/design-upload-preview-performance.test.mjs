import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const pages = [
  read('pages/design/aiConversation/index.vue'),
  read('pages/design/managerAiConversation/index.vue')
]

function sourceSlice(source, startText, endText) {
  const start = source.indexOf(startText)
  const end = source.indexOf(endText, start + startText.length)
  assert.notEqual(start, -1, `${startText} should exist`)
  assert.notEqual(end, -1, `${endText} should exist after ${startText}`)
  return source.slice(start, end)
}

test('design workbench preview limits rendering and caches derived row data', () => {
  for (const page of pages) {
    assert.match(page, /const DESIGN_IMPORT_PREVIEW_PAGE_SIZE = 5/)
    assert.match(page, /designImportPreviewRow\(row, message\.interaction, designImportPreviewPageStart\(message\.interaction\) \+ rowIndex\)/)
    assert.match(page, /function designImportPreviewRowsFromSources\(values, interaction\)/)
    assert.match(page, /rows: designImportPreviewRowsFromSources\(values, interaction\)/)

    const cacheBlock = sourceSlice(page, 'function designImportPreviewCacheEntry(interaction)', 'function invalidateDesignImportPreviewCache')
    assert.doesNotMatch(cacheBlock, /findArrayDeep\(interaction/)

    const sheetTypeBlock = sourceSlice(page, 'function designImportSheetType(interaction)', 'function designImportDrawingText')
    assert.match(sheetTypeBlock, /cache && cache\.sheetType !== null/)
    assert.match(sheetTypeBlock, /cache\.sheetType = type/)
    assert.match(page, /cache && cache\.totalQuantity !== null/)
    assert.match(page, /cache && cache\.techRequirements !== null/)
    assert.doesNotMatch(page, /if \(cache\?\.(?:sheetType|totalQuantity|techRequirements) !== null\)/)

    const columnsBlock = sourceSlice(page, 'function designImportPreviewColumns(interaction)', 'function designImportColumnWidths')
    assert.match(columnsBlock, /const columns = \[\.\.\.fullColumns\]/)
    assert.doesNotMatch(columnsBlock, /WORKBENCH_PREVIEW_KEYS/)

    const keyBlock = sourceSlice(page, 'function designImportPreviewKey(interaction)', 'function isDesignImportPreviewOpen')
    assert.doesNotMatch(keyBlock, /JSON\.stringify/)
    assert.match(page, /cache\.calculationRows\.has\(raw\)/)
  }
})

test('manager workbench edits persist the active row and reprice in its interaction scope', () => {
  const manager = pages[1]
  assert.match(manager, /persistDesignImportPreviewRow\(interaction, result\.row\)/)
  assert.match(manager, /designImportRecalculateSteelRow\(nextRow, interaction\)/)
  assert.match(manager, /designImportRecalculateSteelRow\(row, interaction\)/)
  assert.match(manager, /designImportRequestSteelReprice\(row, interaction\)/)
  assert.match(manager, /function designImportRequestSteelReprice\(row, interaction = null\)/)
  assert.match(manager, /const targetInteraction = interaction \|\| activeDesignImportInteraction\.value/)
  assert.match(manager, /invalidateDesignImportPreviewCache\(targetInteraction\)/)
})
