const AUTOCAD_COLORS = {
  1: '#ff3b30',
  2: '#facc15',
  3: '#22c55e',
  4: '#22d3ee',
  5: '#60a5fa',
  6: '#f472b6',
  7: '#e5e7eb',
  8: '#94a3b8',
  9: '#f8fafc',
}

function numberValue(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function cleanText(value = '') {
  return String(value || '')
    .replace(/\\P/g, '\n')
    .replace(/\{\\[^;{}]+;([^{}]*)\}/g, '$1')
    .replace(/\\[A-Za-z]+;?/g, '')
    .trim()
}

function colorFromGroups(groups = []) {
  const colorCode = numberValue(lastGroupValue(groups, '62'), 0)
  return AUTOCAD_COLORS[Math.abs(colorCode)] || '#22d3ee'
}

function lastGroupValue(groups = [], code) {
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    if (groups[index].code === code) return groups[index].value
  }
  return ''
}

function pairsFromDxf(text = '') {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)
  const pairs = []
  for (let index = 0; index < lines.length - 1; index += 2) {
    pairs.push({ code: lines[index].trim(), value: lines[index + 1] ?? '' })
  }
  return pairs
}

function pointFromGroups(groups = [], xCode = '10', yCode = '20') {
  const x = lastGroupValue(groups, xCode)
  const y = lastGroupValue(groups, yCode)
  if (x === '' || y === '') return null
  return { x: numberValue(x), y: numberValue(y) }
}

function entityFromGroups(type, groups = []) {
  const entityType = String(type || '').toUpperCase()
  const stroke = colorFromGroups(groups)
  if (entityType === 'LINE') {
    const start = pointFromGroups(groups, '10', '20')
    const end = pointFromGroups(groups, '11', '21')
    return start && end ? { type: 'line', start, end, stroke } : null
  }
  if (entityType === 'LWPOLYLINE') {
    const points = []
    let current = null
    groups.forEach((group) => {
      if (group.code === '10') {
        if (current?.x !== undefined && current?.y !== undefined) points.push(current)
        current = { x: numberValue(group.value), y: undefined }
      } else if (group.code === '20' && current) {
        current.y = numberValue(group.value)
      }
    })
    if (current?.x !== undefined && current?.y !== undefined) points.push(current)
    const flags = numberValue(lastGroupValue(groups, '70'), 0)
    return points.length >= 2 ? { type: 'polyline', points, closed: Boolean(flags & 1), stroke } : null
  }
  if (entityType === 'CIRCLE' || entityType === 'ARC') {
    const center = pointFromGroups(groups, '10', '20')
    const radius = numberValue(lastGroupValue(groups, '40'), 0)
    if (!center || radius <= 0) return null
    if (entityType === 'CIRCLE') return { type: 'circle', center, radius, stroke }
    return {
      type: 'arc',
      center,
      radius,
      startAngle: numberValue(lastGroupValue(groups, '50'), 0),
      endAngle: numberValue(lastGroupValue(groups, '51'), 360),
      stroke,
    }
  }
  if (entityType === 'TEXT' || entityType === 'MTEXT') {
    const point = pointFromGroups(groups, '10', '20')
    const rawText = groups.filter((group) => group.code === '1' || group.code === '3').map((group) => group.value).join('')
    const text = cleanText(rawText)
    if (!point || !text) return null
    return {
      type: 'text',
      point,
      text,
      height: Math.max(numberValue(lastGroupValue(groups, '40'), 2.5), 1),
      rotation: numberValue(lastGroupValue(groups, '50'), 0),
      stroke,
    }
  }
  if (entityType === 'INSERT') {
    const point = pointFromGroups(groups, '10', '20') || { x: 0, y: 0 }
    return {
      type: 'insert',
      name: String(lastGroupValue(groups, '2') || '').trim(),
      point,
      scaleX: numberValue(lastGroupValue(groups, '41'), 1) || 1,
      scaleY: numberValue(lastGroupValue(groups, '42'), 1) || 1,
      rotation: numberValue(lastGroupValue(groups, '50'), 0),
      stroke,
    }
  }
  return null
}

