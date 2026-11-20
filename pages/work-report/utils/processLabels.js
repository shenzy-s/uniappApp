// 工序代号 → 中文名映射（与 Web 端 src/utils/scheduling/processLabels.js 同源）。
// 报工工作台「选图读码」解出的工艺路线代号（S/SS/Z/M/WE/…）需要在此归一为
// 标准工序码，再映射为中文展示名，保证移动端与 Web 端口径一致。
export const SCHEDULING_PROCESS_LABELS = Object.freeze({
  S: 'CNC开粗',
  SS: 'CNC精铣',
  PSS: '拼铣',
  SS_PIN: 'CNC精铣-拼料',
  Z: 'CNC钻孔',
  X: '铣床',
  CC: '粗车',
  JC: '精车',
  CM: '粗磨',
  JM: '精磨',
  M: '大水磨',
  PM: '拼磨',
  YM: '小磨床',
  MZ: '磨直角',
  PTR: '热处理',
  ZKR: '真空热处理',
  SL: '深冷热处理',
  CSL: '超深冷热处理',
  CK: '车床',
  WZ: '中丝',
  WC: '快丝',
  WE: '慢丝',
  DK: '雕刻',
  EDM: '放电加工',
  QC: '质检',
  BH: '补焊',
  DH: '点焊',
  PG: '抛光',
  DG: '攻牙',
  NH: '氮化',
  CJNH: '超级氮化',
  PVD: 'PVD',
  DYG: '镀硬铬',
  DLC: 'DLC',
  NHGL: '氮化铬铝',
  WW: '委外',
  DD: '打点',
})

// 工序别名表：中文叫法 / 现场口语 / 历史编码 → 标准工序码。
export const SCHEDULING_PROCESS_ALIASES = Object.freeze({
  S: ['CNC开粗', '开粗', 'CNC粗加工', '粗加工', '粗铣', '备料'],
  SS: ['CNC精铣', '精铣', '精修', '精光'],
  PSS: ['拼铣', 'CNC拼铣', '拼料铣', '拼料'],
  SS_PIN: ['CNC精铣-拼料', '精铣拼料'],
  Z: ['CNC钻孔', '钻孔', '钻床'],
  X: ['铣床'],
  CC: ['粗车'],
  JC: ['精车'],
  CK: ['车床', '车削', 'LATHE'],
  CM: ['粗磨'],
  JM: ['精磨'],
  M: ['大水磨', '水磨'],
  PM: ['拼磨'],
  YM: ['小磨床', '小磨'],
  MZ: ['磨直角'],
  WE: ['慢丝', '慢走丝', 'W/E'],
  WZ: ['中丝', '中走丝', 'W/Z'],
  WC: ['快丝', '快走丝', 'W/C'],
  DK: ['雕刻', '雕刻加工', '打标'],
  EDM: ['放电加工', '电火花', '火花机', '放电'],
  QC: ['质检', '品检', '检验', '检查'],
  DG: ['攻牙', '攻丝'],
  DD: ['打点', '打点机打点'],
  PTR: ['热处理', '普通热处理', '热处'],
  ZKR: ['真空热处理', '真空热'],
  SL: ['深冷热处理', '深冷处理', '深冷工序', '深冷'],
  CSL: ['超深冷热处理', '超深冷处理', '超深冷工序', '超深冷'],
  NH: ['氮化', '氮化热处理', 'JGR'],
  CJNH: ['超级氮化', '超氮'],
  BH: ['补焊'],
  DH: ['点焊'],
  PG: ['抛光'],
  DYG: ['镀硬铬'],
  DLC: ['DLC'],
  NHGL: ['氮化铬铝'],
  PVD: ['PVD'],
  WW: ['委外'],
})

const PROCESS_LABEL_VALUES = [...new Set(Object.values(SCHEDULING_PROCESS_LABELS))]
  .sort((left, right) => right.length - left.length)

