<template>
  <scroll-view class="legal-page" scroll-y>
    <view class="legal-content">
      <text class="title">隐私政策</text>
      <text class="meta">生效日期：2026年8月27日</text>

      <text class="heading">一、我们收集的信息</text>
      <text class="paragraph">为完成身份认证和企业协同，我们会处理账号、密码、姓名、手机号、邮箱、部门、岗位、角色和登录令牌等账号及身份信息。上述信息由企业管理员创建或由用户在业务场景中提交。</text>

      <text class="heading">二、使用目的</text>
      <text class="paragraph">我们使用上述信息完成登录认证、权限控制、业务数据展示、工单和委外协同、消息通知、问题处理及安全审计。不会将个人信息用于与本小程序业务无关的广告或营销。</text>

      <text class="heading">三、相机、相册和图片</text>
      <text class="paragraph">当用户主动点击扫码、拍照上传、从相册选择图片或保存图片时，小程序才会申请相应权限。扫码结果和上传的图片仅用于用户发起的工单、异常、图纸或交付业务；拒绝授权不会影响未依赖该权限的功能。</text>

      <text class="heading">四、存储、共享和保护</text>
      <text class="paragraph">信息存储于本企业业务系统，用于账号存续及业务记录留存。我们不会出售个人信息；仅在提供本服务、履行法定义务或获得用户单独同意的必要范围内与受托服务方共享，并采取访问控制、权限校验和安全审计措施保护信息。</text>

      <text class="heading">五、您的权利</text>
      <text class="paragraph">您可通过企业管理员查询、更正账号资料，撤回相机或相册等系统权限。您也可申请删除账号或咨询个人信息处理情况；在法律法规和业务留存义务允许的范围内，我们将及时处理。</text>

      <text class="heading">六、联系我们</text>
      <text class="paragraph">个人信息处理者：青岛瑞利杰金属有限公司</text>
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
