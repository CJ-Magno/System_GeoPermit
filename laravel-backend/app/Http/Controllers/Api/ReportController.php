<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Building;
use App\Models\Permit;
use App\Models\PermitFinding;
use App\Models\Report;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    use ApiResponse;

    public function index(): JsonResponse
    {
        $reports = Report::with('generatedBy')
            ->orderByDesc('generated_at')
            ->get()
            ->map(fn ($r) => [
                'report_id'    => $r->report_id,
                'report_type'  => $r->report_type,
                'generated_at' => $r->generated_at?->toISOString(),
                'file_path'    => $r->file_path,
                'file_url'     => $r->file_url,
                'generated_by' => trim($r->generatedBy?->first_name.' '.$r->generatedBy?->last_name),
            ]);

        return $this->success($reports);
    }

    public function preview(Request $request): JsonResponse
    {
        $type           = $request->query('report_type', 'permit_compliance');
        $barangayId     = $request->query('barangay_id');
        $dateFrom       = $request->query('date_from');
        $dateTo         = $request->query('date_to');
        $buildingName   = $request->query('building_name');
        $buildingId     = $request->query('building_id');
        $buildingTypeId = $request->query('building_type_id');
        $permitStatusId = $request->query('permit_status_id');
        $riskLevel      = $request->query('risk_level');

        switch ($type) {
            case 'building_inventory':
            case 'inventory_summary':
                $buildings = Building::with(['buildingType', 'barangay', 'buildingStatus'])
                    ->when($barangayId,     fn ($q) => $q->where('barangay_id', $barangayId))
                    ->when($buildingId,     fn ($q) => $q->where('building_id', $buildingId))
                    ->when($buildingName,   fn ($q) => $q->where('building_name', 'like', "%{$buildingName}%"))
                    ->when($buildingTypeId, fn ($q) => $q->where('building_type_id', $buildingTypeId))
                    ->get();

                $chartData = $buildings->groupBy(fn ($b) => $b->buildingType?->type_name ?? 'Unknown')
                    ->map(fn ($g, $k) => ['name' => $k, 'value' => $g->count()])
                    ->values();

                return $this->success([
                    'title'      => 'Building Inventory Summary',
                    'chart_type' => 'bar',
                    'chart_data' => $chartData,
                    'table_data' => $buildings->map(fn ($b) => [
                        'building_code' => $b->building_code,
                        'building_name' => $b->building_name,
                        'barangay'      => $b->barangay?->barangay_name,
                        'type'          => $b->buildingType?->type_name,
                        'status'        => $b->buildingStatus?->status_name,
                    ]),
                ]);

            case 'hazard_exposure':
                $buildings = Building::with(['hazardAssessments.hazardType', 'barangay'])
                    ->when($barangayId,   fn ($q) => $q->where('barangay_id', $barangayId))
                    ->when($buildingId,   fn ($q) => $q->where('building_id', $buildingId))
                    ->when($buildingName, fn ($q) => $q->where('building_name', 'like', "%{$buildingName}%"))
                    ->get()
                    ->when($riskLevel, fn ($c) => $c->filter(fn ($b) => $b->risk_level === $riskLevel));

                $riskGroups = $buildings->groupBy(fn ($b) => $b->risk_level ?? 'No Data')
                    ->map(fn ($g, $k) => ['name' => $k, 'value' => $g->count()])
                    ->values();

                return $this->success([
                    'title'      => 'Hazard Exposure Report',
                    'chart_type' => 'pie',
                    'chart_data' => $riskGroups,
                    'table_data' => $buildings->map(fn ($b) => [
                        'building_name' => $b->building_name,
                        'barangay'      => $b->barangay?->barangay_name,
                        'risk_level'    => $b->risk_level ?? 'No Data',
                    ]),
                ]);

            case 'inspection_findings':
                $open     = PermitFinding::where('status', 'Open')->count();
                $resolved = PermitFinding::where('status', 'Resolved')->count();

                return $this->success([
                    'title'      => 'Inspection Findings Log',
                    'chart_type' => 'bar',
                    'chart_data' => [['name' => 'Open', 'value' => $open], ['name' => 'Resolved', 'value' => $resolved]],
                    'table_data' => Permit::with(['building', 'permitStatus', 'findings'])
                        ->whereHas('findings')
                        ->when($barangayId,   fn ($q) => $q->whereHas('building', fn ($b) => $b->where('barangay_id', $barangayId)))
                        ->when($buildingId,   fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_id', $buildingId)))
                        ->when($buildingName, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_name', 'like', "%{$buildingName}%")))
                        ->get()
                        ->map(fn ($p) => [
                            'permit_number'  => $p->permit_number,
                            'building'       => $p->building?->building_name,
                            'status'         => $p->permitStatus?->status_name,
                            'open_findings'  => $p->findings->where('status', 'Open')->count(),
                        ]),
                ]);

            default: // permit_compliance
                $permits = Permit::with(['permitType', 'permitStatus', 'building'])
                    ->when($barangayId,     fn ($q) => $q->whereHas('building', fn ($b) => $b->where('barangay_id', $barangayId)))
                    ->when($dateFrom,       fn ($q) => $q->where('issue_date', '>=', $dateFrom))
                    ->when($dateTo,         fn ($q) => $q->where('issue_date', '<=', $dateTo))
                    ->when($buildingId,     fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_id', $buildingId)))
                    ->when($buildingName,   fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_name', 'like', "%{$buildingName}%")))
                    ->when($buildingTypeId, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_type_id', $buildingTypeId)))
                    ->when($permitStatusId, fn ($q) => $q->where('permit_status_id', $permitStatusId))
                    ->get();

                $chartData = $permits->groupBy(fn ($p) => $p->permitStatus?->status_name ?? 'Unknown')
                    ->map(fn ($g, $k) => ['name' => $k, 'value' => $g->count()])
                    ->values();

                return $this->success([
                    'title'      => 'Permit Compliance Summary',
                    'chart_type' => 'pie',
                    'chart_data' => $chartData,
                    'table_data' => $permits->map(fn ($p) => [
                        'permit_number' => $p->permit_number,
                        'building'      => $p->building?->building_name,
                        'type'          => $p->permitType?->type_name,
                        'status'        => $p->permitStatus?->status_name,
                        'expiry_date'   => $p->expiry_date?->toDateString(),
                    ]),
                ]);
        }
    }

    public function generate(Request $request): JsonResponse
    {
        $report = Report::create([
            'report_type'  => $request->input('report_type', 'permit_compliance'),
            'generated_by' => $request->user()->user_id,
            'generated_at' => now(),
            'parameters'   => $request->except('report_type'),
        ]);

        return $this->created([
            'report_id'    => $report->report_id,
            'report_type'  => $report->report_type,
            'generated_at' => $report->generated_at->toISOString(),
        ], 'Report generated.');
    }

    public function download(Report $report): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $label    = str_replace('_', '-', $report->report_type);
        $filename = "{$label}_{$report->generated_at->format('Ymd_His')}.csv";

        return response()->streamDownload(function () use ($report) {
            $out = fopen('php://output', 'w');

            switch ($report->report_type) {
                case 'building_inventory':
                case 'inventory_summary':
                    fputcsv($out, ['Building Code', 'Building Name', 'Barangay', 'Type', 'Status']);
                    Building::with(['buildingType', 'barangay', 'buildingStatus'])
                        ->chunk(200, function ($rows) use ($out) {
                            foreach ($rows as $b) {
                                fputcsv($out, [
                                    $b->building_code,
                                    $b->building_name,
                                    $b->barangay?->barangay_name,
                                    $b->buildingType?->type_name,
                                    $b->buildingStatus?->status_name,
                                ]);
                            }
                        });
                    break;

                case 'hazard_exposure':
                    fputcsv($out, ['Building Name', 'Barangay', 'Risk Level']);
                    Building::with(['barangay', 'hazardAssessments'])
                        ->chunk(200, function ($rows) use ($out) {
                            foreach ($rows as $b) {
                                fputcsv($out, [
                                    $b->building_name,
                                    $b->barangay?->barangay_name,
                                    $b->risk_level ?? 'Unknown',
                                ]);
                            }
                        });
                    break;

                case 'inspection_findings':
                    fputcsv($out, ['Permit Number', 'Building', 'Status']);
                    Permit::with(['building', 'permitStatus'])->whereHas('findings')
                        ->chunk(200, function ($rows) use ($out) {
                            foreach ($rows as $p) {
                                fputcsv($out, [
                                    $p->permit_number,
                                    $p->building?->building_name,
                                    $p->permitStatus?->status_name,
                                ]);
                            }
                        });
                    break;

                default: // permit_compliance
                    fputcsv($out, ['Permit Number', 'Building', 'Type', 'Status', 'Expiry Date']);
                    $params = $report->parameters ?? [];
                    Permit::with(['permitType', 'permitStatus', 'building'])
                        ->when($params['barangay_id']      ?? null, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('barangay_id', $params['barangay_id'])))
                        ->when($params['date_from']        ?? null, fn ($q) => $q->where('issue_date', '>=', $params['date_from']))
                        ->when($params['date_to']          ?? null, fn ($q) => $q->where('issue_date', '<=', $params['date_to']))
                        ->when($params['building_id']      ?? null, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_id', $params['building_id'])))
                        ->when($params['building_name']    ?? null, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_name', 'like', "%{$params['building_name']}%")))
                        ->when($params['building_type_id'] ?? null, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_type_id', $params['building_type_id'])))
                        ->when($params['permit_status_id'] ?? null, fn ($q) => $q->where('permit_status_id', $params['permit_status_id']))
                        ->chunk(200, function ($rows) use ($out) {
                            foreach ($rows as $p) {
                                fputcsv($out, [
                                    $p->permit_number,
                                    $p->building?->building_name,
                                    $p->permitType?->type_name,
                                    $p->permitStatus?->status_name,
                                    $p->expiry_date?->toDateString(),
                                ]);
                            }
                        });
            }

            fclose($out);
        }, $filename, [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }
}