const SCHEDULING_PROCESS_LABEL_TO_CODE = Object.freeze(
  Object.entries(SCHEDULING_PROCESS_LABELS).reduce((acc, [code, label]) => {
    if (label) acc[label] = code
    return acc
  }, {})
)

const SCHEDULING_PROCESS_LABEL_UPPER_TO_CODE = Object.freeze(
  Object.entries(SCHEDULING_PROCESS_LABEL_TO_CODE).reduce((acc, [label, code]) => {
    acc[label.toUpperCase()] = code
    return acc
  }, {})
)

const PROCESS_LABEL_UPPER_VALUES = PROCESS_LABEL_VALUES.map((label) => label.toUpperCase())

// 别名索引（紧凑键），「W/E」「W / Z」这类写法会压成 WE / WZ。
const SCHEDULING_PROCESS_ALIAS_TO_CODE = Object.freeze(
  Object.entries(SCHEDULING_PROCESS_ALIASES).reduce((acc, [code, aliases]) => {
    aliases.forEach((alias) => {
      acc[compactProcessText(alias)] = code
    })
    return acc
  }, {})
)

const PROCESS_ALIAS_UPPER_VALUES = Object.keys(SCHEDULING_PROCESS_ALIAS_TO_CODE)
  .filter((alias) => alias.length > 1)
  .sort((left, right) => right.length - left.length)

// 去掉空白与常见分隔符，便于「1.慢走丝」「SS(非工作面取数)」这类串参与别名匹配。
function compactProcessText(value) {
  return String(value || '')
    .replace(/[\s/_\\\-—–（）()【】[\]:：.。、,，;；|]+/g, '')
    .toUpperCase()
}

export function normalizeSchedulingProcessCode(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const upper = raw.toUpperCase()
  // 1) 本身就是标准工序码
  if (SCHEDULING_PROCESS_LABELS[upper]) return upper

  // 2) 开头是标准工序码（「Z / CNC钻孔」「SS(非工作面取数)」）
  const firstToken = upper.split(/[\s/／,，、|;；:：()（）-]+/).find(Boolean) || ''
  if (SCHEDULING_PROCESS_LABELS[firstToken]) return firstToken

  const compactUpper = compactProcessText(raw)

  // 3) 紧凑后本身就是工序码（「W/E」→ WE、「S.S」→ SS）
  if (SCHEDULING_PROCESS_LABELS[compactUpper]) return compactUpper

  // 3.5) 去掉「1.Z」「2、慢丝」这类工序序号前缀后再判一次
  const withoutSequence = compactUpper.replace(/^\d+/, '')
  if (withoutSequence !== compactUpper && SCHEDULING_PROCESS_LABELS[withoutSequence]) {
    return withoutSequence
  }

  // 4) 标准中文名精确命中（大小写不敏感）
  if (SCHEDULING_PROCESS_LABEL_UPPER_TO_CODE[compactUpper]) {
    return SCHEDULING_PROCESS_LABEL_UPPER_TO_CODE[compactUpper]
  }

  // 5) 别名精确命中（钻孔 → Z、慢走丝 → WE、JGR → NH …）
  if (SCHEDULING_PROCESS_ALIAS_TO_CODE[compactUpper]) {
    return SCHEDULING_PROCESS_ALIAS_TO_CODE[compactUpper]
  }
  if (withoutSequence !== compactUpper && SCHEDULING_PROCESS_ALIAS_TO_CODE[withoutSequence]) {
    return SCHEDULING_PROCESS_ALIAS_TO_CODE[withoutSequence]
  }

  // 6) 标准中文名包含匹配（最长优先）
  const matchedIndex = PROCESS_LABEL_UPPER_VALUES.findIndex((label) => compactUpper.includes(label))
  if (matchedIndex >= 0) {
    return SCHEDULING_PROCESS_LABEL_TO_CODE[PROCESS_LABEL_VALUES[matchedIndex]]
  }

  // 7) 别名包含匹配（最长优先）：覆盖「1.慢走丝」「钻孔(φ5)」这类带前后缀的写法
  const matchedAlias = PROCESS_ALIAS_UPPER_VALUES.find((alias) => compactUpper.includes(alias))
  if (matchedAlias) return SCHEDULING_PROCESS_ALIAS_TO_CODE[matchedAlias]

  return upper
}

