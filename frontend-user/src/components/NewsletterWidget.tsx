"use client";

import React, { useState } from "react";
import { clientApi } from "@/lib/api";

export function NewsletterWidget() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const res = await clientApi<{ message: string }>("/newsletter/subscribe", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setStatusMsg({ type: "ok", text: res.message });
      setEmail("");
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Đăng ký thất bại.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mb-[24px] bg-white rounded-2xl border border-[#e2e8f0] p-[20px]">
      <h2 className="title-module-main">Đăng ký nhận tin</h2>
      <p className="text-[13px] text-[#64748b] mb-3 leading-[20px]">
        Nhận bản tin tổng hợp nổi bật mỗi ngày từ NewsUp.
      </p>
      <form className="upfor-form" onSubmit={handleSubmit}>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Nhập email của bạn..."
        />
        <button type="submit" disabled={submitting}>
          {submitting ? "..." : "ĐĂNG KÝ"}
        </button>
      </form>
      {statusMsg && (
        <p
          className={`mt-2 text-[13px] ${
            statusMsg.type === "ok" ? "text-[#32c997]" : "text-red-600"
          }`}
        >
          {statusMsg.text}
        </p>
      )}
    </div>
  );
}
