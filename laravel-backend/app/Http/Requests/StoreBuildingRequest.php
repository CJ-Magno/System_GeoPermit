<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBuildingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canEdit() ?? false;
    }

    protected function prepareForValidation(): void
    {
        // If building_status_id is not set, default to the first non-Condemned status (For review)
        $statusId = $this->building_status_id ?: null;
        if (! $statusId) {
            $statusId = \Illuminate\Support\Facades\DB::table('building_statuses')
                ->orderByRaw("CASE WHEN status_name = 'Condemned' THEN 1 ELSE 0 END, status_name")
                ->value('building_status_id');
        }

        $this->merge([
            'building_status_id' => $statusId,
            'building_code'    => $this->building_code    ?: null,
            'street_address'   => $this->street_address   ?: null,
            'managing_office'  => $this->managing_office  ?: null,
            'description'      => $this->description      ?: null,
            'coordinate_source'=> $this->coordinate_source ?: null,
            'year_built'       => ($this->year_built !== null && $this->year_built !== '') ? $this->year_built : null,
            'latitude'         => ($this->latitude  !== null && $this->latitude  !== '') ? $this->latitude  : null,
            'longitude'        => ($this->longitude !== null && $this->longitude !== '') ? $this->longitude : null,
            'elevation_m'      => ($this->elevation_m !== null && $this->elevation_m !== '') ? $this->elevation_m : null,
        ]);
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