// 统一展示口径：「代号 / 中文名」，例如 Z / CNC钻孔。
export function formatSchedulingProcessLabel(value, fallback = '') {
  const text = String(value || '').trim() || String(fallback || '').trim()
  if (!text) return '-'
  const code = normalizeSchedulingProcessCode(text)
  const standard = SCHEDULING_PROCESS_LABELS[code]
  if (standard) return `${code} / ${standard}`
  return text
}

export function resolveSchedulingProcessLabel(processCode, operationName = '') {
  const explicitOperationName = String(operationName || '').trim()
  const rawProcessCode = String(processCode || '').trim()
  const normalizedProcessCode = normalizeSchedulingProcessCode(rawProcessCode || explicitOperationName)
  if (SCHEDULING_PROCESS_LABELS[normalizedProcessCode]) {
    const standardLabel = SCHEDULING_PROCESS_LABELS[normalizedProcessCode]
    const prefixedLabel = explicitOperationName.match(
      new RegExp(`^${normalizedProcessCode}\\s*/\\s*(.+)$`, 'i')
    )
    const rawLabel = (prefixedLabel?.[1] || '').trim() || explicitOperationName
    const remarkMatch = rawLabel.match(
      new RegExp(`^${normalizedProcessCode}\\s*([（(].*[)）])\\s*$`, 'i')
    )
    let label
    if (!rawLabel) {
      label = standardLabel
    } else if (normalizeSchedulingProcessCode(rawLabel) === normalizedProcessCode) {
      label = remarkMatch ? `${standardLabel}${remarkMatch[1]}` : standardLabel
    } else {
      label = rawLabel
    }
    return `${normalizedProcessCode}/${label}`
  }

  if (explicitOperationName) {
    return explicitOperationName
  }
  if (!rawProcessCode) {
    return '-'
  }
  return PROCESS_LABEL_VALUES.find((label) => rawProcessCode.includes(label))
    || rawProcessCode
}

// 二维码工艺代号串 → 临时工序行。
// 后端尚无核算清单/正式工单路线时由报工工作台兜底显示；一旦返回正式路线即整体覆盖。
// 行结构与 quick.vue::preScheduleOperationRow 对齐，但不携带 reference/processId，
// 仅用于展示，不代表可提交的正式工序。
export function buildQrRouteFallbackRows(raw) {
  return parseRouteCodes(raw)
    .filter((code) => code && code !== 'QC')
    .map((code, index) => {
      const label = formatSchedulingProcessLabel(code)
      return {
        reference: `qr:${code}:${index + 1}`,
        processName: label,
        processLabel: label,
        processCode: code,
        sequence: index + 1,
        status: 'proposed',
        reportedProgress: 0,
        actualStart: null,
        isOutsourced: false,
        source: 'qr_route',
        preSchedule: true,
        qrFallback: true
      }
    })
}

// 把二维码/URL 里的工艺路线串解析成标准工序码数组。
// 支持「S-Z-PTR-M-W/E-QC」「S,Z;M|WE」「1.Z 2.慢丝」等写法。
export function parseRouteCodes(raw) {
  const text = Array.isArray(raw) ? raw.join(',') : String(raw || '')
  if (!text.trim()) return []
  const seen = new Set()
  const codes = []
  text.split(/[,，;；|\s]+/).forEach((segment) => {
    String(segment || '').split('-').forEach((part) => {
      const code = normalizeSchedulingProcessCode(part)
      if (!code || seen.has(code)) return
      seen.add(code)
      codes.push(code)
    })
  })
  return codes
}
