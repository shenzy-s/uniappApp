import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/design/utils/drawingAnomaly.js', import.meta.url), 'utf8')
const drawingAnomaly = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)

test('图纸异常 ERP 通知优先使用后端下发的首个有效动作', () => {
  const notification = {
    id: 18,
    payload: {
      orderNo: 'EO-18',
      uiActions: [
        {
          id: 'view-18',
          title: '查看图纸问题',
          actionType: 'chat.suggested_question.send',
          prompt: 'M250238-P4 查看图纸问题'
        }
      ]
    }
  }

  assert.deepEqual(drawingAnomaly.agentNotificationActions(notification), [{
    id: 'view-18',
    title: '查看图纸问题',
    actionType: 'chat.suggested_question.send',
    prompt: 'M250238-P4 查看图纸问题',
    routePath: '',
    routeQuery: undefined
  }])
  assert.equal(drawingAnomaly.notificationPrompt(notification), 'M250238-P4 查看图纸问题')
})

test('显式动作数组存在但动作无效时不生成兜底动作', () => {
  const notification = {
    id: 19,
    payload: {
      orderNo: 'EO-19',
      uiActions: [{ actionType: 'erp.page.open', title: '查看工单' }]
    }
  }

  assert.deepEqual(drawingAnomaly.agentNotificationActions(notification), [])
})

test('旧 ERP 通知没有显式动作时按 Web 规则生成订单动作', () => {
  const [action] = drawingAnomaly.agentNotificationActions({
    id: 20,
    title: '图纸型号异常',
    payload: {
      orderNo: 'EO-20',
      orderId: 200
    }
  })

  assert.equal(action.actionType, 'erp.page.open')
  assert.equal(action.routePath, '/outsource/order')
  assert.deepEqual(action.routeQuery, {
    from: 'agent',
    autoOpen: '1',
    orderNo: 'EO-20',
    order_id: '200'
  })
})
