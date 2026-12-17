<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE waste_items MODIFY COLUMN reason ENUM('broken', 'spilled', 'expired', 'lost', 'other', 'consumed') NOT NULL DEFAULT 'other'");
        } else {
            Schema::table('waste_items', function (Blueprint $table) {
                $table->string('reason')->default('other')->change();
            });
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'mysql') {
            DB::statement("ALTER TABLE waste_items MODIFY COLUMN reason ENUM('broken', 'spilled', 'expired', 'lost', 'other') NOT NULL DEFAULT 'other'");
        }
    }
};
