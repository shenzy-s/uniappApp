function validLocalDate(year, month, day) {
  const value = new Date(Number(year), Number(month) - 1, Number(day))
  return value.getFullYear() === Number(year)
    && value.getMonth() === Number(month) - 1
    && value.getDate() === Number(day)
    ? value
    : null
}

function formatLocalDate(value) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

function addLocalDays(value, days) {
  const result = new Date(value.getFullYear(), value.getMonth(), value.getDate())
  result.setDate(result.getDate() + days)
  return result
}

function dayResult(value) {
  const formatted = formatLocalDate(value)
  return { startDate: formatted, endDate: formatted }
}

function rangeResult(first, second) {
  const start = first <= second ? first : second
  const end = first <= second ? second : first
  return { startDate: formatLocalDate(start), endDate: formatLocalDate(end) }
}

// Parse the natural Chinese date expressions accepted by the in-chat shift
// profit/loss report.  All results are closed China-calendar-day ranges.
export function parseShiftProfitLossDateParams(message, current = new Date()) {
  const text = String(message || '').replace(/\s+/g, '')
  const today = new Date(current.getFullYear(), current.getMonth(), current.getDate())

  if (/前天/.test(text)) return dayResult(addLocalDays(today, -2))
  if (/(昨天|昨日)/.test(text)) return dayResult(addLocalDays(today, -1))
  if (/(今天|今日)/.test(text)) return dayResult(today)

  const isoDates = [...text.matchAll(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/g)]
    .map((match) => validLocalDate(match[1], match[2], match[3]))
    .filter(Boolean)
  if (isoDates.length >= 2) return rangeResult(isoDates[0], isoDates[1])
  if (isoDates.length === 1) return dayResult(isoDates[0])

  // Examples: 10月20日到25日、2026年10月20日至11月2日、2日-5日。
  const rangeMatch = text.match(/(?:(20\d{2})年)?(?:(\d{1,2})月(?:份)?(?:内)?(?:的)?)?(\d{1,2})(?:日|号)?(?:到|至|~|～|-)(?:(20\d{2})年)?(?:(\d{1,2})月(?:份)?(?:内)?(?:的)?)?(\d{1,2})(?:日|号)?/)
  if (rangeMatch) {
    const startYear = Number(rangeMatch[1] || today.getFullYear())
    const startMonth = Number(rangeMatch[2] || today.getMonth() + 1)
    let endYear = Number(rangeMatch[4] || startYear)
    const endMonth = Number(rangeMatch[5] || startMonth)
    const start = validLocalDate(startYear, startMonth, rangeMatch[3])
    let end = validLocalDate(endYear, endMonth, rangeMatch[6])
    if (!rangeMatch[4] && rangeMatch[5] && start && end && end < start && endMonth < startMonth) {
      endYear += 1
      end = validLocalDate(endYear, endMonth, rangeMatch[6])
    }
    if (start && end) return rangeResult(start, end)
  }

  // “10月份20日”“10月内的20号”均表示具体某一天，而不是整月。
  const chineseDate = text.match(/(?:(20\d{2})年)?(\d{1,2})月(?:份)?(?:内)?(?:的)?(\d{1,2})(?:日|号)/)
  if (chineseDate) {
    const value = validLocalDate(
      chineseDate[1] || today.getFullYear(),
      chineseDate[2],
      chineseDate[3]
    )
    if (value) return dayResult(value)
  }

  if (/(上月|上个月)/.test(text)) {
    return rangeResult(
      new Date(today.getFullYear(), today.getMonth() - 1, 1),
      new Date(today.getFullYear(), today.getMonth(), 0)
    )
  }
  if (/(本月|这个月|当月)/.test(text)) {
    return rangeResult(new Date(today.getFullYear(), today.getMonth(), 1), today)
  }
  const monthMatch = text.match(/(?:(20\d{2})年)?(\d{1,2})月(?:份)?/)
  if (monthMatch) {
    const year = Number(monthMatch[1] || today.getFullYear())
    const month = Number(monthMatch[2])
    if (month >= 1 && month <= 12) {
      return rangeResult(new Date(year, month - 1, 1), new Date(year, month, 0))
    }
  }

  const dayMatch = text.match(/(?:^|[^\d月])(\d{1,2})(?:日|号)(?:$|[^\d])/)
  if (dayMatch) {
    const value = validLocalDate(today.getFullYear(), today.getMonth() + 1, dayMatch[1])
    if (value) return dayResult(value)
  }
  if (/今年/.test(text)) return rangeResult(new Date(today.getFullYear(), 0, 1), today)
  if (/(一周|本周|近7天|最近7天)/.test(text)) return rangeResult(addLocalDays(today, -6), today)
  if (/(一个月|近30天|最近30天)/.test(text)) return rangeResult(addLocalDays(today, -29), today)
  return dayResult(today)
}

export function isShiftProfitLossDateFollowUp(message) {
  const text = String(message || '').replace(/\s+/g, '')
  if (!text || /(工资|薪资|计件|产量|出勤|考勤|签到|签退|不良|排产|入库|领料|系数)/.test(text)) return false
  return /(今天|今日|昨天|昨日|前天|本月|这个月|当月|上月|上个月|今年|本周|一周|近7天|最近7天|一个月|近30天|最近30天|20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}|\d{1,2}月|\d{1,2}(?:日|号))/.test(text)
}

export function hasShiftProfitLossContext(memory) {
  const items = Array.isArray(memory) ? memory : []
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index] || {}
    const reportTypes = Array.isArray(item.reportTypes) ? item.reportTypes : []
    if (reportTypes.length) return reportTypes.includes('shiftProfitLossReport')
    const content = String(item.content || '')
    if (/(班次)?盈亏|利润|亏损/.test(content)) return true
    if (/(工资|薪资|计件|产量|出勤|考勤|不良|排产|入库|领料|系数).*(报表|查询|数据)/.test(content)) return false
  }
  return false
}
