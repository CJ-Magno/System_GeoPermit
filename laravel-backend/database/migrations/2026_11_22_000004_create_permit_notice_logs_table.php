<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('permit_notice_logs', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('permit_id');
            $table->tinyInteger('notice_level'); // 1=First, 2=Second, 3=Third, 4=Final
            $table->timestamp('sent_at');
            $table->date('next_due_at')->nullable(); // null for Final Notice

            $table->foreign('permit_id')
                  ->references('permit_id')
                  ->on('permits')
                  ->cascadeOnDelete();

            // One notice level per permit — prevents duplicates at DB level
            $table->unique(['permit_id', 'notice_level']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('permit_notice_logs');
    }
};
