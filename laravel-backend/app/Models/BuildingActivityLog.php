<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class BuildingActivityLog extends Model
{
    protected $primaryKey = 'log_id';
    protected $fillable = [
        'building_id', 'user_id', 'action', 'entity_type',
        'description', 'old_values', 'new_values',
    ];
    protected $casts = ['old_values' => 'array', 'new_values' => 'array'];

    public function user()     { return $this->belongsTo(User::class,     'user_id',     'user_id'); }
    public function building() { return $this->belongsTo(Building::class, 'building_id', 'building_id'); }

    public function getUserNameAttribute(): string
    {
        return $this->user ? trim($this->user->first_name . ' ' . $this->user->last_name) : 'System';
    }

    /**
     * Quick static helper used by controllers to write a log entry.
     */
    public static function write(int $userId, string $action, array $extra = []): void
    {
        static::create(array_merge(['user_id' => $userId, 'action' => $action], $extra));
    }
}
