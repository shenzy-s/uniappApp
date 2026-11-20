import { reactive } from 'vue'
import { hashPassword } from '../utils/crypto'

// ===== 存储 key =====
const USERS_KEY = 'zjx_users'
const CURRENT_KEY = 'zjx_current_user'
const SETTINGS_KEY = 'zjx_settings'

// ===== 角色 / 状态 常量 =====
export const ROLES = [
  { value: 'admin', label: '系统管理员' },
  { value: 'manager', label: '管理员' },
  { value: 'employee', label: '员工' }
]

export const STATUS = {
  pending: '待审核',
  normal: '正常',
  disabled: '停用',
  cancelled: '注销'
}

export const LINES = [
  { value: 'A', label: 'A产线' },
  { value: 'B', label: 'B产线' },
  { value: 'C', label: 'C产线' }
]

export const SHIFTS = [
  { value: 'day', label: '白班' },
  { value: 'night', label: '夜班' }
]

export const roleLabel = (v) => (ROLES.find((r) => r.value === v) || {}).label || v
export const statusLabel = (v) => STATUS[v] || v
export const lineLabel = (v) => (LINES.find((l) => l.value === v) || {}).label || v

function normalizeLineCode(value) {
  const code = String(value || '').trim().toUpperCase().replace(/^LINE-/, '')
  if (code === 'L1') return 'A'
  if (code === 'L2') return 'B'
  if (code === 'L3') return 'C'
  if (['ALL', 'ALL_LINES', '\u5168\u90e8\u4ea7\u7ebf'].includes(code)) return '\u5168\u90e8\u4ea7\u7ebf'
  if (code.endsWith('\u4ea7\u7ebf')) return code.slice(0, -2)
  return code
}

// ===== 状态 =====
export const userState = reactive({
  users: [],
  currentUserId: null,
  settings: {
    absenceDays: 7,
    checkin: {
      enabled: false,
      name: '',
      latitude: null,
      longitude: null,
      radius: 100
    }
  },
  initialized: false
})

const DEFAULT_SETTINGS = {
  absenceDays: 7,
  checkin: {
    enabled: false,
    name: '',
    latitude: null,
    longitude: null,
    radius: 100
  }
}

function persist() {
  try {
    uni.setStorageSync(USERS_KEY, JSON.stringify(userState.users))
    uni.setStorageSync(CURRENT_KEY, userState.currentUserId || '')
    uni.setStorageSync(SETTINGS_KEY, JSON.stringify(userState.settings))
  } catch (e) {
    console.error('persist users failed', e)
  }
}

// ===== 初始化 + 默认管理员 =====
export function initUserStore() {
  if (userState.initialized) return
  try {
    const raw = uni.getStorageSync(USERS_KEY)
    if (raw) userState.users = JSON.parse(raw)
  } catch (e) {
    userState.users = []
  }
  try {
    const s = uni.getStorageSync(SETTINGS_KEY)
    if (s) {
      const saved = JSON.parse(s)
      userState.settings = {
        ...DEFAULT_SETTINGS,
        ...saved,
        checkin: { ...DEFAULT_SETTINGS.checkin, ...(saved.checkin || {}) }
      }
    }
  } catch (e) {
    userState.settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  }
  try {
    userState.currentUserId = uni.getStorageSync(CURRENT_KEY) || null
  } catch (e) {
    userState.currentUserId = null
  }

  if (!userState.users.find((u) => u.account === 'admin')) {
    userState.users.push({
      id: 'u_admin',
      account: 'admin',
      password: hashPassword('@3379.L'),
      role: 'admin',
      line: '',
      leader: '',
      phone: '',
      status: 'normal',
      createdAt: Date.now(),
      lastCheckin: null,
      createdBy: 'system'
    })
  } else {
    // 迁移旧默认密码为新的加密密码
    const admin = userState.users.find((u) => u.account === 'admin')
    if (
      admin.password === 'admin' ||
      admin.password === hashPassword('admin') ||
      admin.password === hashPassword('@379.L')
    ) {
      admin.password = hashPassword('@3379.L')
    }
  }
  persist()
  userState.initialized = true
}

// ===== 查询 =====
export function getUsers() {
  return userState.users
}

export function getUserById(id) {
  return userState.users.find((u) => u.id === id)
}

export function getCurrentUser() {
  return getUserById(userState.currentUserId)
}

export function isLoggedIn() {
  return !!getCurrentUser()
}

