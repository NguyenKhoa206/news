"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clientApi, formatNewsDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSiteSettings } from "@/lib/settings-context";
import type { User, UserCommentItem } from "@/lib/types";
import { RecaptchaBox } from "./RecaptchaBox";

const subscribeNoop = () => () => { };

function useCmsUrl(): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => `${window.location.protocol}//${window.location.hostname}:5173`,
    () => "http://localhost:5173"
  );
}

function getSocialLoginLabel(provider?: string | null): string | null {
  if (provider === "facebook") return "Đăng nhập bằng Facebook";
  if (provider === "google") return "Đăng nhập bằng Google";
  return null;
}

function getVisibleEmail(user: User): string | null {
  const email = (user.email || "").trim();
  if (!email || email.endsWith("@social.newsup.local")) {
    return null;
  }
  return email;
}

function LoggedInQuickNotice({
  heading,
  user,
  logout,
}: {
  heading: string;
  user: User;
  logout: () => Promise<void>;
}) {
  const cmsUrl = useCmsUrl();
  const visibleEmail = getVisibleEmail(user);
  const socialLabel = getSocialLoginLabel(user.oauth_provider);
  const metaSuffix = visibleEmail ? ` (${visibleEmail})` : socialLabel ? ` (${socialLabel})` : "";
  const isStaff =
    user.account_type === "admin" ||
    Boolean(user.role && ["admin", "editor", "author"].includes(user.role.code));

  return (
    <div className="pt-[15px] mb-[40px]">
      <h1 className="text-[19px] font-normal uppercase text-[#212b25] leading-[22px] mt-[9px] mb-[27px]">
        {heading}
      </h1>
      <p className="text-[14px] text-[#0c0c0c] mb-[20px]">
        Bạn đang đăng nhập với tài khoản <strong>{user.full_name}</strong>{metaSuffix}.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/account" className="btn-newsup-primary">
          Quản lý tài khoản
        </Link>
        {isStaff && (
          <a
            href={cmsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center px-[25px] h-[40px] border border-[#eaebf3] text-[#0c0c0c] text-[14px] hover:border-[#32c997] hover:text-[#32c997]"
          >
            Mở CMS Quản trị
          </a>
        )}
        <Link
          href="/"
          className="inline-flex items-center px-[25px] h-[40px] border border-[#eaebf3] text-[#0c0c0c] text-[14px] hover:border-[#32c997] hover:text-[#32c997]"
        >
          Về trang chủ
        </Link>
        <button
          type="button"
          onClick={() => void logout()}
          className="h-[40px] px-[25px] border border-[#eaebf3] bg-[#ffffff] text-[#0c0c0c] text-[14px] cursor-pointer hover:border-[#dc2626] hover:text-[#dc2626]"
        >
          Đăng xuất
        </button>
      </div>
    </div>
  );
}

const SOCIAL_ERROR_MESSAGES: Record<string, string> = {
  cancelled: "Bạn đã hủy đăng nhập bằng mạng xã hội.",
  locked: "Tài khoản của bạn đã bị khóa bởi quản trị viên.",
  email_reserved: "Email này thuộc hệ thống quản trị, vui lòng đăng nhập bằng tài khoản độc giả khác.",
  not_configured: "Tính năng đăng nhập mạng xã hội chưa được cấu hình đầy đủ.",
  failed: "Đăng nhập bằng mạng xã hội thất bại. Vui lòng thử lại.",
};

function useSocialErrorMessage(): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => {
      const code = new URLSearchParams(window.location.search).get("social_error");
      return code ? SOCIAL_ERROR_MESSAGES[code] ?? SOCIAL_ERROR_MESSAGES.failed : "";
    },
    () => ""
  );
}

function SocialAuthButtons({ labelPrefix = "Đăng nhập bằng" }: { labelPrefix?: string }) {
  return (
    <div className="mt-[22px] pt-[20px] border-t border-[#eaebf3]">
      <div className="text-[13px] text-[#666] mb-[12px]">Hoặc tiếp tục nhanh bằng tài khoản mạng xã hội</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
        <button
          type="button"
          onClick={() => window.location.assign("/api/v1/auth/social/google/redirect")}
          className="inline-flex items-center justify-center gap-[8px] h-[40px] px-[14px] border border-[#d9dce6] bg-white text-[#212b25] text-[13.5px] font-medium hover:border-[#32c997] hover:text-[#32c997] transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.3-2 3l3.2 2.5c1.9-1.7 3-4.3 3-7.4 0-.7-.1-1.4-.2-2H12z"
            />
            <path
              fill="#34A853"
              d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 .9-3.4.9-2.6 0-4.8-1.8-5.6-4.2H3.1v2.6C4.8 19.8 8.1 22 12 22z"
            />
            <path
              fill="#4A90E2"
              d="M6.4 13.8c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.6H3.1C2.4 9 2 10.4 2 12s.4 3 1.1 4.4l3.3-2.6z"
            />
            <path
              fill="#FBBC05"
              d="M12 6c1.5 0 2.8.5 3.8 1.5l2.8-2.8C17 3.1 14.7 2 12 2 8.1 2 4.8 4.2 3.1 7.6l3.3 2.6C7.2 7.8 9.4 6 12 6z"
            />
          </svg>
          <span>{labelPrefix} Google</span>
        </button>

        <button
          type="button"
          onClick={() => window.location.assign("/api/v1/auth/social/facebook/redirect")}
          className="inline-flex items-center justify-center gap-[8px] h-[40px] px-[14px] bg-[#1877F2] text-white text-[13.5px] font-medium hover:bg-[#166fe5] transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0 fill-current" aria-hidden="true">
            <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06C2 17.08 5.66 21.24 10.44 22v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22C18.34 21.24 22 17.08 22 12.06z" />
          </svg>
          <span>{labelPrefix} Facebook</span>
        </button>
      </div>
    </div>
  );
}

