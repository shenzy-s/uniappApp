<template>
  <view class="form-page">
    <workbench-reminder />
    <view class="form-head">
      <view class="head-mark">
        <uni-icons type="info-filled" size="18" color="#2f7df6" />
      </view>
      <view class="head-copy">
        <text class="head-title">完善联系方式，便于接收业务通知</text>
      </view>
    </view>

        <view v-if="loadingProfile" class="profile-skeleton">
            <view class="skeleton-field">
                <view class="skeleton-label"></view>
                <view class="skeleton-input"></view>
            </view>
            <view class="skeleton-field">
                <view class="skeleton-label"></view>
                <view class="skeleton-input"></view>
            </view>
            <view class="skeleton-field">
                <view class="skeleton-label"></view>
                <view class="skeleton-input"></view>
            </view>
            <view class="skeleton-field">
                <view class="skeleton-label"></view>
                <view class="skeleton-sex-row">
                    <view class="skeleton-sex"></view>
                    <view class="skeleton-sex"></view>
                </view>
            </view>
            <view class="skeleton-button"></view>
        </view>

        <uni-forms
            v-else
            ref="formRef"
            class="profile-form"
            :model-value="form"
            :rules="formRules"
            label-position="top"
            err-show-type="undertext"
            validate-trigger="blur"
        >
            <uni-forms-item name="nickName" label="用户昵称" required>
                <uni-easyinput
                    v-model="form.nickName"
                    class="field-input"
                    type="text"
                    prefix-icon="person"
                    :input-border="true"
                    :clearable="true"
                    trim="both"
                    maxlength="30"
                    primary-color="#2f7df6"
                    :styles="easyInputStyles"
                    placeholder="请输入用户昵称"
                    placeholder-style="color: #8a94a6;font-size: 28rpx;"
                />
            </uni-forms-item>

            <uni-forms-item name="phonenumber" label="手机号码" required>
                <uni-easyinput
                    v-model="form.phonenumber"
                    class="field-input"
                    type="number"
                    prefix-icon="phone"
                    :input-border="true"
                    :clearable="true"
                    trim="both"
                    maxlength="11"
                    primary-color="#2f7df6"
                    :styles="easyInputStyles"
                    placeholder="请输入手机号码"
                    placeholder-style="color: #8a94a6;font-size: 28rpx;"
                />
            </uni-forms-item>

            <uni-forms-item name="email" label="邮箱" required>
                <uni-easyinput
                    v-model="form.email"
                    class="field-input"
                    type="text"
                    prefix-icon="email"
                    :input-border="true"
                    :clearable="true"
                    trim="both"
                    maxlength="50"
                    primary-color="#2f7df6"
                    :styles="easyInputStyles"
                    placeholder="请输入邮箱"
                    placeholder-style="color: #8a94a6;font-size: 28rpx;"
                />
            </uni-forms-item>

            <uni-forms-item name="sex" label="性别">
                <view class="sex-segment">
                    <view
                        v-for="item in sexOptions"
                        :key="item.value"
                        class="sex-option"
                        :class="{ active: form.sex === item.value }"
                        @click="form.sex = item.value"
                    >
                        <view class="sex-icon">
                            <uni-icons
                                :type="item.icon"
                                size="20"
                                :color="
                                    form.sex === item.value
                                        ? '#ffffff'
                                        : '#2f7df6'
                                "
                            />
                        </view>
                        <view class="sex-copy">
                            <text class="sex-title">{{ item.text }}</text>
                            <text class="sex-desc">{{ item.desc }}</text>
                        </view>
                    </view>
                </view>
            </uni-forms-item>

            <button
                class="primary-button"
                :class="{ disabled: saving }"
                :disabled="saving"
                @click="submit"
            >
                {{ saving ? "保存中..." : "保存" }}
            </button>
        </uni-forms>
    </view>
</template>

<script>
import { onMounted, ref } from "vue";
import { userApi } from "../../api/system/user";
import { useToast } from "../../hooks/useToast";
import { authGuard } from "../../router/guard";
import { useUserStore } from "../../store/user";

