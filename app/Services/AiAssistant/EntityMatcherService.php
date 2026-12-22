<?php

namespace App\Services\AiAssistant;

use Illuminate\Support\Facades\DB;

class EntityMatcherService
{
    private const ROLE_PREFIXES = [
        'البائع ',
        'بائع ',
        'الكاشير ',
        'كاشير ',
        'العميل ',
        'عميل ',
        'الزبون ',
        'زبون ',
        'المورد ',
        'مورد ',
        'الشركة ',
        'شركة ',
    ];

    public function normalizeName(string $value): string
    {
        $value = mb_strtolower(trim($value), 'UTF-8');
        // Remove Arabic diacritics and tatweel
        $value = preg_replace('/[\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', $value) ?? $value;
        $value = str_replace(['أ', 'إ', 'آ'], 'ا', $value);
        $value = str_replace('ى', 'ي', $value);
        $value = preg_replace('/\s+/u', ' ', $value) ?? $value;

        return trim($value);
    }

    public function normalizeArabicNumbers(string $value): string
    {
        return str_replace(
            ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'],
            ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
            $value
        );
    }

    private function compactName(string $value): string
    {
        return str_replace(' ', '', $this->normalizeName($value));
    }

    private function stripAl(string $value): string
    {
        $norm = $this->normalizeName($value);
        if (str_starts_with($norm, 'ال') && mb_strlen($norm, 'UTF-8') > 3) {
            return mb_substr($norm, 2, null, 'UTF-8');
        }

        return $norm;
    }

    public function trimPunctuation(string $value): string
    {
        return preg_replace('/^[\s\'"`,،؟?.!]+|[\s\'"`,،؟?.!]+$/u', '', $value) ?? trim($value);
    }

    private function stripRolePrefix(string $value): string
    {
        $cleaned = $this->trimPunctuation($value);
        $normCleaned = $this->normalizeName($cleaned);

        foreach (self::ROLE_PREFIXES as $prefix) {
            $normPrefix = $this->normalizeName($prefix);
            if (str_starts_with($normCleaned, $normPrefix)) {
                return trim(mb_substr($cleaned, mb_strlen($prefix, 'UTF-8'), null, 'UTF-8'));
            }
        }

        return $cleaned;
    }

