<template>
  <scroll-view class="legal-page" scroll-y>
    <view class="legal-content">
      <text class="title">用户服务协议</text>
      <text class="meta">生效日期：2026年8月27日</text>

      <text class="heading">一、协议主体</text>
      <text class="paragraph">本协议由青岛瑞利杰金属有限公司（以下简称“我们”）与使用 Mold RY 模具排产系统小程序的用户签订。请在使用前认真阅读并确认同意本协议及《隐私政策》。</text>

      <text class="heading">二、服务内容</text>
      <text class="paragraph">本小程序向已获授权的企业员工及合作方提供模具排产、订单协同、委外加工、物料流转、进度查询和相关工作消息服务。用户应使用本人或单位分配的账号访问业务数据。</text>

      <text class="heading">三、账号与使用规范</text>
      <text class="paragraph">用户应妥善保管账号和密码，不得转让、出借或共享账号。用户不得绕过权限控制、访问无权查看的数据，或利用本服务从事违法违规活动。发现账号异常时，请立即联系管理员处理。</text>

      <text class="heading">四、服务变更与终止</text>
      <text class="paragraph">为保障系统安全和业务连续性，我们可对服务进行维护、升级或调整。用户可停止使用本服务；如需删除账号或咨询个人信息处理事宜，可通过企业管理员或本协议载明的联系方式提出申请。</text>

      <text class="heading">五、联系我们</text>
      <text class="paragraph">运营主体：青岛瑞利杰金属有限公司</text>
      <text class="paragraph">联系渠道：请通过企业管理员或小程序服务支持渠道联系。</text>
    </view>
  </scroll-view>
</template>

<style scoped>
.legal-page { height: 100vh; background: #f6f8fb; }
.legal-content { padding: 36rpx 32rpx calc(56rpx + env(safe-area-inset-bottom)); }
.title { display: block; color: #172033; font-size: 40rpx; font-weight: 700; line-height: 1.4; }
.meta { display: block; margin-top: 12rpx; color: #7a8699; font-size: 24rpx; }
.heading { display: block; margin-top: 38rpx; color: #1f2937; font-size: 29rpx; font-weight: 600; line-height: 1.5; }
.paragraph { display: block; margin-top: 14rpx; color: #4b5563; font-size: 27rpx; line-height: 1.8; }
</style>
