<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lan_device_role', function (Blueprint $table) {
            $table->foreignId('lan_device_id')
                ->constrained('lan_devices')
                ->cascadeOnDelete();
            $table->unsignedBigInteger('role_id');
            $table->foreign('role_id')
                ->references('id')
                ->on(config('permission.table_names.roles', 'roles'))
                ->cascadeOnDelete();

            $table->primary(['lan_device_id', 'role_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('lan_device_role');
    }
};
