"use client";

import React, { createContext, useCallback, useContext, useState, useSyncExternalStore } from "react";
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_EVENT,
  parseCookieConsent,
  readCookie,
  writeCookieConsent,
  type CookieConsentPreferences,
} from "@/lib/cookies";

interface CookieConsentContextValue {
  consent: CookieConsentPreferences | null;
  isResolved: boolean;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (prefs: { functional: boolean; analytics: boolean }) => void;
  openSettingsModal: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

function subscribeConsent(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(COOKIE_CONSENT_EVENT, callback);
  window.addEventListener("focus", callback);
  return () => {
    window.removeEventListener(COOKIE_CONSENT_EVENT, callback);
    window.removeEventListener("focus", callback);
  };
}

function getConsentRawSnapshot(): string {
  return readCookie(COOKIE_CONSENT_COOKIE) || "unset";
}

function getConsentServerSnapshot(): string {
  return "ssr";
}

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const rawSnapshot = useSyncExternalStore(
    subscribeConsent,
    getConsentRawSnapshot,
    getConsentServerSnapshot
  );
  const isHydrated = rawSnapshot !== "ssr";
  const consent = isHydrated ? parseCookieConsent(rawSnapshot) : null;
  const [modalOpen, setModalOpen] = useState(false);
  const [draftFunctional, setDraftFunctional] = useState(true);
  const [draftAnalytics, setDraftAnalytics] = useState(true);

  const acceptAll = useCallback(() => {
    writeCookieConsent({ functional: true, analytics: true });
    setModalOpen(false);
  }, []);

  const rejectOptional = useCallback(() => {
    writeCookieConsent({ functional: false, analytics: false });
    setModalOpen(false);
  }, []);

  const savePreferences = useCallback((prefs: { functional: boolean; analytics: boolean }) => {
    writeCookieConsent(prefs);
    setModalOpen(false);
  }, []);

  const openSettingsModal = useCallback(() => {
    setDraftFunctional(consent ? consent.functional : true);
    setDraftAnalytics(consent ? consent.analytics : true);
    setModalOpen(true);
  }, [consent]);

