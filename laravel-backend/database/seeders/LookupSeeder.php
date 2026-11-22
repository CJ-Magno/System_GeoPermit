<?php

namespace Database\Seeders;

use App\Models\Barangay;
use App\Models\BuildingStatus;
use App\Models\BuildingType;
use App\Models\DocumentType;
use App\Models\HazardLevel;
use App\Models\HazardType;
use App\Models\PermitStatus;
use App\Models\PermitType;
use Illuminate\Database\Seeder;

class LookupSeeder extends Seeder
{
    public function run(): void
    {
        // Official barangays of Bongabong, Oriental Mindoro (PhilAtlas / PSA, 36 total)
        $barangays = [
            'Anilao', 'Aplaya', 'Bagumbayan I', 'Bagumbayan II', 'Batangan',
            'Bukal', 'Camantigue', 'Carmundo', 'Cawayan', 'Dayhagan',
            'Formon', 'Hagan', 'Hagupit', 'Ipil', 'Kaligtasan',
            'Labasan', 'Labonan', 'Libertad', 'Lisap', 'Luna',
            'Malitbog', 'Mapang', 'Masaguisi', 'Mina de Oro', 'Morente',
            'Ogbot', 'Orconuma', 'Poblacion', 'Polusahi', 'Sagana',
            'San Isidro', 'San Jose', 'San Juan', 'Santa Cruz', 'Sigange',
            'Tawas',
        ];

        foreach ($barangays as $name) {
            Barangay::firstOrCreate(['barangay_name' => $name]);
        }

        // Building types — categorized by ownership type
        $buildingTypes = [
            ['type_name' => 'Government Building',                     'ownership_type' => 'Public'],
            ['type_name' => 'Educational Building',                    'ownership_type' => 'Public'],
            ['type_name' => 'Healthcare Building',                     'ownership_type' => 'Public'],
            ['type_name' => 'Public Safety Building',                  'ownership_type' => 'Public'],
            ['type_name' => 'Cultural and Community Building',         'ownership_type' => 'Public'],
            ['type_name' => 'Emergency and Disaster Management Building', 'ownership_type' => 'Public'],
            ['type_name' => 'Public Market and Transport Building',    'ownership_type' => 'Public'],
            ['type_name' => 'Recreational Building',                   'ownership_type' => 'Public'],
            ['type_name' => 'Other',                                   'ownership_type' => 'Public'],
            ['type_name' => 'Residential Building',                    'ownership_type' => 'Private'],
            ['type_name' => 'Commercial Building',                     'ownership_type' => 'Private'],
            ['type_name' => 'Industrial Building',                     'ownership_type' => 'Private'],
            ['type_name' => 'Educational Building',                    'ownership_type' => 'Private'],
            ['type_name' => 'Healthcare Building',                     'ownership_type' => 'Private'],
            ['type_name' => 'Hospitality Building',                    'ownership_type' => 'Private'],
            ['type_name' => 'Recreational Building',                   'ownership_type' => 'Private'],
            ['type_name' => 'Other',                                   'ownership_type' => 'Private'],
        ];

        foreach ($buildingTypes as $type) {
            BuildingType::firstOrCreate(
                ['type_name' => $type['type_name'], 'ownership_type' => $type['ownership_type']],
                $type
            );
        }

        // Building statuses
        $buildingStatuses = [
            'Verified', 'Needs Review', 'For Assessment',
            'Under Construction', 'Under Renovation', 'Condemned',
        ];

        foreach ($buildingStatuses as $status) {
            BuildingStatus::firstOrCreate(['status_name' => $status]);
        }

        // Permit types
        $permitTypes = [
            'Building Permit', 'Occupancy Permit', 'Electrical Permit',
            'Plumbing Permit', 'Demolition Permit', 'Fencing Permit',
            'Renovation Permit', 'Signage Permit',
        ];

        foreach ($permitTypes as $type) {
            PermitType::firstOrCreate(['type_name' => $type]);
        }

        // Permit statuses
        $permitStatuses = [
            'Compliant', 'Incomplete', 'For Review',
            'Expired', 'Revoked', 'Pending',
        ];

        foreach ($permitStatuses as $status) {
            PermitStatus::firstOrCreate(['status_name' => $status]);
        }

        // Documentary requirements for Building Permit (Bongabong MEO Citizens Charter)
        // is_required = true  → mandatory for all applications
        // is_required = false → conditional (specific building types, height, or ownership)
        $documentTypes = [
            // Core application requirements (required for all)
            ['document_name' => 'Unified Application Form',                       'is_required' => true],
            ['document_name' => 'Lot Plan with Geodetic Engineer Certification',  'is_required' => true],
            ['document_name' => 'Site Development Plan',                          'is_required' => true],
            ['document_name' => 'Architectural Plans',                            'is_required' => true],
            ['document_name' => 'Structural Plans',                               'is_required' => true],
            ['document_name' => 'Electrical Plans',                               'is_required' => true],
            ['document_name' => 'Sanitary / Plumbing Plans',                      'is_required' => true],
            ['document_name' => 'Mechanical Plans',                               'is_required' => false],
            ['document_name' => 'Bill of Materials and Cost Estimate',            'is_required' => true],
            ['document_name' => 'Specifications',                                 'is_required' => true],
            // Ownership / property documents
            ['document_name' => 'Transfer Certificate of Title (TCT)',            'is_required' => true],
            ['document_name' => 'Latest Tax Declaration',                         'is_required' => true],
            ['document_name' => 'Real Property Tax Receipt',                      'is_required' => true],
            ['document_name' => 'Deed of Sale / Lease / Authorization',           'is_required' => false],
            // Structural
            ['document_name' => 'Structural Design Computations / Analysis',      'is_required' => false],
            // Barangay
            ['document_name' => 'Barangay Permit to Construct',                   'is_required' => true],
            // Agency clearances
            ['document_name' => 'BFP Clearance (Fire Safety)',                    'is_required' => true],
            ['document_name' => 'DENR Clearance',                                 'is_required' => false],
            ['document_name' => 'DOH Clearance',                                  'is_required' => false],
            ['document_name' => 'Air Transportation Office Clearance',            'is_required' => false],
            ['document_name' => 'Philippine Tourism Authority Clearance',         'is_required' => false],
            ['document_name' => 'DepEd Clearance',                                'is_required' => false],
            ['document_name' => 'Energy Regulatory Commission Clearance',         'is_required' => false],
        ];

        foreach ($documentTypes as $doc) {
            DocumentType::firstOrCreate(['document_name' => $doc['document_name']], $doc);
        }

        // Hazard types relevant to Oriental Mindoro
        $hazardTypes = [
            'Flood', 'Landslide', 'Storm Surge',
            'Earthquake', 'Tsunami', 'Volcanic Activity',
        ];

        foreach ($hazardTypes as $hazard) {
            HazardType::firstOrCreate(['hazard_name' => $hazard]);
        }

        // Hazard levels
        $hazardLevels = [
            ['level_name' => 'Low',              'color_code' => '#4CAF50', 'severity_order' => 1],
            ['level_name' => 'Moderate',         'color_code' => '#FFEB3B', 'severity_order' => 2],
            ['level_name' => 'Moderate-to-High', 'color_code' => '#FF9800', 'severity_order' => 3],
            ['level_name' => 'High',             'color_code' => '#F44336', 'severity_order' => 4],
            ['level_name' => 'Very High',        'color_code' => '#9C27B0', 'severity_order' => 5],
        ];

        foreach ($hazardLevels as $level) {
            HazardLevel::firstOrCreate(['level_name' => $level['level_name']], $level);
        }
    }
}
