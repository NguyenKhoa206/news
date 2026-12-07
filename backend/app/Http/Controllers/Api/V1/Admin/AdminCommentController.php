<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\Comment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AdminCommentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 50);

        $query = Comment::query()
            ->with([
                'article:id,title,slug',
                'member:id,full_name,username',
                'admin:id,display_name,username',
                'parent:id,content',
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('article_id')) {
            $query->where('article_id', $request->integer('article_id'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where(function ($q) use ($escaped) {
                $q->where('content', 'LIKE', "%{$escaped}%")
                    ->orWhere('guest_name', 'LIKE', "%{$escaped}%")
                    ->orWhere('guest_email', 'LIKE', "%{$escaped}%");
            });
        }

        $comments = $query->orderByRaw("FIELD(status, 'pending', 'approved', 'hidden', 'rejected')")
            ->orderByDesc('created_at')
            ->paginate($perPage);

        $comments->getCollection()->transform(fn (Comment $comment) => $this->serializeComment($comment));

        return response()->json(['comments' => $comments]);
    }

    public function moderate(int $id, Request $request): JsonResponse
    {
        $comment = Comment::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'status' => ['required', 'in:pending,approved,rejected,hidden'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $oldStatus = $comment->status;
        $newStatus = $validator->validated()['status'];

        if ($oldStatus === Comment::STATUS_APPROVED && $newStatus === Comment::STATUS_REJECTED) {
            return response()->json([
                'message' => 'Bình luận đã được duyệt không thể chuyển sang Từ chối.',
            ], 422);
        }
        if ($newStatus === Comment::STATUS_HIDDEN && $oldStatus !== Comment::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Chỉ có thể ẩn bình luận đã được duyệt.',
            ], 422);
        }

        $newCount = DB::transaction(function () use ($comment, $newStatus) {
            $comment->update(['status' => $newStatus]);

            return Comment::syncArticleCount((int) $comment->article_id);
        });

        AdminLog::record($request->user(), 'comments', 'moderate', Comment::class, $comment->id, ['status' => $oldStatus], [
            'status' => $newStatus,
            'article_id' => $comment->article_id,
            'article_comment_count' => $newCount,
        ], $request);

        $fresh = $comment->fresh(['article:id,title,slug', 'member:id,full_name,username', 'admin:id,display_name,username']);

        return response()->json([
            'message' => 'Cập nhật trạng thái bình luận thành công.',
            'comment' => $this->serializeComment($fresh),
            'article_comment_count' => $newCount,
        ]);
    }

    public function reply(int $id, Request $request): JsonResponse
    {
        $parent = Comment::query()->findOrFail($id);
        if ($parent->status !== Comment::STATUS_APPROVED) {
            return response()->json([
                'message' => 'Chỉ có thể trả lời bình luận đã được duyệt.',
            ], 422);
        }
        /** @var Admin $admin */
        $admin = $request->user();

        $validator = Validator::make([
            'content' => trim((string) $request->input('content', '')),
        ], [
            'content' => ['required', 'string', 'min:1', 'max:3000'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $cleanContent = trim(strip_tags($validator->validated()['content']));
        if ($cleanContent === '') {
            return response()->json(['message' => 'Nội dung trả lời không hợp lệ.'], 422);
        }

        [$reply, $newCount] = DB::transaction(function () use ($parent, $admin, $cleanContent) {
            $reply = Comment::query()->create([
                'article_id' => $parent->article_id,
                'member_id' => null,
                'admin_id' => $admin->id,
                'parent_id' => $parent->id,
                'guest_name' => null,
                'guest_email' => null,
                'content' => $cleanContent,
                'status' => Comment::STATUS_APPROVED,
            ]);

            $count = Comment::syncArticleCount((int) $parent->article_id);

            return [$reply->load(['article:id,title,slug', 'admin:id,display_name,username']), $count];
        });

        AdminLog::record($admin, 'comments', 'reply', Comment::class, $reply->id, null, [
            'parent_id' => $parent->id,
            'article_id' => $parent->article_id,
            'content' => $cleanContent,
        ], $request);

        return response()->json([
            'message' => 'Đã gửi phản hồi bình luận.',
            'comment' => $this->serializeComment($reply),
            'article_comment_count' => $newCount,
        ], 201);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $comment = Comment::query()->findOrFail($id);
        $articleId = (int) $comment->article_id;
        $oldSnapshot = [
            'article_id' => $articleId,
            'content' => $comment->content,
            'status' => $comment->status,
        ];

        $newCount = DB::transaction(function () use ($comment, $articleId) {
            $comment->delete();

            return Comment::syncArticleCount($articleId);
        });

        AdminLog::record($request->user(), 'comments', 'delete', Comment::class, $id, $oldSnapshot, null, $request);

        return response()->json([
            'message' => 'Đã xóa bình luận.',
            'article_comment_count' => $newCount,
        ]);
    }

    private function serializeComment(Comment $comment): array
    {
        $data = $comment->toArray();
        $data['user'] = $comment->admin
            ? [
                'id' => (int) $comment->admin->id,
                'full_name' => $comment->admin->display_name,
                'username' => $comment->admin->username,
                'account_type' => 'admin',
            ]
            : ($comment->member
                ? [
                    'id' => (int) $comment->member->id,
                    'full_name' => $comment->member->full_name,
                    'username' => $comment->member->username,
                    'account_type' => 'member',
                ]
                : null);

        return $data;
    }
}
