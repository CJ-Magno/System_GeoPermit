<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBuildingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canEdit() ?? false;
    }

    public function rules(): array
    {
        return [
            'building_code'           => ['nullable', 'string', 'max:20', 'unique:buildings,building_code'],
            'building_name'           => ['required', 'string', 'max:255'],
            'ownership_type'          => ['required', 'string', 'in:Public,Private'],
            'building_type_id'        => ['required', 'exists:building_types,building_type_id'],
            'building_status_id' => ['required', 'exists:building_statuses,building_status_id'],
            'barangay_id'        => ['required', 'exists:barangays,barangay_id'],
            'street_address'     => ['nullable', 'string', 'max:255'],
            'managing_office'    => ['nullable', 'string', 'max:255'],
            'year_built'         => ['nullable', 'integer', 'min:1800', 'max:2100'],
            'description'        => ['nullable', 'string'],
            'latitude'           => ['nullable', 'numeric', 'between:-90,90'],
            'longitude'          => ['nullable', 'numeric', 'between:-180,180'],
            'elevation_m'        => ['nullable', 'numeric'],
            'coordinate_source'  => ['nullable', 'string', 'max:50'],
            'documents'          => ['nullable', 'array'],
            'documents.*'        => ['integer', 'exists:document_types,document_type_id'],
            'hazards'                       => ['nullable', 'array'],
            'hazards.*.hazard_type_id'      => ['required', 'exists:hazard_types,hazard_type_id'],
            'hazards.*.hazard_level'        => ['required', 'exists:hazard_levels,level_name'],
            'hazards.*.dataset_name'        => ['nullable', 'string', 'max:255'],
            'hazards.*.assessment_date'     => ['nullable', 'date'],
            'hazards.*.assessment_notes'    => ['nullable', 'string'],
        ];
    }
}
