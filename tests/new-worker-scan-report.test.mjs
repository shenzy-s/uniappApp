import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const load = source => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
const drawing = await load(read('utils/drawingQr.js'))
const processLabels = await load(read('pages/work-report/utils/processLabels.js'))
const permissions = await load(read('constants/workReport.js'))
const scan = await load(read('utils/scanWorkOrder.js')
  .replace(/import[^\n]+\n/g, '')
  .replace("const PENDING_SCAN_WORK_ORDER_URL_KEY", `const STORAGE_KEY_TOKEN='token', STORAGE_KEY_USER_INFO='user_info';
const WORK_ORDER_SCAN_ACCESS_PERMISSIONS=${JSON.stringify(permissions.WORK_ORDER_SCAN_ACCESS_PERMISSIONS)};
const showPlatformNotice=()=>{};
const PENDING_SCAN_WORK_ORDER_URL_KEY`))
const productionUser = {permissions:['production:procedureWorkReport:list','production:procedureWorkReport:query','production:procedureWorkReport:add']}

test('new production staff role can scan without an administrator role', () => {
  assert.equal(scan.canScanWorkOrderCode(productionUser), true)
  assert.equal(scan.canScanWorkOrderCode({permissions:[]}), false)
})

test('drawing formats all open report workbench with mold and part', () => {
  for (const raw of [
    '/production/workReportWorkbench?moldNo=M260063-P1&partNo=DIE-01&route=S-SS-Z',
    '厂内模号：M260063-P1 图号：DIE-01 工艺：S-SS-Z',
    'M260063-P1|DIE-01|S-SS-Z'
  ]) {
    const qr=drawing.parseDrawingQr(raw)
    assert.equal(qr.ok,true)
    const target=drawing.buildScanReportUrl(qr)
    assert.equal(target,'/pages/work-report/quick?from=scan&moldNo=M260063-P1&partNo=DIE-01&route=S-SS-Z')
  }
})

test('business scanner executes the workbench navigation for a production account', async () => {
  let target=''
  globalThis.uni={scanCode:({success})=>success({result:'M260063-P1|DIE-01|S-SS-Z'}),navigateTo:({url})=>{target=url}}
  globalThis.__drawing=drawing
  globalThis.__scan=scan
  const business=await load(read('utils/businessScan.js')
    .replace(/import[\s\S]*?from ['"][^'"]+['"];?\r?\n/g,'')
    .replace('export function canScanBusinessCode',`const canScanSupplierDeliveryCode=()=>false,parseSupplierDeliveryQr=()=>false;
const openSupplierDeliveryScanResult=()=>{},showPlatformNotice=()=>{};
const {canScanWorkOrderCode,openWorkOrderFromScanText,parseWorkOrderScanResult}=globalThis.__scan;
const {buildScanReportUrl,parseDrawingQr}=globalThis.__drawing;
export function canScanBusinessCode`))
  assert.equal(business.scanBusinessCode(productionUser),true)
  assert.match(target,/^\/pages\/work-report\/quick\?from=scan&moldNo=M260063-P1&partNo=DIE-01/)
})

test('QR route codes become temporary fallback operation rows', () => {
  const rows = processLabels.buildQrRouteFallbackRows('S-SS-Z')
  assert.deepEqual(rows.map(row => row.processCode), ['S', 'SS', 'Z'])
  assert.match(rows[0].processLabel, /CNC开粗/)
  assert.equal(rows[0].qrFallback, true)
  assert.equal(rows[0].source, 'qr_route')
  // QC 不进路线、重复代号去重、空串安全
  assert.deepEqual(
    processLabels.buildQrRouteFallbackRows('SS-JM-WE-QC').map(row => row.processCode),
    ['SS', 'JM', 'WE']
  )
  assert.equal(processLabels.buildQrRouteFallbackRows('').length, 0)
})

test('workbench prefers official route and keeps QR route only as fallback', () => {
  const source = read('pages/work-report/quick.vue')
  assert.match(source, /options\?\.route/)
  assert.match(source, /return official\.length \? official : qrRouteRows\.value/)
  assert.match(source, /usingQrRouteFallback\.value\) return/)
  assert.match(source, /qrRouteSource\.value = null/)
})
