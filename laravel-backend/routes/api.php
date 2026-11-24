<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BuildingController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\HazardLayerController;
use App\Http\Controllers\Api\LookupController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PermitController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SystemLogController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('v1.')->group(function () {

    // -------------------------------------------------------------------------
    // Auth (Step 4)
    // -------------------------------------------------------------------------
    Route::prefix('auth')->name('auth.')->group(function () {
        Route::post('login',           [AuthController::class, 'login'])->middleware('throttle:5,1')->name('login');
        Route::post('google',          [AuthController::class, 'googleLogin'])->middleware('throttle:10,1')->name('google');
        Route::post('register',        [AuthController::class, 'register'])->name('register');
        Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->name('forgot-password');
        Route::post('reset-password',  [AuthController::class, 'resetPassword'])->middleware('throttle:10,1')->name('reset-password');

        Route::middleware('auth:sanctum')->group(function () {
            Route::get('me',                    [AuthController::class, 'me'])->name('me');
            Route::post('logout',               [AuthController::class, 'logout'])->name('logout');
            Route::put('profile',               [AuthController::class, 'updateProfile'])->name('profile.update');
            Route::post('change-password',      [AuthController::class, 'changePassword'])->name('change-password');
        });
    });

    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {

        // -------------------------------------------------------------------------
        // Lookups — combined endpoint + individual
        // -------------------------------------------------------------------------
        Route::get('lookups', [LookupController::class, 'all'])->name('lookups.all');

        Route::prefix('lookups')->name('lookups.')->group(function () {
            Route::get('barangays',         [LookupController::class, 'barangays'])->name('barangays');
            Route::get('building-types',    [LookupController::class, 'buildingTypes'])->name('building-types');
            Route::get('building-statuses', [LookupController::class, 'buildingStatuses'])->name('building-statuses');
            Route::get('permit-types',      [LookupController::class, 'permitTypes'])->name('permit-types');
            Route::get('permit-statuses',   [LookupController::class, 'permitStatuses'])->name('permit-statuses');
            Route::get('document-types',    [LookupController::class, 'documentTypes'])->name('document-types');
            Route::get('hazard-types',      [LookupController::class, 'hazardTypes'])->name('hazard-types');
            Route::get('hazard-levels',     [LookupController::class, 'hazardLevels'])->name('hazard-levels');
            Route::get('roles',             [LookupController::class, 'roles'])->name('roles');
        });

        // -------------------------------------------------------------------------
        // Dashboard
        // -------------------------------------------------------------------------
        Route::get('dashboard/stats', [DashboardController::class, 'stats'])->name('dashboard.stats');

        // -------------------------------------------------------------------------
        // Buildings — geojson BEFORE {building}
        // -------------------------------------------------------------------------
        Route::get('buildings/geojson',         [BuildingController::class, 'geojson'])->name('buildings.geojson');
        Route::get('buildings/predict-hazard',  [BuildingController::class, 'predictHazardKnn'])->name('buildings.predict-hazard');
        Route::get('buildings',              [BuildingController::class, 'index'])->name('buildings.index');
        Route::post('buildings',             [BuildingController::class, 'store'])->name('buildings.store');
        Route::get('buildings/{building}',   [BuildingController::class, 'show'])->name('buildings.show');
        Route::put('buildings/{building}',   [BuildingController::class, 'update'])->name('buildings.update');
        Route::delete('buildings/{building}',[BuildingController::class, 'destroy'])->name('buildings.destroy');

        Route::post('buildings/{building}/landscape/import',           [BuildingController::class, 'importLandscape'])->name('buildings.landscape.import');
        Route::post('buildings/{building}/hazard/import',             [BuildingController::class, 'importHazardAssessments'])->name('buildings.hazard.import');
        Route::post('buildings/{building}/landscape',               [BuildingController::class, 'storeLandscape'])->name('buildings.landscape.store');
        Route::delete('buildings/{building}/landscape/{feature}',   [BuildingController::class, 'destroyLandscape'])->name('buildings.landscape.destroy');

        // -------------------------------------------------------------------------
        // Permits
        // -------------------------------------------------------------------------
        Route::get('permits',           [PermitController::class, 'index'])->name('permits.index');
        Route::post('permits',          [PermitController::class, 'store'])->name('permits.store');
        Route::get('permits/{permit}',  [PermitController::class, 'show'])->name('permits.show');
        Route::put('permits/{permit}',  [PermitController::class, 'update'])->name('permits.update');
        Route::delete('permits/{permit}',[PermitController::class, 'destroy'])->name('permits.destroy');

        Route::post('permits/{permit}/documents/bulk-on-file', [PermitController::class, 'bulkMarkOnFile'])->name('permits.documents.bulk');
        Route::put('permits/{permit}/documents', [PermitController::class, 'upsertDocument'])->name('permits.documents.upsert');
        Route::post('permits/{permit}/findings', [PermitController::class, 'storeFind'])->name('permits.findings.store');
        Route::put('findings/{finding}', [PermitController::class, 'updateFind'])->name('findings.update');
        Route::put('findings/{finding}/resolve', [PermitController::class, 'resolveFind'])->name('findings.resolve');

        // -------------------------------------------------------------------------
        // Hazard layers + map helpers
        // -------------------------------------------------------------------------
        Route::get('hazards/layers',  [HazardLayerController::class, 'layersForMap'])->name('hazards.layers');
        Route::get('hazards/assess',  [HazardLayerController::class, 'assess'])->name('hazards.assess');
        Route::get('landscape/layers',[HazardLayerController::class, 'landscapeLayers'])->name('landscape.layers');

        Route::get('hazard-layers',              [HazardLayerController::class, 'index'])->name('hazard-layers.index');
        Route::post('hazard-layers',             [HazardLayerController::class, 'store'])->name('hazard-layers.store');
        Route::get('hazard-layers/{layer}',      [HazardLayerController::class, 'show'])->name('hazard-layers.show');
        Route::put('hazard-layers/{layer}',      [HazardLayerController::class, 'update'])->name('hazard-layers.update');
        Route::delete('hazard-layers/{layer}',   [HazardLayerController::class, 'destroy'])->name('hazard-layers.destroy');

        // -------------------------------------------------------------------------
        // Users
        // -------------------------------------------------------------------------
        Route::get('users',          [UserController::class, 'index'])->name('users.index');
        Route::post('users',         [UserController::class, 'store'])->name('users.store');
        Route::get('users/{user}',   [UserController::class, 'show'])->name('users.show');
        Route::put('users/{user}',   [UserController::class, 'update'])->name('users.update');
        Route::delete('users/{user}',[UserController::class, 'destroy'])->name('users.destroy');

        // -------------------------------------------------------------------------
        // Reports — preview & download BEFORE {report}
        // -------------------------------------------------------------------------
        Route::get('reports/auto-summary',        [ReportController::class, 'autoSummary'])->name('reports.auto-summary');
        Route::get('reports/preview',             [ReportController::class, 'preview'])->name('reports.preview');
        Route::get('reports',                     [ReportController::class, 'index'])->name('reports.index');
        Route::post('reports',                    [ReportController::class, 'generate'])->name('reports.generate');
        Route::get('reports/{report}/download',   [ReportController::class, 'download'])->name('reports.download');

        // -------------------------------------------------------------------------
        // System Log
        // -------------------------------------------------------------------------
        Route::get('system-log', [SystemLogController::class, 'index'])->name('system-log.index');

        // -------------------------------------------------------------------------
        // Notifications
        // -------------------------------------------------------------------------
        Route::get('notifications',           [NotificationController::class, 'index'])->name('notifications.index');
        Route::post('notifications/read',     [NotificationController::class, 'markRead'])->name('notifications.read');
        Route::post('notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
    });
});
