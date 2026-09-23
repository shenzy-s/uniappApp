const MATERIAL_SHAPES = new Set(['方料', '圆料', '圆环料'])

function firstPresent(row = {}, ...keys) {
  const sources = [row, row?.displayValues, row?.display_values, row?.values]
  for (const source of sources) {
    if (!source || typeof source !== 'object' || Array.isArray(source)) continue
    for (const key of keys) {
      const value = source[key]
      if (value !== undefined && value !== null && value !== '') return value
    }
  }
  return null
}

function numberValue(value) {
  if (value === undefined || value === null || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function setAlias(row, snakeKey, camelKey, value) {
  const targets = [row, row?.displayValues, row?.display_values, row?.values]
    .filter((item, index, list) => item && typeof item === 'object' && !Array.isArray(item) && list.indexOf(item) === index)
  targets.forEach((target) => {
    target[snakeKey] = value
    target[camelKey] = value
  })
}

function clearAlias(row, snakeKey, camelKey) {
  setAlias(row, snakeKey, camelKey, null)
}

function normalizeShape(value) {
  const text = String(value || '').trim()
  if (text === '圆环') return '圆环料'
  return MATERIAL_SHAPES.has(text) ? text : ''
}

function expectedDimensionValue(expected = {}, snakeKey, camelKey) {
  return firstPresent(expected, snakeKey, camelKey)
}

export function drawingExpectedDimensions(row = {}) {
  const value = firstPresent(row, 'drawing_dimension_value', 'drawingDimensionValue')
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    if (typeof value !== 'string' || !value.trim()) return null
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
    } catch (error) {
      return null
    }
  }
  return value
}

export function drawingExpectedMaterialShape(row = {}) {
  const explicit = normalizeShape(firstPresent(row, 'drawing_material_shape', 'drawingMaterialShape'))
  if (explicit) return explicit
  const dimensions = drawingExpectedDimensions(row)
  if (!dimensions) return ''
  if (expectedDimensionValue(dimensions, 'length', 'length') != null
    && expectedDimensionValue(dimensions, 'width', 'width') != null) return '方料'
  if (expectedDimensionValue(dimensions, 'outer_diameter', 'outerDiameter') != null) {
    const inner = expectedDimensionValue(dimensions, 'inner_diameter', 'innerDiameter')
    return inner != null ? '圆环料' : '圆料'
  }
  return ''
}

export function drawingExpectedQuantity(row = {}) {
  const value = firstPresent(row, 'drawing_quantity', 'drawingQuantity')
  const parsed = numberValue(value)
  return parsed === null ? null : parsed
}

function isSteelLikeSheetType(sheetType = '') {
  return ['steel', 'stock_prepare'].includes(String(sheetType || '').trim().toLowerCase())
}

export function materialShape(row = {}, sheetType = 'steel') {
  const value = normalizeShape(firstPresent(
    row,
    'attached_order_material_shape',
    'attachedOrderMaterialShape',
    'material_shape',
    'materialShape',
    ...(isSteelLikeSheetType(sheetType) ? ['material_type', 'materialType'] : [])
  ))
  if (value) return value
  if (firstPresent(row, 'length', 'width') != null
    && firstPresent(row, 'length') != null
    && firstPresent(row, 'width') != null) return '方料'
  if (firstPresent(row, 'outer_diameter', 'outerDiameter') != null) {
    return firstPresent(row, 'inner_diameter', 'innerDiameter') != null ? '圆环料' : '圆料'
  }
  return ''
}

export function numbersClose(left, right) {
  const leftNumber = numberValue(left)
  const rightNumber = numberValue(right)
  return leftNumber !== null && rightNumber !== null && Math.abs(leftNumber - rightNumber) <= 0.001
}

function dimensionMismatch(row, expected, field) {
  const expectedValue = expectedDimensionValue(expected, field, field === 'outer_diameter' ? 'outerDiameter' : field === 'inner_diameter' ? 'innerDiameter' : field)
  if (expectedValue === null || expectedValue === undefined || expectedValue === '') return false
  return !numbersClose(firstPresent(row, field, field === 'outer_diameter' ? 'outerDiameter' : field === 'inner_diameter' ? 'innerDiameter' : field), expectedValue)
}

