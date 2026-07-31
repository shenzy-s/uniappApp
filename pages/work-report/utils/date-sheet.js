import { formatDate } from './format'

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function padNumber(value) {
  return String(value).padStart(2, '0')
}

export function extractDateValue(value) {
  return trimText(value).replace('T', ' ').slice(0, 10)
}

export function extractTimeValue(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(11, 16) : ''
}

export function todayDateValue() {
  return formatDate(Date.now(), 'YYYY-MM-DD')
}

export function currentTimeValue() {
  return formatDate(Date.now(), 'HH:mm')
}

export function composeDateTimeValue(dateValue, timeValue) {
  const nextDate = trimText(dateValue) || todayDateValue()
  const nextTime = trimText(timeValue) || '00:00'
  return `${nextDate} ${nextTime}:00`
}

export function buildDateSheetOptions(currentValue, span = 30) {
  const anchorText = extractDateValue(currentValue) || todayDateValue()
  const anchor = new Date(`${anchorText}T00:00:00`)
  const base = Number.isNaN(anchor.getTime()) ? new Date() : anchor
  const options = []

  for (let offset = -span; offset <= span; offset += 1) {
    const current = new Date(base)
    current.setDate(base.getDate() + offset)
    const value = `${current.getFullYear()}-${padNumber(current.getMonth() + 1)}-${padNumber(current.getDate())}`
    options.push({ label: value, value })
  }

  return options
}

export function buildTimeSheetOptions(step = 10) {
  const options = []

  for (let hour = 0; hour < 24; hour += 1) {
    for (let minute = 0; minute < 60; minute += step) {
      const value = `${padNumber(hour)}:${padNumber(minute)}`
      options.push({ label: value, value })
    }
  }

  return options
}
