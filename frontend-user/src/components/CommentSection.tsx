"use client";

import React, { useState } from "react";
import { clientApi, formatNewsDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useSiteSettings } from "@/lib/settings-context";
import type { CommentNode } from "@/lib/types";
import { RecaptchaBox } from "./RecaptchaBox";

interface CommentSectionProps {
  articleSlug: string;
  initialComments: CommentNode[];
}

function countCommentNodes(nodes: CommentNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countCommentNodes(node.replies), 0);
}

export function CommentSection({ articleSlug, initialComments }: CommentSectionProps) {
  const { user } = useAuth();
  const settings = useSiteSettings();
  const recaptchaSiteKey = settings.recaptcha_enabled === "1" ? (settings.recaptcha_site_key || "") : "";
  const totalCommentCount = countCommentNodes(initialComments);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [content, setContent] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [replyTo, setReplyTo] = useState<CommentNode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        content,
        parent_id: replyTo?.id ?? null,
      };
      if (!user) {
        payload.guest_name = guestName;
        payload.guest_email = guestEmail;
        if (recaptchaSiteKey) {
          payload.recaptcha_token = recaptchaToken;
        }
      }
      const res = await clientApi<{ message: string }>(`/articles/${articleSlug}/comments`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setFeedback({ type: "ok", text: res.message });
      setContent("");
      setReplyTo(null);
      if (!user) {
        setGuestName("");
        setGuestEmail("");
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gửi bình luận thất bại.",
      });
    } finally {
      if (!user && recaptchaSiteKey) {
        setCaptchaReset((n) => n + 1);
      }
      setSubmitting(false);
    }
  };

  const renderComment = (node: CommentNode, depth = 0) => (
    <div
      key={node.id}
      className={`border-b border-[#eaebf3] pb-[15px] mb-[20px] ${depth > 0 ? "ml-[36px] pl-[16px] border-l-2 border-l-[#32c997]" : ""}`}
    >
      <div className="flex items-start gap-[12px]">
        <div className="w-[50px] h-[50px] rounded-full bg-[#32c997] text-[#ffffff] flex items-center justify-center font-bold text-[18px] shrink-0">
          {node.author_name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#0c0c0c] text-[14px] font-bold">{node.author_name}</span>
            {node.author_role !== "guest" && node.author_role !== "reader" && (
              <span className="bg-[#32c997] text-[#ffffff] text-[11px] font-semibold px-[6px] py-[1px] uppercase">
                Ban biên tập
              </span>
            )}
          </div>
          <span className="block text-[#acacac] text-[12px] py-[5px]">
            {formatNewsDate(node.created_at)}
          </span>
          <p className="m-0 text-[#0c0c0c] text-[14px] leading-[22px] whitespace-pre-line">
            {node.content}
          </p>
          <button
            type="button"
            onClick={() => {
              setReplyTo(node);
              document.getElementById("comment-form-heading")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="mt-2 bg-transparent border-0 p-0 text-[12px] font-semibold text-[#32c997] cursor-pointer hover:underline"
          >
            Trả lời
          </button>
        </div>
      </div>

      {node.replies.length > 0 && (
        <div className="mt-4">{node.replies.map((child) => renderComment(child, depth + 1))}</div>
      )}
    </div>
  );

  return (
    <div className="mt-[24px] bg-white rounded-2xl border border-[#e2e8f0] p-[22px] sm:p-[30px]">
      {initialComments.length > 0 && (
        <div id="article-comments" className="mb-[28px]">
          <h3 className="title-module-main">
            <span>Bình luận ({totalCommentCount})</span>
          </h3>
          {initialComments.map((c) => renderComment(c))}
        </div>
      )}

      <div>
        <h3 id="comment-form-heading" className="text-[20px] font-bold text-[#0f172a] m-0 mb-[10px]">
          Viết bình luận của bạn
        </h3>

        {replyTo && (
          <div className="mb-[12px] p-[10px] border border-[#e8ecf0] bg-[#ffffff] flex items-center justify-between text-[13px]">
            <span>
              Đang trả lời bình luận của <strong>{replyTo.author_name}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="bg-transparent border-0 text-[#32c997] font-semibold cursor-pointer"
            >
              Hủy
            </button>
          </div>
        )}

        {user && (
          <p className="text-[13px] text-[#2f3e42] mb-[12px]">
            Đang bình luận với tài khoản <strong className="text-[#32c997]">{user.full_name}</strong> ({user.email})
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-[10px]">
          {!user && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-[30px] gap-y-[15px] mb-[15px]">
              <input
                id="comment-guest-name"
                name="guest_name"
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Họ và tên"
                className="newsup-input"
              />
              <input
                id="comment-guest-email"
                name="guest_email"
                type="email"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="Email"
                className="newsup-input"
              />
            </div>
          )}

          <div className="mb-[15px]">
            <textarea
              id="comment-content"
              name="content"
              rows={6}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Viết bình luận"
              className="newsup-input min-h-[148px]"
            />
          </div>

          {!user && recaptchaSiteKey && (
            <RecaptchaBox
              siteKey={recaptchaSiteKey}
              onTokenChange={setRecaptchaToken}
              resetSignal={captchaReset}
            />
          )}

          <button type="submit" disabled={submitting} className="btn-newsup-primary">
            {submitting ? "Đang gửi..." : "Gửi bình luận"}
          </button>

          {feedback && (
            <p
              className={`mt-3 text-[13px] ${
                feedback.type === "ok" ? "text-[#32c997]" : "text-red-600"
              }`}
            >
              {feedback.text}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
