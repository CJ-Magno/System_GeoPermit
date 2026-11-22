<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PermitNoticeLog extends Model
{
    public $timestamps = false;

    protected $fillable = ['permit_id', 'notice_level', 'sent_at', 'next_due_at'];

    protected $casts = [
        'sent_at'      => 'datetime',
        'next_due_at'  => 'date',
        'notice_level' => 'integer',
    ];

    public function permit()
    {
        return $this->belongsTo(Permit::class, 'permit_id', 'permit_id');
    }

    public function getNoticeLabelAttribute(): string
    {
        return match ($this->notice_level) {
            1 => 'First Notice',
            2 => 'Second Notice',
            3 => 'Third Notice',
            4 => 'Final Notice',
            default => 'Notice',
        };
    }
}
