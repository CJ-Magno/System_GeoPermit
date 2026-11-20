<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('building_activity_logs', function (Blueprint $table) {
            // Drop the existing NOT NULL foreign key
            $table->dropForeign(['building_id']);
            // Allow NULL so non-building events (login, permit, etc.) can be stored
            $table->unsignedBigInteger('building_id')->nullable()->change();
            // Re-add FK — nullOnDelete so logs survive building deletions
            $table->foreign('building_id')->references('building_id')->on('buildings')->nullOnDelete();
            // Human-readable description for non-building events
            $table->string('description')->nullable()->after('entity_type');
        });
    }

    public function down(): void
    {
        Schema::table('building_activity_logs', function (Blueprint $table) {
            $table->dropForeign(['building_id']);
            $table->dropColumn('description');
            $table->unsignedBigInteger('building_id')->nullable(false)->change();
            $table->foreign('building_id')->references('building_id')->on('buildings')->cascadeOnDelete();
        });
    }
};
