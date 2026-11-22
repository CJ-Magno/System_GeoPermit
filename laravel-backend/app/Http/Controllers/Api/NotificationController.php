<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NotificationRead;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $notifications = [];

        if ($user->isAdmin()) {
            $requests = DB::table('admin_password_reset_requests as apr')
                ->join('users', 'users.user_id', '=', 'apr.user_id')
                ->select('apr.email', 'apr.created_at', 'users.first_name', 'users.last_name', 'users.user_id')
                ->orderByDesc('apr.created_at')
                ->get();

            $readKeys = NotificationRead::where('user_id', $user->user_id)
                ->pluck('notification_key')
                ->flip();

            foreach ($requests as $req) {
                $key = 'pwd_reset_' . md5($req->email);
                $notifications[] = [
                    'id'      => $key,
                    'type'    => 'password_reset',
                    'title'   => $req->first_name . ' ' . $req->last_name . ' needs a password reset',
                    'message' => 'Go to User Management and set a new password for this account.',
                    'date'    => $req->created_at,
                    'read'    => $readKeys->has($key),
                    'link'    => '/users',
                ];
            }
        }

        $unreadCount = count(array_filter($notifications, fn ($n) => ! $n['read']));

        return $this->success(['data' => $notifications, 'unread_count' => $unreadCount]);
    }

    public function markRead(Request $request): JsonResponse
    {
        $ids = $request->input('ids', []);
        $userId = $request->user()->user_id;

        foreach ($ids as $key) {
            NotificationRead::firstOrCreate(
                ['user_id' => $userId, 'notification_key' => $key],
                ['read_at' => now()]
            );
        }

        return $this->success(['ok' => true]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $user    = $request->user();
        $userId  = $user->user_id;

        // Mark all current password reset requests as read for this admin
        $requests = DB::table('admin_password_reset_requests')
            ->pluck('email');

        foreach ($requests as $email) {
            $key = 'pwd_reset_' . md5($email);
            NotificationRead::firstOrCreate(
                ['user_id' => $userId, 'notification_key' => $key],
                ['read_at' => now()]
            );
        }

        return $this->success(['ok' => true]);
    }
}