function collectEntities(pairs = [], startIndex = 0, endIndex = pairs.length) {
  const entities = []
  let index = startIndex
  while (index < endIndex) {
    const pair = pairs[index]
    if (pair?.code !== '0') {
      index += 1
      continue
    }
    const type = String(pair.value || '').trim().toUpperCase()
    if (!type || type === 'ENDSEC' || type === 'ENDBLK') break
    if (type === 'POLYLINE') {
      const headerGroups = []
      index += 1
      while (index < endIndex && !(pairs[index].code === '0' && ['VERTEX', 'SEQEND'].includes(String(pairs[index].value).trim().toUpperCase()))) {
        headerGroups.push(pairs[index])
        index += 1
      }
      const points = []
      while (index < endIndex && !(pairs[index].code === '0' && String(pairs[index].value).trim().toUpperCase() === 'SEQEND')) {
        if (pairs[index].code === '0' && String(pairs[index].value).trim().toUpperCase() === 'VERTEX') {
          const vertexGroups = []
          index += 1
          while (index < endIndex && pairs[index].code !== '0') {
            vertexGroups.push(pairs[index])
            index += 1
          }
          const point = pointFromGroups(vertexGroups, '10', '20')
          if (point) points.push(point)
        } else {
          index += 1
        }
      }
      if (points.length >= 2) {
        const flags = numberValue(lastGroupValue(headerGroups, '70'), 0)
        entities.push({ type: 'polyline', points, closed: Boolean(flags & 1), stroke: colorFromGroups(headerGroups) })
      }
      index += 1
      continue
    }
    const groups = []
    index += 1
    while (index < endIndex && pairs[index].code !== '0') {
      groups.push(pairs[index])
      index += 1
    }
    const entity = entityFromGroups(type, groups)
    if (entity) entities.push(entity)
  }
  return entities
}

function collectBlocks(pairs = []) {
  const blocks = {}
  let section = ''
  for (let index = 0; index < pairs.length; index += 1) {
    const pair = pairs[index]
    if (pair.code === '0' && String(pair.value).trim().toUpperCase() === 'SECTION') {
      section = String(pairs[index + 1]?.value || '').trim().toUpperCase()
      index += 1
      continue
    }
    if (pair.code === '0' && String(pair.value).trim().toUpperCase() === 'ENDSEC') {
      section = ''
      continue
    }
    if (section !== 'BLOCKS' || pair.code !== '0' || String(pair.value).trim().toUpperCase() !== 'BLOCK') continue
    const blockGroups = []
    index += 1
    while (index < pairs.length && !(pairs[index].code === '0' && String(pairs[index].value).trim().toUpperCase() !== 'BLOCK')) {
      blockGroups.push(pairs[index])
      index += 1
    }
    const name = String(lastGroupValue(blockGroups, '2') || '').trim()
    const base = pointFromGroups(blockGroups, '10', '20') || { x: 0, y: 0 }
    const entityStart = index
    while (index < pairs.length && !(pairs[index].code === '0' && String(pairs[index].value).trim().toUpperCase() === 'ENDBLK')) index += 1
    if (name) blocks[name] = { base, entities: collectEntities(pairs, entityStart, index) }
  }
  return blocks
}

function collectModelEntities(pairs = []) {
  let section = ''
  for (let index = 0; index < pairs.length; index += 1) {
    const pair = pairs[index]
    if (pair.code === '0' && String(pair.value).trim().toUpperCase() === 'SECTION') {
      section = String(pairs[index + 1]?.value || '').trim().toUpperCase()
      index += 1
      continue
    }
    if (section === 'ENTITIES') {
      const start = index + (pair.code === '2' ? 1 : 0)
      let end = start
      while (end < pairs.length && !(pairs[end].code === '0' && String(pairs[end].value).trim().toUpperCase() === 'ENDSEC')) end += 1
      return collectEntities(pairs, start, end)
    }
  }
  return []
}

function rotatePoint(point, degrees) {
  const radians = degrees * Math.PI / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return {
    x: point.x * cos - point.y * sin,
    y: point.x * sin + point.y * cos,
  }
}

