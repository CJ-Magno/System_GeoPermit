<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BuildingDocument extends Model
{
    protected $primaryKey = 'building_document_id';

    protected $fillable = [
        'building_id', 'document_type_id', 'verification_status',
        'date_submitted', 'uploaded_by', 'uploaded_at', 'remarks',
    ];

    protected $casts = [
        'date_submitted' => 'date',
        'uploaded_at'    => 'datetime',
    ];

    public function documentType()
    {
        return $this->belongsTo(DocumentType::class, 'document_type_id', 'document_type_id');
    }
}
