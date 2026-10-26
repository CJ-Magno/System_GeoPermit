<?php

namespace App\Http\Controllers;

use App\Models\Building;
use App\Models\BuildingActivityLog;
use Illuminate\Http\Request;

class BuildingController extends Controller
{
    public function index(Request $request)
    {
        $query = Building::with(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments'])
            ->withCount('permits');

        if ($search = $request->get('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('building_name', 'like', "%$search%")
                  ->orWhere('building_code', 'like', "%$search%");
            });
        }

        if ($barangayId = $request->get('barangay_id')) {
            $query->where('barangay_id', $barangayId);
        }

        if ($typeId = $request->get('building_type_id')) {
            $query->where('building_type_id', $typeId);
        }

        $buildings = $query->orderBy('building_code')->paginate(15);

        $buildings->getCollection()->transform(fn($b) => $this->formatBuilding($b));

        return response()->json([
            'data' => $buildings->items(),
            'meta' => [
                'current_page' => $buildings->currentPage(),
                'last_page' => $buildings->lastPage(),
                'total' => $buildings->total(),
                'per_page' => $buildings->perPage(),
            ],
        ]);
    }

    public function show($id)
    {
        $building = Building::with([
            'barangay', 'buildingType', 'buildingStatus',
            'hazardAssessments.hazardType',
            'landscapeFeatures',
            'activityLogs.user',
            'permits.permitType', 'permits.permitStatus',
        ])->findOrFail($id);

        return response()->json($this->formatBuilding($building, true));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'building_name' => 'required|string|max:255',
            'building_type_id' => 'required|exists:building_types,building_type_id',
            'building_status_id' => 'required|exists:building_statuses,building_status_id',
            'barangay_id' => 'required|exists:barangays,barangay_id',
            'street_address' => 'nullable|string',
            'managing_office' => 'nullable|string',
            'year_built' => 'nullable|integer|min:1900|max:2099',
            'description' => 'nullable|string',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'elevation_m' => 'nullable|numeric',
            'coordinate_source' => 'nullable|string|max:50',
        ]);

        $data['building_code'] = $this->generateCode();
        $data['created_by'] = $request->user()->user_id;

        $building = Building::create($data);

        BuildingActivityLog::create([
            'building_id' => $building->building_id,
            'user_id' => $request->user()->user_id,
            'action' => 'Created building record',
        ]);

        return response()->json($this->formatBuilding($building->load(['barangay', 'buildingType', 'buildingStatus'])), 201);
    }

    public function update(Request $request, $id)
    {
        $building = Building::findOrFail($id);

        $data = $request->validate([
            'building_name' => 'sometimes|required|string|max:255',
            'building_type_id' => 'sometimes|required|exists:building_types,building_type_id',
            'building_status_id' => 'sometimes|required|exists:building_statuses,building_status_id',
            'barangay_id' => 'sometimes|required|exists:barangays,barangay_id',
            'street_address' => 'nullable|string',
            'managing_office' => 'nullable|string',
            'year_built' => 'nullable|integer|min:1900|max:2099',
            'description' => 'nullable|string',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'elevation_m' => 'nullable|numeric',
            'coordinate_source' => 'nullable|string|max:50',
        ]);

        $old = $building->getAttributes();
        $building->update($data);

        BuildingActivityLog::create([
            'building_id' => $building->building_id,
            'user_id' => $request->user()->user_id,
            'action' => 'Updated building record',
            'old_values' => array_intersect_key($old, $data),
            'new_values' => $data,
        ]);

        return response()->json($this->formatBuilding($building->load(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments'])));
    }

    public function geojson(Request $request)
    {
        $buildings = Building::with(['barangay', 'buildingType', 'buildingStatus', 'hazardAssessments'])
            ->whereNotNull('latitude')
            ->whereNotNull('longitude')
            ->get();

        $features = $buildings->map(fn($b) => [
            'type' => 'Feature',
            'geometry' => ['type' => 'Point', 'coordinates' => [$b->longitude, $b->latitude]],
            'properties' => [
                'building_id' => $b->building_id,
                'building_code' => $b->building_code,
                'building_name' => $b->building_name,
                'building_type' => $b->buildingType?->type_name,
                'building_status' => $b->buildingStatus?->status_name,
                'barangay_id' => $b->barangay_id,
                'barangay_name' => $b->barangay?->barangay_name,
                'risk_level' => $b->risk_level,
            ],
        ]);

        return response()->json(['type' => 'FeatureCollection', 'features' => $features]);
    }

    private function formatBuilding(Building $b, bool $full = false): array
    {
        $data = [
            'building_id' => $b->building_id,
            'building_code' => $b->building_code,
            'building_name' => $b->building_name,
            'building_type_id' => $b->building_type_id,
            'building_type' => $b->buildingType?->type_name,
            'building_status_id' => $b->building_status_id,
            'building_status' => $b->buildingStatus?->status_name,
            'barangay_id' => $b->barangay_id,
            'barangay_name' => $b->barangay?->barangay_name,
            'street_address' => $b->street_address,
            'managing_office' => $b->managing_office,
            'year_built' => $b->year_built,
            'description' => $b->description,
            'latitude' => $b->latitude,
            'longitude' => $b->longitude,
            'elevation_m' => $b->elevation_m,
            'coordinate_source' => $b->coordinate_source,
            'risk_level' => $b->risk_level,
            'created_at' => $b->created_at,
            'updated_at' => $b->updated_at,
        ];

        if ($full) {
            $data['hazards'] = $b->hazardAssessments?->map(fn($h) => [
                'hazard_assessment_id' => $h->hazard_assessment_id,
                'hazard_type' => $h->hazardType?->hazard_name,
                'hazard_level' => $h->hazard_level,
                'dataset_name' => $h->dataset_name,
                'assessment_date' => $h->assessment_date,
                'assessment_notes' => $h->assessment_notes,
            ]);
            $data['landscape'] = $b->landscapeFeatures;
            $data['activity'] = $b->activityLogs?->sortByDesc('created_at')->map(fn($l) => [
                'log_id' => $l->log_id,
                'user_name' => $l->user_name,
                'action' => $l->action,
                'entity_type' => $l->entity_type,
                'created_at' => $l->created_at,
            ]);
            $data['permits'] = $b->permits?->map(fn($p) => [
                'permit_id' => $p->permit_id,
                'permit_number' => $p->permit_number,
                'permit_type' => $p->permitType?->type_name,
                'permit_status' => $p->permitStatus?->status_name,
                'issue_date' => $p->issue_date,
                'expiry_date' => $p->expiry_date,
            ]);
        }

        return $data;
    }

    private function generateCode(): string
    {
        $max = Building::max('building_id') ?? 0;
        return 'GP-' . str_pad($max + 1, 4, '0', STR_PAD_LEFT);
    }
}
