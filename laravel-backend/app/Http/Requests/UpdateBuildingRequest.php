<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateBuildingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canEdit() ?? false;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'building_code'      => $this->building_code      ?: null,
            'ownership_type'     => $this->ownership_type     ?: null,
            'building_type_id'   => $this->building_type_id   ?: null,
            'building_status_id' => $this->building_status_id ?: null,
            'barangay_id'        => $this->barangay_id        ?: null,
            'street_address'     => $this->street_address     ?: null,
            'managing_office'    => $this->managing_office    ?: null,
            'description'        => $this->description        ?: null,
            'coordinate_source'  => $this->coordinate_source  ?: null,
            'year_built'         => ($this->year_built !== null && $this->year_built !== '') ? $this->year_built : null,
            'latitude'           => ($this->latitude  !== null && $this->latitude  !== '') ? $this->latitude  : null,
            'longitude'          => ($this->longitude !== null && $this->longitude !== '') ? $this->longitude : null,
            'elevation_m'        => ($this->elevation_m !== null && $this->elevation_m !== '') ? $this->elevation_m : null,
        ]);
    }

    public function rules(): array
    {
        $buildingId = $this->route('building');

        return [
            'building_code'           => ['sometimes', 'nullable', 'string', 'max:20', Rule::unique('buildings', 'building_code')->ignore($buildingId, 'building_id')],
            'building_name'           => ['sometimes', 'string', 'max:255'],
            'ownership_type'          => ['sometimes', 'nullable', 'in:Public,Private'],
            'building_type_id'        => ['sometimes', 'nullable', 'exists:building_types,building_type_id'],
            'building_status_id' => ['sometimes', 'nullable', 'exists:building_statuses,building_status_id'],
            'barangay_id'        => ['sometimes', 'nullable', 'exists:barangays,barangay_id'],
            'street_address'     => ['nullable', 'string', 'max:255'],
            'managing_office'    => ['nullable', 'string', 'max:255'],
            'year_built'         => ['nullable', 'integer', 'min:1800', 'max:2100'],
            'description'        => ['nullable', 'string'],
            'latitude'           => ['nullable', 'numeric', 'between:-90,90'],
            'longitude'          => ['nullable', 'numeric', 'between:-180,180'],
            'elevation_m'        => ['nullable', 'numeric'],
            'coordinate_source'  => ['nullable', 'string', 'max:50'],
        ];
    }
}
