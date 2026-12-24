<?php

use App\Models\RemoteSubscription;
use App\Models\User;
use App\Services\Subscription\SubscriptionStateService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;

uses(Tests\TestCase::class, RefreshDatabase::class);

function makeAdminUser(): User
{
    Role::firstOrCreate(['name' => 'super-admin', 'guard_name' => 'web']);
    $user = User::factory()->create();
    $user->assignRole('super-admin');

    return $user;
}

test('ai assistant blocks questions when no subscription is configured', function () {
    $user = makeAdminUser();

    $access = app(SubscriptionStateService::class)->evaluateAiAssistantAccess();
    expect($access['allowed'])->toBeFalse()
        ->and($access['reason'])->toBe('SUBSCRIPTION_NOT_CONFIGURED');

    $this->actingAs($user)
        ->postJson('/ai-assistant/ask', ['message' => 'كم المبيعات؟'])
        ->assertStatus(403)
        ->assertJsonPath('reason', 'SUBSCRIPTION_NOT_CONFIGURED');
});

test('ai assistant blocks questions when disabled or expired and allows when active', function () {
    $user = makeAdminUser();
    $service = app(SubscriptionStateService::class);

    $sub = RemoteSubscription::create([
        'domain' => 'shop.example.com',
        'activation_code' => 'ACT-TEST-1234',
        'binding_status' => 'bound',
        'status' => 'active',
        'lan_enabled' => true,
        'lan_max_devices' => 2,
        'wan_enabled' => true,
        'check_interval_minutes' => 60,
        'ai_assistant_enabled' => false,
        'ai_assistant_expires_at' => null,
    ]);

    // Disabled
    $this->actingAs($user)
        ->postJson('/ai-assistant/ask', ['message' => 'كم المبيعات؟'])
        ->assertStatus(403)
        ->assertJsonPath('reason', 'AI_ASSISTANT_DISABLED');

    // Enabled but expired
    $sub->update([
        'ai_assistant_enabled' => true,
        'ai_assistant_expires_at' => now()->subDay(),
    ]);
    expect($service->evaluateAiAssistantAccess()['reason'])->toBe('AI_ASSISTANT_EXPIRED');

    // Anti-clock-rollback: future trusted server time invalidates local clock rollback
    $sub->update([
        'ai_assistant_enabled' => true,
        'ai_assistant_expires_at' => now()->addDays(2),
        'last_trusted_server_at' => now()->addDays(5),
    ]);
    expect($service->evaluateAiAssistantAccess()['reason'])->toBe('AI_ASSISTANT_EXPIRED');

    // Active and valid
    $sub->update([
        'ai_assistant_enabled' => true,
        'ai_assistant_expires_at' => now()->addDays(30),
        'last_trusted_server_at' => now(),
    ]);
    expect($service->evaluateAiAssistantAccess()['allowed'])->toBeTrue();

    Http::fake([
        '*/extract' => Http::response([
            'tool' => null,
            'domain' => null,
            'args' => [],
            'needs_latest_year' => false,
            'direct_reply' => 'أهلاً بك!',
        ], 200),
    ]);

    $this->actingAs($user)
        ->postJson('/ai-assistant/ask', ['message' => 'كم المبيعات؟'])
        ->assertOk()
        ->assertJsonPath('answer', 'أهلاً بك!');
});