export function getSettings() {
  return userState.settings
}

export function setAvatar(path) {
  const user = getCurrentUser()
  if (!user || !path) return { ok: false, msg: '未登录' }
  user.avatar = path
  persist()
  return { ok: true }
}

export function canConfigureCheckin() {
  const user = getCurrentUser()
  return !!user
}

export function setCheckinSettings(data = {}) {
  if (!canConfigureCheckin()) return { ok: false, msg: '没有权限修改签到设置' }
  const latitude = Number(data.latitude)
  const longitude = Number(data.longitude)
  const radius = Number(data.radius)
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, msg: '请先获取有效的签到地点' }
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, msg: '请先获取有效的签到地点' }
  }
  if (!Number.isFinite(radius) || radius < 10 || radius > 10000) {
    return { ok: false, msg: '签到范围应为 10-10000 米' }
  }
  userState.settings.checkin = {
    enabled: true,
    name: String(data.name || '').trim() || '签到地点',
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    radius: Math.round(radius)
  }
  persist()
  return { ok: true, settings: userState.settings.checkin }
}

function validCoefficient(value) {
  if (value === '' || value == null) return null
  const n = Number(value)
  return Number.isFinite(n) && n > 0 && n <= 100 ? Number(n.toFixed(4)) : undefined
}

export function getCurrentShiftKey() {
  const hour = new Date().getHours()
  return hour >= 8 && hour < 20 ? 'day' : 'night'
}

export function getEffectiveWageCoefficient(user, shift = getCurrentShiftKey()) {
  if (!user) return null
  const special = user.shiftCoefficients && validCoefficient(user.shiftCoefficients[shift])
  if (special != null) return special
  const base = validCoefficient(user.wageCoefficient)
  return base == null ? null : base
}

export function canManageWage(target) {
  const me = getCurrentUser()
  if (!me || !target || target.role !== 'employee') return false
  if (me.status !== 'normal') return false
  if (me.role === 'admin') return true
  return me.role === 'manager'
}

export function setWageCoefficient(id, value) {
  const user = getUserById(id)
  if (!canManageWage(user)) return { ok: false, msg: '没有权限修改该员工的工资系数' }
  const coefficient = validCoefficient(value)
  if (coefficient === undefined) return { ok: false, msg: '默认系数应为 0-100 的数字' }
  user.wageCoefficient = coefficient
  persist()
  return { ok: true, coefficient }
}

export function setShiftWageCoefficient(id, shift, value) {
  const user = getUserById(id)
  if (!canManageWage(user)) return { ok: false, msg: '没有权限修改该员工的工资系数' }
  if (!SHIFTS.some((item) => item.value === shift)) return { ok: false, msg: '班次无效' }
  const coefficient = validCoefficient(value)
  if (coefficient === undefined) return { ok: false, msg: '班次系数应为 0-100 的数字' }
  if (!user.shiftCoefficients) user.shiftCoefficients = {}
  if (coefficient == null) delete user.shiftCoefficients[shift]
  else user.shiftCoefficients[shift] = coefficient
  persist()
  return { ok: true, coefficient }
}

// ===== 登录 =====
export function login(account, password) {
  const user = userState.users.find((u) => u.account === account)
  if (!user) return { ok: false, msg: '账号不存在，请先注册' }
  if (user.password !== hashPassword(password)) return { ok: false, msg: '密码错误' }
  if (user.status === 'pending') return { ok: false, msg: '账号审核中，请等待管理员审核' }
  if (user.status === 'cancelled') return { ok: false, msg: '账号已注销，无法登录' }
  userState.currentUserId = user.id
  persist()
  return { ok: true, user }
}