function transformPoint(point, transform) {
  const shifted = {
    x: (point.x - transform.base.x) * transform.scaleX,
    y: (point.y - transform.base.y) * transform.scaleY,
  }
  const rotated = rotatePoint(shifted, transform.rotation)
  return { x: rotated.x + transform.point.x, y: rotated.y + transform.point.y }
}

function transformEntity(entity, transform) {
  if (entity.type === 'line') {
    return { ...entity, start: transformPoint(entity.start, transform), end: transformPoint(entity.end, transform) }
  }
  if (entity.type === 'polyline') {
    return { ...entity, points: entity.points.map((point) => transformPoint(point, transform)) }
  }
  if (entity.type === 'circle' || entity.type === 'arc') {
    return {
      ...entity,
      center: transformPoint(entity.center, transform),
      radius: entity.radius * Math.max(Math.abs(transform.scaleX), Math.abs(transform.scaleY)),
      startAngle: entity.startAngle === undefined ? undefined : entity.startAngle + transform.rotation,
      endAngle: entity.endAngle === undefined ? undefined : entity.endAngle + transform.rotation,
    }
  }
  if (entity.type === 'text') {
    return {
      ...entity,
      point: transformPoint(entity.point, transform),
      height: entity.height * Math.max(Math.abs(transform.scaleX), Math.abs(transform.scaleY)),
      rotation: entity.rotation + transform.rotation,
    }
  }
  return null
}

function expandInserts(entities = [], blocks = {}) {
  const result = []
  entities.forEach((entity) => {
    if (entity.type !== 'insert') {
      result.push(entity)
      return
    }
    const block = blocks[entity.name]
    if (!block?.entities?.length) return
    block.entities.forEach((blockEntity) => {
      if (blockEntity.type === 'insert') return
      const transformed = transformEntity(blockEntity, { ...entity, base: block.base })
      if (transformed) result.push({ ...transformed, stroke: blockEntity.stroke || entity.stroke })
    })
  })
  return result
}

function includePoint(bounds, point) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return
  bounds.minX = Math.min(bounds.minX, point.x)
  bounds.maxX = Math.max(bounds.maxX, point.x)
  bounds.minY = Math.min(bounds.minY, point.y)
  bounds.maxY = Math.max(bounds.maxY, point.y)
}

function drawingBounds(entities = []) {
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  entities.forEach((entity) => {
    if (entity.type === 'line') {
      includePoint(bounds, entity.start)
      includePoint(bounds, entity.end)
    } else if (entity.type === 'polyline') {
      entity.points.forEach((point) => includePoint(bounds, point))
    } else if (entity.type === 'circle' || entity.type === 'arc') {
      includePoint(bounds, { x: entity.center.x - entity.radius, y: entity.center.y - entity.radius })
      includePoint(bounds, { x: entity.center.x + entity.radius, y: entity.center.y + entity.radius })
    } else if (entity.type === 'text') {
      includePoint(bounds, entity.point)
      includePoint(bounds, { x: entity.point.x + entity.text.length * entity.height * 0.7, y: entity.point.y + entity.height })
    }
  })
  if (!Number.isFinite(bounds.minX) || !Number.isFinite(bounds.minY)) {
    return { minX: 0, minY: 0, maxX: 100, maxY: 100 }
  }
  const width = Math.max(bounds.maxX - bounds.minX, 1)
  const height = Math.max(bounds.maxY - bounds.minY, 1)
  const pad = Math.max(width, height) * 0.04
  return {
    minX: bounds.minX - pad,
    minY: bounds.minY - pad,
    maxX: bounds.maxX + pad,
    maxY: bounds.maxY + pad,
  }
}

export function isDxfText(text = '') {
  const normalized = String(text || '').slice(0, 10000).toUpperCase()
  return normalized.includes('SECTION') && normalized.includes('ENTITIES')
}

export function parseDxfDrawing(text = '') {
  if (!isDxfText(text)) throw new Error('预览文件不是有效的 DXF 图纸')
  const pairs = pairsFromDxf(text)
  const blocks = collectBlocks(pairs)
  const entities = expandInserts(collectModelEntities(pairs), blocks)
  return {
    entities,
    bounds: drawingBounds(entities),
  }
}
