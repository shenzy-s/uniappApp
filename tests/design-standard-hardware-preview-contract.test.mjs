import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8')
}

const normalizerSource = read('pages/design/utils/standardHardwarePreview.js')
const normalizer = await import(`data:text/javascript;base64,${Buffer.from(normalizerSource).toString('base64')}`)

test('standard hardware rows prefer same-directory DXF over a duplicate PNG', () => {
  const rows = normalizer.normalizeStandardHardwareRows([
    { relativePath: 'R-BZ-001/R-BZ-001.png', fileName: 'R-BZ-001.png' },
    { relative_path: 'R-BZ-001/R-BZ-001.dxf', file_name: 'R-BZ-001.dxf' },
    { relativePath: 'archive/R-BZ-001.png', fileName: 'R-BZ-001.png' },
    { relativePath: 'R-BZ-002/R-BZ-002.jpg', fileName: 'R-BZ-002.jpg' }
  ])

  assert.deepEqual(rows.map((row) => row.fileName || row.file_name), [
    'R-BZ-001.dxf',
    'R-BZ-001.png',
    'R-BZ-002.jpg'
  ])
})

test('standard hardware preview reads response filenames and offers original download fallback', () => {
  const helper = read('pages/design/utils/drawingPreview.js')
  const page = read('pages/design/standardHardware/index.vue')

  assert.match(helper, /export function drawingContentDispositionFileName/)
  assert.match(helper, /filename\\\*\\s\*=|filename\\s\*=/)
  assert.match(helper, /export function fetchDrawingResource/)
  assert.match(helper, /content-disposition/)
  assert.match(helper, /export function drawingResponseFileName/)
  assert.match(page, /normalizeStandardHardwareRows\(hardwareRows\.value\)/)
  assert.match(page, /paging\.value\?\.complete\(rows\)/)
  assert.match(page, /fetchDrawingResource\(url\)/)
  assert.match(page, /drawingContentTypeIsDxf\(resource\.contentType\)/)
  assert.match(page, /isImage !== true\) isImage = await sniffBlobImage\(blob\)/)
  assert.match(page, /Number\(mobileResponse\.statusCode \|\| 0\) !== API_CODE_SUCCESS/)
  assert.match(page, /confirmText: '下载原图'/)
  assert.match(page, /downloadFolder\(item\)/)
  assert.match(page, /response\?\.tempFilePath \|\| response\?\.filePath/)
  assert.match(page, /cleanupPreviewDownload\(mobileResponse \|\| error\?\.response\)/)
  assert.match(helper, /error\.response = response/)
  assert.match(page, /onUnmounted\(clearDxfPreviewUrl\)/)
  assert.match(page, /cleanupPreviewDownload\(mobileResponse/)
  assert.match(page, /drawingResponseFileName\(response\)/)
})
