<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('building_documents', function (Blueprint $table) {
            $table->id('building_document_id');
            $table->foreignId('building_id')->constrained('buildings', 'building_id')->cascadeOnDelete();
            $table->foreignId('document_type_id')->constrained('document_types', 'document_type_id');
            $table->string('verification_status', 50)->default('On File');
            $table->date('date_submitted')->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->timestamp('uploaded_at')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('building_documents');
    }
};