export function drawingMaterialShapeMismatch(row = {}, sheetType = 'steel') {
  const expected = drawingExpectedMaterialShape(row)
  return Boolean(expected) && materialShape(row, sheetType) !== expected
}

export function drawingDimensionMismatch(row = {}, sheetType = 'steel') {
  const expected = drawingExpectedDimensions(row)
  if (!expected) return false
  const expectedShape = drawingExpectedMaterialShape(row)
  const currentShape = materialShape(row, sheetType)
  if (expectedShape === '方料' && (currentShape !== '方料' || dimensionMismatch(row, expected, 'length') || dimensionMismatch(row, expected, 'width'))) return true
  if (expectedShape === '圆料' && (currentShape !== '圆料' || dimensionMismatch(row, expected, 'outer_diameter'))) return true
  if (expectedShape === '圆环料' && (currentShape !== '圆环料' || dimensionMismatch(row, expected, 'outer_diameter') || dimensionMismatch(row, expected, 'inner_diameter'))) return true
  if (expectedShape && currentShape === '方料' && expectedShape !== '方料') return true
  if (expectedShape && currentShape !== '方料' && expectedShape === '方料') return true
  return ['length', 'width', 'height', 'outer_diameter', 'inner_diameter'].some((field) => dimensionMismatch(row, expected, field))
}

export function drawingQuantityMismatch(row = {}) {
  const expected = drawingExpectedQuantity(row)
  return expected !== null && !numbersClose(firstPresent(row, 'qty', 'quantity'), expected)
}

function clearCorrectionMessages(row, prefix) {
  const keys = prefix === 'quantity'
    ? ['drawing_quantity_correction_message', 'drawingQuantityCorrectionMessage']
    : prefix === 'shape'
      ? ['drawing_material_shape_correction_message', 'drawingMaterialShapeCorrectionMessage']
      : ['drawing_dimension_correction_message', 'drawingDimensionCorrectionMessage']
  const targets = [row, row?.displayValues, row?.display_values, row?.values]
    .filter((item, index, list) => item && typeof item === 'object' && !Array.isArray(item) && list.indexOf(item) === index)
  targets.forEach((target) => keys.forEach((key) => { target[key] = '' }))
}

export function syncDrawingMatchFlags(row = {}, sheetType = 'steel') {
  const expectedShape = drawingExpectedMaterialShape(row)
  if (expectedShape) {
    const matched = !drawingMaterialShapeMismatch(row, sheetType)
    setAlias(row, 'drawing_material_shape_match', 'drawingMaterialShapeMatch', matched)
    if (matched) clearCorrectionMessages(row, 'shape')
  }

  const expected = drawingExpectedDimensions(row)
  if (expected) {
    const matched = !drawingMaterialShapeMismatch(row, sheetType) && !drawingDimensionMismatch(row, sheetType)
    setAlias(row, 'drawing_dimension_match', 'drawingDimensionMatch', matched)
    if (matched) clearCorrectionMessages(row, 'dimension')
  }

  const expectedQuantity = drawingExpectedQuantity(row)
  if (expectedQuantity !== null) {
    const matched = !drawingQuantityMismatch(row)
    setAlias(row, 'drawing_quantity_match', 'drawingQuantityMatch', matched)
    if (matched) clearCorrectionMessages(row, 'quantity')
  }
  return row
}

function correctionTextMatches(text, kind) {
  if (kind === 'quantity') return /数量|PCS/i.test(text)
  return /尺寸|料型|外径|内径|长度|长|宽|厚/.test(text)
}

export function drawingCorrectionRowIndex(message) {
  return Number(String(message || '').match(/^第\s*(\d+)\s*行/)?.[1] || 0)
}

export function findDrawingCorrectionRow(rows = [], message = '') {
  const rowIndex = drawingCorrectionRowIndex(message)
  if (!rowIndex) return null
  return rows.find((row, index) => Number(firstPresent(row, 'rowIndex', 'row_index') ?? index + 1) === rowIndex) || null
}

