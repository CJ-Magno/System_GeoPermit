<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBuildingRequest;
use App\Http\Requests\UpdateBuildingRequest;
use App\Http\Resources\BuildingResource;
use App\Models\Building;
use App\Models\BuildingActivityLog;
use App\Models\BuildingHazardAssessment;
use App\Models\BuildingLandscapeFeature;
use App\Models\BuildingStatus;
use App\Models\Permit;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BuildingController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Building::with(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments.hazardType', 'permits.permitStatus', 'permits.findings']);

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('building_name', 'like', "%{$search}%")
                  ->orWhere('building_code', 'like', "%{$search}%")
                  ->orWhere('street_address', 'like', "%{$search}%");
            });
        }

        if ($barangayId = $request->query('barangay_id')) {
            $query->where('barangay_id', $barangayId);
        }

        if ($typeId = $request->query('building_type_id')) {
            $query->where('building_type_id', $typeId);
        }

        if ($statusId = $request->query('building_status_id')) {
            $query->where('building_status_id', $statusId);
        }

        $sortable = ['building_name', 'building_code', 'year_built', 'created_at'];
        $sortBy  = in_array($request->query('sort_by'), $sortable) ? $request->query('sort_by') : 'building_name';
        $sortDir = $request->query('sort_dir') === 'desc' ? 'desc' : 'asc';

        $perPage   = min((int) $request->query('per_page', 15), 500);
        $buildings = $query->orderBy($sortBy, $sortDir)->paginate($perPage);

        return $this->success([
            'data' => BuildingResource::collection($buildings->items()),
            'meta' => [
                'total'        => $buildings->total(),
                'per_page'     => $buildings->perPage(),
                'current_page' => $buildings->currentPage(),
                'last_page'    => $buildings->lastPage(),
            ],
        ]);
    }

    public function store(StoreBuildingRequest $request): JsonResponse
    {
        if ($request->user()->role_name !== 'System Administrator') {
            return $this->forbidden('Your role does not have permission to register new buildings.');
        }

        $data = $request->validated();
        $documentIds = $data['documents'] ?? [];
        $hazards     = $data['hazards']   ?? null;
        unset($data['documents'], $data['hazards']);

        if (empty($data['building_code'])) {
            do {
                $data['building_code'] = 'GP-' . date('Y') . '-' . str_pad(random_int(1, 9999), 4, '0', STR_PAD_LEFT);
            } while (Building::where('building_code', $data['building_code'])->exists());
        }

        $building = Building::create(array_merge(
            $data,
            ['created_by' => $request->user()->user_id]
        ));

        if ($documentIds) {
            $now = now();
            $building->documents()->createMany(
                array_map(fn ($id) => [
                    'document_type_id'    => $id,
                    'verification_status' => 'On File',
                    'date_submitted'      => $now,
                    'uploaded_by'         => $request->user()->user_id,
                    'uploaded_at'         => $now,
                ], $documentIds)
            );
        }

        if ($hazards) {
            $this->syncHazards($building, $hazards);
        }

        $building->load(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments.hazardType']);

        BuildingActivityLog::create([
            'building_id' => $building->building_id,
            'user_id'     => $request->user()->user_id,
            'action'      => 'created',
            'new_values'  => $data,
        ]);

        return $this->created(new BuildingResource($building), 'Building created successfully.');
    }

    public function show(int $id): JsonResponse
    {
        $building = Building::with([
            'barangay', 'buildingType', 'buildingStatus',
            'hazardAssessments.hazardType', 'landscapeFeatures',
            'permits.permitType', 'permits.permitStatus',
            'activityLogs.user',
        ])->find($id);

        if (! $building) {
            return $this->notFound('Building not found.');
        }

        $this->syncBuildingStatus($building);
        $building->refresh()->load([
            'barangay', 'buildingType', 'buildingStatus',
            'hazardAssessments.hazardType', 'landscapeFeatures',
            'permits.permitType', 'permits.permitStatus',
            'activityLogs.user',
        ]);

        return $this->success(new BuildingResource($building));
    }

    public function update(UpdateBuildingRequest $request, int $id): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify building records.');
        }

        $building = Building::find($id);

        if (! $building) {
            return $this->notFound('Building not found.');
        }

        $old = $building->toArray();
        $building->update($request->validated());
        $building->load(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments.hazardType']);
        $this->syncBuildingStatus($building);
        $building->refresh()->load(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments.hazardType']);

        BuildingActivityLog::create([
            'building_id' => $building->building_id,
            'user_id'     => $request->user()->user_id,
            'action'      => 'updated',
            'old_values'  => $old,
            'new_values'  => $request->validated(),
        ]);

        return $this->success(new BuildingResource($building), 'Building updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canEdit()) {
            return $this->forbidden();
        }

        $building = Building::find($id);

        if (! $building) {
            return $this->notFound('Building not found.');
        }

        BuildingActivityLog::create([
            'building_id' => $building->building_id,
            'user_id'     => $request->user()->user_id,
            'action'      => 'deleted',
            'old_values'  => $building->toArray(),
        ]);

        $building->delete();

        return $this->success(null, 'Building deleted successfully.');
    }

    public function storeLandscape(Request $request, int $buildingId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify building records.');
        }

        $building = Building::find($buildingId);
        if (! $building) {
            return $this->notFound('Building not found.');
        }

        $data = $request->validate([
            'feature_name'     => 'required|string|max:255',
            'feature_type'     => 'required|string|max:100',
            'distance_m'       => 'nullable|numeric|min:0',
            'assessment_notes' => 'nullable|string|max:1000',
        ]);

        $feature = BuildingLandscapeFeature::create(array_merge($data, ['building_id' => $buildingId]));

        return $this->created($feature, 'Landscape feature added.');
    }

    public function destroyLandscape(Request $request, int $buildingId, int $featureId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify building records.');
        }

        $feature = BuildingLandscapeFeature::where('building_id', $buildingId)->find($featureId);
        if (! $feature) {
            return $this->notFound('Feature not found.');
        }

        $feature->delete();

        return $this->success(null, 'Landscape feature removed.');
    }

    public function importLandscape(Request $request, int $buildingId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify building records.');
        }

        $building = Building::find($buildingId);
        if (! $building) {
            return $this->notFound('Building not found.');
        }

        $data = $request->validate([
            'features'                   => 'required|array',
            'features.*.feature_name'    => 'required|string|max:255',
            'features.*.feature_type'    => 'required|string|max:100',
            'features.*.distance_m'      => 'nullable|numeric|min:0',
            'features.*.assessment_notes'=> 'nullable|string|max:1000',
        ]);

        $building->landscapeFeatures()->delete();

        $created = [];
        foreach ($data['features'] as $f) {
            $created[] = BuildingLandscapeFeature::create(array_merge($f, ['building_id' => $buildingId]));
        }

        return $this->success($created, count($created) . ' feature(s) saved.');
    }

    public function predictHazardKnn(Request $request): JsonResponse
    {
        $request->validate([
            'latitude'  => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
        ]);

        $lat = (float) $request->latitude;
        $lng = (float) $request->longitude;

        $buildings = Building::with('hazardAssessments.hazardType')
            ->whereNotNull('latitude')
            ->whereNotNull('longitude')
            ->whereHas('hazardAssessments')
            ->get();

        if ($buildings->isEmpty()) {
            return $this->success(['predictions' => [], 'source' => 'knn', 'neighbors_used' => 0, 'avg_distance_m' => 0]);
        }

        $withDistance = $buildings->map(fn ($b) => [
            'building'   => $b,
            'distance_m' => $this->haversine($lat, $lng, (float) $b->latitude, (float) $b->longitude),
        ])->sortBy('distance_m');

        $neighbors = $withDistance->take(5)->values();

        $hazardVotes = [];
        foreach ($neighbors as $n) {
            $weight = 1 / max(1.0, $n['distance_m']);
            foreach ($n['building']->hazardAssessments as $a) {
                $typeId   = $a->hazard_type_id;
                $typeName = $a->hazardType?->hazard_name ?? "Type {$typeId}";
                if (! isset($hazardVotes[$typeId])) {
                    $hazardVotes[$typeId] = ['name' => $typeName, 'votes' => []];
                }
                $level = $a->hazard_level;
                $hazardVotes[$typeId]['votes'][$level] = ($hazardVotes[$typeId]['votes'][$level] ?? 0.0) + $weight;
            }
        }

        $predictions = [];
        $avgDist     = round($neighbors->avg('distance_m'));
        $note        = sprintf('GeoPermit prediction — based on %d nearest building(s), avg %.0f m away.', $neighbors->count(), $avgDist);

        foreach ($hazardVotes as $typeId => $data) {
            arsort($data['votes']);
            $winnerLevel = array_key_first($data['votes']);
            $total       = array_sum($data['votes']);
            $predictions[] = [
                'hazard_type_id'   => $typeId,
                'hazard_type'      => $data['name'],
                'hazard_level'     => $winnerLevel,
                'confidence'       => $total > 0 ? round(reset($data['votes']) / $total * 100) : 0,
                'dataset_name'     => 'GeoPermit Prediction',
                'assessment_notes' => $note,
            ];
        }

        return $this->success([
            'predictions'    => $predictions,
            'source'         => 'knn',
            'neighbors_used' => $neighbors->count(),
            'avg_distance_m' => $avgDist,
        ]);
    }

    public function importHazardAssessments(Request $request, Building $building): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify building records.');
        }

        $data = $request->validate([
            'assessments'                    => 'required|array',
            'assessments.*.hazard_type_id'   => 'required|integer|exists:hazard_types,hazard_type_id',
            'assessments.*.hazard_level'     => 'required|string|max:50',
            'assessments.*.dataset_name'     => 'nullable|string|max:255',
            'assessments.*.assessment_date'  => 'nullable|date',
            'assessments.*.assessment_notes' => 'nullable|string|max:1000',
        ]);

        foreach ($data['assessments'] as $a) {
            BuildingHazardAssessment::updateOrCreate(
                ['building_id' => $building->building_id, 'hazard_type_id' => $a['hazard_type_id']],
                [
                    'hazard_level'     => $a['hazard_level'],
                    'dataset_name'     => $a['dataset_name'] ?? 'GeoPermit Prediction',
                    'assessment_date'  => $a['assessment_date'] ?? now()->toDateString(),
                    'assessment_notes' => $a['assessment_notes'] ?? null,
                ]
            );
        }

        return $this->success(null, count($data['assessments']) . ' hazard assessment(s) saved.');
    }

    private function haversine(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $R    = 6371000.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a    = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
        return $R * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    public function geojson(): JsonResponse
    {
        $buildings = Building::with(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments.hazardType'])
            ->whereNotNull('latitude')
            ->whereNotNull('longitude')
            ->get();

        $features = $buildings->map(function ($b) {
            $hazardLevels = [];
            foreach ($b->hazardAssessments as $a) {
                $typeName = $a->hazardType?->hazard_name ?? null;
                if ($typeName) {
                    $hazardLevels[$typeName] = $a->hazard_level;
                }
            }

            return [
                'type'       => 'Feature',
                'properties' => [
                    'id'            => $b->building_id,
                    'building_id'   => $b->building_id,
                    'building_code' => $b->building_code,
                    'building_name' => $b->building_name,
                    'barangay_id'   => $b->barangay_id,
                    'barangay_name' => $b->barangay?->barangay_name,
                    'building_type' => $b->buildingType?->type_name,
                    'building_status' => $b->buildingStatus?->status_name,
                    'risk_level'    => $b->risk_level,
                    'hazard_levels' => $hazardLevels,
                ],
                'geometry' => [
                    'type'        => 'Point',
                    'coordinates' => [(float) $b->longitude, (float) $b->latitude],
                ],
            ];
        });

        return $this->success([
            'type'     => 'FeatureCollection',
            'features' => $features,
        ]);
    }

    private function syncBuildingStatus(Building $building): void
    {
        $locked = ['Under Construction', 'Under Renovation', 'Condemned'];
        if (in_array($building->buildingStatus?->status_name, $locked)) {
            return;
        }

        $hasVerified = Permit::where('building_id', $building->building_id)
            ->whereNull('deleted_at')
            ->whereHas('permitStatus', fn ($q) => $q->where('status_name', 'Verified'))
            ->exists();

        $targetName = $hasVerified ? 'Verified' : 'For Review';
        $target = BuildingStatus::where('status_name', $targetName)->first();

        if ($target && $building->building_status_id !== $target->building_status_id) {
            $building->update(['building_status_id' => $target->building_status_id]);
        }
    }

    private function syncHazards(Building $building, array $hazards): void
    {
        $existing = $building->hazardAssessments()->get()->keyBy('hazard_assessment_id');
        $keep = [];

        foreach ($hazards as $h) {
            $attrs = [
                'hazard_type_id'    => $h['hazard_type_id'],
                'hazard_level'      => $h['hazard_level'],
                'dataset_name'      => $h['dataset_name'] ?? null,
                'assessment_date'   => $h['assessment_date'] ?? null,
                'assessment_notes'  => $h['assessment_notes'] ?? null,
            ];
            $id = $h['hazard_assessment_id'] ?? null;

            if ($id && $existing->has($id)) {
                $existing[$id]->update($attrs);
                $keep[] = $id;
            } else {
                $keep[] = $building->hazardAssessments()->create($attrs)->hazard_assessment_id;
            }
        }

        $removed = $existing->keys()->diff($keep);
        if ($removed->isNotEmpty()) {
            BuildingHazardAssessment::whereIn('hazard_assessment_id', $removed)->delete();
        }
    }
}
