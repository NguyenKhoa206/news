import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { RecaptchaBox } from "../components/RecaptchaBox";
import { adminApi } from "../lib/api";
import { useAuth } from "../lib/auth";

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recaptchaSiteKey, setRecaptchaSiteKey] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void adminApi<{ settings?: Record<string, string | null> }>("/settings", { token: null })
      .then((res) => {
        if (!active) return;
        const s = res.settings ?? {};
        if (s.recaptcha_enabled === "1" && s.recaptcha_site_key) {
          setRecaptchaSiteKey(s.recaptcha_site_key);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const portalUrl = `${window.location.protocol}//${window.location.hostname}:3000`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (recaptchaSiteKey && !recaptchaToken) {
      setError("Vui lòng xác nhận tôi không phải người máy.");
      return;
    }
    setSubmitting(true);
    try {
      await login(email, password, recaptchaToken);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
      if (recaptchaSiteKey) {
        setRecaptchaToken("");
        setCaptchaReset((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "#f4f6f8",
      }}
    >
      <div className="cms-card" style={{ width: "100%", maxWidth: 420, padding: 28 }}>
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontFamily: "'Roboto Condensed', sans-serif", fontSize: 24, fontWeight: 700, color: "#2f3e42" }}>
            NEWS<span style={{ color: "#127a58" }}>UP</span> CMS
          </div>
          <p style={{ margin: "6px 0 0", color: "#59646d", fontSize: 13.5 }}>
            Đăng nhập hệ thống quản trị.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label htmlFor="cms-email" className="cms-label">
              Email hoặc tên đăng nhập
            </label>
            <input
              id="cms-email"
              type="text"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Nhập email hoặc tên đăng nhập"
              className="cms-input"
            />
          </div>

          <div>
            <label htmlFor="cms-password" className="cms-label">
              Mật khẩu
            </label>
            <input
              id="cms-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="cms-input"
            />
          </div>

          {recaptchaSiteKey && (
            <RecaptchaBox
              siteKey={recaptchaSiteKey}
              onTokenChange={(token) => {
                setRecaptchaToken(token);
                if (token) {
                  setError((prev) =>
                    prev.includes("reCAPTCHA") || prev.includes("người máy") ? "" : prev
                  );
                }
              }}
              resetSignal={captchaReset}
            />
          )}

          {error && <div className="cms-alert-err">{error}</div>}

          <button type="submit" disabled={submitting} className="cms-btn cms-btn-primary" style={{ width: "100%" }}>
            {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid #e2e6ea", fontSize: 12.5, color: "#59646d" }}>
          <a href={portalUrl} style={{ color: "#127a58", fontWeight: 600 }}>
            ← Quay lại trang tin NewsUp
          </a>
        </div>
      </div>
    </div>
  );
}
