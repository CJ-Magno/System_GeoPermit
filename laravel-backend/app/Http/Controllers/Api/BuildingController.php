<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBuildingRequest;
use App\Http\Requests\UpdateBuildingRequest;
use App\Http\Resources\BuildingResource;
use App\Models\Building;
use App\Models\BuildingActivityLog;
use App\Models\BuildingLandscapeFeature;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class BuildingController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Building::with(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments.hazardType', 'permits']);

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

        $perPage = min((int) $request->query('per_page', 15), 100);
        $buildings = $query->orderBy('building_name')->paginate($perPage);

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
        $data = $request->validated();
        $documentIds = $data['documents'] ?? [];
        unset($data['documents']);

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

        $building->load(['barangay', 'buildingType', 'buildingStatus']);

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

        return $this->success(new BuildingResource($building));
    }

    public function update(UpdateBuildingRequest $request, int $id): JsonResponse
    {
        $building = Building::find($id);

        if (! $building) {
            return $this->notFound('Building not found.');
        }

        $old = $building->toArray();
        $building->update($request->validated());
        $building->load(['barangay', 'buildingType', 'buildingStatus']);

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
        $feature = BuildingLandscapeFeature::where('building_id', $buildingId)->find($featureId);
        if (! $feature) {
            return $this->notFound('Feature not found.');
        }

        $feature->delete();

        return $this->success(null, 'Landscape feature removed.');
    }

    public function autoDetectLandscape(int $buildingId): JsonResponse
    {
        $building = Building::with('landscapeFeatures')->find($buildingId);
        if (! $building) {
            return $this->notFound('Building not found.');
        }

        if (! $building->latitude || ! $building->longitude) {
            return $this->error('Building has no coordinates. Set them on the Location tab first.', 422);
        }

        if ($building->landscapeFeatures->isNotEmpty()) {
            return $this->success($building->landscapeFeatures, 'Features already detected.');
        }

        $lat    = (float) $building->latitude;
        $lng    = (float) $building->longitude;
        $radius = 500;

        $overpassQuery = "[out:json][timeout:20];("
            . "way(around:{$radius},{$lat},{$lng})[natural];"
            . "way(around:{$radius},{$lat},{$lng})[landuse];"
            . "way(around:{$radius},{$lat},{$lng})[waterway];"
            . "node(around:200,{$lat},{$lng})[natural~'^(water|wood|wetland|beach|coastline|mangrove|scrub|grassland)$'];"
            . ");out center tags;";

        try {
            $resp     = Http::timeout(20)->get('https://overpass-api.de/api/interpreter', ['data' => $overpassQuery]);
            $elements = $resp->successful() ? ($resp->json('elements') ?? []) : [];
        } catch (\Exception) {
            $elements = [];
        }

        $typeMap = [
            'water'      => ['Water Body',      'Natural Water'],
            'riverbank'  => ['River Bank',       'Waterway'],
            'wetland'    => ['Wetland',          'Wetland Area'],
            'wood'       => ['Woodland',         'Vegetation'],
            'forest'     => ['Forest',           'Vegetation'],
            'beach'      => ['Beach',            'Coastal Feature'],
            'coastline'  => ['Coastline',        'Coastal Feature'],
            'mangrove'   => ['Mangrove',         'Coastal Vegetation'],
            'scrub'      => ['Scrubland',        'Vegetation'],
            'grassland'  => ['Grassland',        'Vegetation'],
            'cliff'      => ['Cliff',            'Terrain'],
            'bay'        => ['Bay',              'Coastal Feature'],
            'farmland'   => ['Farmland',         'Agricultural Land'],
            'orchard'    => ['Orchard',          'Agricultural Land'],
            'aquaculture'=> ['Aquaculture Area', 'Water Body'],
            'meadow'     => ['Meadow',           'Vegetation'],
            'reservoir'  => ['Reservoir',        'Water Body'],
            'river'      => ['River',            'Waterway'],
            'stream'     => ['Stream',           'Waterway'],
            'canal'      => ['Canal',            'Waterway'],
            'drain'      => ['Drainage Canal',   'Waterway'],
        ];

        $seen    = [];
        $created = [];

        foreach ($elements as $el) {
            $tags = $el['tags'] ?? [];
            $key  = $tags['natural'] ?? $tags['landuse'] ?? $tags['waterway'] ?? null;
            if (! $key || ! isset($typeMap[$key]) || isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            [$featureName, $featureType] = $typeMap[$key];
            if ($osName = ($tags['name'] ?? null)) {
                $featureName = "{$osName} ({$featureName})";
            }
            $distance = null;
            if ($center = ($el['center'] ?? null)) {
                $distance = (int) round($this->haversineDistance($lat, $lng, $center['lat'], $center['lon']));
            }
            $created[] = BuildingLandscapeFeature::create([
                'building_id'      => $buildingId,
                'feature_name'     => $featureName,
                'feature_type'     => $featureType,
                'distance_m'       => $distance,
                'assessment_notes' => 'Auto-detected from OpenStreetMap.',
            ]);
        }

        // No OSM data found — seed with standard Philippine landscape placeholders
        if (empty($created)) {
            $defaults = [
                ['Vegetation / Trees',       'Vegetation',      null],
                ['Agricultural / Rice Field','Agricultural Land',null],
                ['Drainage / Creek',         'Waterway',        null],
            ];
            foreach ($defaults as [$name, $type, $dist]) {
                $created[] = BuildingLandscapeFeature::create([
                    'building_id'      => $buildingId,
                    'feature_name'     => $name,
                    'feature_type'     => $type,
                    'distance_m'       => $dist,
                    'assessment_notes' => 'Default placeholder — update with actual observed distance.',
                ]);
            }
        }

        return $this->success($created, count($created) . ' landscape feature(s) detected.');
    }

    private function haversineDistance(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $R    = 6371000;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a    = sin($dLat / 2) ** 2
              + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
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
}
