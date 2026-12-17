<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('remote_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('cloud_subscription_id')->nullable()->unique();
            $table->unsignedInteger('cloud_client_id')->nullable();
            $table->string('domain', 255)->nullable()->unique();
            $table->text('activation_code')->nullable();
            $table->string('binding_status', 32)->default('unbound');
            $table->string('status', 32)->default('suspended');
            $table->boolean('lan_enabled')->default(true);
            $table->unsignedInteger('lan_max_devices')->default(0);
            $table->boolean('wan_enabled')->default(false);
            $table->unsignedInteger('check_interval_minutes')->default(60);
            $table->timestamp('starts_at', 3)->nullable();
            $table->timestamp('expires_at', 3)->nullable();
            $table->timestamp('valid_until', 3)->nullable();
            $table->timestamp('next_check_at', 3)->nullable();
            $table->timestamp('last_checked_at', 3)->nullable();
            $table->timestamp('last_trusted_server_at', 3)->nullable();
            $table->timestamp('last_applied_config_at', 3)->nullable();
            $table->unsignedInteger('last_applied_config_command_id')->nullable();
            $table->string('last_wan_denial_reason', 64)->nullable();
            $table->string('last_kill_switch_reason', 255)->nullable();
            $table->string('key_id', 64)->nullable();
            $table->text('signature')->nullable();
            $table->json('signed_envelope_json')->nullable();
            $table->unsignedInteger('pending_activation_request_id')->nullable();
            $table->string('pending_activation_phone', 50)->nullable();
            $table->string('pending_activation_client_name', 191)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('remote_subscriptions');
    }
};
