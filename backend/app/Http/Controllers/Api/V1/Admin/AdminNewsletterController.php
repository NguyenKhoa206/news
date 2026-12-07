<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminNewsletterController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);

        $query = NewsletterSubscriber::query();
        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where('email', 'LIKE', "%{$escaped}%");
        }

        $subscribers = $query->orderByDesc('subscribed_at')->paginate($perPage);

        return response()->json(['subscribers' => $subscribers]);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $subscriber = NewsletterSubscriber::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'status' => ['required', 'in:active,unsubscribed'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $oldStatus = $subscriber->status;
        $status = $validator->validated()['status'];
        $subscriber->update([
            'status' => $status,
            'unsubscribed_at' => $status === NewsletterSubscriber::STATUS_UNSUBSCRIBED ? now() : null,
            'subscribed_at' => $status === NewsletterSubscriber::STATUS_ACTIVE ? now() : $subscriber->subscribed_at,
        ]);

        AdminLog::record($request->user(), 'newsletter', 'update', NewsletterSubscriber::class, $subscriber->id, ['status' => $oldStatus], [
            'email' => $subscriber->email,
            'status' => $status,
        ], $request);

        return response()->json([
            'message' => 'Cập nhật trạng thái đăng ký nhận tin thành công.',
            'subscriber' => $subscriber->fresh(),
        ]);
    }

    public function exportCsv(): StreamedResponse
    {
        $rows = NewsletterSubscriber::query()
            ->where('status', NewsletterSubscriber::STATUS_ACTIVE)
            ->orderByDesc('subscribed_at')
            ->get(['id', 'email', 'status', 'subscribed_at']);

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['ID', 'Email', 'Trạng thái', 'Thời điểm đăng ký']);
            foreach ($rows as $row) {
                fputcsv($out, [
                    $row->id,
                    $row->email,
                    $row->status,
                    $row->subscribed_at?->format('Y-m-d H:i:s'),
                ]);
            }
            fclose($out);
        }, 'newsup-newsletter-subscribers.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
