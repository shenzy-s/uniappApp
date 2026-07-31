import { ref } from 'vue'
import { STORAGE_KEY_USER_INFO } from '../constants/app'

export const WAREHOUSE_INVENTORY_OPTIONS = Object.freeze([
  Object.freeze({
    key: 'finished',
    label: '成品库存',
    menuId: 9671,
    permission: 'warehouse:partInventory:list',
    path: '/pages/warehouse/finishedInventory/index',
  }),
  Object.freeze({
    key: 'semi_finished',
    label: '半成品库存',
    menuId: 9672,
    permission: 'warehouse:partInventory:list',
    path: '/pages/warehouse/semiFinishedInventory/index',
  }),
  Object.freeze({
    key: 'idle',
    label: '闲置库存',
    menuId: 9802,
    permission: 'material:scrap:list',
    path: '/pages/warehouse/scrapInventory/index',
  }),
  Object.freeze({
    key: 'workshop',
    label: '车间临时库',
    menuId: 9660,
    permission: 'warehouse:workshopVirtual:list',
    path: '/pages/warehouse/workshopVirtual/index',
  }),
])

const LAST_TYPE_STORAGE_KEY = 'warehouse-inventory:last-type'
const OPTION_BY_KEY = new Map(WAREHOUSE_INVENTORY_OPTIONS.map((option) => [option.key, option]))
const OPTION_BY_MENU_ID = new Map(WAREHOUSE_INVENTORY_OPTIONS.map((option) => [option.menuId, option]))
const routedInventoryTypes = ref([])
const routesResolved = ref(false)

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function hasAnyPermission(requiredPermissions = []) {
  const required = toArray(requiredPermissions).filter(Boolean)
  if (!required.length) return true
  const permissions = toArray((uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}).permissions)
  if (permissions.includes('*:*:*')) return true
  return required.some((permission) => permissions.includes(permission))
}

function visitRoutes(routes, visitor) {
  toArray(routes).forEach((route) => {
    visitor(route)
    visitRoutes(route?.children, visitor)
  })
}

function permissionOptions() {
  return WAREHOUSE_INVENTORY_OPTIONS.filter((option) => hasAnyPermission([option.permission]))
}

export function normalizeWarehouseInventoryType(value) {
  const normalized = String(Array.isArray(value) ? value[0] : value || '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
  return OPTION_BY_KEY.has(normalized) ? normalized : ''
}

export function setWarehouseInventoryRoutes(routes = []) {
  const menuIds = new Set()
  visitRoutes(routes, (route) => {
    const menuId = Number(route?.menuId ?? route?.menu_id ?? route?.id)
    if (OPTION_BY_MENU_ID.has(menuId)) {
      menuIds.add(menuId)
    }
  })
  routedInventoryTypes.value = WAREHOUSE_INVENTORY_OPTIONS
    .filter((option) => menuIds.has(option.menuId))
    .map((option) => option.key)
  routesResolved.value = true
}

export function getAvailableWarehouseInventoryOptions() {
  if (routesResolved.value && routedInventoryTypes.value.length > 0) {
    const typeSet = new Set(routedInventoryTypes.value)
    return WAREHOUSE_INVENTORY_OPTIONS.filter((option) => typeSet.has(option.key))
  }
  return permissionOptions()
}

export function getLastWarehouseInventoryType() {
  return normalizeWarehouseInventoryType(uni.getStorageSync(LAST_TYPE_STORAGE_KEY))
}

export function rememberWarehouseInventoryType(value) {
  const inventoryType = normalizeWarehouseInventoryType(value)
  if (inventoryType) {
    uni.setStorageSync(LAST_TYPE_STORAGE_KEY, inventoryType)
  }
}

export function resolveWarehouseInventoryOption(requestedType = '') {
  const availableOptions = getAvailableWarehouseInventoryOptions()
  const availableKeys = new Set(availableOptions.map((option) => option.key))
  const lastType = getLastWarehouseInventoryType()
  const requested = normalizeWarehouseInventoryType(requestedType)
  const selectedType = [lastType, requested].find((type) => availableKeys.has(type))
  return OPTION_BY_KEY.get(selectedType) || availableOptions[0] || null
}
