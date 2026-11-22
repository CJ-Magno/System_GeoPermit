<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePermitRequest;
use App\Http\Requests\UpdatePermitRequest;
use App\Http\Resources\PermitResource;
use App\Models\BuildingActivityLog;
use App\Models\BuildingStatus;
use App\Models\DocumentType;
use App\Models\Permit;
use App\Models\PermitDocument;
use App\Models\PermitStatus;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PermitController extends Controller
{
    use ApiResponse;

    public function index(Request $request): JsonResponse
    {
        $query = Permit::with(['building', 'permitType', 'permitStatus', 'documents.documentType', 'findings']);

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('permit_number', 'like', "%{$search}%")
                  ->orWhereHas('building', fn ($b) => $b->where('building_name', 'like', "%{$search}%"));
            });
        }

        if ($buildingId = $request->query('building_id')) {
            $query->where('building_id', $buildingId);
        }

        if ($typeId = $request->query('permit_type_id')) {
            $query->where('permit_type_id', $typeId);
        }

        if ($statusId = $request->query('permit_status_id')) {
            $query->where('permit_status_id', $statusId);
        }

        if ($statusName = $request->query('permit_status')) {
            $query->whereHas('permitStatus', fn ($q) => $q->where('status_name', $statusName));
        }

        if ($request->boolean('expired')) {
            $query->whereNotNull('expiry_date')->where('expiry_date', '<', now());
        }

        $perPage = min((int) $request->query('per_page', 15), 100);
        $permits = $query->orderBy('permit_number')->paginate($perPage);

        return $this->success([
            'data' => PermitResource::collection($permits->items()),
            'meta' => [
                'total'        => $permits->total(),
                'per_page'     => $permits->perPage(),
                'current_page' => $permits->currentPage(),
                'last_page'    => $permits->lastPage(),
            ],
        ]);
    }

    public function store(StorePermitRequest $request): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot create permit records.');
        }

        $validated = $request->validated();
        $documentIds = $validated['documents'] ?? [];
        unset($validated['documents']);

        if (empty($validated['permit_number'])) {
            do {
                $validated['permit_number'] = 'BP-' . date('Y') . '-' . str_pad(random_int(1, 9999), 3, '0', STR_PAD_LEFT);
            } while (Permit::where('permit_number', $validated['permit_number'])->exists());
        }

        if (empty($validated['permit_status_id'])) {
            $defaultStatus = PermitStatus::where('status_name', 'Incomplete')->first()
                ?? PermitStatus::first();
            $validated['permit_status_id'] = $defaultStatus?->permit_status_id;
        }

        $permit = Permit::create(array_merge(
            $validated,
            ['recorded_by' => $request->user()->user_id]
        ));

        if ($documentIds) {
            $now = now();
            $permit->documents()->createMany(
                array_map(fn ($id) => [
                    'document_type_id'    => $id,
                    'verification_status' => 'On File',
                    'date_submitted'      => $now,
                    'uploaded_by'         => $request->user()->user_id,
                    'uploaded_at'         => $now,
                ], $documentIds)
            );
        }

        $permit->load(['building', 'permitType', 'permitStatus']);

        BuildingActivityLog::write($request->user()->user_id, 'permit_added', [
            'building_id' => $permit->building_id,
            'entity_type' => 'permit',
            'description' => 'Permit ' . $permit->permit_number . ' added',
        ]);

        return $this->created(new PermitResource($permit), 'Permit created successfully.');
    }

    public function show(int $id): JsonResponse
    {
        $permit = Permit::with([
            'building.barangay', 'permitType', 'permitStatus',
            'recordedBy', 'documents.documentType', 'documents.uploadedBy',
            'complianceChecks.checkedBy', 'findings.reportedBy', 'findings.resolvedBy',
            'noticeLogs',
        ])->find($id);

        if (! $permit) {
            return $this->notFound('Permit not found.');
        }

        // Keep status accurate whenever the permit is viewed
        $this->syncPermitStatus($permit);
        $permit->refresh()->load([
            'building.barangay', 'permitType', 'permitStatus',
            'recordedBy', 'documents.documentType', 'documents.uploadedBy',
            'complianceChecks.checkedBy', 'findings.reportedBy', 'findings.resolvedBy',
        ]);

        return $this->success(new PermitResource($permit));
    }

    public function update(UpdatePermitRequest $request, int $id): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify permit records.');
        }

        $permit = Permit::find($id);

        if (! $permit) {
            return $this->notFound('Permit not found.');
        }

        $permit->update($request->validated());
        $permit->load(['building', 'permitType', 'permitStatus']);

        BuildingActivityLog::write($request->user()->user_id, 'permit_updated', [
            'building_id' => $permit->building_id,
            'entity_type' => 'permit',
            'description' => 'Permit ' . $permit->permit_number . ' updated',
        ]);

        return $this->success(new PermitResource($permit), 'Permit updated successfully.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        if (! $request->user()->canEdit()) {
            return $this->forbidden();
        }

        $permit = Permit::find($id);

        if (! $permit) {
            return $this->notFound('Permit not found.');
        }

        $permit->delete();

        return $this->success(null, 'Permit deleted successfully.');
    }

    public function upsertDocument(Request $request, int $permitId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify document records.');
        }

        $permit = Permit::find($permitId);
        if (! $permit) {
            return $this->notFound('Permit not found.');
        }

        $data = $request->validate([
            'document_type_id'    => 'required|exists:document_types,document_type_id',
            'verification_status' => 'required|string|in:On File,For Verification,Rejected',
        ]);

        $doc = PermitDocument::updateOrCreate(
            ['permit_id' => $permitId, 'document_type_id' => $data['document_type_id']],
            [
                'verification_status' => $data['verification_status'],
                'date_submitted'      => now(),
                'uploaded_by'         => $request->user()->user_id,
                'uploaded_at'         => now(),
            ]
        );

        $this->syncPermitStatus($permit);

        $doc->load('documentType');
        $docName = $doc->documentType?->document_name ?? 'Document';
        BuildingActivityLog::write($request->user()->user_id, 'doc_updated', [
            'building_id' => $permit->building_id,
            'entity_type' => 'document',
            'description' => $docName . ' marked ' . $data['verification_status'],
        ]);

        return $this->success($doc, 'Document status updated.');
    }

    public function bulkMarkOnFile(Request $request, int $permitId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify document records.');
        }

        $permit = Permit::find($permitId);
        if (! $permit) {
            return $this->notFound('Permit not found.');
        }

        $requiredTypes = DocumentType::where('is_required', true)->get();
        $now    = now();
        $userId = $request->user()->user_id;

        foreach ($requiredTypes as $type) {
            PermitDocument::updateOrCreate(
                ['permit_id' => $permitId, 'document_type_id' => $type->document_type_id],
                [
                    'verification_status' => 'On File',
                    'date_submitted'      => $now,
                    'uploaded_by'         => $userId,
                    'uploaded_at'         => $now,
                ]
            );
        }

        $this->syncPermitStatus($permit);

        return $this->success(null, 'All required documents marked as On File.');
    }

    private function syncPermitStatus(Permit $permit): void
    {
        // Never override terminal statuses set by MEO staff
        $lockedStatuses = ['Expired', 'Revoked', 'No permit record'];
        if (in_array($permit->permitStatus?->status_name, $lockedStatuses)) {
            return;
        }

        $requiredTotal = DocumentType::where('is_required', true)->count();

        if ($requiredTotal === 0) {
            return;
        }

        $onFileCount = PermitDocument::where('permit_id', $permit->permit_id)
            ->where('verification_status', 'On File')
            ->whereHas('documentType', fn ($q) => $q->where('is_required', true))
            ->count();

        $anySubmitted = PermitDocument::where('permit_id', $permit->permit_id)
            ->whereHas('documentType', fn ($q) => $q->where('is_required', true))
            ->count();

        if ($onFileCount >= $requiredTotal) {
            $targetStatus = 'Compliant';
        } elseif ($anySubmitted > 0) {
            $targetStatus = 'For Review';
        } else {
            $targetStatus = 'Incomplete';
        }

        $status = PermitStatus::where('status_name', $targetStatus)->first();
        if ($status && $permit->permit_status_id !== $status->permit_status_id) {
            $permit->update(['permit_status_id' => $status->permit_status_id]);
        }

        $this->syncBuildingStatus($permit);
    }

    private function syncBuildingStatus(Permit $permit): void
    {
        $building = $permit->building;
        if (! $building) {
            return;
        }

        // Don't override statuses that MEO staff set intentionally
        $locked = ['Under Construction', 'Under Renovation', 'Condemned'];
        if (in_array($building->buildingStatus?->status_name, $locked)) {
            return;
        }

        $hasCompliant = Permit::where('building_id', $building->building_id)
            ->whereNull('deleted_at')
            ->whereHas('permitStatus', fn ($q) => $q->where('status_name', 'Compliant'))
            ->exists();

        if (! $hasCompliant) {
            return;
        }

        // Prefer "Active"; fall back to "Verified" if that's what exists in the DB
        $target = BuildingStatus::where('status_name', 'Active')->first()
            ?? BuildingStatus::where('status_name', 'Verified')->first();

        if ($target && $building->building_status_id !== $target->building_status_id) {
            $building->update(['building_status_id' => $target->building_status_id]);
        }
    }

    public function storeFind(Request $request, int $permitId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot create findings.');
        }

        $permit = Permit::find($permitId);
        if (! $permit) {
            return $this->notFound('Permit not found.');
        }

        $data = $request->validate([
            'description'   => 'required|string|max:1000',
            'severity'      => 'required|string|in:Critical,Major,Minor',
            'deadline_date' => 'nullable|date',
            'warning_level' => 'nullable|string|in:First Warning,Second Warning,Final Warning',
        ]);

        $finding = \App\Models\PermitFinding::create(array_merge($data, [
            'permit_id'   => $permitId,
            'status'      => 'Open',
            'reported_by' => $request->user()->user_id,
            'reported_at' => now(),
        ]));

        BuildingActivityLog::write($request->user()->user_id, 'finding_added', [
            'building_id' => $permit->building_id,
            'entity_type' => 'finding',
            'description' => ($data['severity'] ?? 'Finding') . ': ' . \Illuminate\Support\Str::limit($data['description'], 60),
        ]);

        return $this->created($finding, 'Finding recorded.');
    }

    public function updateFind(Request $request, int $findingId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot modify findings.');
        }

        $finding = \App\Models\PermitFinding::find($findingId);
        if (! $finding) {
            return $this->notFound('Finding not found.');
        }

        $data = $request->validate([
            'description'   => 'sometimes|string|max:1000',
            'severity'      => 'sometimes|string|in:Critical,Major,Minor',
            'deadline_date' => 'nullable|date',
            'warning_level' => 'nullable|string|in:First Warning,Second Warning,Final Warning',
        ]);

        $finding->update($data);
        return $this->success($finding, 'Finding updated.');
    }

    public function resolveFind(Request $request, int $findingId): JsonResponse
    {
        if ($request->user()->isPersonnel()) {
            return $this->forbidden('Personnel accounts cannot resolve findings.');
        }

        $finding = \App\Models\PermitFinding::find($findingId);

        if (! $finding) {
            return $this->notFound('Finding not found.');
        }

        $finding->load('permit');
        $finding->update([
            'status'           => 'Resolved',
            'resolved_by'      => $request->user()->user_id,
            'resolved_at'      => now(),
            'resolution_notes' => $request->input('resolution_notes'),
        ]);

        BuildingActivityLog::write($request->user()->user_id, 'finding_resolved', [
            'building_id' => $finding->permit?->building_id,
            'entity_type' => 'finding',
            'description' => 'Finding resolved: ' . \Illuminate\Support\Str::limit($finding->description, 60),
        ]);

        return $this->success($finding, 'Finding resolved.');
    }
}
