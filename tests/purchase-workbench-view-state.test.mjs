import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../pages/purchase/utils/purchaseWorkbenchViewState.js', import.meta.url), 'utf8')
const {
  normalizePurchaseWorkbenchViewState,
  parsePurchaseWorkbenchViewState,
  purchaseWorkbenchViewStateKey,
  serializePurchaseWorkbenchViewState
} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

test('采购工作台视图状态可序列化并恢复', () => {
  const state = normalizePurchaseWorkbenchViewState({
    currentMode: 'orderCenter',
    activeTodoTab: 'drawing',
    workbenchMoldNoSearch: 'M250238',
    workbenchStatusIndex: 3,
    expandedWorkbenchGroups: { M250238: true },
    expandedWorkbenchRows: { request: true },
    traceView: 'active',
    traceShipmentStatus: 'shipped'
  })
  const restored = parsePurchaseWorkbenchViewState(serializePurchaseWorkbenchViewState(state))
  assert.deepEqual(restored, state)
})

test('非法视图状态回退到稳定默认值并限制展开键', () => {
  const restored = parsePurchaseWorkbenchViewState(JSON.stringify({
    version: 1,
    currentMode: 'invalid',
    activeTodoTab: 'invalid',
    workbenchStatusIndex: 99,
    expandedWorkbenchGroups: { valid: true, invalid: 'yes' }
  }))
  assert.equal(restored.currentMode, 'todo')
  assert.equal(restored.activeTodoTab, 'workbench')
  assert.equal(restored.workbenchStatusIndex, 0)
  assert.deepEqual(restored.expandedWorkbenchGroups, { valid: true })
})

test('视图状态按采购人员账号隔离', () => {
  const first = purchaseWorkbenchViewStateKey({ userId: 101 }, 'purchase_user')
  const second = purchaseWorkbenchViewStateKey({ userId: 202 }, 'purchase_user')
  assert.notEqual(first, second)
  assert.match(first, /purchase_user:101$/)
})
