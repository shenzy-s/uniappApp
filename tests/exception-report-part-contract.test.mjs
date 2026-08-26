import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const source = readFileSync(resolve(root, 'pages/exception/index.vue'), 'utf8')

// 后台 production_exception.part_id 是 String(100)，注释与 VO 描述均为 "part no"；
// production_exception_service 建单时执行 part_no = part_no or part_id; part_id = part_no。
// 因此上报载荷的 partId/partNo 必须同为零件编号，不能改成选项主键 option.id
// （那是 purchase_order_detail.part_id 这类整型外键的语义，两者不可混用）。
test('exception report sends the part no in both partId and partNo per backend contract', () => {
  assert.match(source, /partId: reportForm\.partId \|\| undefined/)
  assert.match(source, /partNo: reportForm\.partId \|\| undefined/)

  const payload = source.match(/partId: reportForm\.partId[\s\S]{0,200}/)?.[0] || ''
  assert.doesNotMatch(payload, /\.id\b/)
})

test('part options key on the part no so the report payload never carries a numeric id', () => {
  const loadParts = source.match(/async function loadParts\(\)[\s\S]*?\n}/)?.[0] || ''
  assert.match(loadParts, /const partNo = cleanText\(item\.partNo \?\? item\.part_no\)/)
  assert.match(loadParts, /value: partNo/)

  const byWorkOrder = source.match(/function buildPartOptionsByWorkOrder\([\s\S]*?\n}/)?.[0] || ''
  assert.match(byWorkOrder, /value: partNo/)

  const fromRows = source.match(/function buildPartOptionsFromRows\([\s\S]*?\n}/)?.[0] || ''
  assert.match(fromRows, /value: partNo/)

  // 选中零件只写入编号；option.id 仅用于展示兜底，不得回填到表单
  assert.match(source, /if \(line\.partNo\) reportForm\.partId = line\.partNo/)
})

test('exception rows normalize the part no ahead of the string part_id column', () => {
  assert.match(source, /partId: row\.partNo \?\? row\.part_no \?\? row\.partId \?\? row\.part_id \?\? ''/)
})
