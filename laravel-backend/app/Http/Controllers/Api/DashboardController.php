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
        return $this->success($this->buildStats());
    }

    private function buildStats(): array
    {
        $totalBuildings    = Building::count();
        $publicBuildings   = Building::where('ownership_type', 'Public')->count();
        $privateBuildings  = Building::where('ownership_type', 'Private')->count();
        $totalPermits      = Permit::count();
        $expiredPermits    = Permit::whereNotNull('expiry_date')->where('expiry_date', '<', now())->count();
        $openFindings      = PermitFinding::where('status', 'Open')->count();
        $activeUsers       = User::where('is_active', true)->count();

        // Join FROM permit_statuses so every status appears (even at 0),
        // and strict-mode GROUP BY only includes columns from the driving table.
        $permitsByStatus = DB::table('permit_statuses')
            ->leftJoin('permits', function ($join) {
                $join->on('permit_statuses.permit_status_id', '=', 'permits.permit_status_id')
                     ->whereNull('permits.deleted_at');
            })
            ->select('permit_statuses.status_name', DB::raw('COUNT(permits.permit_id) as cnt'))
            ->groupBy('permit_statuses.permit_status_id', 'permit_statuses.status_name')
            ->get()
            ->pluck('cnt', 'status_name');

        // Any permits under unknown/legacy status names → bucket into For Review
        $knownPermitStatuses = ['Verified', 'For Review', 'Expired', 'Revoked'];
        $knownPermitTotal = collect($knownPermitStatuses)->sum(fn($s) => $permitsByStatus[$s] ?? 0);
        if ($totalPermits > $knownPermitTotal) {
            $permitsByStatus['For Review'] = ($permitsByStatus['For Review'] ?? 0) + ($totalPermits - $knownPermitTotal);
        }

        $buildingsByStatus = DB::table('building_statuses')
            ->leftJoin('buildings', function ($join) {
                $join->on('building_statuses.building_status_id', '=', 'buildings.building_status_id')
                     ->whereNull('buildings.deleted_at');
            })
            ->select('building_statuses.status_name', DB::raw('COUNT(buildings.building_id) as cnt'))
            ->groupBy('building_statuses.building_status_id', 'building_statuses.status_name')
            ->get()
            ->pluck('cnt', 'status_name');

        // Any buildings under unknown/legacy status names → bucket into For Review
        $knownBuildingStatuses = ['Verified', 'For Review', 'Under Construction', 'Under Renovation', 'Condemned'];
        $knownBuildingTotal = collect($knownBuildingStatuses)->sum(fn($s) => $buildingsByStatus[$s] ?? 0);
        if ($totalBuildings > $knownBuildingTotal) {
            $buildingsByStatus['For Review'] = ($buildingsByStatus['For Review'] ?? 0) + ($totalBuildings - $knownBuildingTotal);
        }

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

        // High-risk buildings: For Review status, or expired/revoked permits, or no permits
        $highRiskQuery = Building::with(['barangay', 'buildingStatus', 'permits.permitStatus'])
            ->where(function ($q) {
                $q->whereHas('buildingStatus', fn ($s) => $s->where('status_name', 'For Review'))
                  ->orWhereHas('permits.permitStatus', fn ($s) => $s->whereIn('status_name', ['Expired', 'Revoked']))
                  ->orWhereDoesntHave('permits');
            });

        $highRiskCount     = $highRiskQuery->count();
        $highRiskBuildings = $highRiskQuery->orderByDesc('updated_at')->limit(5)->get()
            ->map(fn ($b) => [
                'building_id'     => $b->building_id,
                'building_name'   => $b->building_name,
                'barangay_name'   => $b->barangay?->barangay_name,
                'building_status' => $b->buildingStatus?->status_name,
                'risk_reason'     => $b->buildingStatus?->status_name === 'For Review'
                    ? 'Status: For Review'
                    : ($b->permits->isEmpty() ? 'No permits on file' : 'Expired/Revoked permit'),
            ]);

        return [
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
            'buildings_by_status'    => $buildingsByStatus,
            'buildings_by_barangay'  => $buildingsByBarangay,
            'recent_permits'         => $recentPermits,
            'recent_buildings'       => $recentBuildings,
            'high_risk_count'        => $highRiskCount,
            'high_risk_buildings'    => $highRiskBuildings,
        ];
    }
}
