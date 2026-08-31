import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'

const pageSource = readFileSync(new URL('../pages/design/order/index.vue', import.meta.url), 'utf8')
const helperStart = pageSource.indexOf('const TECHNICAL_REQUIREMENT_SEQUENCE_PREFIX')
const helperEnd = pageSource.indexOf('function createEmptyDetail()', helperStart)

assert.notEqual(helperStart, -1, '技术要求归一化函数应保留在设计订单页中')
assert.notEqual(helperEnd, -1, '应能识别技术要求归一化函数边界')

const helperSource = pageSource.slice(helperStart, helperEnd)
const helpers = runInNewContext(
  `${helperSource}; ({ technicalRequirementText, removeTechnicalRequirementSequence, normalizeTechnicalRequirements })`,
  {
    trimText(value) {
      return value === null || value === undefined ? '' : String(value).trim()
    },
  },
)

function plain(value) {
  return JSON.parse(JSON.stringify(value))
}

test('技术要求移除 Web 端兼容的半角、全角和带圈序号', () => {
  const values = [
    '1. 表面不得有划痕',
    '２、锐边倒钝',
    '(3) 未注倒角 C1',
    '（４）热处理后精磨',
    '⑤ 去除毛刺',
  ]

  assert.deepEqual(values.map(helpers.removeTechnicalRequirementSequence), [
    '表面不得有划痕',
    '锐边倒钝',
    '未注倒角 C1',
    '热处理后精磨',
    '去除毛刺',
  ])
})

test('技术要求归一化 camelCase 公差表并过滤空要求', () => {
  const normalized = plain(helpers.normalizeTechnicalRequirements({
    requirements: ['1. 调质处理', '  ', { text: '② 表面发黑' }],
    toleranceTable: [
      {
        seq: 7,
        spec: '100-200',
        lengthTol: '+0.5/0',
        thickTol: '+0.2/0',
        diagTol: '0.8',
      },
    ],
  }))

  assert.deepEqual(normalized, {
    requirements: ['调质处理', '表面发黑'],
    toleranceRows: [
      {
        seq: '7',
        spec: '100-200',
        lengthTol: '+0.5/0',
        thickTol: '+0.2/0',
        diagTol: '0.8',
      },
    ],
  })
})

test('技术要求归一化 snake_case 与公差字段别名', () => {
  const normalized = plain(helpers.normalizeTechnicalRequirements({
    requirements: ['1) 按图加工'],
    tolerance_table: [
      {
        line_no: 'A',
        specification: '200以上',
        length_tolerance: '±1.0',
        thickness_tolerance: '±0.3',
        diagonal_tolerance: '1.5',
      },
      {
        lineNo: 2,
        spec: '默认序号兼容',
        length_tol: '±2',
        thick_tol: '±0.5',
        diag_tol: '2',
      },
    ],
  }))

  assert.deepEqual(normalized, {
    requirements: ['按图加工'],
    toleranceRows: [
      {
        seq: 'A',
        spec: '200以上',
        lengthTol: '±1.0',
        thickTol: '±0.3',
        diagTol: '1.5',
      },
      {
        seq: '2',
        spec: '默认序号兼容',
        lengthTol: '±2',
        thickTol: '±0.5',
        diagTol: '2',
      },
    ],
  })
})

test('设计订单详情接入技术要求并提供移动端横向公差表', () => {
  assert.match(pageSource, /techRequirements:\s*normalizeTechnicalRequirements\(/)
  assert.match(pageSource, /source\.techRequirements\s*\?\?\s*source\.tech_requirements/)
  assert.match(
    pageSource,
    /v-if="detail\.techRequirements\.requirements\.length \|\| detail\.techRequirements\.toleranceRows\.length"/,
  )
  assert.match(pageSource, /<text class="section-label">技术要求与公差<\/text>/)
  assert.match(pageSource, /v-if="detail\.techRequirements\.toleranceRows\.length"\s+scroll-x/)
  assert.match(pageSource, /<text>长度公差<\/text>[\s\S]*<text>厚度公差<\/text>[\s\S]*<text>对角公差<\/text>/)
  assert.match(pageSource, /\.tolerance-row \{[^}]*grid-template-columns:/)
})
