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

    public function autoSummary(): JsonResponse
    {
        $now       = now();
        $curStart  = $now->copy()->startOfMonth();
        $curEnd    = $now->copy()->endOfMonth();
        $prevStart = $now->copy()->subMonth()->startOfMonth();
        $prevEnd   = $now->copy()->subMonth()->endOfMonth();

        $trend = fn ($cur, $prev) => $cur > $prev ? 'up' : ($cur < $prev ? 'down' : 'flat');

        // Permit Compliance
        $totalPermits   = Permit::count();
        $curPermits     = Permit::whereBetween('created_at', [$curStart, $curEnd])->count();
        $prevPermits    = Permit::whereBetween('created_at', [$prevStart, $prevEnd])->count();

        // Hazard Exposure — risk_level is a PHP accessor, not a DB column; load with assessments
        $allBuildings   = Building::with('hazardAssessments')->get();
        $totalBuildings = $allBuildings->count();
        $highRisk       = $allBuildings->filter(fn ($b) => $b->risk_level === 'High')->count();
        $modHighRisk    = $allBuildings->filter(fn ($b) => $b->risk_level === 'Moderate-to-High')->count();
        $modRisk        = $allBuildings->filter(fn ($b) => $b->risk_level === 'Moderate')->count();
        $lowRisk        = $allBuildings->filter(fn ($b) => $b->risk_level === 'Low')->count();

        // Inventory
        $curBuildings   = Building::whereBetween('created_at', [$curStart, $curEnd])->count();
        $prevBuildings  = Building::whereBetween('created_at', [$prevStart, $prevEnd])->count();

        // Inspection Findings
        $openFindings     = PermitFinding::where('status', 'Open')->count();
        $resolvedFindings = PermitFinding::where('status', 'Resolved')->count();
        $curFindings      = PermitFinding::whereBetween('created_at', [$curStart, $curEnd])->count();
        $prevFindings     = PermitFinding::whereBetween('created_at', [$prevStart, $prevEnd])->count();

        return $this->success([
            'period' => [
                'current'  => $curStart->format('M Y'),
                'previous' => $prevStart->format('M Y'),
            ],
            'permit_compliance' => [
                'total'    => $totalPermits,
                'current'  => $curPermits,
                'previous' => $prevPermits,
                'trend'    => $trend($curPermits, $prevPermits),
            ],
            'hazard_exposure' => [
                'total'        => $totalBuildings,
                'high'         => $highRisk,
                'moderate_high'=> $modHighRisk,
                'moderate'     => $modRisk,
                'low'          => $lowRisk,
            ],
            'inventory_summary' => [
                'total'    => $totalBuildings,
                'current'  => $curBuildings,
                'previous' => $prevBuildings,
                'trend'    => $trend($curBuildings, $prevBuildings),
            ],
            'inspection_findings' => [
                'open'     => $openFindings,
                'resolved' => $resolvedFindings,
                'current'  => $curFindings,
                'previous' => $prevFindings,
                'trend'    => $trend($curFindings, $prevFindings),
            ],
        ]);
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

    public function download(Report $report): \Illuminate\Http\Response
    {
        $label    = str_replace('_', '-', $report->report_type);
        $filename = "{$label}_{$report->generated_at->format('Ymd_His')}.rtf";
        $params   = $report->parameters ?? [];

        $phpWord   = $this->buildWordDocument($report, $params);
        $tmpPath   = tempnam(sys_get_temp_dir(), 'geopermit_') . '.rtf';
        $objWriter = \PhpOffice\PhpWord\IOFactory::createWriter($phpWord, 'RTF');
        $objWriter->save($tmpPath);

        $content = file_get_contents($tmpPath);
        @unlink($tmpPath);

        return response($content, 200, [
            'Content-Type'        => 'application/rtf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Content-Length'      => strlen($content),
        ]);
    }

    private function buildWordDocument(Report $report, array $params): \PhpOffice\PhpWord\PhpWord
    {
        $phpWord = new \PhpOffice\PhpWord\PhpWord();
        $phpWord->setDefaultFontName('Calibri');
        $phpWord->setDefaultFontSize(11);

        $section = $phpWord->addSection([
            'marginTop'    => 1080,
            'marginBottom' => 1080,
            'marginLeft'   => 1260,
            'marginRight'  => 1260,
        ]);

        // ── Letterhead ──────────────────────────────────────────────
        $headerTable = $section->addTable(['borderSize' => 0, 'cellMargin' => 60]);
        $headerTable->addRow(1200);

        // Left cell – municipal seal logo
        $leftCell = $headerTable->addCell(1500, ['valign' => 'center']);
        $logoPath = public_path('meo-logo.png');
        if (file_exists($logoPath)) {
            $embedPath = $logoPath;
            if (function_exists('imagecreatefrompng')) {
                $src = @imagecreatefrompng($logoPath);
                if ($src !== false) {
                    $lw = imagesx($src);
                    $lh = imagesy($src);
                    $canvas = imagecreatetruecolor($lw, $lh);
                    imagefill($canvas, 0, 0, imagecolorallocate($canvas, 255, 255, 255));
                    imagecopy($canvas, $src, 0, 0, 0, 0, $lw, $lh);
                    imagedestroy($src);
                    $embedPath = sys_get_temp_dir() . '/geo_logo_' . uniqid() . '.png';
                    imagepng($canvas, $embedPath);
                    imagedestroy($canvas);
                    register_shutdown_function(fn () => @unlink($embedPath));
                }
            }
            $leftCell->addImage($embedPath, [
                'width'     => 85,
                'height'    => 85,
                'alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER,
            ]);
        }

        // Right cell – office text
        $rightCell = $headerTable->addCell(8000, ['valign' => 'center']);
        $rightCell->addText('Republic of the Philippines', ['size' => 9, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER]);
        $rightCell->addText('Province of Oriental Mindoro', ['size' => 9, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER]);
        $rightCell->addText('Municipality of Bongabong', ['bold' => true, 'size' => 13, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER]);
        $rightCell->addText('MUNICIPAL ENGINEERING OFFICE', ['bold' => true, 'size' => 14, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER]);
        $rightCell->addText('GeoPermit – Building Permit Management System', ['size' => 9, 'italic' => true, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER]);

        // Divider line
        $section->addText('', [], []);
        $divTable = $section->addTable();
        $divTable->addRow(20);
        $divTable->addCell(null, ['borderBottomSize' => 12, 'borderBottomColor' => '000000']);
        $section->addText('', [], []);

        // ── Report title + meta ──────────────────────────────────────
        $titles = [
            'permit_compliance' => 'PERMIT COMPLIANCE SUMMARY',
            'inventory_summary' => 'BUILDING INVENTORY SUMMARY',
            'building_inventory'=> 'BUILDING INVENTORY SUMMARY',
            'hazard_exposure'   => 'HAZARD EXPOSURE REPORT',
            'inspection_findings'=> 'INSPECTION FINDINGS LOG',
        ];
        $title = $titles[$report->report_type] ?? strtoupper(str_replace('_', ' ', $report->report_type));

        $section->addText($title, ['bold' => true, 'size' => 16, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER, 'spaceAfter' => 60]);
        $section->addText(
            'Date Generated: ' . $report->generated_at->format('F d, Y  h:i A'),
            ['size' => 9, 'color' => '000000'],
            ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::CENTER, 'spaceAfter' => 200]
        );

        // ── Summary box ──────────────────────────────────────────────
        [$rows, $summary] = $this->fetchReportData($report->report_type, $params);

        if (!empty($summary)) {
            $section->addText('SUMMARY', ['bold' => true, 'size' => 10, 'color' => '000000'], ['spaceAfter' => 80]);
            $sumTable = $section->addTable([
                'borderSize'  => 6,
                'borderColor' => 'BFDBFE',
                'cellMarginTop'    => 80,
                'cellMarginBottom' => 80,
                'cellMarginLeft'   => 160,
                'cellMarginRight'  => 160,
            ]);
            $perRow = 3;
            $chunks = array_chunk($summary, $perRow);
            foreach ($chunks as $chunk) {
                $sumTable->addRow();
                foreach ($chunk as $item) {
                    $cell = $sumTable->addCell(3100, ['bgColor' => 'EFF6FF']);
                    $cell->addText($item['label'], ['size' => 8, 'color' => '000000', 'bold' => true]);
                    $cell->addText((string) $item['value'], ['size' => 16, 'bold' => true, 'color' => '000000']);
                }
                // Pad last row
                $pad = $perRow - count($chunk);
                for ($i = 0; $i < $pad; $i++) {
                    $sumTable->addCell(3100, ['bgColor' => 'F9FAFB']);
                }
            }
            $section->addText('', [], ['spaceAfter' => 160]);
        }

        // ── Data table ───────────────────────────────────────────────
        if (!empty($rows)) {
            $section->addText('RECORDS', ['bold' => true, 'size' => 10, 'color' => '000000'], ['spaceAfter' => 80]);

            $headers = array_keys($rows[0]);
            $colCount = count($headers);
            $colWidth = intdiv(9000, $colCount);

            $dataTable = $section->addTable([
                'borderSize'  => 6,
                'borderColor' => 'D1D5DB',
                'cellMarginTop'    => 80,
                'cellMarginBottom' => 80,
                'cellMarginLeft'   => 120,
                'cellMarginRight'  => 120,
            ]);

            // Header row
            $dataTable->addRow(400);
            foreach ($headers as $h) {
                $cell = $dataTable->addCell($colWidth, ['bgColor' => '1D4ED8']);
                $cell->addText(
                    strtoupper(str_replace('_', ' ', $h)),
                    ['bold' => true, 'size' => 8, 'color' => 'FFFFFF']
                );
            }

            // Data rows
            foreach ($rows as $i => $row) {
                $bg = ($i % 2 === 0) ? 'F9FAFB' : 'FFFFFF';
                $dataTable->addRow(360);
                foreach ($row as $val) {
                    $cell = $dataTable->addCell($colWidth, ['bgColor' => $bg]);
                    $cell->addText((string) ($val ?? '—'), ['size' => 9, 'color' => '000000']);
                }
            }

            $section->addText('', [], ['spaceAfter' => 200]);
            $section->addText(
                'Total Records: ' . count($rows),
                ['size' => 9, 'italic' => true, 'color' => '000000'],
                ['spaceAfter' => 400]
            );
        }

        // ── Footer / signature ───────────────────────────────────────
        $section->addText('', [], []);
        $divTable2 = $section->addTable();
        $divTable2->addRow(20);
        $divTable2->addCell(null, ['borderTopSize' => 6, 'borderTopColor' => 'D1D5DB']);
        $section->addText('', [], []);

        $footTable = $section->addTable(['borderSize' => 0]);
        $footTable->addRow();
        $leftFoot = $footTable->addCell(4700);
        $leftFoot->addText('Prepared by:', ['size' => 9, 'color' => '000000']);
        $leftFoot->addText('', ['size' => 9]);
        $leftFoot->addText('_______________________________', ['size' => 9, 'color' => '000000']);
        $leftFoot->addText('Municipal Engineer', ['size' => 9, 'bold' => true, 'color' => '000000']);
        $leftFoot->addText('Municipal Engineering Office', ['size' => 9, 'color' => '000000']);
        $leftFoot->addText('Bongabong, Oriental Mindoro', ['size' => 9, 'color' => '000000']);

        $rightFoot = $footTable->addCell(4700);
        $rightFoot->addText('This report was generated by:', ['size' => 9, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::RIGHT]);
        $rightFoot->addText('GeoPermit System', ['size' => 9, 'bold' => true, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::RIGHT]);
        $rightFoot->addText($report->generated_at->format('M d, Y'), ['size' => 9, 'color' => '000000'], ['alignment' => \PhpOffice\PhpWord\SimpleType\Jc::RIGHT]);

        return $phpWord;
    }

    private function fetchReportData(string $type, array $params): array
    {
        $bid  = $params['building_id']      ?? null;
        $brid = $params['barangay_id']      ?? null;
        $btid = $params['building_type_id'] ?? null;
        $psid = $params['permit_status_id'] ?? null;
        $df   = $params['date_from']        ?? null;
        $dt   = $params['date_to']          ?? null;
        $rl   = $params['risk_level']       ?? null;
        $bn   = $params['building_name']    ?? null;

        switch ($type) {
            case 'building_inventory':
            case 'inventory_summary':
                $buildings = Building::with(['buildingType', 'barangay', 'buildingStatus'])
                    ->when($brid, fn ($q) => $q->where('barangay_id', $brid))
                    ->when($bid,  fn ($q) => $q->where('building_id', $bid))
                    ->when($bn,   fn ($q) => $q->where('building_name', 'like', "%{$bn}%"))
                    ->when($btid, fn ($q) => $q->where('building_type_id', $btid))
                    ->get();

                $byType   = $buildings->groupBy(fn ($b) => $b->buildingType?->type_name ?? 'Unknown');
                $byStatus = $buildings->groupBy(fn ($b) => $b->buildingStatus?->status_name ?? 'Unknown');

                $summary = [
                    ['label' => 'Total Buildings',    'value' => $buildings->count()],
                    ['label' => 'Building Types',      'value' => $byType->count()],
                    ['label' => 'Barangays Covered',   'value' => $buildings->pluck('barangay_id')->unique()->count()],
                ];
                foreach ($byStatus as $status => $group) {
                    $summary[] = ['label' => $status, 'value' => $group->count()];
                }

                $rows = $buildings->map(fn ($b) => [
                    'Building Code' => $b->building_code,
                    'Building Name' => $b->building_name,
                    'Barangay'      => $b->barangay?->barangay_name ?? '—',
                    'Type'          => $b->buildingType?->type_name ?? '—',
                    'Status'        => $b->buildingStatus?->status_name ?? '—',
                ])->toArray();

                return [$rows, $summary];

            case 'hazard_exposure':
                $buildings = Building::with(['hazardAssessments.hazardType', 'barangay'])
                    ->when($brid, fn ($q) => $q->where('barangay_id', $brid))
                    ->when($bid,  fn ($q) => $q->where('building_id', $bid))
                    ->when($bn,   fn ($q) => $q->where('building_name', 'like', "%{$bn}%"))
                    ->get()
                    ->when($rl, fn ($c) => $c->filter(fn ($b) => $b->risk_level === $rl));

                $byRisk = $buildings->groupBy(fn ($b) => $b->risk_level ?? 'No Data');
                $summary = [['label' => 'Total Buildings', 'value' => $buildings->count()]];
                foreach ($byRisk as $level => $group) {
                    $summary[] = ['label' => $level . ' Risk', 'value' => $group->count()];
                }

                $rows = $buildings->map(fn ($b) => [
                    'Building Name' => $b->building_name,
                    'Barangay'      => $b->barangay?->barangay_name ?? '—',
                    'Risk Level'    => $b->risk_level ?? 'No Data',
                ])->toArray();

                return [$rows, $summary];

            case 'inspection_findings':
                $open     = PermitFinding::where('status', 'Open')->count();
                $resolved = PermitFinding::where('status', 'Resolved')->count();
                $summary  = [
                    ['label' => 'Open Findings',     'value' => $open],
                    ['label' => 'Resolved Findings', 'value' => $resolved],
                    ['label' => 'Total Findings',    'value' => $open + $resolved],
                ];

                $permits = Permit::with(['building', 'permitStatus', 'findings'])
                    ->whereHas('findings')
                    ->when($brid, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('barangay_id', $brid)))
                    ->when($bid,  fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_id', $bid)))
                    ->when($bn,   fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_name', 'like', "%{$bn}%")))
                    ->get();

                $rows = $permits->map(fn ($p) => [
                    'Permit Number' => $p->permit_number,
                    'Building'      => $p->building?->building_name ?? '—',
                    'Status'        => $p->permitStatus?->status_name ?? '—',
                    'Open Findings' => $p->findings->where('status', 'Open')->count(),
                    'Resolved'      => $p->findings->where('status', 'Resolved')->count(),
                ])->toArray();

                return [$rows, $summary];

            default: // permit_compliance
                $permits = Permit::with(['permitType', 'permitStatus', 'building'])
                    ->when($brid, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('barangay_id', $brid)))
                    ->when($df,   fn ($q) => $q->where('issue_date', '>=', $df))
                    ->when($dt,   fn ($q) => $q->where('issue_date', '<=', $dt))
                    ->when($bid,  fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_id', $bid)))
                    ->when($bn,   fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_name', 'like', "%{$bn}%")))
                    ->when($btid, fn ($q) => $q->whereHas('building', fn ($b) => $b->where('building_type_id', $btid)))
                    ->when($psid, fn ($q) => $q->where('permit_status_id', $psid))
                    ->get();

                $byStatus = $permits->groupBy(fn ($p) => $p->permitStatus?->status_name ?? 'Unknown');
                $summary  = [['label' => 'Total Permits', 'value' => $permits->count()]];
                foreach ($byStatus as $status => $group) {
                    $summary[] = ['label' => $status, 'value' => $group->count()];
                }

                $rows = $permits->map(fn ($p) => [
                    'Permit Number' => $p->permit_number,
                    'Building'      => $p->building?->building_name ?? '—',
                    'Type'          => $p->permitType?->type_name ?? '—',
                    'Status'        => $p->permitStatus?->status_name ?? '—',
                    'Expiry Date'   => $p->expiry_date?->toDateString() ?? '—',
                ])->toArray();

                return [$rows, $summary];
        }
    }
}
