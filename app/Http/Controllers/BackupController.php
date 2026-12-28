<?php

namespace App\Http\Controllers;

use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\PermissionRegistrar;
use ZipArchive;

class BackupController extends Controller
{
    /**
     * جداول الاشتراك والأجهزة لا تُنسخ بياناتها في النسخة الاحتياطية،
     * وتُفرَّغ بعد الاستعادة حتى تُجلب وتُتحقّق مباشرةً من منظومة الاشتراكات السحابية.
     */
    private const SUBSCRIPTION_TABLES = [
        'remote_subscriptions',
        'executed_commands',
        'lan_devices',
        'lan_device_role',
    ];

    private string $backupDir;

    public function __construct()
    {
        $this->backupDir = storage_path('app/backups/database');
    }

    public function index(): Response
    {
        $this->ensureBackupDir();

        $files = glob($this->backupDir . '/*.zip') ?: [];

        $backups = collect($files)
            ->map(function (string $path) {
                $filename = basename($path);
                $note     = null;

                $zip = new ZipArchive();
                if ($zip->open($path) === true) {
                    $idx = $zip->locateName('note.txt');
                    if ($idx !== false) {
                        $rawNote = $zip->getFromIndex($idx);
                        $note    = is_string($rawNote) && trim($rawNote) !== '' ? trim($rawNote) : null;
                    }
                    $zip->close();
                }

                $date = $this->extractBackupDate($filename, $path);

                return [
                    'filename' => $filename,
                    'size'     => $this->formatBytes((int) (filesize($path) ?: 0)),
                    'date'     => $date,
                    'note'     => $note,
                ];
            })
            ->sortByDesc('date')
            ->values();

        return Inertia::render('Backups/Index', [
            'backups' => $backups,
        ]);
    }

