<template>
    <view v-if="!redirectingToHome" class="login-page">
        <view class="login-shell">
            <view class="login-brand">
                <view class="brand-mark">
                    <text class="brand-mark-text">M</text>
                </view>
                <view class="brand-copy">
                    <text class="login-kicker">Procurement Mobile</text>
                    <text class="login-title">模具移动端</text>
                    <text class="login-subtitle"
                        >使用平台账号进入移动工作台</text
                    >
                </view>
            </view>

            <uni-forms
                ref="loginFormRef"
                class="login-form"
                :model-value="form"
                :rules="formRules"
                label-position="top"
                err-show-type="undertext"
                validate-trigger="blur"
            >
                <uni-forms-item name="username" label="账号" required>
                    <uni-easyinput
                        v-model="form.username"
                        class="field-input"
                        type="text"
                        prefix-icon="person"
                        :input-border="true"
                        :clearable="true"
                        trim="both"
                        primary-color="#2f7df6"
                        :styles="easyInputStyles"
                        placeholder="请输入用户名"
                        placeholder-style="color: #8a94a6;font-size: 28rpx;"
                    />
                </uni-forms-item>

                <uni-forms-item name="password" label="密码" required>
                    <uni-easyinput
                        v-model="form.password"
                        class="field-input"
                        type="password"
                        prefix-icon="locked"
                        :input-border="true"
                        :clearable="false"
                        :password-icon="true"
                        primary-color="#2f7df6"
                        :styles="easyInputStyles"
                        placeholder="请输入密码"
                        placeholder-style="color: #8a94a6;font-size: 28rpx;"
                    />
                </uni-forms-item>

                <uni-forms-item
                    v-if="captchaEnabled"
                    name="code"
                    label="验证码"
                    required
                >
                    <view class="captcha-row">
                        <uni-easyinput
                            v-model="form.code"
                            class="field-input captcha-input-wrap"
                            type="text"
                            prefix-icon="auth"
                            :input-border="true"
                            :clearable="true"
                            trim="both"
                            primary-color="#2f7df6"
                            :styles="easyInputStyles"
                            placeholder="请输入验证码"
                            placeholder-style="color: #8a94a6;font-size: 28rpx;"
                        />
                        <view class="captcha-box" @click="refreshCaptcha">
                            <image
                                v-if="captchaImg"
                                :src="captchaImg"
                                class="captcha-image"
                                mode="heightFix"
                            />
                            <text v-else class="captcha-tip">{{
                                captchaError ? "点击重试" : "加载中"
                            }}</text>
                        </view>
                    </view>
                </uni-forms-item>

                <view class="form-options">
                    <uni-data-checkbox
                        v-model="rememberSelection"
                        class="remember-checkbox"
                        mode="default"
                        multiple
                        selected-color="#2f7df6"
                        selected-text-color="#5b6778"
                        :localdata="rememberOptions"
                    />
                </view>

                <button
                    class="login-button"
                    :class="{ disabled: loading }"
                    :disabled="loading"
                    @click="handleLogin"
                >
                    <text>{{ loading ? "登录中..." : "登录" }}</text>
                </button>
            </uni-forms>

            <view class="login-footer">
                <text class="footer-main">MOM 移动端</text>
                <text class="footer-sub">Procurement Management System</text>
            </view>
        </view>
    </view>
    <view v-else class="login-page login-checking-page">
        <view class="login-checking-card">
            <view class="checking-spinner"></view>
            <text class="checking-title">正在校验登录状态</text>
            <text class="checking-subtitle">如果网络或后端响应较慢，会自动回到登录页</text>
        </view>
    </view>
</template>

<script>
import { computed, ref, onMounted } from "vue";
import { onShow } from "@dcloudio/uni-app";
import { userApi } from "../../api/system/user";
import { useUserStore } from "../../store/user";
import { useToast } from "../../hooks/useToast";
import { STORAGE_KEY_TOKEN } from "../../constants/app";
import { consumePendingScanWorkOrderUrl } from "../../utils/scanWorkOrder";

const REMEMBER_LOGIN_KEY = "remember_login_credentials";

