import React from "react";
import Link from "next/link";
import { fetchServerJson } from "@/lib/api";
import type { Category } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";

export const revalidate = 300;

export default async function AboutAndPolicyPage() {
  const [menuRes, settingsRes] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories", {
      revalidate: 300,
      tags: ["portal", "categories"],
    }),
    fetchServerJson<{ settings?: Record<string, string | null> }>("/settings", {
      revalidate: 300,
      tags: ["portal", "settings"],
    }),
  ]);

  const menuCategories = menuRes?.categories ?? [];
  const settings = settingsRes?.settings ?? {};
  const contactPhone = (settings.contact_phone || "").trim() || "1900 6750";
  const contactEmail = (settings.contact_email || "").trim() || "nvakhoahcb06@gmail.com";

  const sections = [
    {
      id: "gioi-thieu",
      title: "Giới thiệu NewsUp",
      body: "NewsUp là cổng thông tin tin tức tổng hợp cập nhật liên tục các tin nóng trong nước và quốc tế ở nhiều lĩnh vực: Tin tức, Thể thao, Sức mạnh số, Du lịch và Chuyện lạ. Nền tảng được tối ưu tốc độ tải trang, hiển thị trực quan trên cả máy tính và thiết bị di động.",
    },
    {
      id: "bien-tap",
      title: "Quy trình biên tập & kiểm duyệt",
      body: "Nội dung xuất bản trên NewsUp được phân quyền chặt chẽ theo quy trình Tác giả — Biên tập viên — Quản trị viên. Các bài viết tổng hợp từ nguồn báo uy tín đều kèm trích dẫn đường dẫn gốc rõ ràng.",
    },
    {
      id: "quang-cao",
      title: "Hợp tác & Quảng cáo",
      body: "NewsUp cung cấp các vị trí hiển thị banner trang chủ, chuyên mục, sidebar và cuối bài viết với hệ thống quản lý chiến dịch tập trung. Quý đối tác vui lòng liên hệ tòa soạn qua email hoặc hotline bên dưới.",
    },
    {
      id: "huong-dan",
      title: "Hướng dẫn sử dụng",
      body: "Độc giả có thể tìm kiếm nhanh bài viết trực tiếp từ thanh tìm kiếm ở đầu trang (hỗ trợ tiếng Việt có dấu và không dấu), đăng ký tài khoản hoặc đăng nhập qua Google/Facebook để bình luận và theo dõi tương tác.",
    },
    {
      id: "dieu-khoan",
      title: "Điều khoản sử dụng",
      body: "Người đọc cam kết sử dụng thông tin đúng mục đích, tôn trọng bản quyền nội dung và giữ thái độ văn minh khi tham gia bình luận hoặc trò chuyện với bộ phận hỗ trợ.",
    },
    {
      id: "bao-mat",
      title: "Chính sách bảo mật",
      body: "Thông tin đăng nhập được bảo vệ bằng phiên xác thực cookie HttpOnly hết hạn tự động sau 24 giờ và bảo vệ bằng Google reCAPTCHA. NewsUp không chia sẻ thông tin cá nhân của độc giả cho bên thứ ba trái phép.",
    },
    {
      id: "cookie",
      title: "Chính sách Cookie",
      body: "NewsUp chỉ lưu cookie thiết yếu cho xác thực đăng nhập và lựa chọn quyền riêng tư. Các cookie chức năng (phiên chat hỗ trợ) và thống kê lượt đọc chỉ được kích hoạt khi bạn nhấn đồng ý hoặc bật trong phần Cài đặt Cookie ở cuối trang.",
    },
    {
      id: "lien-he",
      title: "Liên hệ tòa soạn",
      body: `Hotline hỗ trợ độc giả: ${contactPhone} · Email tòa soạn: ${contactEmail}. Bạn cũng có thể nhắn trực tiếp qua hộp Hỗ trợ trực tuyến ở góc dưới bên phải màn hình.`,
    },
  ];

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={[{ label: "Trang chủ", href: "/" }, { label: "Giới thiệu & Quy định" }]} />

      <main className="newsup-container pb-[32px]">
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[24px] sm:p-[36px] shadow-xs">
          <h1 className="m-0 text-[26px] sm:text-[32px] font-extrabold text-[#0f172a] tracking-[-0.02em]">
            Thông tin Tòa soạn &amp; Chính sách NewsUp
          </h1>
          <p className="mt-2 mb-6 text-[14.5px] text-[#64748b]">
            Thông tin vận hành, quy chuẩn biên tập, điều khoản sử dụng và liên hệ chính thức của cổng tin tức NewsUp.
          </p>

          <div className="flex flex-wrap gap-2 pb-6 mb-6 border-b border-[#e2e8f0]">
            {sections.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="px-3 py-1.5 rounded-full bg-[#f8fafc] border border-[#e2e8f0] hover:border-[#32c997] hover:text-[#169c70] text-[13px] font-medium text-[#334155] transition-colors"
              >
                {sec.title}
              </a>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {sections.map((sec) => (
              <section
                key={sec.id}
                id={sec.id}
                className="scroll-mt-[96px] p-5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]"
              >
                <h2 className="m-0 text-[17px] font-bold text-[#0f172a]">{sec.title}</h2>
                <p className="mt-2 mb-0 text-[14px] leading-[1.65] text-[#475569]">{sec.body}</p>
              </section>
            ))}
          </div>

          <div className="mt-8 pt-5 border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3 text-[13.5px]">
            <Link href="/" className="text-[#169c70] font-semibold hover:underline">
              ← Quay lại Trang chủ
            </Link>
            <Link href="/tin-moi" className="text-[#0f172a] font-semibold hover:text-[#169c70]">
              Xem Tin mới nhất →
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
