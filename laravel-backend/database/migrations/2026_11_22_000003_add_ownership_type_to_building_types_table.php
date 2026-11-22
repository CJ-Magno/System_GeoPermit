<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('building_types', function (Blueprint $table) {
            // Allow per-ownership duplicates (e.g. "Educational Building" for both Public & Private)
            $table->dropUnique(['type_name']);
            $table->string('ownership_type', 10)->nullable()->after('type_name');
        });

        // Public building types
        $public = [
            'Government Building',
            'Educational Building',
            'Healthcare Building',
            'Public Safety Building',
            'Cultural and Community Building',
            'Emergency and Disaster Management Building',
            'Public Market and Transport Building',
            'Recreational Building',
            'Other',
        ];

        foreach ($public as $name) {
            DB::table('building_types')->insertOrIgnore([
                'type_name'      => $name,
                'ownership_type' => 'Public',
                'created_at'     => now(),
                'updated_at'     => now(),
            ]);
        }

        // Private building types
        $private = [
            'Residential Building',
            'Commercial Building',
            'Industrial Building',
            'Educational Building',
            'Healthcare Building',
            'Hospitality Building',
            'Recreational Building',
            'Other',
        ];

        foreach ($private as $name) {
            DB::table('building_types')->insertOrIgnore([
                'type_name'      => $name,
                'ownership_type' => 'Private',
                'created_at'     => now(),
                'updated_at'     => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Remove inserted typed rows
        DB::table('building_types')
            ->whereIn('ownership_type', ['Public', 'Private'])
            ->delete();

        Schema::table('building_types', function (Blueprint $table) {
            $table->dropColumn('ownership_type');
            $table->unique('type_name');
        });
    }
};
