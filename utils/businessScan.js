import {
  canScanSupplierDeliveryCode,
  openSupplierDeliveryScanResult,
  parseSupplierDeliveryQr,
} from './supplierDeliveryScan'
import {
  canScanWorkOrderCode,
  openWorkOrderFromScanText,
  parseWorkOrderScanResult,
} from './scanWorkOrder'
import { showPlatformNotice } from './platformNotice'
import { buildScanReportUrl, parseDrawingQr } from './drawingQr'

export function canScanBusinessCode(userInfo = {}) {
  return canScanSupplierDeliveryCode(userInfo) || canScanWorkOrderCode(userInfo)
}

export function scanBusinessCode(userInfo = {}) {
  const canScanDelivery = canScanSupplierDeliveryCode(userInfo)
  const canScanWorkOrder = canScanWorkOrderCode(userInfo)
  if (!canScanDelivery && !canScanWorkOrder) {
    showPlatformNotice('当前账号无扫码权限', { icon: 'none' })
    return false
  }
  if (typeof uni.scanCode !== 'function') {
    showPlatformNotice('当前环境不支持摄像头扫码，请使用手机 App/小程序扫码', { icon: 'none' })
    return false
  }

  uni.scanCode({
    scanType: ['qrCode'],
    success: (result) => {
      const rawValue = result.result || result.path || result.rawData || ''
      if (canScanDelivery && parseSupplierDeliveryQr(rawValue)) {
        openSupplierDeliveryScanResult(rawValue)
        return
      }
      if (canScanWorkOrder && parseWorkOrderScanResult(rawValue)) {
        openWorkOrderFromScanText(rawValue)
        return
      }
      // 零件图纸二维码：模具号 / 零件号 / 工艺代号直接带入报工工作台
      const drawingQr = parseDrawingQr(rawValue)
      if (drawingQr.ok) {
        uni.navigateTo({ url: buildScanReportUrl(drawingQr) })
        return
      }
      showPlatformNotice('未识别到可处理的业务二维码', { icon: 'none' })
    },
    fail: (error) => {
      if (String(error?.errMsg || '').includes('cancel')) return
      showPlatformNotice('扫码失败，请重试', { icon: 'none' })
    },
  })
  return true
}