interface AuthResponse {
  user: User;
  token?: string;
  expires_at?: string | null;
  message?: string;
}

export function AccountLoginForm() {
  const router = useRouter();
  const { user, setSession, logout } = useAuth();
  const settings = useSiteSettings();
  const recaptchaSiteKey = settings.recaptcha_enabled === "1" ? (settings.recaptcha_site_key || "") : "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginCaptchaToken, setLoginCaptchaToken] = useState("");
  const [loginCaptchaReset, setLoginCaptchaReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const socialError = useSocialErrorMessage();
  const displayError = error || socialError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (recaptchaSiteKey && !loginCaptchaToken) {
      setError("Vui lòng xác nhận tôi không phải người máy.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await clientApi<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(recaptchaSiteKey ? { recaptcha_token: loginCaptchaToken } : {}),
        }),
      });
      setSession(res.user, res.expires_at ?? null);
      router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
      if (recaptchaSiteKey) {
        setLoginCaptchaToken("");
        setLoginCaptchaReset((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return <LoggedInQuickNotice heading="ĐĂNG NHẬP TÀI KHOẢN" user={user} logout={logout} />;
  }

  return (
    <div className="pt-[15px] mb-[40px]">
      <h1 className="text-[19px] font-normal uppercase text-[#212b25] leading-[22px] mt-[9px] mb-[27px]">
        ĐĂNG NHẬP TÀI KHOẢN
      </h1>

      <div className="max-w-[540px]">
        <span className="text-[14px] text-[#0c0c0c] inline-block">
          Nếu bạn đã có tài khoản, đăng nhập tại đây.
        </span>

        <form onSubmit={handleSubmit} className="mt-[25px]">
          {displayError && <div className="text-[14px] text-[#dc2626] mb-[12px]">{displayError}</div>}

          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="customer_email" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Email <span>*</span>
            </label>
            <input
              id="customer_email"
              type="text"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>

          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="customer_password" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Mật khẩu <span>*</span>
            </label>
            <input
              id="customer_password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mật khẩu"
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>

          {recaptchaSiteKey && (
            <div className="mb-[15px]">
              <RecaptchaBox
                siteKey={recaptchaSiteKey}
                onTokenChange={setLoginCaptchaToken}
                resetSignal={loginCaptchaReset}
              />
            </div>
          )}

          <div className="mt-[25px] flex flex-wrap items-center gap-y-2">
            <button type="submit" disabled={submitting} className="btn-newsup-primary">
              {submitting ? "Đang xử lý..." : "Đăng nhập"}
            </button>
            <Link
              href="/account/register"
              className="ml-[20px] underline text-[14px] text-[#0c0c0c] hover:text-[#32c997]"
            >
              Đăng ký
            </Link>
            <Link
              href="/account/forgot-password"
              className="ml-auto underline text-[14px] text-[#0c0c0c] hover:text-[#32c997]"
            >
              Quên mật khẩu?
            </Link>
          </div>
        </form>

        <SocialAuthButtons labelPrefix="Đăng nhập bằng" />
      </div>
    </div>
  );
}

export function AccountForgotPasswordForm() {
  const { user, logout } = useAuth();
  const settings = useSiteSettings();
  const recaptchaSiteKey = settings.recaptcha_enabled === "1" ? (settings.recaptcha_site_key || "") : "";
  const [recoverEmail, setRecoverEmail] = useState("");
  const [recoverCaptchaToken, setRecoverCaptchaToken] = useState("");
  const [recoverCaptchaReset, setRecoverCaptchaReset] = useState(0);
  const [recoverStep, setRecoverStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recoverFeedback, setRecoverFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetSuccess, setResetSuccess] = useState(false);

  const handleRecoverRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoverFeedback(null);
    setResetSuccess(false);
    if (recaptchaSiteKey && !recoverCaptchaToken) {
      setRecoverFeedback({ ok: false, text: "Vui lòng xác nhận tôi không phải người máy." });
      return;
    }
    setRecovering(true);
    try {
      const res = await clientApi<{ message: string }>("/auth/recover", {
        method: "POST",
        body: JSON.stringify({
          email: recoverEmail.trim(),
          ...(recaptchaSiteKey ? { recaptcha_token: recoverCaptchaToken } : {}),
        }),
      });
      setRecoverFeedback({ ok: true, text: res.message });
      setRecoverStep(2);
    } catch (err) {
      setRecoverFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Không thể gửi yêu cầu khôi phục mật khẩu.",
      });
      if (recaptchaSiteKey) {
        setRecoverCaptchaToken("");
        setRecoverCaptchaReset((n) => n + 1);
      }
    } finally {
      setRecovering(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoverFeedback(null);
    if (newPassword !== confirmPassword) {
      setRecoverFeedback({ ok: false, text: "Mật khẩu xác nhận không khớp." });
      return;
    }
    setRecovering(true);
    try {
      const res = await clientApi<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: recoverEmail.trim(),
          code: resetCode.trim(),
          password: newPassword,
          password_confirmation: confirmPassword,
        }),
      });
      setResetCode("");
      setNewPassword("");
      setConfirmPassword("");
      setResetSuccess(true);
      setRecoverFeedback({ ok: true, text: res.message });
    } catch (err) {
      setRecoverFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Đặt lại mật khẩu thất bại.",
      });
    } finally {
      setRecovering(false);
    }
  };

  if (user) {
    return <LoggedInQuickNotice heading="QUÊN MẬT KHẨU" user={user} logout={logout} />;
  }

  return (
    <div className="pt-[15px] mb-[40px]">
      <h1 className="text-[19px] font-normal uppercase text-[#212b25] leading-[22px] mt-[9px] mb-[27px]">
        QUÊN MẬT KHẨU
      </h1>

      <div className="max-w-[540px]">
        <span className="block text-[14px] text-[#0c0c0c] mb-[5px]">
          Nhập địa chỉ email tài khoản để nhận mã xác thực khôi phục mật khẩu qua email.
        </span>

        {resetSuccess ? (
          <div className="mt-[25px]">
            {recoverFeedback && (
              <div className="text-[14px] mb-[20px] leading-[22px] text-[#32c997]">
                {recoverFeedback.text}
              </div>
            )}
            <Link href="/account/login" className="btn-newsup-primary">
              Đăng nhập ngay
            </Link>
          </div>
        ) : recoverStep === 1 ? (
          <form onSubmit={handleRecoverRequest} className="mt-[25px]">
            {recoverFeedback && (
              <div
                className={`text-[13.5px] mb-[12px] leading-[20px] ${
                  recoverFeedback.ok ? "text-[#32c997]" : "text-[#dc2626]"
                }`}
              >
                {recoverFeedback.text}
              </div>
            )}

            <fieldset className="border-0 p-0 m-0 mb-[15px]">
              <label htmlFor="recover-email" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                Email <span>*</span>
              </label>
              <input
                id="recover-email"
                type="email"
                required
                value={recoverEmail}
                onChange={(e) => setRecoverEmail(e.target.value)}
                placeholder="Email"
                className="newsup-input h-[40px] px-[20px]"
              />
            </fieldset>

            {recaptchaSiteKey && (
              <div className="mb-[15px]">
                <RecaptchaBox
                  siteKey={recaptchaSiteKey}
                  onTokenChange={setRecoverCaptchaToken}
                  resetSignal={recoverCaptchaReset}
                />
              </div>
            )}

            <div className="mt-[20px] flex flex-wrap items-center gap-4">
              <button type="submit" disabled={recovering} className="btn-newsup-primary whitespace-nowrap">
                {recovering ? "Đang gửi..." : "Lấy lại mật khẩu"}
              </button>
              <Link
                href="/account/login"
                className="underline text-[14px] text-[#0c0c0c] hover:text-[#32c997]"
              >
                Quay lại đăng nhập
              </Link>
            </div>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="mt-[25px]">
            {recoverFeedback && (
              <div
                className={`text-[13.5px] mb-[12px] leading-[20px] ${
                  recoverFeedback.ok ? "text-[#32c997]" : "text-[#dc2626]"
                }`}
              >
                {recoverFeedback.text}
              </div>
            )}

            <fieldset className="border-0 p-0 m-0 mb-[12px]">
              <label htmlFor="reset-code" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                Mã xác thực (6 chữ số) <span>*</span>
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                placeholder="Nhập mã 6 số"
                className="newsup-input h-[40px] px-[20px]"
              />
            </fieldset>

            <fieldset className="border-0 p-0 m-0 mb-[12px]">
              <label htmlFor="reset-new-password" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                Mật khẩu mới (tối thiểu 6 ký tự) <span>*</span>
              </label>
              <input
                id="reset-new-password"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mật khẩu mới"
                className="newsup-input h-[40px] px-[20px]"
              />
            </fieldset>

            <fieldset className="border-0 p-0 m-0 mb-[15px]">
              <label htmlFor="reset-confirm-password" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                Xác nhận mật khẩu mới <span>*</span>
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="newsup-input h-[40px] px-[20px]"
              />
            </fieldset>

            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={recovering} className="btn-newsup-primary">
                {recovering ? "Đang cập nhật..." : "Đặt lại mật khẩu"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoverStep(1);
                  setRecoverFeedback(null);
                  setRecoverCaptchaToken("");
                  setRecoverCaptchaReset((n) => n + 1);
                }}
                className="bg-transparent border-0 p-0 underline text-[14px] text-[#0c0c0c] cursor-pointer hover:text-[#32c997]"
              >
                Đổi email / Gửi lại mã
              </button>
              <Link
                href="/account/login"
                className="underline text-[14px] text-[#0c0c0c] hover:text-[#32c997]"
              >
                Quay lại đăng nhập
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function AccountRegisterForm() {
  const router = useRouter();
  const { user, setSession, logout } = useAuth();
  const settings = useSiteSettings();
  const recaptchaSiteKey = settings.recaptcha_enabled === "1" ? (settings.recaptcha_site_key || "") : "";
  const [lastName, setLastName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const socialError = useSocialErrorMessage();
  const displayError = error || socialError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const cleanPhone = phone.trim();
    if (!/^0[0-9]{9}$/.test(cleanPhone)) {
      setError("Số điện thoại không hợp lệ (cần đúng 10 chữ số và bắt đầu bằng số 0).");
      return;
    }
    if (recaptchaSiteKey && !recaptchaToken) {
      setError("Vui lòng xác nhận tôi không phải người máy.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await clientApi<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          last_name: lastName.trim(),
          first_name: firstName.trim(),
          full_name: `${lastName.trim()} ${firstName.trim()}`.trim(),
          email: email.trim(),
          password,
          phone: cleanPhone,
          ...(recaptchaSiteKey ? { recaptcha_token: recaptchaToken } : {}),
        }),
      });
      setSession(res.user, res.expires_at ?? null);
      router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng ký thất bại.");
      if (recaptchaSiteKey) {
        setRecaptchaToken("");
        setCaptchaReset((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return <LoggedInQuickNotice heading="ĐĂNG KÝ TÀI KHOẢN" user={user} logout={logout} />;
  }

  return (
    <div className="pt-[15px] mb-[40px]">
      <h1 className="text-[19px] font-normal uppercase text-[#212b25] leading-[22px] mt-[9px] mb-[27px]">
        ĐĂNG KÝ TÀI KHOẢN
      </h1>

      <span className="text-[14px] text-[#0c0c0c] inline-block">
        Nếu chưa có tài khoản vui lòng đăng ký tại đây
      </span>

      <form onSubmit={handleSubmit} className="mt-[35px]">
        {displayError && <div className="text-[14px] text-[#dc2626] mb-[12px]">{displayError}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-[30px]">
          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="lastName" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Họ<span>*</span>
            </label>
            <input
              id="lastName"
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder=""
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>

          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="firstName" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Tên <span>*</span>
            </label>
            <input
              id="firstName"
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder=""
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>

          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="email" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Email <span>*</span>
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder=""
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>

          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="password" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Mật khẩu <span>*</span>
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder=""
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>

          <fieldset className="border-0 p-0 m-0 mb-[15px]">
            <label htmlFor="phone" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
              Số điện thoại: <span>*</span>
            </label>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="0[0-9]{9}"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="Số điện thoại (10 số)*"
              className="newsup-input h-[40px] px-[20px]"
            />
          </fieldset>
        </div>

        {recaptchaSiteKey && (
          <div className="mb-[15px]">
            <RecaptchaBox
              siteKey={recaptchaSiteKey}
              onTokenChange={setRecaptchaToken}
              resetSignal={captchaReset}
            />
          </div>
        )}

        <div className="mt-[15px] flex items-center">
          <button type="submit" disabled={submitting} className="btn-newsup-primary">
            {submitting ? "Đang tạo..." : "Đăng ký"}
          </button>
          <Link
            href="/account/login"
            className="ml-[20px] underline text-[14px] text-[#0c0c0c] hover:text-[#32c997]"
          >
            Đăng nhập
          </Link>
        </div>
      </form>

      <div className="max-w-[540px]">
        <SocialAuthButtons labelPrefix="Đăng ký nhanh bằng" />
      </div>
    </div>
  );
}

const COMMENT_STATUS_LABEL: Record<UserCommentItem["status"], { text: string; cls: string }> = {
  approved: { text: "Đã duyệt", cls: "bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]" },
  pending: { text: "Chờ duyệt", cls: "bg-[#fffbeb] text-[#b45309] border-[#fde68a]" },
  hidden: { text: "Đã ẩn", cls: "bg-[#f3f4f6] text-[#4b5563] border-[#d1d5db]" },
  rejected: { text: "Từ chối", cls: "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]" },
};

type AccountTab = "info" | "comments" | "password";
type CommentFilter = "all" | UserCommentItem["status"];

function getInitialTab(): AccountTab {
  if (typeof window === "undefined") return "info";
  const raw = new URLSearchParams(window.location.search).get("tab");
  if (raw === "comments" || raw === "password") return raw;
  return "info";
}

function formatDateTimeFull(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ProfileEditorForm({
  user,
  setSession,
  logout,
}: {
  user: User;
  setSession: (user: User, expiresAt?: string | null) => void;
  logout: () => Promise<void>;
}) {
  const cmsUrl = useCmsUrl();
  const [activeTab, setActiveTab] = useState<AccountTab>(getInitialTab);
  const visibleEmail = getVisibleEmail(user);
  const socialLabel = getSocialLoginLabel(user.oauth_provider);
  const [fullName, setFullName] = useState(user.full_name ?? "");
  const [emailInput, setEmailInput] = useState(visibleEmail ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [gender, setGender] = useState<"male" | "female" | "other" | "">(user.gender ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [myComments, setMyComments] = useState<UserCommentItem[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentFilter, setCommentFilter] = useState<CommentFilter>("all");

  const isStaff =
    user.account_type === "admin" ||
    Boolean(user.role && ["admin", "editor", "author"].includes(user.role.code));
  const isMember = !isStaff;
  const canEditMissingEmail = isMember && !visibleEmail;

  const isProfileDirty =
    fullName.trim() !== (user.full_name ?? "").trim() ||
    phone.trim() !== (user.phone ?? "").trim() ||
    bio.trim() !== (user.bio ?? "").trim() ||
    (isMember && gender !== (user.gender ?? "")) ||
    (canEditMissingEmail && emailInput.trim() !== "");

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const res = await clientApi<{ comments: UserCommentItem[] }>("/auth/comments");
        if (active) setMyComments(res.comments);
      } catch {
        // Bỏ qua nếu phiên vừa hết hạn
      } finally {
        if (active) setCommentsLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, [user.id]);

  const switchTab = (tab: AccountTab) => {
    setActiveTab(tab);
    setFeedback(null);
    setPwFeedback(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "info") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", tab);
      }
      window.history.replaceState(null, "", url.toString());
    }
  };

  const resetProfileDraft = () => {
    setFullName(user.full_name ?? "");
    setEmailInput(visibleEmail ?? "");
    setPhone(user.phone ?? "");
    setGender(user.gender ?? "");
    setBio(user.bio ?? "");
    setFeedback(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanName = fullName.trim();
    const cleanEmail = emailInput.trim();
    const cleanPhone = phone.trim();
    const cleanBio = bio.trim();

    if (cleanName.length < 2) {
      setFeedback({ ok: false, text: "Họ và tên phải có ít nhất 2 ký tự." });
      return;
    }
    if (canEditMissingEmail && cleanEmail !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ ok: false, text: "Địa chỉ email không hợp lệ." });
      return;
    }
    if (cleanPhone !== "" && !/^0[0-9]{9}$/.test(cleanPhone)) {
      setFeedback({ ok: false, text: "Số điện thoại không hợp lệ (cần đúng 10 chữ số và bắt đầu bằng số 0)." });
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, string | null> = {
        full_name: cleanName,
        phone: cleanPhone || null,
        bio: cleanBio || null,
      };
      if (isMember) {
        payload.gender = gender || null;
      }
      if (canEditMissingEmail && cleanEmail !== "") {
        payload.email = cleanEmail;
      }

      const res = await clientApi<{ user: User; message?: string }>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setSession(res.user);
      setFullName(res.user.full_name ?? "");
      setEmailInput(getVisibleEmail(res.user) ?? "");
      setPhone(res.user.phone ?? "");
      setGender(res.user.gender ?? "");
      setBio(res.user.bio ?? "");
      setFeedback({ ok: true, text: res.message || "Đã lưu thông tin hồ sơ tài khoản." });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Cập nhật thất bại." });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);

    if (!currentPassword) {
      setPwFeedback({ ok: false, text: "Vui lòng nhập mật khẩu hiện tại." });
      return;
    }
    if (newPassword.length < 6) {
      setPwFeedback({ ok: false, text: "Mật khẩu mới phải có ít nhất 6 ký tự." });
      return;
    }
    if (newPassword === currentPassword) {
      setPwFeedback({ ok: false, text: "Mật khẩu mới phải khác mật khẩu hiện tại." });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwFeedback({ ok: false, text: "Xác nhận lại mật khẩu không khớp." });
      return;
    }

    setSaving(true);
    try {
      await clientApi("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          new_password_confirmation: confirmNewPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwFeedback({
        ok: true,
        text: "Đổi mật khẩu thành công. Các phiên đăng nhập khác đã được đăng xuất để bảo vệ tài khoản.",
      });
    } catch (err) {
      setPwFeedback({ ok: false, text: err instanceof Error ? err.message : "Đổi mật khẩu thất bại." });
    } finally {
      setSaving(false);
    }
  };

  const commentCounts = {
    all: myComments.length,
    approved: myComments.filter((c) => c.status === "approved").length,
    pending: myComments.filter((c) => c.status === "pending").length,
    rejected: myComments.filter((c) => c.status === "rejected" || c.status === "hidden").length,
  };

  const filteredComments = myComments.filter((c) => {
    if (commentFilter === "all") return true;
    if (commentFilter === "rejected") return c.status === "rejected" || c.status === "hidden";
    return c.status === commentFilter;
  });

  const avatarInitial = (user.full_name || user.username || "U").trim().charAt(0).toUpperCase();

  return (
    <section className="py-[20px] mb-[30px]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px]">
        {/* Cột trái: Thẻ định danh & menu điều hướng tài khoản */}
        <div className="lg:col-span-3">
          <div className="border border-[#eaebf3] bg-white p-[20px]">
            <div className="flex items-center gap-[12px] pb-[18px] mb-[18px] border-b border-[#eaebf3]">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.full_name}
                  className="w-[46px] h-[46px] rounded-full object-cover border border-[#eaebf3] shrink-0"
                />
              ) : (
                <div className="w-[46px] h-[46px] rounded-full bg-[#32c997] text-white flex items-center justify-center text-[18px] font-bold shrink-0">
                  {avatarInitial}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-[#212B25] truncate">{user.full_name}</div>
                {visibleEmail && (
                  <div className="text-[12.5px] text-[#6b7280] truncate">{visibleEmail}</div>
                )}
              </div>
            </div>

            <ul className="m-0 p-0 list-none space-y-[14px]">
              <li>
                <button
                  type="button"
                  onClick={() => switchTab("info")}
                  className={`w-full bg-transparent border-0 p-0 text-[14px] cursor-pointer text-left flex items-center justify-between ${
                    activeTab === "info" ? "text-[#32c997] font-semibold" : "text-[#212B25] hover:text-[#32c997]"
                  }`}
                >
                  <span>Hồ sơ của tôi</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => switchTab("comments")}
                  className={`w-full bg-transparent border-0 p-0 text-[14px] cursor-pointer text-left flex items-center justify-between ${
                    activeTab === "comments" ? "text-[#32c997] font-semibold" : "text-[#212B25] hover:text-[#32c997]"
                  }`}
                >
                  <span>Bình luận của tôi</span>
                  <span className="text-[12px] px-[7px] py-[1px] bg-[#f3f4f6] text-[#374151] rounded-full">
                    {myComments.length}
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => switchTab("password")}
                  className={`w-full bg-transparent border-0 p-0 text-[14px] cursor-pointer text-left ${
                    activeTab === "password" ? "text-[#32c997] font-semibold" : "text-[#212B25] hover:text-[#32c997]"
                  }`}
                >
                  Đổi mật khẩu & Bảo mật
                </button>
              </li>
              {isStaff && (
                <li>
                  <a
                    href={cmsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-[14px] font-normal text-[#212B25] hover:text-[#32c997]"
                  >
                    Quản trị CMS
                  </a>
                </li>
              )}
              <li className="pt-[10px] border-t border-[#eaebf3]">
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="bg-transparent border-0 p-0 block text-[14px] font-normal text-[#dc2626] hover:underline cursor-pointer text-left"
                >
                  Đăng xuất
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Cột phải: Nội dung chi tiết theo tab */}
        <div className="lg:col-span-9">
          {activeTab === "info" && (
            <div className="border border-[#eaebf3] bg-white p-[24px]">
              <div className="pb-[16px] mb-[20px] border-b border-[#eaebf3]">
                <h1 className="text-[19px] font-normal uppercase text-[#212B25] leading-[22px] m-0">
                  HỒ SƠ CỦA TÔI
                </h1>
                <p className="text-[13.5px] text-[#6b7280] mt-[6px] mb-0">
                  Quản lý thông tin hồ sơ để bảo mật tài khoản và hiển thị khi bình luận trên NewsUp.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px] mb-[24px] p-[14px] bg-[#f9fafb] border border-[#eaebf3] text-[13px]">
                <div>
                  <div className="text-[#6b7280] mb-[2px]">Ngày tham gia</div>
                  <div className="font-semibold text-[#212B25]">
                    {user.created_at ? formatNewsDate(user.created_at) : ""}
                  </div>
                </div>
                <div>
                  <div className="text-[#6b7280] mb-[2px]">Đăng nhập gần nhất</div>
                  <div className="font-semibold text-[#212B25]">{formatDateTimeFull(user.last_login_at)}</div>
                </div>
              </div>

              {feedback && (
                <div
                  className={`text-[13.5px] mb-[16px] px-[12px] py-[10px] border ${
                    feedback.ok
                      ? "bg-[#ecfdf5] border-[#a7f3d0] text-[#059669]"
                      : "bg-[#fef2f2] border-[#fecaca] text-[#dc2626]"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="max-w-[600px]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[15px] mb-[15px]">
                  <fieldset className="border-0 p-0 m-0">
                    <label className="block text-[13.5px] font-normal text-[#4b5563] mb-[6px]">
                      Phương thức đăng nhập
                    </label>
                    <div className="h-[40px] px-[14px] border border-[#eaebf3] bg-[#f9fafb] flex items-center text-[13.5px] text-[#374151]">
                      {socialLabel ? socialLabel : "Email & Mật khẩu"}
                    </div>
                  </fieldset>

                  <fieldset className="border-0 p-0 m-0">
                    <label htmlFor="acc-email" className="block text-[13.5px] font-normal text-[#4b5563] mb-[6px]">
                      Email tài khoản
                    </label>
                    <input
                      id="acc-email"
                      type="email"
                      readOnly={!canEditMissingEmail}
                      value={canEditMissingEmail ? emailInput : (visibleEmail ?? "")}
                      onChange={canEditMissingEmail ? (e) => setEmailInput(e.target.value) : undefined}
                      className={`newsup-input h-[40px] px-[14px] ${
                        canEditMissingEmail ? "" : "bg-[#f9fafb] text-[#6b7280] cursor-not-allowed"
                      }`}
                    />
                  </fieldset>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[15px] mb-[15px]">
                  <fieldset className="border-0 p-0 m-0">
                    <label htmlFor="acc-fullname" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                      Họ và tên <span>*</span>
                    </label>
                    <input
                      id="acc-fullname"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="newsup-input h-[40px] px-[14px]"
                    />
                  </fieldset>

                  <fieldset className="border-0 p-0 m-0">
                    <label htmlFor="acc-phone" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                      Số điện thoại
                    </label>
                    <input
                      id="acc-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="0[0-9]{9}"
                      placeholder="VD: 0987654321"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="newsup-input h-[40px] px-[14px]"
                    />
                  </fieldset>
                </div>

                {isMember && (
                  <fieldset className="border-0 p-0 m-0 mb-[15px]">
                    <span className="block text-[14px] font-normal text-[#0c0c0c] mb-[8px]">Giới tính</span>
                    <div className="flex flex-wrap items-center gap-[20px] text-[14px] text-[#0c0c0c]">
                      {[
                        { value: "male" as const, label: "Nam" },
                        { value: "female" as const, label: "Nữ" },
                        { value: "other" as const, label: "Khác" },
                      ].map((opt) => (
                        <label key={opt.value} className="inline-flex items-center gap-[6px] cursor-pointer">
                          <input
                            type="radio"
                            name="acc-gender"
                            value={opt.value}
                            checked={gender === opt.value}
                            onChange={() => setGender(opt.value)}
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}

                <fieldset className="border-0 p-0 m-0 mb-[18px]">
                  <div className="flex items-center justify-between mb-[6px]">
                    <label htmlFor="acc-bio" className="block text-[14px] font-normal text-[#0c0c0c]">
                      Giới thiệu ngắn
                    </label>
                    <span className="text-[12px] text-[#898989]">{bio.length}/500</span>
                  </div>
                  <textarea
                    id="acc-bio"
                    rows={3}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full border border-[#eaebf3] p-[12px] text-[14px] text-[#0c0c0c] focus:outline-none focus:border-[#32c997]"
                  />
                </fieldset>

                <div className="flex flex-wrap items-center gap-[14px]">
                  <button
                    type="submit"
                    disabled={saving || !isProfileDirty}
                    className="btn-newsup-primary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? "Đang lưu..." : "Lưu thay đổi"}
                  </button>
                  {isProfileDirty && (
                    <button
                      type="button"
                      onClick={resetProfileDraft}
                      className="bg-transparent border-0 p-0 underline text-[14px] text-[#0c0c0c] hover:text-[#32c997] cursor-pointer"
                    >
                      Hoàn tác
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {activeTab === "comments" && (
            <div className="border border-[#eaebf3] bg-white p-[24px]">
              <div className="pb-[16px] mb-[20px] border-b border-[#eaebf3]">
                <h1 className="text-[19px] font-normal uppercase text-[#212B25] leading-[22px] m-0">
                  BÌNH LUẬN CỦA TÔI
                </h1>
                <div className="flex flex-wrap gap-[8px] mt-[14px]">
                  {(
                    [
                      { id: "all", label: `Tất cả (${commentCounts.all})` },
                      { id: "approved", label: `Đã duyệt (${commentCounts.approved})` },
                      { id: "pending", label: `Chờ duyệt (${commentCounts.pending})` },
                      { id: "rejected", label: `Từ chối / Ẩn (${commentCounts.rejected})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCommentFilter(item.id)}
                      className={`px-[12px] py-[6px] text-[13px] border cursor-pointer transition-colors ${
                        commentFilter === item.id
                          ? "bg-[#32c997] border-[#32c997] text-white font-semibold"
                          : "bg-white border-[#eaebf3] text-[#374151] hover:border-[#32c997]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {!commentsLoaded ? (
                <p className="text-[14px] text-[#898989] m-0">Đang tải bình luận...</p>
              ) : filteredComments.length === 0 ? (
                <p className="text-[14px] text-[#6b7280] m-0">
                  {commentFilter === "all"
                    ? "Bạn chưa gửi bình luận nào."
                    : "Không có bình luận nào thuộc trạng thái này."}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[14px]">
                    <thead>
                      <tr className="border-b border-[#dee2e6] text-left">
                        <th className="py-[10px] pr-[12px] font-semibold text-[#0c0c0c]">Bài viết</th>
                        <th className="py-[10px] px-[12px] font-semibold text-[#0c0c0c]">Nội dung</th>
                        <th className="py-[10px] px-[12px] font-semibold text-[#0c0c0c] whitespace-nowrap">Ngày gửi</th>
                        <th className="py-[10px] pl-[12px] font-semibold text-[#0c0c0c] whitespace-nowrap">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredComments.map((c) => {
                        const st = COMMENT_STATUS_LABEL[c.status];
                        return (
                          <tr key={c.id} className="border-b border-[#eaebf3]">
                            <td className="py-[14px] pr-[12px] align-top">
                              {c.article ? (
                                <Link href={`/${c.article.slug}`} className="text-[#2F80ED] hover:text-[#32c997]">
                                  {c.article.title}
                                </Link>
                              ) : (
                                "Bài viết"
                              )}
                            </td>
                            <td className="py-[14px] px-[12px] align-top text-[#1b1b1b] whitespace-pre-line">
                              {c.content}
                            </td>
                            <td className="py-[14px] px-[12px] align-top text-[#898989] whitespace-nowrap">
                              {formatNewsDate(c.created_at)}
                            </td>
                            <td className="py-[14px] pl-[12px] align-top whitespace-nowrap">
                              <span className={`inline-block px-[8px] py-[2px] text-[12px] font-semibold border rounded-[3px] ${st.cls}`}>
                                {st.text}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === "password" && (
            <div className="border border-[#eaebf3] bg-white p-[24px]">
              <div className="pb-[16px] mb-[20px] border-b border-[#eaebf3]">
                <h1 className="text-[19px] font-normal uppercase text-[#212B25] leading-[22px] m-0">
                  ĐỔI MẬT KHẨU & BẢO MẬT
                </h1>
                <p className="text-[13.5px] text-[#6b7280] mt-[6px] mb-0">
                  Mật khẩu mới cần tối thiểu 6 ký tự và khác mật khẩu hiện tại. Sau khi đổi, các phiên đăng nhập khác sẽ tự động đăng xuất.
                </p>
              </div>

              <div className="mb-[20px] p-[14px] bg-[#f9fafb] border border-[#eaebf3] text-[13.5px] text-[#374151] space-y-[6px]">
                <div>
                  <strong>Phương thức đăng nhập:</strong>{" "}
                  {socialLabel
                    ? `${socialLabel}${visibleEmail ? ` (${visibleEmail})` : ""}`
                    : visibleEmail
                      ? `Email & Mật khẩu (${visibleEmail})`
                      : "Email & Mật khẩu"}
                </div>
                <div>
                  <strong>Phiên hiện tại:</strong> Cookie HttpOnly bảo mật (tự động hết hạn sau 24 giờ không gia hạn).
                </div>
                <div>
                  <strong>Lần đăng nhập gần nhất:</strong> {formatDateTimeFull(user.last_login_at)}
                </div>
              </div>

              {socialLabel && (
                <div className="mb-[20px] p-[14px] bg-[#fffbeb] border border-[#fde68a] text-[13.5px] text-[#92400e] leading-[21px]">
                  Bạn đang sử dụng tài khoản liên kết <strong>{socialLabel}</strong>.{" "}
                  {visibleEmail ? (
                    <>
                      Nếu chưa từng đặt mật khẩu đăng nhập riêng bằng email, hãy sử dụng{" "}
                      <Link href="/account/forgot-password" className="underline font-semibold text-[#92400e]">
                        trang Quên mật khẩu
                      </Link>{" "}
                      để nhận mã xác thực qua email và thiết lập mật khẩu mới.
                    </>
                  ) : (
                    <>Tài khoản Facebook này chưa cung cấp email công khai nên bạn tiếp tục đăng nhập trực tiếp qua nút Facebook.</>
                  )}
                </div>
              )}

              <form onSubmit={handleChangePassword} className="max-w-[570px]">
                {pwFeedback && (
                  <div
                    className={`text-[13.5px] mb-[16px] px-[12px] py-[10px] border ${
                      pwFeedback.ok
                        ? "bg-[#ecfdf5] border-[#a7f3d0] text-[#059669]"
                        : "bg-[#fef2f2] border-[#fecaca] text-[#dc2626]"
                    }`}
                  >
                    {pwFeedback.text}
                  </div>
                )}

                <fieldset className="border-0 p-0 m-0 mb-[15px]">
                  <label htmlFor="acc-cur-pw" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                    Mật khẩu hiện tại <span>*</span>
                  </label>
                  <input
                    id="acc-cur-pw"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Nhập mật khẩu hiện tại"
                    className="newsup-input"
                  />
                </fieldset>

                <fieldset className="border-0 p-0 m-0 mb-[15px]">
                  <label htmlFor="acc-new-pw" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                    Mật khẩu mới <span>*</span>
                  </label>
                  <input
                    id="acc-new-pw"
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="newsup-input"
                  />
                </fieldset>

                <fieldset className="border-0 p-0 m-0 mb-[15px]">
                  <label htmlFor="acc-confirm-pw" className="block text-[14px] font-normal text-[#0c0c0c] mb-[6px]">
                    Xác nhận mật khẩu mới <span>*</span>
                  </label>
                  <input
                    id="acc-confirm-pw"
                    type="password"
                    required
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="newsup-input"
                  />
                </fieldset>

                <div className="mt-[25px] flex flex-wrap items-center gap-4">
                  <button type="submit" disabled={saving} className="btn-newsup-primary">
                    {saving ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                  </button>
                  {visibleEmail && (
                    <Link
                      href="/account/forgot-password"
                      className="underline text-[13.5px] text-[#0c0c0c] hover:text-[#32c997]"
                    >
                      Quên mật khẩu hiện tại?
                    </Link>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function AccountProfilePanel() {
  const router = useRouter();
  const { user, loading, setSession, logout } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/account/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="py-[30px] text-[#898989] text-[14px]">
        {loading ? "Đang tải thông tin tài khoản..." : "Đang chuyển về trang đăng nhập..."}
      </div>
    );
  }

  return (
    <ProfileEditorForm
      key={user.id}
      user={user}
      setSession={setSession}
      logout={logout}
    />
  );
}
