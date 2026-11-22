<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $forReviewId = DB::table('building_statuses')->where('status_name', 'For Review')->value('building_status_id');

        // Move any buildings using legacy statuses to For Review, then delete the statuses
        foreach (['Demolished', 'Temporarily Closed', 'Inactive'] as $name) {
            if ($old = DB::table('building_statuses')->where('status_name', $name)->first()) {
                if ($forReviewId) {
                    DB::table('buildings')->where('building_status_id', $old->building_status_id)
                        ->update(['building_status_id' => $forReviewId]);
                }
                DB::table('building_statuses')->where('building_status_id', $old->building_status_id)->delete();
            }
        }
    }

    public function down(): void
    {
        DB::table('building_statuses')->insertOrIgnore([
            ['status_name' => 'Demolished'],
            ['status_name' => 'Temporarily Closed'],
        ]);
    }
};
