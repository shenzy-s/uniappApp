// 图纸二维码内容解析：与 ERP 侧 qr_dxf_reader.parse_qr_payload 保持同一口径。
// 支持三种现场格式：
//   1) 报工工作台链接   /production/workReportWorkbench?moldNo=M260063-P1&partNo=DIE-01&route=S-SS-Z
//   2) 中文多行文本     厂内模号：M260063-P1  图号：DIE-01  工艺：S-SS-Z
//   3) 纯代号串         M260063-P1|DIE-01|S-SS-Z

const MOLD_KEYS = ['moldNo', 'mold_no', 'moldCode', 'mold_code', 'mold', 'moldNumber', 'm']
const PART_KEYS = ['partNo', 'part_no', 'partCode', 'part_code', 'part', 'partNumber', 'p']
const ROUTE_KEYS = ['route', 'routes', 'routeCodes', 'route_codes', 'process', 'processes', 'craft']
const ORDER_KEYS = ['workOrderId', 'work_order_id', 'orderId', 'order_id', 'orderRef', 'order_ref']

function safeDecode(value) {
  const text = String(value == null ? '' : value)
  try {
    return decodeURIComponent(text)
  } catch (error) {
    return text
  }
}

function parseQuery(raw) {
  const index = raw.indexOf('?')
  if (index < 0) return null
  const query = raw.slice(index + 1).split('#')[0]
  if (!query) return null
  const map = {}
  query.split('&').forEach((pair) => {
    if (!pair) return
    const cut = pair.indexOf('=')
    const key = safeDecode(cut < 0 ? pair : pair.slice(0, cut)).trim()
    if (!key) return
    map[key] = safeDecode(cut < 0 ? '' : pair.slice(cut + 1))
  })
  return Object.keys(map).length ? map : null
}

function pickFirst(map, keys) {
  for (let i = 0; i < keys.length; i += 1) {
    const value = map[keys[i]]
    if (value != null && String(value).trim()) return String(value).trim()
  }
  return ''
}

const TEXT_PATTERNS = [
  ['moldNo', /(?:厂内模号|模具号|模号)\s*[:：]\s*([^\s，,;；|]+)/],
  ['partNo', /(?:图号|零件号|件号)\s*[:：]\s*([^\s，,;；|]+)/],
  ['route', /(?:工艺代号|工艺路线|工艺)\s*[:：]\s*([^\s，,;；|]+)/],
]

// 纯代号串兜底：形如 M260063-P1 / DIE-01 / S-SS-Z-QC
function parseBareCodes(raw) {
  const tokens = raw
    .split(/[\s，,;；|]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  if (tokens.length < 2) return { moldNo: '', partNo: '', route: '' }
  const moldNo = tokens.find((token) => /^M\d{4,}/i.test(token)) || ''
  const rest = tokens.filter((token) => token !== moldNo)
  const partNo = rest.find((token) => /^[A-Z]{2,}[-_]?\d+/i.test(token) && !/^M\d{4,}/i.test(token)) || ''
  const route = rest.find((token) => /^[A-Z]{1,3}(?:-[A-Z]{1,3})+$/i.test(token)) || ''
  return { moldNo, partNo, route }
}

/**
 * 解析图纸二维码原文。
 * @returns {{ok:boolean, moldNo:string, partNo:string, route:string, workOrderId:string, raw:string, format:string}}
 */
export function parseDrawingQr(raw) {
  const text = String(raw == null ? '' : raw).trim()
  const result = {
    ok: false,
    moldNo: '',
    partNo: '',
    route: '',
    workOrderId: '',
    raw: text,
    format: '',
  }
  if (!text) return result

  const query = parseQuery(text)
  if (query) {
    result.moldNo = pickFirst(query, MOLD_KEYS)
    result.partNo = pickFirst(query, PART_KEYS)
    result.route = pickFirst(query, ROUTE_KEYS)
    result.workOrderId = pickFirst(query, ORDER_KEYS)
    if (result.moldNo || result.partNo) result.format = 'url'
  }

  if (!result.moldNo && !result.partNo) {
    TEXT_PATTERNS.forEach(([key, pattern]) => {
      const matched = text.match(pattern)
      if (matched && matched[1]) result[key] = matched[1].trim()
    })
    if (result.moldNo || result.partNo) result.format = 'text'
  }

  if (!result.moldNo && !result.partNo) {
    const bare = parseBareCodes(text)
    if (bare.moldNo || bare.partNo) {
      result.moldNo = bare.moldNo
      result.partNo = bare.partNo
      result.route = bare.route
      result.format = 'bare'
    }
  }

  result.ok = Boolean(result.moldNo || result.partNo)
  return result
}

/** 拼报工工作台的扫码入口地址（参数为空则不携带）。 */
export function buildScanReportUrl(qr = {}) {
  const params = ['from=scan']
  if (qr.workOrderId) params.push(`workOrderId=${encodeURIComponent(qr.workOrderId)}`)
  if (qr.moldNo) params.push(`moldNo=${encodeURIComponent(qr.moldNo)}`)
  if (qr.partNo) params.push(`partNo=${encodeURIComponent(qr.partNo)}`)
  if (qr.route) params.push(`route=${encodeURIComponent(qr.route)}`)
  return `/pages/work-report/quick?${params.join('&')}`
}