export function setBackendUser(person) {
  if (!person) return null
  const account = person.account || person.name
  const role = person.role === 'system_admin'
    ? 'admin'
    : (person.role === 'manager' ? 'manager' : 'employee')
  const status = person.status === 'active'
    ? 'normal'
    : (person.status === 'pending_review' ? 'pending' : person.status)
  let user = userState.users.find((item) => (
    item.account === account
      || item.account === person.name
      || item.name === person.name
      || (person.phone && item.phone && item.phone === person.phone)
  ))
  if (!user) {
    user = { id: 'backend_' + person.id, account, password: '', createdAt: Date.now() }
    userState.users.push(user)
  }
  const employeeLine = person.line_name != null
    ? normalizeLineCode(person.line_name)
    : (person.line_code != null
      ? normalizeLineCode(person.line_code)
    : (Number(user.lineId) === Number(person.line_id) ? (user.line || '') : '')
    )
  const employeeWorkstationName = person.workstation_name != null
    ? person.workstation_name
    : (Number(user.workstationId) === Number(person.default_workstation_id) ? (user.workstationName || '') : '')
  const employeeWorkstationCode = person.workstation_code != null
    ? person.workstation_code
    : (Number(user.workstationId) === Number(person.default_workstation_id) ? (user.workstationCode || '') : '')
  Object.assign(user, {
    account,
    name: person.name || account,
    role,
    status,
    phone: person.phone || '',
    line: ['employee', 'manager', 'planner', 'admin'].includes(role) ? employeeLine : '',
    lineId: ['employee', 'manager', 'planner', 'admin'].includes(role) ? (person.line_id || null) : null,
    workstationId: role === 'employee' ? (person.default_workstation_id || null) : null,
    workstationCode: role === 'employee' ? employeeWorkstationCode : '',
    workstationName: role === 'employee' ? employeeWorkstationName : '',
    backendPersonId: person.id
  })
  userState.currentUserId = user.id
  persist()
  return user
}

export function syncCurrentWorkAssignment(workstation, startedAt = null) {
  const user = getCurrentUser()
  if (!user) return { ok: false, msg: '请先登录' }
  if (user.role !== 'employee') return { ok: false, msg: '只有员工账号可以绑定工位' }
  if (!workstation || workstation.id == null || workstation.line_id == null) {
    return { ok: false, msg: '工位信息不完整' }
  }
  user.line = normalizeLineCode(workstation.line_code || workstation.line_name)
  user.lineId = workstation.line_id
  user.workstationId = workstation.id
  user.workstationCode = workstation.code || ''
  user.workstationName = workstation.name || workstation.code || ''
  user.workstationBoundAt = startedAt || new Date().toISOString()
  persist()
  return { ok: true, user }
}

// A/B 产线签到不绑定具体工位，但要立即把当前账号的所属产线更新到本地，
// 这样页面刷新、返回首页或后续查询都会使用刚刚选择的产线。
export function syncCurrentWorkLine(line) {
  const user = getCurrentUser()
  if (!user) return { ok: false, msg: '请先登录' }
  if (!['employee', 'manager', 'planner', 'admin'].includes(user.role)) return { ok: false, msg: '当前账号不能选择签到产线' }
  const source = typeof line === 'string' ? line : (line && (line.code || line.line_code || line.name))
  const code = normalizeLineCode(source)
  if (!code) return { ok: false, msg: '产线信息不完整' }
  user.line = code
  // The A/B picker does not choose a station. Clear a stale station binding so
  // the local profile cannot show a workstation belonging to another line.
  user.lineId = line && typeof line === 'object' && line.id != null ? line.id : null
  user.workstationId = null
  user.workstationCode = ''
  user.workstationName = ''
  user.workstationBoundAt = new Date().toISOString()
  persist()
  return { ok: true, user }
}

export function logout() {
  userState.currentUserId = null
  uni.removeStorageSync('zjx_token')
  uni.removeStorageSync('zjx_token_expires_at')
  persist()
}

// ===== 注册（默认员工，可自选角色但需审核）=====
export function register(data) {
  if (data.role === 'manager') {
    const operator = getCurrentUser()
    if (!operator || operator.role !== 'admin') {
      return { ok: false, msg: '只有系统管理员可以注册管理员账号' }
    }
  }
  if (userState.users.find((u) => u.account === data.account)) {
    return { ok: false, msg: '该账号已存在' }
  }
  if (data.phone && userState.users.find((u) => u.phone && u.phone === data.phone)) {
    return { ok: false, msg: '该手机号已被注册' }
  }
  const user = {
    id: 'u' + Date.now() + Math.floor(Math.random() * 1000),
    account: data.account,
    password: hashPassword(data.password),
    role: data.role || 'employee',
    line: data.line || '',
    leader: data.leader || '',
    phone: data.phone || '',
    // A system administrator creates managers directly. Self-service employee
    // registration remains pending until it is approved in the backend.
    status: data.status || 'pending',
    createdAt: Date.now(),
    lastCheckin: null,
    createdBy: 'self'
  }
  userState.users.push(user)
  persist()
  return { ok: true, user }
}