export default {
    setup() {
        const toast = useToast();
        const userStore = useUserStore();
        const formRef = ref(null);
        const loadingProfile = ref(true);
        const saving = ref(false);
        const profileInfo = ref({});
        const easyInputStyles = {
            color: "#1f2937",
            backgroundColor: "#f8fafc",
            borderColor: "#e2e8f0",
            disableColor: "transparent",
        };
        const sexOptions = [
            { text: "男", value: "0", icon: "staff-filled", desc: "先生" },
            { text: "女", value: "1", icon: "person-filled", desc: "女士" },
        ];
        const form = ref({
            nickName: "",
            phonenumber: "",
            email: "",
            sex: "2",
        });
        const formRules = {
            nickName: {
                rules: [{ required: true, errorMessage: "用户昵称不能为空" }],
            },
            phonenumber: {
                rules: [
                    { required: true, errorMessage: "手机号码不能为空" },
                    {
                        pattern: /^1[3-9]\d{9}$/,
                        errorMessage: "请输入正确的手机号码",
                    },
                ],
            },
            email: {
                rules: [
                    { required: true, errorMessage: "邮箱地址不能为空" },
                    { format: "email", errorMessage: "请输入正确的邮箱地址" },
                ],
            },
        };

        function fillForm(user = {}) {
            profileInfo.value = user;
            form.value = {
                nickName: user.nickName || "",
                phonenumber: user.phonenumber || "",
                email: user.email || "",
                sex: ["0", "1"].includes(String(user.sex))
                    ? String(user.sex)
                    : "0",
            };
        }

        async function loadUserProfile() {
            loadingProfile.value = true;
            try {
                const res = await userApi.getUserProfile();
                if (res.code === 200) {
                    fillForm(res?.data || res?.user || {});
                }
            } catch (error) {
                toast.showErrorToast(error.message || "获取个人信息失败");
            } finally {
                loadingProfile.value = false;
            }
        }

        function validateForm() {
            return new Promise((resolve) => {
                if (!formRef.value) {
                    resolve(
                        Boolean(
                            form.value.nickName &&
                            form.value.phonenumber &&
                            form.value.email,
                        ),
                    );
                    return;
                }
                formRef.value.validate((errors) => {
                    resolve(!errors);
                });
            });
        }

        async function submit() {
            if (saving.value || !(await validateForm())) {
                return;
            }
            saving.value = true;
            try {
                const payload = {
                    nickName: form.value.nickName,
                    phonenumber: form.value.phonenumber,
                    email: form.value.email,
                    sex: form.value.sex,
                };
                const res = await userApi.updateProfile(payload);
                if (res.code === 200) {
                    userStore.setUserInfo({
                        ...(userStore.userInfo.value || {}),
                        ...payload,
                    });
                    toast.showSuccessToast("修改成功");
                    setTimeout(() => uni.navigateBack(), 500);
                } else {
                    toast.showErrorToast(res.msg || "修改失败");
                }
            } catch (error) {
                toast.showErrorToast(error.message || "修改失败");
            } finally {
                saving.value = false;
            }
        }

        onMounted(async () => {
            const canAccess = await authGuard();
            if (canAccess) {
                loadUserProfile();
            } else {
                loadingProfile.value = false;
            }
        });

        return {
            easyInputStyles,
            form,
            formRef,
            formRules,
            loadingProfile,
            saving,
            sexOptions,
            submit,
        };
    },
};
</script>

<style scoped>
/* 隐藏下方错误文字 */
::v-deep .uni-forms-item__error {
    display: none !important;
}

.form-page {
    min-height: 100vh;
    padding: 30rpx 28rpx;
    background: #f5f7fb;
}

.form-head {
  display: flex;
  align-items: center;
  margin-bottom: 30rpx;
  padding: 18rpx 20rpx;
  border-radius: 20rpx;
  background: rgba(47, 125, 246, 0.08);
  border: 1rpx solid rgba(47, 125, 246, 0.16);
}

.head-copy {
  min-width: 0;
  margin-left: 14rpx;
  display: flex;
  flex-direction: column;
}

.head-title {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--app-text-secondary);
  line-height: 1.4;
}

.head-mark {
  width: 42rpx;
  height: 42rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.86);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.profile-skeleton {
    width: 100%;
}

.skeleton-field + .skeleton-field {
    margin-top: 28rpx;
}

.skeleton-label,
.skeleton-input,
.skeleton-sex,
.skeleton-button {
    position: relative;
    overflow: hidden;
    background: #eef3f8;
}

.skeleton-label::after,
.skeleton-input::after,
.skeleton-sex::after,
.skeleton-button::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: -45%;
    width: 45%;
    background: linear-gradient(
        90deg,
        transparent,
        rgba(255, 255, 255, 0.72),
        transparent
    );
    animation: skeleton-shimmer 1.2s ease-in-out infinite;
}

.skeleton-label {
    width: 132rpx;
    height: 28rpx;
    margin-bottom: 18rpx;
    border-radius: 8rpx;
}