    /**
     * UTF-8 safe Levenshtein-based similarity ratio (0..100).
     */
    private function similarityPercent(string $a, string $b): float
    {
        if ($a === $b) {
            return 100.0;
        }
        $lenA = mb_strlen($a, 'UTF-8');
        $lenB = mb_strlen($b, 'UTF-8');
        if ($lenA === 0 || $lenB === 0) {
            return 0.0;
        }

        $charsA = preg_split('//u', $a, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $charsB = preg_split('//u', $b, -1, PREG_SPLIT_NO_EMPTY) ?: [];

        $prev = range(0, $lenB);
        for ($i = 1; $i <= $lenA; $i++) {
            $curr = [$i];
            for ($j = 1; $j <= $lenB; $j++) {
                $cost = ($charsA[$i - 1] === $charsB[$j - 1]) ? 0 : 1;
                $curr[$j] = min(
                    $prev[$j] + 1,
                    $curr[$j - 1] + 1,
                    $prev[$j - 1] + $cost
                );
            }
            $prev = $curr;
        }

        $distance = $prev[$lenB];
        $maxLen = max($lenA, $lenB);

        return (1.0 - ($distance / $maxLen)) * 100.0;
    }

    /**
     * Generic fuzzy matcher over any (id, name) table.
     *
     * @return array{status: 'matched'|'confirmation'|'not_found', id?: int, name?: string, score?: float, suggestions?: array<int, array{name: string, score: float}>}
     */
    private function matchFromTable(string $table, ?string $userName, bool $stripPrefix = false, bool $excludeIdOne = false): array
    {
        $raw = trim((string) $userName);
        if ($raw === '') {
            return ['status' => 'not_found'];
        }

        $cleaned = $stripPrefix ? $this->stripRolePrefix($raw) : $this->trimPunctuation($raw);
        if ($cleaned === '') {
            return ['status' => 'not_found'];
        }

        $rows = DB::table($table)
            ->when($excludeIdOne, fn ($q) => $q->where('id', '!=', 1))
            ->orderBy('name')
            ->get(['id', 'name']);

        if ($rows->isEmpty()) {
            return ['status' => 'not_found'];
        }

        $query = $this->normalizeName($cleaned);
        $queryCompact = $this->compactName($cleaned);

        foreach ($rows as $r) {
            if ($this->normalizeName($r->name) === $query) {
                return ['status' => 'matched', 'id' => (int) $r->id, 'name' => $r->name, 'score' => 100.0];
            }
        }

        foreach ($rows as $r) {
            if ($this->compactName($r->name) === $queryCompact) {
                return ['status' => 'matched', 'id' => (int) $r->id, 'name' => $r->name, 'score' => 100.0];
            }
        }

        $partials = [];
        foreach ($rows as $r) {
            $normName = $this->normalizeName($r->name);
            $compName = $this->compactName($r->name);
            if (($query !== '' && str_contains($normName, $query)) || ($queryCompact !== '' && str_contains($compName, $queryCompact))) {
                $partials[] = $r;
            }
        }
        if (count($partials) === 1) {
            return ['status' => 'matched', 'id' => (int) $partials[0]->id, 'name' => $partials[0]->name, 'score' => 100.0];
        }

        $scores = [];
        foreach ($rows as $r) {
            $score = $this->similarityPercent($queryCompact, $this->compactName($r->name));
            $scores[] = ['id' => (int) $r->id, 'name' => $r->name, 'score' => $score];
        }

        usort($scores, fn (array $a, array $b) => $b['score'] <=> $a['score']);
        $best = $scores[0];
        $secondScore = $scores[1]['score'] ?? 0.0;

        if ($best['score'] >= 88.0) {
            return [
                'status' => 'matched',
                'id' => $best['id'],
                'name' => $best['name'],
                'score' => round($best['score'], 1),
            ];
        }

        if ($best['score'] >= 72.0 || ($best['score'] >= 60.0 && ($best['score'] - $secondScore) >= 15.0)) {
            return [
                'status' => 'confirmation',
                'id' => $best['id'],
                'name' => $best['name'],
                'score' => round($best['score'], 1),
            ];
        }

        return [
            'status' => 'not_found',
            'suggestions' => array_map(
                fn (array $item) => ['name' => $item['name'], 'score' => round($item['score'], 1)],
                array_slice($scores, 0, 3)
            ),
        ];
    }

    /**
     * Match a product name against DB products with fuzzy confirmation threshold (72%..88%).
     */
    public function matchProduct(?string $userName): array
    {
        return $this->matchFromTable('products', $userName, stripPrefix: false);
    }

    /**
     * Match a customer name against DB customers with fuzzy confirmation threshold (72%..88%).
     */
    public function matchCustomer(?string $userName): array
    {
        return $this->matchFromTable('customers', $userName, stripPrefix: true, excludeIdOne: true);
    }

    /**
     * Match a supplier name against DB suppliers with fuzzy confirmation threshold (72%..88%).
     */
    public function matchSupplier(?string $userName): array
    {
        return $this->matchFromTable('suppliers', $userName, stripPrefix: true);
    }

    public function resolveSalesperson(?string $rawName): ?string
    {
        if ($rawName === null || trim($rawName) === '') {
            return null;
        }

        $cleaned = $this->stripRolePrefix($rawName);
        $users = DB::table('users')->orderBy('name')->pluck('name')->all();
        if (empty($users)) {
            return $cleaned;
        }

        $normTarget = $this->normalizeName($cleaned);
        $strippedTarget = $this->stripAl($cleaned);

        foreach ($users as $u) {
            if ($this->normalizeName($u) === $normTarget) {
                return $u;
            }
        }
        foreach ($users as $u) {
            if ($this->stripAl($u) === $strippedTarget) {
                return $u;
            }
        }
        $partials = array_values(array_filter(
            $users,
            fn (string $u) => $strippedTarget !== '' && str_contains($this->stripAl($u), $strippedTarget)
        ));
        if (count($partials) === 1) {
            return $partials[0];
        }

        return $cleaned;
    }

    public function resolvePaymentMethod(?string $rawName): ?string
    {
        if ($rawName === null || trim($rawName) === '') {
            return null;
        }

        $methods = DB::table('payment_methods')->orderBy('name')->pluck('name')->all();
        if (empty($methods)) {
            return trim($rawName);
        }

        $norm = fn (string $s) => str_replace('ة', 'ه', $this->normalizeName($s));
        $stripAlWords = function (string $s) use ($norm): string {
            $words = preg_split('/\s+/u', $norm($s), -1, PREG_SPLIT_NO_EMPTY) ?: [];
            $words = array_map(
                fn (string $w) => (str_starts_with($w, 'ال') && mb_strlen($w, 'UTF-8') > 3)
                    ? mb_substr($w, 2, null, 'UTF-8')
                    : $w,
                $words
            );

            return implode(' ', $words);
        };

        $normRaw = $norm($rawName);
        $strippedRaw = $stripAlWords($rawName);

        foreach ($methods as $m) {
            if ($norm($m) === $normRaw || $stripAlWords($m) === $strippedRaw) {
                return $m;
            }
        }
        foreach ($methods as $m) {
            $strippedM = $stripAlWords($m);
            if ($strippedRaw !== '' && (str_contains($strippedM, $strippedRaw) || str_contains($strippedRaw, $strippedM))) {
                return $m;
            }
        }

        return trim($rawName);
    }

    public function resolveCustomer(?string $rawName): ?string
    {
        if ($rawName === null || trim($rawName) === '') {
            return null;
        }

        $cleaned = $this->stripRolePrefix($rawName);
        $customers = DB::table('customers')->orderBy('name')->pluck('name')->all();
        if (empty($customers)) {
            return $cleaned;
        }

        $normTarget = $this->normalizeName($cleaned);
        foreach ($customers as $c) {
            if ($this->normalizeName($c) === $normTarget) {
                return $c;
            }
        }

        $partials = array_values(array_filter(
            $customers,
            fn (string $c) => $normTarget !== '' && str_contains($this->normalizeName($c), $normTarget)
        ));
        if (count($partials) === 1) {
            return $partials[0];
        }

        return $cleaned;
    }

    public function resolveSupplier(?string $rawName): ?string
    {
        if ($rawName === null || trim($rawName) === '') {
            return null;
        }

        $cleaned = $this->stripRolePrefix($rawName);
        $suppliers = DB::table('suppliers')->orderBy('name')->pluck('name')->all();
        if (empty($suppliers)) {
            return $cleaned;
        }

        $normTarget = $this->normalizeName($cleaned);
        foreach ($suppliers as $s) {
            if ($this->normalizeName($s) === $normTarget) {
                return $s;
            }
        }

        $partials = array_values(array_filter(
            $suppliers,
            fn (string $s) => $normTarget !== '' && str_contains($this->normalizeName($s), $normTarget)
        ));
        if (count($partials) === 1) {
            return $partials[0];
        }

        return $cleaned;
    }

    public function resolveCategory(?string $rawName): ?string
    {
        if ($rawName === null || trim($rawName) === '') {
            return null;
        }

        $cleaned = $this->trimPunctuation($rawName);
        $categories = DB::table('categories')->orderBy('name')->pluck('name')->all();
        if (empty($categories)) {
            return $cleaned;
        }

        $normTarget = $this->normalizeName($cleaned);
        foreach ($categories as $cat) {
            if ($this->normalizeName($cat) === $normTarget) {
                return $cat;
            }
        }

        $partials = array_values(array_filter(
            $categories,
            fn (string $cat) => $normTarget !== '' && str_contains($this->normalizeName($cat), $normTarget)
        ));
        if (count($partials) === 1) {
            return $partials[0];
        }

        return $cleaned;
    }

    public function buildClarificationMessage(string $originalName, array $matchResult, string $entityLabel = 'المنتج', string $pluralLabel = 'المنتجات'): string
    {
        if (($matchResult['status'] ?? '') === 'confirmation') {
            return "هل تقصد {$entityLabel} «{$matchResult['name']}»؟ نسبة التشابه {$matchResult['score']}%. يرجى تأكيد الاسم.";
        }

        $suggestions = $matchResult['suggestions'] ?? [];
        if (!empty($suggestions)) {
            $names = implode('، ', array_column($suggestions, 'name'));
            return "لم أتمكن من تحديد {$entityLabel} «{$originalName}». أقرب {$pluralLabel}: {$names}. يرجى كتابة الاسم بشكل أوضح.";
        }

        return "لم يتم العثور على {$entityLabel} «{$originalName}» في قاعدة البيانات.";
    }
}
