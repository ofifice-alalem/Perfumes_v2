<?php

namespace App\Console\Commands;

use App\Services\Subscription\RemoteCommandProcessor;
use App\Services\Subscription\SubscriptionStateService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class PollCloudSubscriptionCommands extends Command
{
    protected $signature = 'subscription:poll-commands {--wan-check : Also trigger WAN status check if due}';

    protected $description = 'Recover unsynced acknowledgments, poll pending Cloud-Subscription remote commands, and refresh due WAN authorization.';

    public function handle(
        RemoteCommandProcessor $processor,
        SubscriptionStateService $stateService,
    ): int {
        $subscription = $stateService->current();
        if (!$subscription || !$subscription->hasCredentials()) {
            $this->line('Cloud subscription is not configured yet. Skipping.');

            return self::SUCCESS;
        }

        $pollResult = $processor->recoverAndPoll();
        if ($pollResult['ok']) {
            $this->info(sprintf(
                'Command poll complete (processed=%d, synced_acks=%d, rejected=%d).',
                $pollResult['processed'],
                $pollResult['synced_acks'],
                $pollResult['rejected_signatures']
            ));
        } else {
            $this->warn("Command poll skipped/failed [{$pollResult['error_code']}]: {$pollResult['message']}");
        }

        $subscription->refresh();
        $nextCheckAt = $subscription->next_check_at
            ? CarbonImmutable::instance($subscription->next_check_at)->utc()
            : null;
        $isWanCheckDue = $this->option('wan-check')
            || ($subscription->wan_enabled && ($nextCheckAt === null || CarbonImmutable::now('UTC')->gte($nextCheckAt)));

        if ($isWanCheckDue) {
            $wanResult = $stateService->performRemoteWanCheck($subscription);
            $this->line(sprintf(
                'WAN check result: allowed=%s, reason=%s, pending=%d',
                $wanResult['allowed'] ? 'true' : 'false',
                $wanResult['reason'],
                $wanResult['pending_commands_count']
            ));

            if (($wanResult['pending_commands_count'] ?? 0) > 0) {
                $processor->recoverAndPoll();
            }
        }

        return self::SUCCESS;
    }
}
