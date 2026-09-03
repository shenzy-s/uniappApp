import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const correctionSource = readFileSync(new URL('../pages/design/utils/drawingCorrection.js', import.meta.url), 'utf8')
const uploadSource = readFileSync(new URL('../pages/design/upload/index.vue', import.meta.url), 'utf8')
const aiSource = readFileSync(new URL('../pages/design/aiConversation/index.vue', import.meta.url), 'utf8')
const managerAiSource = readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8')

test('mobile drawing correction shares the Web expected-value contract', () => {
  assert.match(correctionSource, /drawingExpectedDimensions/, 'correction should read drawing dimensions')
  assert.match(correctionSource, /drawingExpectedQuantity/, 'correction should read drawing quantity')
  assert.match(correctionSource, /applyDrawingCorrectionByMessage/, 'correction should locate and update the matching row')
  assert.match(correctionSource, /drawing_dimension_match/, 'correction should synchronize drawing dimension match flags')
  assert.match(correctionSource, /drawing_quantity_match/, 'correction should synchronize drawing quantity match flags')
})

test('shared drawing correction updates steel rows and clears mismatch flags', async () => {
  const correction = await import(`data:text/javascript,${encodeURIComponent(correctionSource)}`)
  const rows = [{
    rowIndex: 1,
    material_shape: '方料',
    material_type: '方料',
    length: 80,
    width: 40,
    height: 10,
    qty: 2,
    drawing_material_shape: '方料',
    drawing_dimension_value: { length: 120, width: 60, height: 25 },
    drawing_quantity: 6
  }]

  const result = correction.applyDrawingCorrectionByMessage(
    rows,
    '第 1 行料单尺寸与图纸加工说明不一致，请核对：数量、尺寸',
    { sheetType: 'steel' }
  )

  assert.equal(result.corrected, true)
  assert.equal(result.quantityChanged, true)
  assert.equal(result.dimensionChanged, true)
  assert.deepEqual(
    { length: rows[0].length, width: rows[0].width, height: rows[0].height, qty: rows[0].qty },
    { length: 120, width: 60, height: 25, qty: 6 }
  )
  assert.equal(rows[0].drawing_dimension_match, true)
  assert.equal(rows[0].drawing_quantity_match, true)
})

test('standalone mobile design upload exposes actionable drawing correction', () => {
  assert.match(uploadSource, /collectDrawingCorrectionMessages\(importableRows\)/, 'row correction messages should be promoted to the result notices')
  assert.match(uploadSource, /canApplyDrawingCorrection\(message\)/, 'standalone upload should expose correction only for the matching row')
  assert.match(uploadSource, /handleDrawingCorrection\(message\)/, 'standalone upload should provide a correction action')
  assert.match(uploadSource, /recalculateSteelRow\(result\.row\)/, 'steel correction should recalculate and reprice the row')
})

test('AI steel upload edits the submitted preview rows', () => {
  assert.match(aiSource, /designImportDrawingCorrectionWarnings/, 'AI upload should surface drawing correction warnings')
  assert.match(aiSource, /design-import-steel-editor/, 'AI steel upload should render editable steel controls')
  assert.match(aiSource, /designUploadApi\.reprice/, 'AI steel edits should call the ERP repricing endpoint')
  assert.match(aiSource, /previewRows:\s*designImportPreviewRows\(interaction\)/, 'approval confirmation should submit the edited preview rows')
  assert.match(aiSource, /handleDesignImportDrawingCorrection\(message\.interaction, warning\)/, 'AI upload should provide a drawing correction action')
  assert.match(aiSource, /designImportCanApplyDrawingCorrection\(message\.interaction, warning\)/, 'AI upload should expose correction only for the matching row')
})

test('manager AI steel upload matches the design AI correction flow', () => {
  assert.match(managerAiSource, /designImportDrawingCorrectionWarnings/, 'manager AI upload should surface drawing correction warnings')
  assert.match(managerAiSource, /design-import-steel-editor/, 'manager AI steel upload should render editable steel controls')
  assert.match(managerAiSource, /import \{ designUploadApi \} from '\.\.\/api\/design\/upload'/, 'manager AI should use the design upload pricing API')
  assert.match(managerAiSource, /designUploadApi\.reprice/, 'manager AI steel edits should call the ERP repricing endpoint')
  assert.match(managerAiSource, /previewRows:\s*designImportPreviewRows\(interaction\)/, 'manager approval should submit the edited preview rows')
  assert.match(managerAiSource, /handleDesignImportDrawingCorrection\(message\.interaction, warning\)/, 'manager AI upload should provide a drawing correction action')
  assert.match(managerAiSource, /designImportCanApplyDrawingCorrection\(message\.interaction, warning\)/, 'manager AI upload should expose correction only for the matching row')
})
