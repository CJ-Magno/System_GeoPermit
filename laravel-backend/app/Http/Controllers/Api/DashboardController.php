<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Models\Permit;
use App\Models\PermitFinding;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    use ApiResponse;

    public function stats(): JsonResponse
    {
        $totalBuildings    = Building::count();
        $publicBuildings   = Building::where('ownership_type', 'Public')->count();
        $privateBuildings  = Building::where('ownership_type', 'Private')->count();
        $totalPermits      = Permit::count();
        $expiredPermits    = Permit::whereNotNull('expiry_date')->where('expiry_date', '<', now())->count();
        $openFindings      = PermitFinding::where('status', 'Open')->count();
        $activeUsers       = User::where('is_active', true)->count();

        $permitsByStatus = Permit::select(
                DB::raw("COALESCE(permit_statuses.status_name, 'For Review') as status_name"),
                DB::raw('COUNT(*) as count')
            )
            ->leftJoin('permit_statuses', 'permits.permit_status_id', '=', 'permit_statuses.permit_status_id')
            ->whereNull('permits.deleted_at')
            ->groupBy(DB::raw("COALESCE(permit_statuses.status_name, 'For Review')"))
            ->get()
            ->pluck('count', 'status_name');

        $buildingsByBarangay = Building::select('barangays.barangay_name', DB::raw('COUNT(*) as count'))
            ->join('barangays', 'buildings.barangay_id', '=', 'barangays.barangay_id')
            ->whereNull('buildings.deleted_at')
            ->groupBy('barangays.barangay_name')
            ->orderByDesc('count')
            ->limit(10)
            ->get();

        $recentPermits = Permit::with(['building', 'permitType', 'permitStatus'])
            ->orderByDesc('created_at')
            ->limit(5)
            ->get()
            ->map(fn ($p) => [
                'permit_number' => $p->permit_number,
                'building_name' => $p->building?->building_name,
                'type'          => $p->permitType?->type_name,
                'status'        => $p->permitStatus?->status_name,
                'issue_date'    => $p->issue_date?->toDateString(),
            ]);

        $highHazardBuildings = Building::whereHas('hazardAssessments', function ($q) {
            $q->where('hazard_level', 'High');
        })->count();

        $recentBuildings = Building::with(['barangay', 'buildingType', 'buildingStatus'])
            ->orderByDesc('updated_at')
            ->limit(5)
            ->get()
            ->map(fn ($b) => [
                'building_id'     => $b->building_id,
                'building_name'   => $b->building_name,
                'barangay_name'   => $b->barangay?->barangay_name,
                'building_status' => $b->buildingStatus?->status_name,
                'updated_at'      => $b->updated_at?->toISOString(),
            ]);

        return $this->success([
            'totals' => [
                'buildings'            => $totalBuildings,
                'public_buildings'     => $publicBuildings,
                'private_buildings'    => $privateBuildings,
                'permits'              => $totalPermits,
                'expired_permits'      => $expiredPermits,
                'open_findings'        => $openFindings,
                'active_users'         => $activeUsers,
                'high_hazard_buildings'=> $highHazardBuildings,
            ],
            'permits_by_status'      => $permitsByStatus,
            'buildings_by_barangay'  => $buildingsByBarangay,
            'recent_permits'         => $recentPermits,
            'recent_buildings'       => $recentBuildings,
        ]);
    }
}
