<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
class BuildingType extends Model {
    protected $primaryKey = 'building_type_id';
    protected $fillable = ['type_name', 'ownership_type'];
}
