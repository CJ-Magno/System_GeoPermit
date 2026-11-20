<?php

namespace App\Console\Commands;

use App\Models\DocumentType;
use App\Models\Permit;
use App\Models\PermitDocument;
use App\Models\PermitStatus;
use Illuminate\Console\Command;

class SyncPermitStatuses extends Command
{
    protected $signature   = 'permits:sync-status';
    protected $description = 'Auto-update permit statuses based on document compliance';

    public function handle(): int
    {
        $requiredCount = DocumentType::where('is_required', true)->count();
        $statuses      = PermitStatus::pluck('permit_status_id', 'status_name');
        $locked        = ['Expired', 'Revoked', 'No permit record'];

        $permits = Permit::with(['permitStatus', 'documents.documentType'])->get();
        $updated = 0;

        foreach ($permits as $permit) {
            if (in_array($permit->permitStatus?->status_name, $locked)) {
                continue;
            }

            $onFile = $permit->documents
                ->filter(fn ($d) => $d->verification_status === 'On File' && $d->documentType?->is_required)
                ->count();

            $anyRequired = $permit->documents
                ->filter(fn ($d) => $d->documentType?->is_required)
                ->count();

            if ($requiredCount > 0 && $onFile >= $requiredCount) {
                $target = 'Compliant';
            } elseif ($anyRequired > 0) {
                $target = 'For review';
            } else {
                $target = 'Incomplete';
            }

            $targetId = $statuses[$target] ?? null;
            if ($targetId && $permit->permit_status_id !== $targetId) {
                $permit->update(['permit_status_id' => $targetId]);
                $this->line("  {$permit->permit_number}: → {$target}");
                $updated++;
            }
        }

        $this->info("Done. {$updated} permit(s) updated.");
        return self::SUCCESS;
    }
}
