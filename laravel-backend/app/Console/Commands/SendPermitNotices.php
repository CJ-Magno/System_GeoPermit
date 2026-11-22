<?php

namespace App\Console\Commands;

use App\Models\Permit;
use App\Models\PermitNoticeLog;
use App\Models\PermitStatus;
use Illuminate\Console\Command;

class SendPermitNotices extends Command
{
    protected $signature   = 'permits:send-notices';
    protected $description = 'Send progressive permit compliance notices (runs daily via scheduler)';

    // Level labels for console output
    private const LABELS = [1 => 'First', 2 => 'Second', 3 => 'Third', 4 => 'Final'];

    public function handle(): int
    {
        $compliantStatus = PermitStatus::where('status_name', 'Compliant')->first();
        $today           = now()->startOfDay();

        // Target: permits with an expiry date, not soft-deleted, and not Compliant
        $permits = Permit::with(['permitStatus', 'building', 'permitType'])
            ->whereNotNull('expiry_date')
            ->whereNull('deleted_at')
            ->when($compliantStatus, fn ($q) => $q->where('permit_status_id', '!=', $compliantStatus->permit_status_id))
            ->get();

        $sent = 0;

        foreach ($permits as $permit) {
            // Latest notice already sent for this permit
            $latestLog = PermitNoticeLog::where('permit_id', $permit->permit_id)
                ->orderByDesc('notice_level')
                ->first();

            $shouldSend = false;
            $nextLevel  = 1;

            if (! $latestLog) {
                // First Notice triggers when expiry_date is 3 days away (or already past)
                if ($permit->expiry_date->lte($today->copy()->addDays(3))) {
                    $shouldSend = true;
                    $nextLevel  = 1;
                }
            } elseif ($latestLog->notice_level < 4
                && $latestLog->next_due_at !== null
                && $latestLog->next_due_at->lte($today)
            ) {
                // Subsequent notices fire 1 month after the previous one
                $shouldSend = true;
                $nextLevel  = $latestLog->notice_level + 1;
            }

            if (! $shouldSend) {
                continue;
            }

            // DB-level unique constraint handles races, but check first to avoid exceptions
            if (PermitNoticeLog::where('permit_id', $permit->permit_id)->where('notice_level', $nextLevel)->exists()) {
                continue;
            }

            $log = PermitNoticeLog::create([
                'permit_id'    => $permit->permit_id,
                'notice_level' => $nextLevel,
                'sent_at'      => now(),
                // Final Notice (level 4) has no next scheduled date
                'next_due_at'  => $nextLevel < 4 ? $today->copy()->addMonth()->toDateString() : null,
            ]);

            $label = self::LABELS[$nextLevel] ?? 'Unknown';
            $this->line("  {$permit->permit_number}: {$label} Notice sent (log #{$log->id}).");
            $sent++;
        }

        $this->info("Done. {$sent} notice(s) sent.");
        return self::SUCCESS;
    }
}
