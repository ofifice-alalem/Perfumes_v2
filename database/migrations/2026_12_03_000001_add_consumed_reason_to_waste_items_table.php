<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        DB::statement("ALTER TABLE waste_items MODIFY COLUMN reason ENUM('broken', 'spilled', 'expired', 'lost', 'other', 'consumed') NOT NULL DEFAULT 'other'");
    }

    public function down(): void
    {
        DB::statement("ALTER TABLE waste_items MODIFY COLUMN reason ENUM('broken', 'spilled', 'expired', 'lost', 'other') NOT NULL DEFAULT 'other'");
    }
};
