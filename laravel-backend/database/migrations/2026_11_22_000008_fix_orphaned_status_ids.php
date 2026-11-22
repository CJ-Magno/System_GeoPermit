<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $forReviewPermitId = DB::table('permit_statuses')
            ->where('status_name', 'For Review')->value('permit_status_id');

        if ($forReviewPermitId) {
            $validPermitIds = DB::table('permit_statuses')->pluck('permit_status_id')->toArray();
            DB::table('permits')
                ->whereNull('deleted_at')
                ->where(function ($q) use ($validPermitIds) {
                    $q->whereNull('permit_status_id')
                      ->orWhereNotIn('permit_status_id', $validPermitIds);
                })
                ->update(['permit_status_id' => $forReviewPermitId]);
        }

        $forReviewBuildingId = DB::table('building_statuses')
            ->where('status_name', 'For Review')->value('building_status_id');

        if ($forReviewBuildingId) {
            $validBuildingIds = DB::table('building_statuses')->pluck('building_status_id')->toArray();
            DB::table('buildings')
                ->whereNull('deleted_at')
                ->where(function ($q) use ($validBuildingIds) {
                    $q->whereNull('building_status_id')
                      ->orWhereNotIn('building_status_id', $validBuildingIds);
                })
                ->update(['building_status_id' => $forReviewBuildingId]);
        }
    }

    public function down(): void {}
};
