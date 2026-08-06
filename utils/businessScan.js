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

export function canScanBusinessCode(userInfo = {}) {
  return canScanSupplierDeliveryCode(userInfo) || canScanWorkOrderCode(userInfo)
}

export function scanBusinessCode(userInfo = {}) {
  const canScanDelivery = canScanSupplierDeliveryCode(userInfo)
  const canScanWorkOrder = canScanWorkOrderCode(userInfo)
  if (!canScanDelivery && !canScanWorkOrder) {
    uni.showToast({ title: '当前账号无扫码权限', icon: 'none' })
    return false
  }
  if (typeof uni.scanCode !== 'function') {
    uni.showToast({ title: '当前环境不支持摄像头扫码，请使用手机 App/小程序扫码', icon: 'none' })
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
      uni.showToast({ title: '未识别到可处理的业务二维码', icon: 'none' })
    },
    fail: (error) => {
      if (String(error?.errMsg || '').includes('cancel')) return
      uni.showToast({ title: '扫码失败，请重试', icon: 'none' })
    },
  })
  return true
}
