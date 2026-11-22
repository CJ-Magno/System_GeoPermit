<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePermitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->canEdit() ?? false;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'permit_number'     => $this->permit_number     ?: null,
            'permit_status_id'  => $this->permit_status_id  ?: null,
            'issue_date'        => $this->issue_date         ?: null,
            'expiry_date'       => $this->expiry_date        ?: null,
            'issuing_authority' => $this->issuing_authority  ?: null,
            'permit_fee_amount' => ($this->permit_fee_amount !== null && $this->permit_fee_amount !== '') ? $this->permit_fee_amount : null,
            'remarks'           => $this->remarks            ?: null,
        ]);
    }

    public function rules(): array
    {
        return [
            'permit_number'    => ['nullable', 'string', 'max:50', 'unique:permits,permit_number'],
            'building_id'      => ['required', 'exists:buildings,building_id'],
            'permit_type_id'   => ['required', 'exists:permit_types,permit_type_id'],
            'permit_status_id' => ['nullable', 'exists:permit_statuses,permit_status_id'],
            'issue_date'       => ['nullable', 'date'],
            'expiry_date'      => ['nullable', 'date', 'after_or_equal:issue_date'],
            'issuing_authority'=> ['nullable', 'string', 'max:255'],
            'permit_fee_amount'=> ['nullable', 'numeric', 'min:0'],
            'remarks'          => ['nullable', 'string'],
            'documents'        => ['nullable', 'array'],
            'documents.*'      => ['integer', 'exists:document_types,document_type_id'],
        ];
    }
}
