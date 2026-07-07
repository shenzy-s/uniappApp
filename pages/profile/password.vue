<template>
  <view class="form-page">
    <workbench-reminder />
    <view class="form-head">
      <view class="head-mark">
        <uni-icons type="info-filled" size="18" color="#2f7df6" />
      </view>
      <view class="head-copy">
        <text class="head-title">新密码长度为 6 到 20 个字符，请妥善保管</text>
      </view>
    </view>

        <uni-forms
            ref="formRef"
            class="password-form"
            :model-value="form"
            :rules="formRules"
            label-position="top"
            err-show-type="undertext"
            validate-trigger="blur"
        >
            <uni-forms-item name="oldPassword" label="旧密码" required>
                <uni-easyinput
                    v-model="form.oldPassword"
                    class="field-input"
                    type="password"
                    prefix-icon="locked"
                    :input-border="true"
                    :clearable="false"
                    :password-icon="true"
                    primary-color="#2f7df6"
                    :styles="easyInputStyles"
                    placeholder="请输入旧密码"
                    placeholder-style="color: #8a94a6;font-size: 28rpx;"
                />
            </uni-forms-item>

            <uni-forms-item name="newPassword" label="新密码" required>
                <uni-easyinput
                    v-model="form.newPassword"
                    class="field-input"
                    type="password"
                    prefix-icon="locked"
                    :input-border="true"
                    :clearable="false"
                    :password-icon="true"
                    primary-color="#2f7df6"
                    :styles="easyInputStyles"
                    placeholder="请输入新密码"
                    placeholder-style="color: #8a94a6;font-size: 28rpx;"
                />
            </uni-forms-item>

            <uni-forms-item name="confirmPassword" label="确认密码" required>
                <uni-easyinput
                    v-model="form.confirmPassword"
                    class="field-input"
                    type="password"
                    prefix-icon="checkmarkempty"
                    :input-border="true"
                    :clearable="false"
                    :password-icon="true"
                    primary-color="#2f7df6"
                    :styles="easyInputStyles"
                    placeholder="请确认新密码"
                    placeholder-style="color: #8a94a6;font-size: 28rpx;"
                />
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

export default {
    setup() {
        const toast = useToast();
        const formRef = ref(null);
        const saving = ref(false);
        const easyInputStyles = {
            color: "#1f2937",
            backgroundColor: "#f8fafc",
            borderColor: "#e2e8f0",
            disableColor: "transparent",
        };
        const form = ref({
            oldPassword: "",
            newPassword: "",
            confirmPassword: "",
        });
        const formRules = {
            oldPassword: {
                rules: [{ required: true, errorMessage: "旧密码不能为空" }],
            },
            newPassword: {
                rules: [
                    { required: true, errorMessage: "新密码不能为空" },
                    {
                        minLength: 6,
                        maxLength: 20,
                        errorMessage: "长度在 6 到 20 个字符",
                    },
                    {
                        pattern: /^[^<>"'|\\]+$/,
                        errorMessage: "不能包含非法字符：< > \" ' \\ |",
                    },
                ],
            },
            confirmPassword: {
                rules: [
                    { required: true, errorMessage: "确认密码不能为空" },
                    {
                        validateFunction(rule, value, data, callback) {
                            if (value !== data.newPassword) {
                                callback("两次输入的密码不一致");
                            }
                            return true;
                        },
                    },
                ],
            },
        };

        function validateForm() {
            return new Promise((resolve) => {
                if (!formRef.value) {
                    resolve(
                        Boolean(
                            form.value.oldPassword &&
                            form.value.newPassword &&
                            form.value.confirmPassword,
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
                const res = await userApi.changePassword({
                    oldPassword: form.value.oldPassword,
                    newPassword: form.value.newPassword,
                });
                if (res.code === 200) {
                    toast.showSuccessToast("修改成功");
                    form.value = {
                        oldPassword: "",
                        newPassword: "",
                        confirmPassword: "",
                    };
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

        onMounted(() => {
            authGuard();
        });

        return {
            easyInputStyles,
            form,
            formRef,
            formRules,
            saving,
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

.password-form :deep(.uni-forms-item) {
    margin-bottom: 30rpx;
}

.password-form :deep(.uni-forms-item__label) {
    width: auto !important;
    height: auto;
    margin-bottom: 14rpx;
    padding: 0;
    color: var(--app-text-secondary);
}

.password-form :deep(.uni-forms-item__label text) {
    font-size: 25rpx;
    font-weight: 600;
}

.password-form :deep(.uni-forms-item__error) {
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
/* #endif */
</style>
