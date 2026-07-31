export function isEmail(value) {
  const reg = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return reg.test(value)
}

export function isPhone(value) {
  const reg = /^1[3-9]\d{9}$/
  return reg.test(value)
}

export function isUrl(value) {
  const reg = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/
  return reg.test(value)
}

export function isNumber(value) {
  return !isNaN(parseFloat(value)) && isFinite(value)
}

export function isInteger(value) {
  return Number.isInteger(value)
}

export function isPositiveNumber(value) {
  return isNumber(value) && parseFloat(value) > 0
}

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0
}