    public function create(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'note' => ['nullable', 'string', 'max:1000'],
        ], [
            'note.max' => 'الملاحظة يجب ألا تتجاوز 1000 حرف',
        ]);

        @set_time_limit(300);
        @ini_set('memory_limit', '512M');

        $this->ensureBackupDir();

        $timestamp  = now()->format('Y-m-d_H-i-s');
        $filename   = "backup_{$timestamp}_database.zip";
        $zipPath    = $this->backupDir . '/' . $filename;
        $sqlTmpPath = storage_path("app/backups/tmp_{$timestamp}_" . uniqid('', true) . '.sql');

        $handle = fopen($sqlTmpPath, 'w');
        if (!$handle) {
            return back()->with('error', 'تعذّر إنشاء ملف التخزين المؤقت');
        }

        try {
            $pdo = DB::connection()->getPdo();

            fwrite($handle, "-- Backup: {$filename}\n");
            fwrite($handle, '-- Generated: ' . now()->toDateTimeString() . "\n\n");
            fwrite($handle, "SET FOREIGN_KEY_CHECKS=0;\n\n");

            $tables = $pdo
                ->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
                ->fetchAll(\PDO::FETCH_COLUMN);

            foreach ($tables as $table) {
                $createRow = $pdo->query("SHOW CREATE TABLE `{$table}`")->fetch(\PDO::FETCH_ASSOC);
                $createSql = array_values($createRow)[1];
                fwrite($handle, "DROP TABLE IF EXISTS `{$table}`;\n");
                fwrite($handle, $createSql . ";\n\n");

                if (in_array($table, self::SUBSCRIPTION_TABLES, true)) {
                    fwrite($handle, "-- Data intentionally excluded for subscription table: {$table}\n\n");
                    continue;
                }

                $count = (int) $pdo->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();
                if ($count > 0) {
                    $offset = 0;
                    $chunk  = 500;
                    while ($offset < $count) {
                        $rows = $pdo
                            ->query("SELECT * FROM `{$table}` LIMIT {$chunk} OFFSET {$offset}")
                            ->fetchAll(\PDO::FETCH_ASSOC);
                        if (empty($rows)) {
                            break;
                        }

                        $cols   = '`' . implode('`, `', array_keys($rows[0])) . '`';
                        $values = [];
                        foreach ($rows as $row) {
                            $vals = array_map(
                                fn ($v) => $v === null ? 'NULL' : $pdo->quote((string) $v),
                                array_values($row)
                            );
                            $values[] = '(' . implode(', ', $vals) . ')';
                        }
                        fwrite($handle, "INSERT INTO `{$table}` ({$cols}) VALUES\n" . implode(",\n", $values) . ";\n");
                        $offset += $chunk;
                    }
                    fwrite($handle, "\n");
                }
            }

            fwrite($handle, "SET FOREIGN_KEY_CHECKS=1;\n");
            fclose($handle);
            $handle = null;

            $zip = new ZipArchive();
            if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                return back()->with('error', 'تعذّر ضغط ملف النسخة الاحتياطية');
            }

            $zip->addFile($sqlTmpPath, 'database.sql');

            $note = trim((string) ($validated['note'] ?? ''));
            if ($note !== '') {
                $zip->addFromString('note.txt', $note);
            }

            $zip->close();
        } catch (\Throwable $e) {
            if (file_exists($zipPath)) {
                @unlink($zipPath);
            }

            return back()->with('error', 'فشل إنشاء النسخة الاحتياطية: ' . $e->getMessage());
        } finally {
            if (is_resource($handle)) {
                fclose($handle);
            }
            if (file_exists($sqlTmpPath)) {
                @unlink($sqlTmpPath);
            }
        }

        return back()->with('success', 'تم إنشاء النسخة الاحتياطية بنجاح');
    }

    public function restore(string $filename): RedirectResponse
    {
        @set_time_limit(0);
        @ini_set('memory_limit', '1G');

        $zipPath = $this->resolveBackupPath($filename);
        if (!$zipPath || !file_exists($zipPath)) {
            return back()->with('error', 'ملف النسخة الاحتياطية غير موجود');
        }

        $tmpDir = storage_path('app/restore_temp_' . uniqid('', true));
        mkdir($tmpDir, 0755, true);

        try {
            $zip = new ZipArchive();
            if ($zip->open($zipPath) !== true) {
                return back()->with('error', 'تعذّر فتح ملف النسخة الاحتياطية');
            }
            $zip->extractTo($tmpDir);
            $zip->close();

            $sqlFile = $tmpDir . '/database.sql';
            if (!file_exists($sqlFile)) {
                return back()->with('error', 'ملف النسخة الاحتياطية لا يحتوي على ملف قاعدة بيانات صالح (database.sql)');
            }

            $this->restoreLargeSQL($sqlFile);

            // ترقية أي نسخة احتياطية قديمة تلقائياً إلى أحدث بنية جداول
            Artisan::call('migrate', ['--force' => true]);

            // تفريغ جداول الاشتراك والأجهزة بعد الاستعادة لضمان جلبها من Cloud-Subscription فقط
            DB::statement('SET FOREIGN_KEY_CHECKS=0');
            foreach (self::SUBSCRIPTION_TABLES as $subTable) {
                if (Schema::hasTable($subTable)) {
                    DB::table($subTable)->truncate();
                }
            }
            DB::statement('SET FOREIGN_KEY_CHECKS=1');

            Cache::flush();
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        } catch (\Throwable $e) {
            return back()->with('error', 'فشل استعادة قاعدة البيانات: ' . $e->getMessage());
        } finally {
            $this->deleteDir($tmpDir);
        }

        return back()->with('success', 'تمت استعادة النسخة الاحتياطية بنجاح');
    }

    public function download(string $filename)
    {
        $safeName = basename($filename);
        $zipPath  = $this->resolveBackupPath($safeName);

        if (!$zipPath || !file_exists($zipPath)) {
            abort(404);
        }

        return response()->download($zipPath, $safeName, [
            'Content-Type' => 'application/zip',
        ]);
    }

    public function delete(string $filename): RedirectResponse
    {
        $zipPath = $this->resolveBackupPath($filename);

        if (!$zipPath || !file_exists($zipPath)) {
            return back()->with('error', 'ملف النسخة الاحتياطية غير موجود');
        }

        unlink($zipPath);

        return back()->with('success', 'تم حذف النسخة الاحتياطية بنجاح');
    }

    public function upload(Request $request): RedirectResponse
    {
        @ini_set('memory_limit', '2048M');
        @ini_set('max_execution_time', '600');

        $request->validate([
            'file' => ['required', 'file', 'mimes:zip', 'max:2097152'],
        ], [
            'file.required' => 'يرجى اختيار ملف نسخة احتياطية بصيغة ZIP',
            'file.file'     => 'الملف المرفوع غير صالح',
            'file.mimes'    => 'يجب أن يكون الملف بصيغة .zip فقط',
            'file.max'      => 'حجم الملف يتجاوز الحد الأقصى المسموح به (2 جيجابايت)',
        ]);

        $this->ensureBackupDir();

        $file = $request->file('file');
        $zip  = new ZipArchive();
        if ($zip->open($file->getRealPath()) !== true) {
            return back()->withErrors([
                'file' => 'تعذّر فتح الملف المرفوع؛ تأكد من أنه أرشيف ZIP سليم',
            ]);
        }

        $hasSql = $zip->locateName('database.sql') !== false;
        $zip->close();

        if (!$hasSql) {
            return back()->withErrors([
                'file' => 'الملف المرفوع ليس أرشيف نسخة احتياطية صالحاً (يجب أن يحتوي على database.sql)',
            ]);
        }

        $original = basename($file->getClientOriginalName());
        if (!preg_match('/^backup_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_database\.zip$/', $original)) {
            $original = 'backup_' . now()->format('Y-m-d_H-i-s') . '_database.zip';
        }

        if (file_exists($this->backupDir . '/' . $original)) {
            $original = 'backup_' . now()->format('Y-m-d_H-i-s') . '_' . substr(uniqid('', true), -4) . '_database.zip';
        }

        $file->move($this->backupDir, $original);

        return back()->with('success', 'تم رفع النسخة الاحتياطية بنجاح');
    }

    // ─── Private Helpers ──────────────────────────────────────────────────────

    private function ensureBackupDir(): void
    {
        if (!is_dir($this->backupDir)) {
            mkdir($this->backupDir, 0755, true);
        }
    }

    private function resolveBackupPath(string $filename): ?string
    {
        $safeName = basename($filename);
        if (!str_ends_with(strtolower($safeName), '.zip')) {
            return null;
        }

        return $this->backupDir . '/' . $safeName;
    }

    private function extractBackupDate(string $filename, string $path): string
    {
        if (preg_match('/backup_(\d{4}-\d{2}-\d{2})_(\d{2})-(\d{2})-(\d{2})_database\.zip/', $filename, $m)) {
            return "{$m[1]} {$m[2]}:{$m[3]}:{$m[4]}";
        }

        $mtime = @filemtime($path);
        return $mtime ? Carbon::createFromTimestamp($mtime)->format('Y-m-d H:i:s') : '';
    }

    private function formatBytes(int $bytes): string
    {
        if ($bytes >= 1073741824) {
            return round($bytes / 1073741824, 2) . ' GB';
        }
        if ($bytes >= 1048576) {
            return round($bytes / 1048576, 2) . ' MB';
        }
        if ($bytes >= 1024) {
            return round($bytes / 1024, 2) . ' KB';
        }

        return $bytes . ' B';
    }

    /**
     * Stream and execute SQL statements sequentially without duplicating the full dump in memory.
     */
    private function restoreLargeSQL(string $sqlFile): void
    {
        $pdo = DB::connection()->getPdo();
        $pdo->exec('SET FOREIGN_KEY_CHECKS=0');

        // حذف كل الجداول الحالية أولاً لتجنّب بقاء جداول أحدث لا توجد في النسخة القديمة
        $existingTables = $pdo
            ->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
            ->fetchAll(\PDO::FETCH_COLUMN);
        foreach ($existingTables as $table) {
            $pdo->exec("DROP TABLE IF EXISTS `{$table}`");
        }

        $handle = fopen($sqlFile, 'r');
        if (!$handle) {
            throw new \RuntimeException('تعذّر قراءة ملف database.sql');
        }

        $current  = '';
        $inString = false;
        $strChar  = '';
        $escaped  = false;

        try {
            while (($line = fgets($handle)) !== false) {
                $trimmed = ltrim($line);

                if (!$inString && ($trimmed === '' || str_starts_with($trimmed, '--') || str_starts_with($trimmed, '#'))) {
                    continue;
                }

                $len = strlen($line);
                for ($i = 0; $i < $len; $i++) {
                    $char = $line[$i];

                    if ($inString) {
                        $current .= $char;
                        if ($escaped) {
                            $escaped = false;
                        } elseif ($char === '\\') {
                            $escaped = true;
                        } elseif ($char === $strChar) {
                            $inString = false;
                        }
                    } else {
                        if ($char === "'" || $char === '"') {
                            $inString = true;
                            $strChar  = $char;
                            $current .= $char;
                        } elseif ($char === '-' && $i + 1 < $len && $line[$i + 1] === '-') {
                            break;
                        } elseif ($char === ';') {
                            $stmt = trim($current);
                            if ($stmt !== '') {
                                $pdo->exec($stmt);
                            }
                            $current = '';
                        } else {
                            $current .= $char;
                        }
                    }
                }
            }

            $tail = trim($current);
            if ($tail !== '') {
                $pdo->exec($tail);
            }
        } finally {
            fclose($handle);
            $pdo->exec('SET FOREIGN_KEY_CHECKS=1');
        }
    }

    private function deleteDir(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $items = array_diff(scandir($dir) ?: [], ['.', '..']);
        foreach ($items as $item) {
            $path = $dir . '/' . $item;
            is_dir($path) ? $this->deleteDir($path) : unlink($path);
        }
        rmdir($dir);
    }
}
