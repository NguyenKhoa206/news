<?php

namespace App\Support;

use App\Models\Article;
use App\Models\NewsletterSubscriber;
use Illuminate\Support\Facades\Mail;

class NewsletterMailer
{
    public static function sendSubscriptionConfirmation(string $email, bool $reactivated = false): void
    {
        $portalUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
        $subject = $reactivated
            ? '[NewsUp] Kích hoạt lại đăng ký nhận tin mới nhất'
            : '[NewsUp] Đăng ký nhận tin mới nhất thành công';

        $heading = $reactivated
            ? 'Chào mừng bạn quay lại với bản tin NewsUp!'
            : 'Đăng ký nhận tin mới nhất thành công!';

        $html = '
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e8ecf0; background: #ffffff; color: #0c0c0c;">
  <div style="background: #223040; padding: 18px 24px;">
    <span style="font-size: 20px; font-weight: 700; color: #ffffff;">News<span style="color: #32c997;">Up.</span></span>
  </div>
  <div style="padding: 24px; line-height: 1.6; font-size: 14px;">
    <h2 style="margin: 0 0 12px; font-size: 18px; color: #2f3e42;">'.e($heading).'</h2>
    <p style="margin: 0 0 12px;">Cảm ơn <strong>'.e($email).'</strong> đã đăng ký nhận tin mới nhất từ cổng tin tức <strong>NewsUp</strong>.</p>
    <p style="margin: 0 0 18px;">Mỗi khi có bài viết mới được xuất bản, hệ thống sẽ gửi thông báo trực tiếp tới hộp thư của bạn.</p>
    <a href="'.e($portalUrl).'" style="display: inline-block; background: #32c997; color: #ffffff; text-decoration: none; font-weight: 700; padding: 10px 18px;">Đọc tin mới trên NewsUp</a>
  </div>
</div>';

        try {
            Mail::html($html, static function ($message) use ($email, $subject) {
                $message->to($email)->subject($subject);
            });
        } catch (\Throwable $e) {
            logger()->warning('Không thể gửi email xác nhận đăng ký bản tin.', [
                'email' => $email,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public static function notifyPublishedArticle(Article $article): void
    {
        $emails = NewsletterSubscriber::query()
            ->where('status', NewsletterSubscriber::STATUS_ACTIVE)
            ->pluck('email')
            ->all();

        if ($emails === []) {
            return;
        }

        $article->loadMissing('category:id,name,slug');
        $portalUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:3000'), '/');
        $articleUrl = $portalUrl.'/'.ltrim((string) $article->slug, '/');
        $categoryName = $article->category?->name ?? 'Tin tức';
        $summary = trim((string) ($article->summary ?? ''));
        $subject = '[NewsUp - Tin mới nhất] '.$article->title;

        $summaryHtml = $summary !== ''
            ? '<p style="margin: 0 0 18px; color: #1b1b1b;">'.e($summary).'</p>'
            : '';

        $html = '
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e8ecf0; background: #ffffff; color: #0c0c0c;">
  <div style="background: #223040; padding: 18px 24px;">
    <span style="font-size: 20px; font-weight: 700; color: #ffffff;">News<span style="color: #32c997;">Up.</span></span>
  </div>
  <div style="padding: 24px; line-height: 1.6; font-size: 14px;">
    <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #32c997; margin-bottom: 6px;">'.e($categoryName).'</div>
    <h2 style="margin: 0 0 12px; font-size: 20px; color: #2f3e42;">'.e($article->title).'</h2>
    '.$summaryHtml.'
    <a href="'.e($articleUrl).'" style="display: inline-block; background: #32c997; color: #ffffff; text-decoration: none; font-weight: 700; padding: 10px 18px;">ĐỌC BÀI VIẾT</a>
  </div>
</div>';

        $fromAddress = (string) config('mail.from.address', 'no-reply@newsup.local');
        $fromName = (string) config('mail.from.name', 'NewsUp');
        $shouldThrottle = ! app()->runningUnitTests() && config('mail.default') === 'smtp';
        $isSandboxMailtrap = str_contains((string) config('mail.mailers.smtp.host', ''), 'sandbox.smtp.mailtrap.io');

        foreach (array_chunk($emails, 10) as $idx => $chunk) {
            if ($shouldThrottle && $idx > 0) {
                sleep(6);
            }

            $sendBatch = static function () use ($html, $chunk, $subject, $fromAddress, $fromName, $isSandboxMailtrap) {
                Mail::html($html, static function ($message) use ($chunk, $subject, $fromAddress, $fromName, $isSandboxMailtrap) {
                    if (count($chunk) === 1 || $isSandboxMailtrap) {
                        $message->to($chunk)->subject($subject);
                    } else {
                        $message->to($fromAddress, $fromName)
                            ->bcc($chunk)
                            ->subject($subject);
                    }
                });
            };

            try {
                $sendBatch();
            } catch (\Throwable $e) {
                if ($shouldThrottle && str_contains($e->getMessage(), '550')) {
                    sleep(6);
                    try {
                        $sendBatch();
                        continue;
                    } catch (\Throwable $retryError) {
                        $e = $retryError;
                    }
                }
                logger()->warning('Không thể gửi email bản tin bài mới.', [
                    'emails' => $chunk,
                    'article_id' => $article->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }
}