.skeleton-input {
    height: 92rpx;
    border-radius: 22rpx;
}

.skeleton-sex-row {
    display: flex;
    align-items: center;
    gap: 16rpx;
}

.skeleton-sex {
    flex: 1;
    height: 104rpx;
    border-radius: 18rpx;
}

.skeleton-button {
    height: 92rpx;
    margin-top: 36rpx;
    border-radius: 22rpx;
}

@keyframes skeleton-shimmer {
    0% {
        transform: translateX(0);
    }

    100% {
        transform: translateX(320%);
    }
}

.profile-form :deep(.uni-forms-item) {
    margin-bottom: 28rpx;
}

.profile-form :deep(.uni-forms-item__label) {
    width: auto !important;
    height: auto;
    margin-bottom: 14rpx;
    padding: 0;
    color: var(--app-text-secondary);
}

.profile-form :deep(.uni-forms-item__label text) {
    font-size: 25rpx;
    font-weight: 600;
}

.profile-form :deep(.uni-forms-item__error) {
    padding-top: 8rpx;
    font-size: 22rpx;
}

.field-input {
    width: 100%;
    height: 100%;
    font-size: 28rpx;
    min-width: 0;
}

.field-input :deep(.uni-easyinput),
.field-input :deep(.uni-easyinput__content),
.field-input :deep(.uni-easyinput__content-input) {
    width: 100%;
    height: 92rpx;
    min-height: 0;
}

.field-input :deep(.uni-easyinput__content) {
    min-height: 92rpx;
    padding: 0 22rpx;
    border-radius: 22rpx !important;
    background: rgba(255, 255, 255, 0.92) !important;
    box-shadow: 0 10rpx 26rpx rgba(15, 23, 42, 0.04);
}

.field-input :deep(.uni-easyinput__content-input) {
    padding-left: 0 !important;
    font-size: 28rpx;
    color: var(--app-text);
    line-height: 92rpx;
}

.field-input :deep(.is-input-border) {
    border-width: 2rpx !important;
}

.field-input :deep(.content-clear-icon:first-child) {
    padding: 0 16rpx 0 0;
    color: var(--app-primary) !important;
    font-size: 44rpx !important;
}

.field-input :deep(.content-clear-icon:first-child .uni-icons) {
    color: var(--app-primary) !important;
    font-size: 44rpx !important;
}

.field-input :deep(.content-clear-icon) {
    padding: 0 0 0 12rpx;
}

.sex-segment {
    display: flex;
    align-items: center;
    gap: 16rpx;
}

.sex-option {
    flex: 1;
    min-width: 0;
    min-height: 104rpx;
    padding: 16rpx 12rpx;
    border-radius: 18rpx;
    border: 2rpx solid #e2e8f0;
    background: #f8fafc;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.18s ease;
}

.sex-option.active {
    border-color: #2f7df6;
    background: linear-gradient(135deg, #2f7df6 0%, #49a5ff 100%);
    box-shadow: 0 12rpx 24rpx rgba(47, 125, 246, 0.18);
}

.sex-icon {
    width: 48rpx;
    height: 48rpx;
    border-radius: 50%;
    background: rgba(47, 125, 246, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.sex-option.active .sex-icon {
    background: rgba(255, 255, 255, 0.22);
}

.sex-copy {
    min-width: 0;
    margin-left: 10rpx;
    display: flex;
    flex-direction: column;
}

.sex-title {
    font-size: 27rpx;
    font-weight: 700;
    color: var(--app-text);
    line-height: 1.2;
}

.sex-desc {
    margin-top: 6rpx;
    font-size: 21rpx;
    color: var(--app-text-muted);
    line-height: 1.2;
}

.sex-option.active .sex-title,
.sex-option.active .sex-desc {
    color: #fff;
}

.primary-button {
    width: 100%;
    height: 92rpx;
    margin-top: 42rpx;
    border-radius: 22rpx;
    background: linear-gradient(135deg, #2f7df6 0%, #49a5ff 100%);
    color: #fff;
    font-size: 30rpx;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 16rpx 30rpx rgba(47, 125, 246, 0.22);
}

.primary-button.disabled {
    opacity: 0.7;
    box-shadow: none;
}

button::after {
    border: none;
}

/* #ifdef APP-PLUS */
.form-head {
    gap: 0;
}

.skeleton-sex-row {
    gap: 0;
}

.skeleton-sex-row > * + * {
    margin-left: 16rpx;
}

.sex-segment {
    gap: 0;
}

.sex-segment > * + * {
    margin-left: 16rpx;
}
/* #endif */
</style>
