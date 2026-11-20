<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreHazardLayerRequest;
use App\Http\Resources\HazardLayerResource;
use App\Models\HazardLayer;
use App\Models\HazardType;
use App\Rules\InsideBongabong;
use App\Services\HazardEstimator;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HazardLayerController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = HazardLayer::with('hazardType');

        if ($hazardTypeId = $request->query('hazard_type_id')) {
            $query->where('hazard_type_id', $hazardTypeId);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $layers = $query->orderBy('dataset_name')->get();

        return $this->success(HazardLayerResource::collection($layers));
    }

    public function store(StoreHazardLayerRequest $request): JsonResponse
    {
        $layer = HazardLayer::create($request->validated());
        $layer->load('hazardType');

        return $this->created(new HazardLayerResource($layer), 'Hazard layer created successfully.');
    }

    public function show(int $id): JsonResponse
    {
        $layer = HazardLayer::with('hazardType')->find($id);

        if (! $layer) {
            return $this->notFound('Hazard layer not found.');
        }

        return $this->success(new HazardLayerResource($layer));
    }

    public function update(StoreHazardLayerRequest $request, int $id): JsonResponse
    {
        $layer = HazardLayer::find($id);

        if (! $layer) {
            return $this->notFound('Hazard layer not found.');
        }

        $layer->update($request->validated());
        $layer->load('hazardType');

        return $this->success(new HazardLayerResource($layer), 'Hazard layer updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canEdit()) {
            return $this->forbidden();
        }

        $layer = HazardLayer::find($id);

        if (! $layer) {
            return $this->notFound('Hazard layer not found.');
        }

        $layer->delete();

        return $this->success(null, 'Hazard layer deleted successfully.');
    }

    /** GeoJSON layers for the map (by hazard_type name query param) */
    public function layersForMap(Request $request): JsonResponse
    {
        $hazardType = $request->query('hazard_type');

        $query = HazardLayer::with('hazardType')->where('is_active', true);

        if ($hazardType) {
            $query->whereHas('hazardType', fn ($q) => $q->where('hazard_name', 'like', "%{$hazardType}%"));
        }

        $layers = $query->get()->map(fn ($layer) => [
            'layer_id'      => $layer->layer_id,
            'dataset_name'  => $layer->dataset_name,
            'hazard_type'   => $layer->hazardType?->hazard_name,
            'source_agency' => $layer->source_agency,
            'data_year'     => $layer->data_year,
            'geojson'       => $layer->geojson ? json_decode($layer->geojson, true) : null,
        ]);

        return $this->success($layers);
    }

    /** Point-in-polygon hazard assessment with SRTM estimate fallback */
    public function assess(Request $request): JsonResponse
    {
        $data = $request->validate([
            'latitude'  => ['required', 'numeric', 'between:-90,90', new InsideBongabong],
            'longitude' => 'required|numeric|between:-180,180',
        ]);
        $lat = (float) $data['latitude'];
        $lng = (float) $data['longitude'];

        $order = ['High' => 4, 'Moderate-to-High' => 3, 'Moderate' => 2, 'Low' => 1];
        $hazards   = [];
        $estimator = new HazardEstimator;
        $estimate  = null;

        foreach (HazardType::orderBy('hazard_type_id')->get() as $type) {
            $layer    = HazardLayer::where('hazard_type_id', $type->hazard_type_id)
                ->where('is_active', true)->latest()->first();
            $features = $layer ? (json_decode($layer->geojson, true)['features'] ?? []) : [];

            if (! $layer || ! $features) {
                $estimate ??= $estimator->estimate($lat, $lng) ?: false;
                $hazards[$type->hazard_name] = $estimate && isset($estimate[$type->hazard_name])
                    ? [
                        'status'  => 'exposed',
                        'level'   => $estimate[$type->hazard_name],
                        'source'  => 'estimate',
                        'dataset' => [
                            'dataset_name'  => HazardEstimator::DATASET,
                            'source_agency' => HazardEstimator::SOURCE,
                            'data_year'     => null,
                            'notes'         => HazardEstimator::NOTES,
                        ],
                        'inputs'  => $estimate['inputs'],
                    ]
                    : ['status' => 'no_data', 'level' => null, 'dataset' => null];
                continue;
            }

            $level = null;
            foreach ($features as $f) {
                $l = $f['properties']['level'] ?? null;
                if ($l && $this->geometryContains($f['geometry'] ?? null, $lat, $lng)
                    && ($level === null || ($order[$l] ?? 0) > ($order[$level] ?? 0))) {
                    $level = $l;
                }
            }

            $hazards[$type->hazard_name] = [
                'status'  => $level ? 'exposed' : 'no_identified_exposure',
                'level'   => $level,
                'source'  => 'official',
                'dataset' => [
                    'dataset_name'  => $layer->dataset_name,
                    'source_agency' => $layer->source_agency,
                    'data_year'     => $layer->data_year,
                ],
            ];
        }

        $exposed = array_filter($hazards, fn ($h) => $h['status'] === 'exposed');
        if ($exposed) {
            $levels = array_column($exposed, 'level');
            usort($levels, fn ($a, $b) => ($order[$b] ?? 0) <=> ($order[$a] ?? 0));
            $overall = ['status' => 'exposed', 'level' => $levels[0]];
        } elseif ($hazards && ! array_filter($hazards, fn ($h) => $h['status'] === 'no_data')) {
            $overall = ['status' => 'no_identified_exposure', 'level' => null];
        } else {
            $overall = ['status' => 'no_data', 'level' => null];
        }

        return $this->success([
            'latitude'  => $lat,
            'longitude' => $lng,
            'hazards'   => $hazards,
            'overall'   => $overall,
        ]);
    }

    private function geometryContains(?array $geometry, float $lat, float $lng): bool
    {
        $polygons = match ($geometry['type'] ?? null) {
            'Polygon'      => [$geometry['coordinates']],
            'MultiPolygon' => $geometry['coordinates'],
            default        => [],
        };
        foreach ($polygons as $rings) {
            if (! $rings || ! $this->ringContains($rings[0], $lat, $lng)) {
                continue;
            }
            $inHole = false;
            foreach (array_slice($rings, 1) as $hole) {
                if ($this->ringContains($hole, $lat, $lng)) {
                    $inHole = true;
                    break;
                }
            }
            if (! $inHole) {
                return true;
            }
        }
        return false;
    }

    private function ringContains(array $ring, float $lat, float $lng): bool
    {
        $inside = false;
        for ($i = 0, $j = count($ring) - 1; $i < count($ring); $j = $i++) {
            [$xi, $yi] = $ring[$i];
            [$xj, $yj] = $ring[$j];
            if (($yi > $lat) !== ($yj > $lat)
                && $lng < ($xj - $xi) * ($lat - $yi) / ($yj - $yi) + $xi) {
                $inside = ! $inside;
            }
        }
        return $inside;
    }

    /** Barangay boundary polygons */
    public function landscapeLayers(): JsonResponse
    {
        return $this->success(['type' => 'FeatureCollection', 'features' => []]);
    }
}
