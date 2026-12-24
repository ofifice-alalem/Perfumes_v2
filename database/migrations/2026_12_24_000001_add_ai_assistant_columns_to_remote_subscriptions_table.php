<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('remote_subscriptions', function (Blueprint $table) {
            $table->boolean('ai_assistant_enabled')->default(false)->after('check_interval_minutes');
            $table->timestamp('ai_assistant_expires_at')->nullable()->after('ai_assistant_enabled');
        });
    }

    public function down(): void
    {
        Schema::table('remote_subscriptions', function (Blueprint $table) {
            $table->dropColumn(['ai_assistant_enabled', 'ai_assistant_expires_at']);
        });
    }
};
