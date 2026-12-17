<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('executed_commands', function (Blueprint $table) {
            $table->unsignedInteger('command_id')->primary();
            $table->unsignedInteger('subscription_id')->nullable()->index();
            $table->string('type', 32);
            $table->json('payload');
            $table->timestamp('command_created_at', 3)->nullable();
            $table->timestamp('command_server_time', 3)->nullable();
            $table->string('key_id', 64);
            $table->text('signature');
            $table->string('local_status', 32)->default('queued')->index();
            $table->json('result')->nullable();
            $table->boolean('delivered_ack_sent')->default(false);
            $table->boolean('synced_to_cloud')->default(false)->index();
            $table->timestamp('received_at', 3)->nullable();
            $table->timestamp('executed_at', 3)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('executed_commands');
    }
};
