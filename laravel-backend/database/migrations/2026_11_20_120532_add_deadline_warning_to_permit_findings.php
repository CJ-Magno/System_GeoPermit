<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('permit_findings', function (Blueprint $table) {
            $table->date('deadline_date')->nullable()->after('description');
            $table->string('warning_level', 30)->nullable()->after('deadline_date'); // First Warning / Second Warning / Final Warning
        });
    }

    public function down(): void
    {
        Schema::table('permit_findings', function (Blueprint $table) {
            $table->dropColumn(['deadline_date', 'warning_level']);
        });
    }
};
