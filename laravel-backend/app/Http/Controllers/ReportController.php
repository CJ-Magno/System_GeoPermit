<?php

namespace App\Http\Controllers;

use App\Models\Building;
use App\Models\Permit;
use App\Models\Report;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function index()
    {
        $reports = Report::with('generator')->orderByDesc('generated_at')->get();
        return response()->json($reports->map(fn($r) => [
            'report_id' => $r->report_id,
            'report_type' => $r->report_type,
            'generated_by' => $r->generator ? $r->generator->first_name.' '.$r->generator->last_name : '',
            'generated_at' => $r->generated_at,
            'file_url' => $r->file_url,
        ]));
    }

    public function preview(Request $request)
    {
        $type = $request->get('report_type', 'permit_compliance');
        $barangayId = $request->get('barangay_id');

        if ($type === 'inventory_summary') {
            $query = Building::with(['barangay', 'buildingType'])->when($barangayId, fn($q) => $q->where('barangay_id', $barangayId));
            $buildings = $query->get();
            $chartData = $buildings->groupBy(fn($b) => $b->buildingType?->type_name ?? 'Other')
                ->map(fn($g) => ['name' => $g->first()->buildingType?->type_name, 'value' => $g->count()])
                ->values();
            return response()->json([
                'title' => 'Building Inventory Summary',
                'chart_type' => 'bar',
                'chart_data' => $chartData,
                'table_data' => $buildings->take(20)->map(fn($b) => [
                    'building_code' => $b->building_code,
                    'building_name' => $b->building_name,
                    'barangay' => $b->barangay?->barangay_name,
                    'type' => $b->buildingType?->type_name,
                ]),
            ]);
        }

        if ($type === 'hazard_exposure') {
            $buildings = Building::with(['hazardAssessments', 'barangay'])
                ->when($barangayId, fn($q) => $q->where('barangay_id', $barangayId))
                ->get();
            $grouped = $buildings->groupBy(fn($b) => $b->risk_level)
                ->map(fn($g, $k) => ['name' => $k, 'value' => $g->count()])
                ->values();
            return response()->json([
                'title' => 'Hazard Exposure Report',
                'chart_type' => 'pie',
                'chart_data' => $grouped,
                'table_data' => $buildings->take(20)->map(fn($b) => [
                    'building_name' => $b->building_name,
                    'barangay' => $b->barangay?->barangay_name,
                    'risk_level' => $b->risk_level,
                ]),
            ]);
        }

        // Default: permit compliance
        $permits = Permit::with(['permitStatus', 'building.barangay'])
            ->when($barangayId, fn($q) => $q->whereHas('building', fn($bq) => $bq->where('barangay_id', $barangayId)))
            ->get();
        $grouped = $permits->groupBy(fn($p) => $p->permitStatus?->status_name ?? 'Unknown')
            ->map(fn($g, $k) => ['name' => $k, 'value' => $g->count()])
            ->values();
        return response()->json([
            'title' => 'Permit Compliance Summary',
            'chart_type' => 'pie',
            'chart_data' => $grouped,
            'table_data' => $permits->take(20)->map(fn($p) => [
                'permit_number' => $p->permit_number,
                'building' => $p->building?->building_name,
                'type' => $p->permitType?->type_name,
                'status' => $p->permitStatus?->status_name,
            ]),
        ]);
    }

    public function generate(Request $request)
    {
        $data = $request->validate(['report_type' => 'required|string']);

        $report = Report::create([
            'report_type' => $data['report_type'],
            'generated_by' => $request->user()->user_id,
            'parameters' => $request->except('report_type'),
        ]);

        return response()->json([
            'report_id' => $report->report_id,
            'report_type' => $report->report_type,
            'generated_at' => $report->generated_at,
            'file_url' => null,
        ], 201);
    }
}