export function syncRegisteredUserFromBackend(person) {
  if (!person) return
  const user = userState.users.find((item) =>
    item.account === person.account
      || item.account === person.name
      || (item.phone && item.phone === person.phone)
  )
  if (!user) return
  user.role = person.role === 'system_admin'
    ? 'admin'
    : (person.role === 'manager' ? 'manager' : 'employee')
  user.status = person.status === 'active'
    ? 'normal'
    : (person.status === 'pending_review' ? 'pending' : person.status)
  persist()
}

// ===== 状态 / 角色管理 =====
export function approveUser(id) {
  const u = getUserById(id)
  if (!u) return { ok: false, msg: '用户不存在' }
  u.status = 'normal'
  persist()
  return { ok: true }
}

export function setUserStatus(id, status) {
  const u = getUserById(id)
  if (!u) return { ok: false, msg: '用户不存在' }
  if (!STATUS[status]) return { ok: false, msg: '非法状态' }
  u.status = status
  persist()
  return { ok: true }
}

export function markCurrentUserDisabled() {
  const user = getCurrentUser()
  if (!user) return
  user.status = 'disabled'
  persist()
}

export function deleteUser(id) {
  const user = getUserById(id)
  if (!user) return { ok: false, msg: '用户不存在' }
  if (!canManage(user)) return { ok: false, msg: '没有权限删除该账号' }
  const index = userState.users.findIndex((item) => item.id === id)
  if (index < 0) return { ok: false, msg: '用户不存在' }
  userState.users.splice(index, 1)
  persist()
  return { ok: true }
}

export function deleteUserByAccount(account) {
  const index = userState.users.findIndex((item) => item.account === account)
  if (index < 0) return { ok: true }
  if (userState.users[index].id === userState.currentUserId) {
    return { ok: false, msg: '不能删除当前登录账号' }
  }
  userState.users.splice(index, 1)
  persist()
  return { ok: true }
}

export function setUserRole(id, role) {
  const u = getUserById(id)
  if (!u) return { ok: false, msg: '用户不存在' }
  if (!ROLES.find((r) => r.value === role)) return { ok: false, msg: '非法角色' }
  u.role = role
  persist()
  return { ok: true }
}

export function setAbsenceDays(days) {
  const n = parseInt(days, 10)
  if (isNaN(n) || n < 1) return { ok: false, msg: '请输入有效天数' }
  userState.settings.absenceDays = n
  persist()
  return { ok: true }
}

// ===== 签到记录 =====
export function doCheckin(location) {
  const u = getCurrentUser()
  if (!u) return { ok: false, msg: '未登录' }
  if (u.role === 'admin') return { ok: true, skipped: true }
  if (u.status === 'disabled') return { ok: false, msg: '账号已停用，无法签到' }
  if (u.status === 'cancelled') return { ok: false, msg: '账号已注销，无法签到' }
  if (u.status === 'pending') return { ok: false, msg: '账号审核中，无法签到' }
  const rule = userState.settings.checkin
  if (rule && rule.enabled) {
    const distance = distanceMeters(location, rule)
    if (distance == null) return { ok: false, msg: '无法获取当前位置，暂时不能签到' }
    if (distance > rule.radius) {
      return { ok: false, msg: `当前位置距离签到地点约 ${Math.round(distance)} 米，超出范围` }
    }
  }
  u.lastCheckin = Date.now()
  persist()
  return { ok: true, time: u.lastCheckin }
}

function distanceMeters(location, target) {
  if (!location || location.latitude == null || location.longitude == null) return null
  const lat1 = Number(location.latitude)
  const lon1 = Number(location.longitude)
  const lat2 = Number(target.latitude)
  const lon2 = Number(target.longitude)
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function canCheckin() {
  const u = getCurrentUser()
  if (!u) return false
  return u.status === 'normal'
}

// ===== 自动停用检查 =====
export function autoDisableCheck() {
  // The backend owns the real attendance clock and inactivity rule. Keeping
  // this function as a no-op prevents stale device data from changing status.
  return false
}

// ===== 权限判断 =====
export function canManage(target) {
  const me = getCurrentUser()
  if (!me || !target) return false
  if (me.status === 'cancelled' || me.status === 'disabled') return false
  if (me.role === 'admin') return target.id !== me.id
  if (me.role === 'manager') {
    return target.role === 'employee'
  }
  return false
}

export function canPromote(target) {
  const me = getCurrentUser()
  if (!me || !target) return false
  return me.role === 'admin'
}
