import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const modelSource = read('utils/outsourceOrderCenterDisplay.js')
const model = await import(`data:text/javascript;base64,${Buffer.from(modelSource).toString('base64')}`)

function orderTree() {
  return {
    molds: [{
      moldNo: 'M250238',
      label: 'M250238',
      batches: [{
        batchNo: 'P4',
        label: 'M250238-P4',
        types: [{
          key: 'part',
          label: '零件委外',
          projects: [{
            projectNo: 'ENT-BATCH-1',
            label: 'ENT-BATCH-1',
            orders: [{
              orderId: 26,
              orderNo: 'EO-1787539588-0261',
              status: 'open',
              stage: 'producing',
              materialSupplyStatus: 'not_shipped',
              supplierName: '青岛铭锐迪精密机械有限公司',
              context: { moldBase: 'M250238', batchNo: 'P4', outsourceType: 'part' }
            }]
          }]
        }]
      }]
    }]
  }
}

test('手机委外订单中心按模号、P批次、订单构建 Web 同口径层级', () => {
  const rows = model.buildOutsourceOrderCenterRows(orderTree(), [{
    projectNo: 'ENT-BATCH-1',
    projectName: 'M250238-P4 零件委外',
    moldNo: 'M250238-P4',
    flowStatus: 'producing',
    flowStatusLabel: '编排完成'
  }])
  const groups = model.groupOutsourceOrderRows(rows)

  assert.equal(rows.length, 1)
  assert.equal(rows[0].statusLabel, '原料待发货')
  assert.equal(rows[0].businessCategory, 'material_pending')
  assert.equal(groups[0].label, 'M250238')
  assert.equal(groups[0].batches[0].label, 'M250238-P4')
  assert.equal(groups[0].batches[0].rows[0].orderNo, 'EO-1787539588-0261')
  assert.deepEqual(model.outsourceOrderMetrics(rows), { total: 1, orderCount: 1, projectCount: 1 })
})

test('业务分类使用成品发货优先、原料状态其次的采购口径', () => {
  const base = model.buildOutsourceOrderCenterRows(orderTree(), [])[0]
  assert.equal(model.outsourceBusinessCategory(base), 'material_pending')
  assert.equal(model.outsourceBusinessStageLabel(base), '原料待发货')

  const shipped = { ...base, fulfillmentStatus: 'partial' }
  assert.equal(model.outsourceBusinessCategory(shipped), 'shipping')
  assert.equal(model.outsourceBusinessStageLabel(shipped), '成品发货')
})

test('手机页面使用独立委外订单中心并提供业务筛选和零件详情', () => {
  const page = read('pages/purchase/aiConversation/index.vue')
  const component = read('components/purchase/OutsourceOrderCenter.vue')
  const api = read('pages/purchase/api/purchase/outsourceScope.js')

  assert.match(page, /<outsource-order-center v-if="isOutsourceOnlyBuyer"/)
  assert.match(component, /全部业务/)
  assert.match(component, /原料待发货/)
  assert.match(component, /M250238-P4|batch\.label/)
  assert.match(component, /零件明细/)
  assert.match(component, /流程记录/)
  assert.match(component, /加工商报价/)
  assert.match(api, /\/api\/outsource\/sidebar-tree/)
  assert.match(api, /\/entrust\/fulfillment\/order\/\$\{encodeURIComponent\(orderId\)\}\/parts/)
})
