<?php

namespace Database\Seeders;

use App\Models\Barangay;
use App\Models\Building;
use App\Models\BuildingActivityLog;
use App\Models\BuildingHazardAssessment;
use App\Models\BuildingLandscapeFeature;
use App\Models\BuildingStatus;
use App\Models\BuildingType;
use App\Models\HazardType;
use App\Models\User;
use Illuminate\Database\Seeder;

class BuildingSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where('email', 'admin@geopermit.test')->first();
        $personnel = User::where('email', 'personnel@geopermit.test')->first();

        $barangay = fn($name) => Barangay::where('barangay_name', $name)->value('barangay_id');
        $type = fn($name) => BuildingType::where('type_name', $name)->value('building_type_id');
        $status = fn($name) => BuildingStatus::where('status_name', $name)->value('building_status_id');

        $buildings = [
            ['building_code'=>'GP-0001','building_name'=>'Municipal Health Center','building_type_id'=>$type('Health Facility'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Poblacion'),'street_address'=>'Rizal St., Poblacion','managing_office'=>'Municipal Health Office','year_built'=>1998,'latitude'=>12.7518,'longitude'=>121.4872,'elevation_m'=>12,'coordinate_source'=>'GPS','created_by'=>$admin->user_id,'hazards'=>[['type'=>'Flood','level'=>'Low','dataset'=>'PAGASA Flood Map 2022'],['type'=>'Landslide','level'=>'Low','dataset'=>'MGB Landslide Map 2021']]],
            ['building_code'=>'GP-0002','building_name'=>'Bongabong Public Market','building_type_id'=>$type('Market'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Poblacion'),'street_address'=>'Market St., Poblacion','managing_office'=>'Municipal Treasury','year_built'=>2005,'latitude'=>12.7523,'longitude'=>121.4895,'elevation_m'=>8,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[['type'=>'Flood','level'=>'Moderate','dataset'=>'PAGASA Flood Map 2022']]],
            ['building_code'=>'GP-0003','building_name'=>'Municipal Hall','building_type_id'=>$type('Government Office'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Poblacion'),'street_address'=>'Mabini St., Poblacion','managing_office'=>"Mayor's Office",'year_built'=>1985,'latitude'=>12.7510,'longitude'=>121.4860,'elevation_m'=>15,'coordinate_source'=>'GPS','created_by'=>$admin->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0004','building_name'=>'Libertad Elementary School','building_type_id'=>$type('Education'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Libertad'),'street_address'=>'School Rd., Libertad','managing_office'=>'DepEd','year_built'=>1992,'latitude'=>12.7598,'longitude'=>121.4762,'elevation_m'=>18,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0005','building_name'=>'San Isidro Barangay Hall','building_type_id'=>$type('Government Office'),'building_status_id'=>$status('Needs review'),'barangay_id'=>$barangay('San Isidro'),'street_address'=>'Main St., San Isidro','managing_office'=>'Barangay Council','year_built'=>2001,'latitude'=>12.7445,'longitude'=>121.4830,'elevation_m'=>22,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[['type'=>'Flood','level'=>'Moderate-to-High','dataset'=>'PAGASA Flood Map 2022'],['type'=>'Landslide','level'=>'Moderate','dataset'=>'MGB Landslide Map 2021']]],
            ['building_code'=>'GP-0006','building_name'=>'Masaguisi Health Station','building_type_id'=>$type('Health Facility'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Masaguisi'),'street_address'=>'Brgy. Center, Masaguisi','managing_office'=>'Municipal Health Office','year_built'=>2010,'latitude'=>12.7380,'longitude'=>121.4790,'elevation_m'=>25,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0007','building_name'=>'Camantigue Multi-Purpose Hall','building_type_id'=>$type('Multipurpose Hall'),'building_status_id'=>$status('Needs review'),'barangay_id'=>$barangay('Camantigue'),'street_address'=>'Brgy. Center, Camantigue','managing_office'=>'Barangay Council','year_built'=>2015,'latitude'=>12.7350,'longitude'=>121.4750,'elevation_m'=>30,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[['type'=>'Flood','level'=>'High','dataset'=>'PAGASA Flood Map 2022'],['type'=>'Landslide','level'=>'Moderate-to-High','dataset'=>'MGB Landslide Map 2021']]],
            ['building_code'=>'GP-0008','building_name'=>'Formon Elementary School','building_type_id'=>$type('Education'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Formon'),'street_address'=>'School St., Formon','managing_office'=>'DepEd','year_built'=>1988,'latitude'=>12.7290,'longitude'=>121.4700,'elevation_m'=>35,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0009','building_name'=>'Batangan Fire Station','building_type_id'=>$type('Emergency Facility'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Batangan'),'street_address'=>'Brgy. Road, Batangan','managing_office'=>'Bureau of Fire Protection','year_built'=>2012,'latitude'=>12.7648,'longitude'=>121.4728,'elevation_m'=>10,'coordinate_source'=>'GPS','created_by'=>$admin->user_id,'hazards'=>[['type'=>'Flood','level'=>'Moderate-to-High','dataset'=>'PAGASA Flood Map 2022']]],
            ['building_code'=>'GP-0010','building_name'=>'Caminawit Sports Complex','building_type_id'=>$type('Sports Facility'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Caminawit'),'street_address'=>'Sports Ave., Caminawit','managing_office'=>'Municipal Sports Office','year_built'=>2018,'latitude'=>12.7705,'longitude'=>121.4705,'elevation_m'=>9,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0011','building_name'=>'Banus Barangay Hall','building_type_id'=>$type('Government Office'),'building_status_id'=>$status('Needs review'),'barangay_id'=>$barangay('Banus'),'street_address'=>'Brgy. Center, Banus','managing_office'=>'Barangay Council','year_built'=>1999,'latitude'=>12.7572,'longitude'=>121.4755,'elevation_m'=>14,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[['type'=>'Flood','level'=>'High','dataset'=>'PAGASA Flood Map 2022']]],
            ['building_code'=>'GP-0012','building_name'=>'Labasan Health Station','building_type_id'=>$type('Health Facility'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Labasan'),'street_address'=>'Health Rd., Labasan','managing_office'=>'Municipal Health Office','year_built'=>2008,'latitude'=>12.7692,'longitude'=>121.4710,'elevation_m'=>20,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0013','building_name'=>'Bongabong High School','building_type_id'=>$type('Education'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Poblacion'),'street_address'=>'Education Ave., Poblacion','managing_office'=>'DepEd','year_built'=>1975,'latitude'=>12.7535,'longitude'=>121.4878,'elevation_m'=>11,'coordinate_source'=>'GPS','created_by'=>$admin->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0014','building_name'=>'Poblacion Day Care Center','building_type_id'=>$type('Education'),'building_status_id'=>$status('Verified'),'barangay_id'=>$barangay('Poblacion'),'street_address'=>'Quezon St., Poblacion','managing_office'=>'DSWD','year_built'=>2003,'latitude'=>12.7505,'longitude'=>121.4852,'elevation_m'=>13,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[]],
            ['building_code'=>'GP-0015','building_name'=>'Rural Health Unit II','building_type_id'=>$type('Health Facility'),'building_status_id'=>$status('Needs review'),'barangay_id'=>$barangay('Libertad'),'street_address'=>'Health St., Libertad','managing_office'=>'Municipal Health Office','year_built'=>2007,'latitude'=>12.7605,'longitude'=>121.4758,'elevation_m'=>17,'coordinate_source'=>'GPS','created_by'=>$personnel->user_id,'hazards'=>[['type'=>'Flood','level'=>'Moderate-to-High','dataset'=>'PAGASA Flood Map 2022']]],
        ];

        foreach ($buildings as $bd) {
            $hazardData = $bd['hazards'] ?? [];
            unset($bd['hazards']);

            $building = Building::firstOrCreate(['building_code' => $bd['building_code']], $bd);

            if ($building->wasRecentlyCreated) {
                foreach ($hazardData as $h) {
                    $htId = HazardType::where('hazard_name', $h['type'])->value('hazard_type_id');
                    BuildingHazardAssessment::create([
                        'building_id' => $building->building_id,
                        'hazard_type_id' => $htId,
                        'hazard_level' => $h['level'],
                        'dataset_name' => $h['dataset'],
                        'assessment_date' => '2022-06-01',
                    ]);
                }

                if ($building->building_code === 'GP-0001') {
                    BuildingLandscapeFeature::create(['building_id' => $building->building_id, 'feature_name' => 'Bongabong River', 'feature_type' => 'River', 'distance_m' => 320]);
                    BuildingLandscapeFeature::create(['building_id' => $building->building_id, 'feature_name' => 'National Highway', 'feature_type' => 'Road', 'distance_m' => 50]);
                }

                BuildingActivityLog::create([
                    'building_id' => $building->building_id,
                    'user_id' => $bd['created_by'],
                    'action' => 'Created building record',
                ]);
            }
        }
    }
}