export function isDrawingCorrectionMessage(message, rows = [], sheetType = 'steel') {
  const row = findDrawingCorrectionRow(rows, message)
  if (!row) return false
  const text = String(message || '')
  return (correctionTextMatches(text, 'quantity') && drawingQuantityMismatch(row))
    || (correctionTextMatches(text, 'dimension') && drawingDimensionMismatch(row, sheetType))
}

export function collectDrawingCorrectionMessages(rows = []) {
  const keys = [
    'drawing_material_shape_correction_message',
    'drawingMaterialShapeCorrectionMessage',
    'drawing_dimension_correction_message',
    'drawingDimensionCorrectionMessage',
    'drawing_quantity_correction_message',
    'drawingQuantityCorrectionMessage'
  ]
  return Array.from(new Set(rows.flatMap((row) => keys.map((key) => String(firstPresent(row, key) || '').trim()).filter(Boolean))))
}

function applyDrawingDimensions(row, expected) {
  const expectedShape = drawingExpectedMaterialShape(row)
  if (expectedShape) {
    setAlias(row, 'material_shape', 'materialShape', expectedShape)
    setAlias(row, 'material_type', 'materialType', expectedShape)
  }
  if (expectedShape === '方料') {
    setAlias(row, 'length', 'length', numberValue(expectedDimensionValue(expected, 'length', 'length')))
    setAlias(row, 'width', 'width', numberValue(expectedDimensionValue(expected, 'width', 'width')))
    clearAlias(row, 'outer_diameter', 'outerDiameter')
    clearAlias(row, 'inner_diameter', 'innerDiameter')
  } else if (expectedShape === '圆料') {
    setAlias(row, 'outer_diameter', 'outerDiameter', numberValue(expectedDimensionValue(expected, 'outer_diameter', 'outerDiameter')))
    clearAlias(row, 'inner_diameter', 'innerDiameter')
    clearAlias(row, 'length', 'length')
    clearAlias(row, 'width', 'width')
  } else if (expectedShape === '圆环料') {
    setAlias(row, 'outer_diameter', 'outerDiameter', numberValue(expectedDimensionValue(expected, 'outer_diameter', 'outerDiameter')))
    setAlias(row, 'inner_diameter', 'innerDiameter', numberValue(expectedDimensionValue(expected, 'inner_diameter', 'innerDiameter')))
    clearAlias(row, 'length', 'length')
    clearAlias(row, 'width', 'width')
  } else {
    for (const field of ['length', 'width', 'height', 'outer_diameter', 'inner_diameter']) {
      const value = expectedDimensionValue(expected, field, field === 'outer_diameter' ? 'outerDiameter' : field === 'inner_diameter' ? 'innerDiameter' : field)
      if (value !== null && value !== undefined && value !== '') {
        const camel = field === 'outer_diameter' ? 'outerDiameter' : field === 'inner_diameter' ? 'innerDiameter' : field
        setAlias(row, field, camel, numberValue(value))
      }
    }
  }
  const height = expectedDimensionValue(expected, 'height', 'height')
  if (height !== null && height !== undefined && height !== '') setAlias(row, 'height', 'height', numberValue(height))
}

export function applyDrawingCorrectionByMessage(rows = [], message = '', options = {}) {
  const sheetType = options.sheetType || 'steel'
  const row = findDrawingCorrectionRow(rows, message)
  if (!row) return { corrected: false, row: null, quantityChanged: false, dimensionChanged: false }
  const text = String(message || '')
  const expectedQuantity = drawingExpectedQuantity(row)
  const expectedDimensions = drawingExpectedDimensions(row)
  const quantityChanged = correctionTextMatches(text, 'quantity') && expectedQuantity !== null && drawingQuantityMismatch(row)
  const dimensionChanged = correctionTextMatches(text, 'dimension') && Boolean(expectedDimensions) && drawingDimensionMismatch(row, sheetType)
  if (quantityChanged) {
    setAlias(row, 'qty', 'quantity', expectedQuantity)
  }
  if (dimensionChanged) applyDrawingDimensions(row, expectedDimensions)
  if (!quantityChanged && !dimensionChanged) return { corrected: false, row, quantityChanged: false, dimensionChanged: false }
  syncDrawingMatchFlags(row, sheetType)
  options.onChange?.(row, { quantityChanged, dimensionChanged })
  return { corrected: true, row, quantityChanged, dimensionChanged }
}
