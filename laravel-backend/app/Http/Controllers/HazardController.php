<?php

namespace App\Http\Controllers;

use App\Models\HazardLayer;
use App\Models\HazardType;
use Illuminate\Http\Request;

class HazardController extends Controller
{
    public function layers(Request $request)
    {
        $hazardType = $request->get('hazard_type', 'flood');

        $layer = HazardLayer::whereHas('hazardType', fn($q) => $q->where('hazard_name', 'ilike', $hazardType))
            ->where('is_active', true)
            ->latest()
            ->first();

        if (!$layer) {
            return response()->json(['type' => 'FeatureCollection', 'features' => []]);
        }

        return response()->json(json_decode($layer->geojson, true) ?? ['type' => 'FeatureCollection', 'features' => []]);
    }

    public function barangayBoundaries()
    {
        // Returns an empty GeoJSON if no boundaries stored; front-end handles gracefully
        return response()->json(['type' => 'FeatureCollection', 'features' => []]);
    }
}
