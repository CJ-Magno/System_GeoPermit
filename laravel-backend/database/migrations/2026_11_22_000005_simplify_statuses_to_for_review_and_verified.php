<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // --- Permit statuses: merge to "For Review" + "Verified" ---
        if (! DB::table('permit_statuses')->where('status_name', 'For Review')->exists()) {
            DB::table('permit_statuses')->insert(['status_name' => 'For Review']);
        }
        if (! DB::table('permit_statuses')->where('status_name', 'Verified')->exists()) {
            DB::table('permit_statuses')->insert(['status_name' => 'Verified']);
        }

        $forReviewId = DB::table('permit_statuses')->where('status_name', 'For Review')->value('permit_status_id');
        $verifiedId  = DB::table('permit_statuses')->where('status_name', 'Verified')->value('permit_status_id');

        // Compliant → Verified
        if ($old = DB::table('permit_statuses')->where('status_name', 'Compliant')->first()) {
            DB::table('permits')->where('permit_status_id', $old->permit_status_id)->update(['permit_status_id' => $verifiedId]);
            DB::table('permit_statuses')->where('permit_status_id', $old->permit_status_id)->delete();
        }

        // Incomplete → For Review
        if ($old = DB::table('permit_statuses')->where('status_name', 'Incomplete')->first()) {
            DB::table('permits')->where('permit_status_id', $old->permit_status_id)->update(['permit_status_id' => $forReviewId]);
            DB::table('permit_statuses')->where('permit_status_id', $old->permit_status_id)->delete();
        }

        // Pending → For Review
        if ($old = DB::table('permit_statuses')->where('status_name', 'Pending')->first()) {
            DB::table('permits')->where('permit_status_id', $old->permit_status_id)->update(['permit_status_id' => $forReviewId]);
            DB::table('permit_statuses')->where('permit_status_id', $old->permit_status_id)->delete();
        }

        // --- Building statuses: merge to "For Review" + "Verified" ---
        if (! DB::table('building_statuses')->where('status_name', 'For Review')->exists()) {
            DB::table('building_statuses')->insert(['status_name' => 'For Review']);
        }
        if (! DB::table('building_statuses')->where('status_name', 'Verified')->exists()) {
            DB::table('building_statuses')->insert(['status_name' => 'Verified']);
        }

        $bForReviewId = DB::table('building_statuses')->where('status_name', 'For Review')->value('building_status_id');
        $bVerifiedId  = DB::table('building_statuses')->where('status_name', 'Verified')->value('building_status_id');

        // Needs Review / Needs review / For Assessment → For Review
        foreach (['Needs Review', 'Needs review', 'For Assessment'] as $name) {
            if ($old = DB::table('building_statuses')->where('status_name', $name)->first()) {
                DB::table('buildings')->where('building_status_id', $old->building_status_id)->update(['building_status_id' => $bForReviewId]);
                DB::table('building_statuses')->where('building_status_id', $old->building_status_id)->delete();
            }
        }

        // Active → Verified
        if ($old = DB::table('building_statuses')->where('status_name', 'Active')->first()) {
            DB::table('buildings')->where('building_status_id', $old->building_status_id)->update(['building_status_id' => $bVerifiedId]);
            DB::table('building_statuses')->where('building_status_id', $old->building_status_id)->delete();
        }
    }

    public function down(): void
    {
        DB::table('permit_statuses')->insertOrIgnore([
            ['status_name' => 'Compliant'],
            ['status_name' => 'Incomplete'],
            ['status_name' => 'Pending'],
        ]);
        DB::table('building_statuses')->insertOrIgnore([
            ['status_name' => 'Needs Review'],
            ['status_name' => 'For Assessment'],
            ['status_name' => 'Active'],
        ]);
    }
};
