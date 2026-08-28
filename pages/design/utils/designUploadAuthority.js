const RESPONSE_WRAPPER_KEYS = [
  'data',
  'result',
  'payload',
  'importResult',
  'import_result',
  'authority',
  'projectMoldAuthority',
  'project_mold_authority',
  'parseResult',
  'parse_result',
  'state',
  'values',
  'draftData',
  'draft_data',
  'metadata'
]

const AUTHORITY_WRAPPER_KEYS = [
  'authority',
  'projectMoldAuthority',
  'project_mold_authority'
]

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function present(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function firstPresent(source, keys) {
  for (const key of keys) {
    if (present(source?.[key])) return source[key]
  }
  return undefined
}

function responseObjects(source) {
  const queue = [source]
  const objects = []
  const seen = new Set()
  while (queue.length && objects.length < 16) {
    const item = record(queue.shift())
    if (!item || seen.has(item)) continue
    seen.add(item)
    objects.push(item)
    RESPONSE_WRAPPER_KEYS.forEach((key) => {
      const child = record(item[key])
      if (child) queue.push(child)
    })
  }
  return objects
}

function normalizeId(value) {
  if (!present(value)) return undefined
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric > 0 ? numeric : value
}

function isCompleteAuthorityCandidate(source) {
  return present(firstPresent(source, ['projectId', 'project_id']))
    && present(firstPresent(source, ['projectNo', 'project_no']))
    && present(firstPresent(source, ['moldId', 'mold_id']))
    && present(firstPresent(source, ['moldNo', 'mold_no']))
}

export function extractDesignUploadAuthority(source = {}) {
  const objects = responseObjects(source)
  const explicitCandidate = objects
    .flatMap((item) => AUTHORITY_WRAPPER_KEYS.map((key) => record(item[key])))
    .find(isCompleteAuthorityCandidate)
  const candidate = explicitCandidate || objects.find(isCompleteAuthorityCandidate)
  if (!candidate) return {}

  const result = {
    projectId: normalizeId(firstPresent(candidate, ['projectId', 'project_id'])),
    projectNo: firstPresent(candidate, ['projectNo', 'project_no']),
    moldId: normalizeId(firstPresent(candidate, ['moldId', 'mold_id'])),
    moldNo: firstPresent(candidate, ['moldNo', 'mold_no'])
  }

  return Object.fromEntries(Object.entries(result).filter(([, value]) => present(value)))
}

export function hasDesignUploadAuthority(source = {}) {
  return Object.keys(extractDesignUploadAuthority(source)).length > 0
}

export function applyDesignUploadAuthority(target, source = {}) {
  if (!target || typeof target !== 'object') return {}
  const authority = extractDesignUploadAuthority(source)
  Object.assign(target, authority)
  if (present(authority.moldNo)) target.moldCode = authority.moldNo
  return authority
}
