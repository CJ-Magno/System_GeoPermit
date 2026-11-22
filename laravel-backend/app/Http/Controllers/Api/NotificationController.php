<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\NotificationRead;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $user    = $request->user();
        $notifications = [];

        // Load read state once — shared across all notification types
        $readKeys = NotificationRead::where('user_id', $user->user_id)
            ->pluck('notification_key')
            ->flip();

        // ── Password reset requests (System Administrator only) ───────────────
        if ($user->isAdmin()) {
            $requests = DB::table('admin_password_reset_requests as apr')
                ->join('users', 'users.user_id', '=', 'apr.user_id')
                ->select('apr.email', 'apr.created_at', 'users.first_name', 'users.last_name')
                ->orderByDesc('apr.created_at')
                ->get();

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

        // ── Permit compliance notices (Admin + MEO Management) ────────────────
        if ($user->canEdit()) {
            $noticeLogs = DB::table('permit_notice_logs as pnl')
                ->join('permits', 'permits.permit_id', '=', 'pnl.permit_id')
                ->join('buildings', 'buildings.building_id', '=', 'permits.building_id')
                ->leftJoin('permit_types', 'permit_types.permit_type_id', '=', 'permits.permit_type_id')
                ->select(
                    'pnl.id',
                    'pnl.permit_id',
                    'pnl.notice_level',
                    'pnl.sent_at',
                    'pnl.next_due_at',
                    'permits.permit_number',
                    'buildings.building_name'
                )
                ->whereNull('permits.deleted_at')
                ->orderByDesc('pnl.sent_at')
                ->get();

            $levelLabels = [
                1 => 'First Notice',
                2 => 'Second Notice',
                3 => 'Third Notice',
                4 => 'Final Notice',
            ];

            foreach ($noticeLogs as $log) {
                $key      = 'permit_notice_' . $log->id;
                $label    = $levelLabels[$log->notice_level] ?? 'Notice';
                $isFinal  = $log->notice_level === 4;
                $nextDate = $log->next_due_at
                    ? Carbon::parse($log->next_due_at)->format('M d, Y')
                    : null;

                $notifications[] = [
                    'id'           => $key,
                    'type'         => $isFinal ? 'permit_final_notice' : 'permit_notice',
                    'title'        => "{$label}: {$log->permit_number}",
                    'message'      => $log->building_name
                        . ($nextDate ? " · Next notice: {$nextDate}" : ' · Immediate action required.'),
                    'date'         => $log->sent_at,
                    'read'         => $readKeys->has($key),
                    'link'         => '/permits/' . $log->permit_id,
                    'notice_level' => $log->notice_level,
                ];
            }
        }

        // Sort all notifications newest-first
        usort($notifications, fn ($a, $b) => strcmp((string) $b['date'], (string) $a['date']));

        $unreadCount = count(array_filter($notifications, fn ($n) => ! $n['read']));

        return $this->success(['data' => $notifications, 'unread_count' => $unreadCount]);
    }

    public function markRead(Request $request): JsonResponse
    {
        $ids    = $request->input('ids', []);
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
        $user   = $request->user();
        $userId = $user->user_id;

        // Password reset requests (admin only)
        if ($user->isAdmin()) {
            DB::table('admin_password_reset_requests')->pluck('email')->each(function ($email) use ($userId) {
                NotificationRead::firstOrCreate(
                    ['user_id' => $userId, 'notification_key' => 'pwd_reset_' . md5($email)],
                    ['read_at' => now()]
                );
            });
        }

        // Permit notices (admin + management)
        if ($user->canEdit()) {
            DB::table('permit_notice_logs')->pluck('id')->each(function ($id) use ($userId) {
                NotificationRead::firstOrCreate(
                    ['user_id' => $userId, 'notification_key' => 'permit_notice_' . $id],
                    ['read_at' => now()]
                );
            });
        }

        return $this->success(['ok' => true]);
    }
}
