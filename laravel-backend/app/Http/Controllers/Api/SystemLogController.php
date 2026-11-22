<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BuildingActivityLog;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SystemLogController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $perPage = min((int) $request->query('per_page', 50), 200);

        $sortable = ['created_at', 'action', 'user_id'];
        $sortBy  = in_array($request->query('sort_by'), $sortable) ? $request->query('sort_by') : 'created_at';
        $sortDir = $request->query('sort_dir') === 'asc' ? 'asc' : 'desc';

        $logs = BuildingActivityLog::with(['user', 'building'])
            ->when($request->query('action'), fn ($q, $v) => $q->where('action', $v))
            ->when($request->query('user_id'), fn ($q, $v) => $q->where('user_id', $v))
            ->orderBy($sortBy, $sortDir)
            ->paginate($perPage);

        $actionLabels = [
            'created'          => 'Added New Building',
            'updated'          => 'Updated Building Info',
            'deleted'          => 'Deleted Building',
            'auth_login'       => 'User Login',
            'auth_logout'      => 'User Logout',
            'auth_failed'      => 'Failed Login Attempt',
            'permit_added'     => 'Added Permit Record',
            'permit_updated'   => 'Updated Permit Record',
            'doc_updated'      => 'Updated Document Status',
            'finding_added'    => 'Finding Recorded',
            'finding_updated'  => 'Finding Updated',
            'finding_resolved' => 'Finding Resolved',
        ];

        return $this->success([
            'data' => $logs->map(fn ($log) => [
                'log_id'        => $log->log_id,
                'action'        => $log->action,
                'action_label'  => $actionLabels[$log->action] ?? ucfirst(str_replace('_', ' ', $log->action)),
                'entity_type'   => $log->entity_type ?? 'building',
                'description'   => $log->description,
                'building_id'   => $log->building_id,
                'building_name' => $log->building?->building_name,
                'user_name'     => $log->user
                    ? trim("{$log->user->first_name} {$log->user->last_name}")
                    : 'System',
                'role_name'     => $log->user?->role_name,
                'created_at'    => $log->created_at?->toISOString(),
            ]),
            'meta' => [
                'total'        => $logs->total(),
                'per_page'     => $logs->perPage(),
                'current_page' => $logs->currentPage(),
                'last_page'    => $logs->lastPage(),
            ],
        ]);
    }
}