export default {
    setup() {
        const userStore = useUserStore();
        const toast = useToast();
        const loading = ref(false);
        const redirectingToHome = ref(false);
        const loginFormRef = ref(null);
        const captchaEnabled = ref(true);
        const captchaImg = ref("");
        const captchaError = ref(false);
        const uuid = ref("");
        const easyInputStyles = {
            color: "#1f2937",
            backgroundColor: "rgba(255, 255, 255, 0.76)",
            borderColor: "#e5eaf2",
            disableColor: "transparent",
        };
        const form = ref({
            username: "",
            password: "",
            code: "",
            uuid: "",
        });
        const formRules = {
            username: {
                rules: [
                    {
                        required: true,
                        errorMessage: "请输入用户名",
                    },
                ],
            },
            password: {
                rules: [
                    {
                        required: true,
                        errorMessage: "请输入密码",
                    },
                ],
            },
            code: {
                rules: [
                    {
                        required: true,
                        errorMessage: "请输入验证码",
                    },
                ],
            },
        };
        const rememberOptions = [{ text: "记住密码", value: "remember" }];
        const rememberSelection = ref([]);
        const rememberMe = computed(() =>
            rememberSelection.value.includes("remember"),
        );

        const restoreRememberedLogin = () => {
            const savedLogin = uni.getStorageSync(REMEMBER_LOGIN_KEY);
            if (!savedLogin || typeof savedLogin !== "object") {
                return;
            }

            form.value.username = savedLogin.username || "";
            form.value.password = savedLogin.password || "";
            rememberSelection.value = savedLogin.remember ? ["remember"] : [];
        };

        const syncRememberedLogin = () => {
            if (rememberMe.value) {
                uni.setStorageSync(REMEMBER_LOGIN_KEY, {
                    username: form.value.username,
                    password: form.value.password,
                    remember: true,
                });
                return;
            }

            uni.removeStorageSync(REMEMBER_LOGIN_KEY);
        };

        const updateCaptchaState = (res) => {
            captchaEnabled.value = res.captchaEnabled !== false;
            uuid.value = res.uuid || "";
            form.value.uuid = uuid.value;
            form.value.code = "";
            captchaImg.value =
                captchaEnabled.value && res.img
                    ? `data:image/png;base64,${String(res.img).replace(/\s+/g, "")}`
                    : "";
        };

        const getCaptcha = async () => {
            captchaImg.value = "";
            captchaError.value = false;
            try {
                const res = await userApi.getCodeImg();
                if (res.code === 200) {
                    updateCaptchaState(res);
                } else {
                    captchaError.value = true;
                    toast.showErrorToast(res.msg || res.message || "验证码加载失败");
                }
            } catch (error) {
                console.error("获取验证码失败:", error);
                captchaError.value = true;
                toast.showErrorToast(error.message || "验证码加载失败");
                captchaImg.value = "";
            }
        };

        const refreshCaptcha = () => {
            getCaptcha();
        };

        const redirectIfLoggedIn = async () => {
            const token = userStore.token.value || uni.getStorageSync(STORAGE_KEY_TOKEN);
            if (!token) {
                redirectingToHome.value = false;
                return false;
            }

            redirectingToHome.value = true;
            const isLoggedIn = await userStore.checkLoginStatus();
            if (!isLoggedIn) {
                redirectingToHome.value = false;
                return false;
            }

            uni.reLaunch({
                url: consumePendingScanWorkOrderUrl() || "/pages/index/index",
            });
            return true;
        };

        const extractToken = (res) => {
            return (
                res?.token ||
                res?.access_token ||
                res?.data?.token ||
                res?.data?.access_token ||
                ""
            );
        };

        const handleLogin = async () => {
            const isValid = await validateLoginForm();
            if (!isValid) {
                return;
            }

            loading.value = true;
            try {
                const res = await userApi.login(
                    form.value.username,
                    form.value.password,
                    form.value.code,
                    uuid.value,
                );

                if (res.code === 200) {
                    const token = extractToken(res);
                    if (!token) {
                        throw new Error("登录响应缺少令牌");
                    }
                    userStore.token.value = token;
                    userStore.isLoggedIn.value = true;
                    uni.setStorageSync("Admin-Token", token);
                    syncRememberedLogin();

                    try {
                        await userStore.getProfile();
                    } catch (profileError) {
                        console.error("获取用户信息失败:", profileError);
                    }

                    toast.showSuccessToast("登录成功");
                    uni.reLaunch({
                        url: consumePendingScanWorkOrderUrl() || "/pages/index/index",
                    });
                } else {
                    toast.showErrorToast(res.msg || "登录失败");
                    if (captchaEnabled.value) {
                        getCaptcha();
                    }
                }
            } catch (error) {
                console.error("登录失败:", error);
                toast.showErrorToast(error.message || "登录失败");
                if (captchaEnabled.value) {
                    getCaptcha();
                }
            } finally {
                loading.value = false;
            }
        };

        const validateLoginForm = () => {
            return new Promise((resolve) => {
                if (!loginFormRef.value) {
                    resolve(
                        Boolean(
                            form.value.username &&
                            form.value.password &&
                            (!captchaEnabled.value || form.value.code),
                        ),
                    );
                    return;
                }
                const skipFields = captchaEnabled.value ? [] : ["code"];
                loginFormRef.value.validate(skipFields, (errors) => {
                    resolve(!errors);
                });
            });
        };

        onMounted(async () => {
            if (await redirectIfLoggedIn()) {
                return;
            }
            restoreRememberedLogin();
            getCaptcha();
        });

        onShow(() => {
            redirectIfLoggedIn();
        });

        return {
            loading,
            redirectingToHome,
            loginFormRef,
            captchaEnabled,
            captchaImg,
            captchaError,
            easyInputStyles,
            form,
            formRules,
            rememberMe,
            rememberOptions,
            rememberSelection,
            refreshCaptcha,
            handleLogin,
        };
    },
};
</script>

