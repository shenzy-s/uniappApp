import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')

function read(path) {
  return readFileSync(resolve(root, path), 'utf8')
}

const userStoreSource = read('store/user.js')
  .replace("import { ref } from 'vue'", 'const ref = (value) => ({ value })')
  .replace("import { userApi } from '../api/system/user'", 'const userApi = { getProfile: async () => globalThis.__userProfileResponse }')
  .replace("import { STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'", "const STORAGE_KEY_TOKEN = 'token'; const STORAGE_KEY_USER_INFO = 'user_info'")
  .replace("import { syncPushClientId, unbindPushClientId } from '../utils/pushClient'", 'const syncPushClientId = () => Promise.resolve(); const unbindPushClientId = () => Promise.resolve()')

const userStoreModule = await import(
  `data:text/javascript;base64,${Buffer.from(userStoreSource).toString('base64')}`
)

const resolverSource = read('utils/userRole.js')
  .replace(/export const /g, 'const ')
  .replace(/export function /g, 'function ')
const resolverModule = new Function(`${resolverSource}
return { resolveUserPermissionKeys }`)()

test('user store keeps raw backend permissions while resolver exposes compatibility aliases', async () => {
  const storage = new Map([
    ['token', 'test-token'],
    ['user_info', { permissions: ['ai:agent:designUser'], roles: ['design_user'] }],
  ])
  globalThis.uni = {
    getStorageSync: (key) => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: (key) => storage.delete(key),
  }
  globalThis.__userProfileResponse = {
    code: 200,
    data: {
      user: { userId: 35, userName: 'designer' },
      permissions: ['ai:agent:designUser'],
      roles: ['design_user'],
    },
  }

  const userStore = userStoreModule.useUserStore()
  assert.deepEqual(userStore.userInfo.value.permissions, ['ai:agent:designUser'])
  assert.deepEqual(storage.get('user_info').permissions, ['ai:agent:designUser'])
  assert.deepEqual(
    resolverModule.resolveUserPermissionKeys(userStore.userInfo.value),
    ['ai:agent:designUser', 'ai:procurementConversation:designUser']
  )

  const profile = await userStore.getProfile()
  assert.deepEqual(profile.permissions, ['ai:agent:designUser'])
  assert.deepEqual(storage.get('user_info').permissions, ['ai:agent:designUser'])
  assert.deepEqual(
    resolverModule.resolveUserPermissionKeys(profile),
    ['ai:agent:designUser', 'ai:procurementConversation:designUser']
  )
})

test('successful profile refresh replaces revoked raw permissions', async () => {
  const storage = new Map([
    ['token', 'test-token'],
    ['user_info', { permissions: ['ai:agent:designUser'], roles: ['design_user'] }],
  ])
  globalThis.uni = {
    getStorageSync: (key) => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: (key) => storage.delete(key),
  }
  globalThis.__userProfileResponse = {
    code: 200,
    data: {
      user: { userId: 35, userName: 'designer' },
      permissions: [],
      roles: [],
    },
  }

  const userStore = userStoreModule.useUserStore()
  assert.equal(await userStore.checkLoginStatus(), true)
  assert.deepEqual(userStore.userInfo.value.permissions, [])
  assert.deepEqual(storage.get('user_info').permissions, [])
  assert.deepEqual(resolverModule.resolveUserPermissionKeys(userStore.userInfo.value), [])
})