  const showBanner = isHydrated && consent === null && !modalOpen;

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        isResolved: isHydrated,
        acceptAll,
        rejectOptional,
        savePreferences,
        openSettingsModal,
      }}
    >
      {children}

      {/* Commercial-style Cookie Consent Banner */}
      {showBanner && (
        <aside
          role="dialog"
          aria-label="Tùy chọn lưu Cookie"
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-[430px] z-[85] bg-white border border-[#cbd5e1] rounded-2xl shadow-[0_14px_38px_rgba(15,23,42,0.16)] p-4 sm:p-5 text-[#0f172a]"
        >
          <div className="flex items-start gap-3">
            <span
              className="w-8 h-8 rounded-xl bg-[#ecfdf6] border border-[#bbf7d0] text-[#169c70] inline-flex items-center justify-center shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-none stroke-current stroke-2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="m-0 text-[14.5px] font-bold text-[#0f172a]">
                Quyền riêng tư &amp; Cookie trên NewsUp
              </h2>
              <p className="mt-1.5 mb-0 text-[12.5px] leading-[1.55] text-[#475569]">
                Chúng tôi chỉ sử dụng cookie thiết yếu để đăng nhập an toàn. Các cookie chức năng
                (lưu hội thoại hỗ trợ) và thống kê lượt đọc chỉ được lưu khi bạn đồng ý.
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={acceptAll}
              className="h-[34px] px-3.5 rounded-lg bg-[#169c70] hover:bg-[#12805c] text-white text-[12.5px] font-semibold border-0 cursor-pointer transition-colors"
            >
              Chấp nhận tất cả
            </button>
            <button
              type="button"
              onClick={rejectOptional}
              className="h-[34px] px-3 rounded-lg bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#1e293b] text-[12.5px] font-medium border border-[#cbd5e1] cursor-pointer transition-colors"
            >
              Chỉ cookie thiết yếu
            </button>
            <button
              type="button"
              onClick={openSettingsModal}
              className="h-[34px] px-2.5 rounded-lg bg-transparent hover:bg-[#f8fafc] text-[#475569] hover:text-[#0f172a] text-[12.5px] font-medium border-0 underline underline-offset-2 cursor-pointer"
            >
              Tùy chỉnh
            </button>
          </div>
        </aside>
      )}

      {/* Cookie Preferences Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cài đặt Cookie"
            className="w-full max-w-[500px] bg-white rounded-2xl border border-[#e2e8f0] shadow-[0_20px_50px_rgba(15,23,42,0.22)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#e2e8f0] flex items-center justify-between gap-3">
              <div>
                <h3 className="m-0 text-[16px] font-bold text-[#0f172a]">
                  Tùy chỉnh quyền lưu Cookie
                </h3>
                <p className="mt-0.5 mb-0 text-[12.5px] text-[#64748b]">
                  Quản lý loại cookie được phép lưu trên trình duyệt của bạn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng cài đặt Cookie"
                className="w-8 h-8 rounded-lg hover:bg-[#f1f5f9] text-[#64748b] hover:text-[#0f172a] bg-transparent border-0 cursor-pointer text-[18px] leading-none"
              >
                ×
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[65vh] overflow-y-auto">
              {/* Strictly Necessary */}
              <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] flex items-start justify-between gap-3">
                <div>
                  <div className="text-[13.5px] font-bold text-[#0f172a]">
                    Cookie thiết yếu (Bắt buộc)
                  </div>
                  <p className="mt-1 mb-0 text-[12px] leading-[1.5] text-[#475569]">
                    Dùng cho xác thực đăng nhập bảo mật (<code>newsup_user_token</code>,{" "}
                    <code>newsup_user_logged_in</code>) và ghi nhớ lựa chọn cookie của bạn (
                    <code>newsup_cookie_consent</code>).
                  </p>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#ecfdf6] text-[#169c70] text-[11px] font-bold">
                  Luôn bật
                </span>
              </div>

              {/* Functional */}
              <label className="p-3.5 rounded-xl bg-white border border-[#e2e8f0] flex items-start justify-between gap-3 cursor-pointer hover:border-[#94a3b8] transition-colors">
                <div>
                  <div className="text-[13.5px] font-bold text-[#0f172a]">
                    Cookie chức năng &amp; hỗ trợ
                  </div>
                  <p className="mt-1 mb-0 text-[12px] leading-[1.5] text-[#475569]">
                    Ghi nhớ mã phiên chat hỗ trợ trực tuyến (<code>newsup_support_visitor_token</code>)
                    trong 24 giờ khi bạn chưa đăng nhập tài khoản.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftFunctional}
                  onChange={(e) => setDraftFunctional(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#169c70] shrink-0 cursor-pointer"
                />
              </label>

              {/* Analytics */}
              <label className="p-3.5 rounded-xl bg-white border border-[#e2e8f0] flex items-start justify-between gap-3 cursor-pointer hover:border-[#94a3b8] transition-colors">
                <div>
                  <div className="text-[13.5px] font-bold text-[#0f172a]">
                    Cookie thống kê lượt đọc
                  </div>
                  <p className="mt-1 mb-0 text-[12px] leading-[1.5] text-[#475569]">
                    Lưu tạm danh sách bài vừa xem (<code>newsup_viewed_articles</code>) trong 30
                    phút để tránh đếm trùng lượt xem khi bạn tải lại trang.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftAnalytics}
                  onChange={(e) => setDraftAnalytics(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#169c70] shrink-0 cursor-pointer"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 bg-[#f8fafc] border-t border-[#e2e8f0] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={rejectOptional}
                className="h-[36px] px-3.5 rounded-lg bg-white hover:bg-[#f1f5f9] text-[#334155] text-[13px] font-medium border border-[#cbd5e1] cursor-pointer"
              >
                Từ chối không thiết yếu
              </button>
              <button
                type="button"
                onClick={() =>
                  savePreferences({
                    functional: draftFunctional,
                    analytics: draftAnalytics,
                  })
                }
                className="h-[36px] px-4 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white text-[13px] font-semibold border-0 cursor-pointer"
              >
                Lưu tùy chọn
              </button>
              <button
                type="button"
                onClick={acceptAll}
                className="h-[36px] px-4 rounded-lg bg-[#169c70] hover:bg-[#12805c] text-white text-[13px] font-semibold border-0 cursor-pointer"
              >
                Chấp nhận tất cả
              </button>
            </div>
          </div>
        </div>
      )}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error("useCookieConsent must be used inside CookieConsentProvider");
  }
  return ctx;
}