<style scoped>
/* 隐藏下方错误文字 */
::v-deep .uni-forms-item__error {
    display: none !important;
}

.login-page {
    position: relative;
    overflow: hidden;
    min-height: 100vh;
    background: linear-gradient(180deg, #f7faff 0%, #f3f6fb 100%);
    padding: calc(40rpx + env(safe-area-inset-top)) 36rpx
        calc(42rpx + env(safe-area-inset-bottom));
}

.login-shell {
    position: relative;
    z-index: 1;
    min-height: calc(
        100vh - 82rpx - env(safe-area-inset-top) - env(safe-area-inset-bottom)
    );
    display: flex;
    flex-direction: column;
    justify-content: center;
}

.login-brand {
    display: flex;
    align-items: center;
    gap: 22rpx;
    margin-bottom: 46rpx;
}

.brand-mark {
    flex-shrink: 0;
    width: 112rpx;
    height: 112rpx;
    border-radius: 28rpx;
    background: linear-gradient(135deg, #2f7df6 0%, #36a3ff 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 18rpx 36rpx rgba(47, 125, 246, 0.26);
}

.brand-mark-text {
    font-size: 52rpx;
    font-weight: 700;
    color: #fff;
}

.brand-copy {
    flex: 1;
    min-width: 0;
}

.login-kicker {
    display: block;
    font-size: 22rpx;
    color: var(--app-primary);
    font-weight: 600;
}

.login-title {
    display: block;
    margin-top: 4rpx;
    font-size: 44rpx;
    font-weight: 700;
    color: var(--app-text);
    line-height: 1.2;
}

.login-subtitle {
    display: block;
    margin-top: 10rpx;
    font-size: 26rpx;
    line-height: 1.5;
    color: var(--app-text-muted);
}

.login-form {
    padding: 0;
}

.login-form :deep(.uni-forms-item) {
    margin-bottom: 28rpx;
}

.login-form :deep(.uni-forms-item__label) {
    width: auto !important;
    height: auto;
    margin-bottom: 14rpx;
    padding: 0;
    color: var(--app-text-secondary);
}

.login-form :deep(.uni-forms-item__label text) {
    font-size: 25rpx;
    font-weight: 600;
}

.login-form :deep(.uni-forms-item__error) {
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
    height: 96rpx;
    min-height: 0;
}

.field-input :deep(.uni-easyinput__content) {
    min-height: 96rpx;
    padding: 0 22rpx;
    border-radius: 22rpx !important;
    box-shadow: 0 10rpx 26rpx rgba(15, 23, 42, 0.04);
}

.field-input :deep(.uni-easyinput__content-input) {
    padding-left: 0 !important;
    font-size: 28rpx;
    color: var(--app-text);
    line-height: 96rpx;
}

.field-input :deep(.is-input-border) {
    border-width: 2rpx !important;
}

.field-input :deep(.content-clear-icon:first-child) {
    padding: 0 16rpx 0 0;
    color: var(--app-primary) !important;
    font-size: 48rpx !important;
}

.field-input :deep(.content-clear-icon:first-child .uni-icons) {
    color: var(--app-primary) !important;
    font-size: 48rpx !important;
}

.field-input :deep(.content-clear-icon) {
    padding: 0 0 0 12rpx;
}

.captcha-row {
    display: flex;
    gap: 16rpx;
    align-items: center;
}

.captcha-input-wrap {
    flex: 1;
    min-width: 0;
}

.captcha-box {
    flex-shrink: 0;
    width: 198rpx;
    height: 96rpx;
    border-radius: 22rpx;
    border: 2rpx solid var(--app-border);
    background: rgba(255, 255, 255, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.8);
}

.captcha-image {
    width: 100%;
    height: 100%;
}

.captcha-tip {
    font-size: 24rpx;
    color: var(--app-text-muted);
}

.form-options {
    margin-top: 28rpx;
}

.remember-checkbox :deep(.checklist-group) {
    display: flex;
    align-items: center;
}

.remember-checkbox :deep(.checklist-box) {
    margin: 0;
}

.remember-checkbox :deep(.checkbox__inner) {
    width: 34rpx;
    height: 34rpx;
    border-radius: 9rpx;
}

.remember-checkbox :deep(.checklist-text) {
    font-size: 24rpx;
    color: var(--app-text-secondary);
}

.login-button {
    margin-top: 42rpx;
    width: 100%;
    height: 96rpx;
    border-radius: 24rpx;
    background: linear-gradient(135deg, #2f7df6 0%, #49a5ff 100%);
    color: #fff;
    font-size: 31rpx;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 18rpx 34rpx rgba(47, 125, 246, 0.24);
}

.login-button.disabled {
    opacity: 0.7;
    box-shadow: none;
}

.login-footer {
    margin-top: 36rpx;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6rpx;
}

.footer-main {
    font-size: 24rpx;
    font-weight: 600;
    color: var(--app-text-secondary);
}

.footer-sub {
    font-size: 20rpx;
    color: var(--app-text-muted);
}

.placeholder {
    color: var(--app-text-muted);
}

.login-checking-page {
    justify-content: center;
}

.login-checking-card {
    width: 100%;
    max-width: 520rpx;
    padding: 48rpx 36rpx;
    border-radius: 32rpx;
    background: rgba(255, 255, 255, 0.92);
    border: 2rpx solid rgba(226, 232, 240, 0.9);
    box-shadow: 0 24rpx 60rpx rgba(15, 23, 42, 0.1);
    display: flex;
    flex-direction: column;
    align-items: center;
}

.checking-spinner {
    width: 64rpx;
    height: 64rpx;
    border-radius: 50%;
    border: 6rpx solid #dbeafe;
    border-top-color: #2f7df6;
    animation: checking-spin 0.9s linear infinite;
}

.checking-title {
    margin-top: 24rpx;
    color: var(--app-text);
    font-size: 30rpx;
    font-weight: 700;
}

.checking-subtitle {
    margin-top: 10rpx;
    color: var(--app-text-secondary);
    font-size: 24rpx;
    text-align: center;
    line-height: 1.5;
}

@keyframes checking-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
}

@media (max-width: 360px) {
    .login-page {
        padding-left: 24rpx;
        padding-right: 24rpx;
    }

    .login-brand {
        gap: 18rpx;
    }

    .brand-mark {
        width: 96rpx;
        height: 96rpx;
        border-radius: 24rpx;
    }

    .login-title {
        font-size: 38rpx;
    }

    .captcha-box {
        width: 168rpx;
    }
}


/* #ifdef APP-PLUS */
.login-brand {
  gap: 0;
}

.login-brand > * + * {
  margin-left: 22rpx;
}

.captcha-row {
  gap: 0;
}

.captcha-row > * + * {
  margin-left: 16rpx;
}

.login-footer {
  gap: 0;
}

.login-footer > * + * {
  margin-top: 6rpx;
}

@media (max-width: 360px) {
  .login-brand > * + * {
    margin-left: 18rpx;
  }
}
/* #endif */
</style>
