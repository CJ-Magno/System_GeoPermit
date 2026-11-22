<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Normalize permit_statuses to exact expected casing
        $permitMap = [
            'for review'  => 'For Review',
            'verified'    => 'Verified',
            'expired'     => 'Expired',
            'revoked'     => 'Revoked',
            'compliant'   => 'Verified',
            'incomplete'  => 'For Review',
            'pending'     => 'For Review',
        ];

        foreach ($permitMap as $lower => $correct) {
            DB::table('permit_statuses')
                ->whereRaw('LOWER(status_name) = ?', [$lower])
                ->where('status_name', '!=', $correct)
                ->update(['status_name' => $correct]);
        }

        // If duplicates created by the above (e.g. two "For Review" rows), merge them
        $this->mergePermitStatus('For Review');
        $this->mergePermitStatus('Verified');
        $this->mergePermitStatus('Expired');
        $this->mergePermitStatus('Revoked');

        // Normalize building_statuses
        $buildingMap = [
            'for review'  => 'For Review',
            'verified'    => 'Verified',
            'for assessment' => 'For Review',
            'needs review'   => 'For Review',
        ];

        foreach ($buildingMap as $lower => $correct) {
            DB::table('building_statuses')
                ->whereRaw('LOWER(status_name) = ?', [$lower])
                ->where('status_name', '!=', $correct)
                ->update(['status_name' => $correct]);
        }

        $this->mergeBuildingStatus('For Review');
        $this->mergeBuildingStatus('Verified');
    }

    private function mergePermitStatus(string $name): void
    {
        $rows = DB::table('permit_statuses')->where('status_name', $name)->orderBy('permit_status_id')->get();
        if ($rows->count() <= 1) return;

        $keep = $rows->first();
        $duplicates = $rows->skip(1)->pluck('permit_status_id');

        DB::table('permits')
            ->whereIn('permit_status_id', $duplicates)
            ->update(['permit_status_id' => $keep->permit_status_id]);

        DB::table('permit_statuses')->whereIn('permit_status_id', $duplicates)->delete();
    }

    private function mergeBuildingStatus(string $name): void
    {
        $rows = DB::table('building_statuses')->where('status_name', $name)->orderBy('building_status_id')->get();
        if ($rows->count() <= 1) return;

        $keep = $rows->first();
        $duplicates = $rows->skip(1)->pluck('building_status_id');

        DB::table('buildings')
            ->whereIn('building_status_id', $duplicates)
            ->update(['building_status_id' => $keep->building_status_id]);

        DB::table('building_statuses')->whereIn('building_status_id', $duplicates)->delete();
    }

    public function down(): void {}
};
