<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BuildingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'building_id'        => $this->building_id,
            'building_code'           => $this->building_code,
            'building_name'           => $this->building_name,
            'ownership_type'          => $this->ownership_type,
            'street_address'     => $this->street_address,
            'managing_office'    => $this->managing_office,
            'year_built'         => $this->year_built,
            'description'        => $this->description,
            'latitude'           => $this->latitude,
            'longitude'          => $this->longitude,
            'elevation_m'        => $this->elevation_m,
            'coordinate_source'  => $this->coordinate_source,
            'risk_level'         => $this->risk_level,
            // Flat FK IDs (needed by edit forms)
            'barangay_id'        => $this->barangay_id,
            'building_type_id'   => $this->building_type_id,
            'building_status_id' => $this->building_status_id,
            // Flat display strings (used by list/overview pages)
            'barangay_name'      => $this->barangay?->barangay_name,
            'building_type'      => $this->buildingType?->type_name,
            'building_status'    => $this->buildingStatus?->status_name,
            'hazard_assessments' => $this->whenLoaded('hazardAssessments', function () {
                return $this->hazardAssessments->map(fn ($a) => [
                    'hazard_assessment_id' => $a->hazard_assessment_id,
                    'hazard_type_id'       => $a->hazard_type_id,
                    'hazard_type'          => $a->hazardType?->hazard_name,
                    'hazard_level'         => $a->hazard_level,
                    'dataset_name'         => $a->dataset_name,
                    'assessment_date'      => $a->assessment_date?->toDateString(),
                    'assessment_notes'     => $a->assessment_notes,
                ]);
            }),
            'landscape_features' => $this->whenLoaded('landscapeFeatures', function () {
                return $this->landscapeFeatures->map(fn ($l) => [
                    'assessment_id'    => $l->assessment_id,
                    'feature_name'     => $l->feature_name,
                    'feature_type'     => $l->feature_type,
                    'distance_m'       => $l->distance_m,
                    'assessment_notes' => $l->assessment_notes,
                ]);
            }),
            'permits'            => $this->whenLoaded('permits', function () {
                return $this->permits->map(fn ($p) => [
                    'permit_id'     => $p->permit_id,
                    'permit_number' => $p->permit_number,
                    'permit_type'   => $p->permitType?->type_name,
                    'permit_status' => $p->permitStatus?->status_name,
                    'issue_date'    => $p->issue_date?->toDateString(),
                    'expiry_date'   => $p->expiry_date?->toDateString(),
                ]);
            }),
            'permits_count'      => $this->whenLoaded('permits', fn () => $this->permits->count()),
            'activity_logs'      => $this->whenLoaded('activityLogs', function () {
                return $this->activityLogs->map(fn ($log) => [
                    'log_id'     => $log->log_id,
                    'action'     => $log->action,
                    'user_name'  => $log->user_name,
                    'created_at' => $log->created_at?->toISOString(),
                ])->sortByDesc('created_at')->values();
            }),
            'compliance_score'   => $this->computeComplianceScore(),
            'verified_at'        => $this->verified_at?->toISOString(),
            'created_at'         => $this->created_at?->toISOString(),
            'updated_at'         => $this->updated_at?->toISOString(),
        ];
    }

    private function computeComplianceScore(): array
    {
        $score = 100;

        // Building status penalty
        if (($this->buildingStatus?->status_name) === 'For Review') {
            $score -= 15;
        }

        // Permit penalties
        $permits = $this->permits ?? collect();

        if ($permits->isEmpty()) {
            $score -= 30;
        } else {
            $latest = $permits->sortByDesc('expiry_date')->first();
            $status = $latest?->permitStatus?->status_name;

            if (in_array($status, ['Expired', 'Revoked'])) {
                $score -= 30;
            } elseif ($status === 'For Review') {
                $score -= 20;
            }

            // Open findings across all permits
            $openFindings = $permits->sum(
                fn ($p) => ($p->findings ?? collect())->where('status', 'Open')->count()
            );
            if ($openFindings > 0) {
                $score -= min(20, $openFindings * 5);
            }
        }

        // Hazard level penalty
        match ($this->risk_level) {
            'High'             => $score -= 10,
            'Moderate-to-High' => $score -= 5,
            default            => null,
        };

        $score = max(0, $score);

        return [
            'score' => $score,
            'level' => match (true) {
                $score >= 75 => 'Low',
                $score >= 50 => 'Medium',
                default      => 'High',
            },
        ];
    }
}
