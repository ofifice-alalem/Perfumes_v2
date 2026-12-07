<?php

namespace App\Http\Controllers;

use App\Models\InventoryLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class InventoryLogController extends Controller
{
    public function index(Request $request): Response
    {
        $search   = trim((string) $request->input('search', ''));
        $userId   = $request->integer('user_id') ?: null;
        $dateFrom = $request->input('date_from');
        $dateTo   = $request->input('date_to');

        $dateFromFull = $dateFrom ? Carbon::parse($dateFrom)->startOfDay()->format('Y-m-d H:i:s') : null;
        $dateToFull   = $dateTo   ? Carbon::parse($dateTo)->endOfDay()->format('Y-m-d H:i:s') : null;

        $baseQuery = InventoryLog::query()
            ->when($search !== '', function ($q) use ($search) {
                $numeric = ltrim($search, '#');
                $q->where(function ($sq) use ($search, $numeric) {
                    $sq->where('notes', 'like', '%' . $search . '%')
                       ->orWhereHas('user', fn($uq) => $uq->where('name', 'like', '%' . $search . '%'));
                    if ($numeric !== '' && ctype_digit($numeric)) {
                        $sq->orWhere('id', (int) $numeric);
                    }
                });
            })
            ->when($userId, fn($q) => $q->where('user_id', $userId))
            ->when($dateFromFull, fn($q) => $q->where('created_at', '>=', $dateFromFull))
            ->when($dateToFull, fn($q) => $q->where('created_at', '<=', $dateToFull));

        $matchingIds = (clone $baseQuery)->pluck('id');

        $itemAgg = DB::table('inventory_log_items')
            ->whereIn('inventory_log_id', $matchingIds)
            ->selectRaw('COUNT(*) as total_items')
            ->selectRaw('SUM(CASE WHEN difference < 0 THEN 1 ELSE 0 END) as total_shortages')
            ->selectRaw('SUM(CASE WHEN difference > 0 THEN 1 ELSE 0 END) as total_surpluses')
            ->first();

        $summary = [
            'total_logs'      => $matchingIds->count(),
            'total_items'     => (int) ($itemAgg->total_items ?? 0),
            'total_shortages' => (int) ($itemAgg->total_shortages ?? 0),
            'total_surpluses' => (int) ($itemAgg->total_surpluses ?? 0),
        ];

        $logs = (clone $baseQuery)
            ->with('user:id,name')
            ->withCount([
                'items',
                'items as shortage_count' => fn($q) => $q->where('difference', '<', 0),
                'items as surplus_count'  => fn($q) => $q->where('difference', '>', 0),
            ])
            ->orderBy('created_at', 'desc')
            ->orderBy('id', 'desc')
            ->paginate(12)
            ->withQueryString();

        return Inertia::render('InventoryLogs/Index', [
            'logs'    => $logs,
            'users'   => fn() => User::orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search'   => $search ?: null,
                'userId'   => $userId,
                'dateFrom' => $dateFrom,
                'dateTo'   => $dateTo,
            ],
            'summary' => $summary,
        ]);
    }

    public function show(int $id): Response
    {
        $log = InventoryLog::with(['user', 'items.product.category'])->findOrFail($id);

        return Inertia::render('InventoryLogs/Show', [
            'log' => $log,
        ]);
    }

    public function destroy(int $id)
    {
        $log = InventoryLog::findOrFail($id);

        DB::transaction(function () use ($log) {
            $log->items()->delete();
            $log->delete();
        });

        return redirect()->route('inventory-logs.index')
            ->with('success', 'تم حذف الجرد بنجاح');
    }

    public function pdf(int $id)
    {
        $log = InventoryLog::with(['user', 'items.product.category'])->findOrFail($id);

        $arabic = new \ArPHP\I18N\Arabic();
        $g = fn(?string $text) => $text
            ? $arabic->utf8Glyphs(
                str_replace(
                    ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'],
                    ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
                    $text
                ),
                50,
                false
            )
            : '';

        $labels = [
            'title'        => $g('تقرير إقفال الجرد #' . $log->id),
            'generated_at' => '<span dir="ltr">' . $log->created_at->format('Y-m-d H:i') . '</span>',
            'date_raw'     => $log->created_at->format('Y-m-d H:i'),
            'total_items'  => $log->items->count(),
            'filter_info'  => $g('معلومات التقرير'),
            'label_user'   => $g('المسؤول عن الجرد'),
            'label_date'   => $g('تاريخ الإقفال'),
            'label_notes'  => $g('ملاحظات الجرد'),
        ];

        $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('reports.inventory-log-pdf', [
            'log'    => $log,
            'labels' => $labels,
            'g'      => $g,
            'fmtN'   => fn($n) => fmod((float) $n, 1.0) == 0.0
                ? number_format((float) $n, 0)
                : number_format((float) $n, 2),
        ])
        ->setPaper('A4')
        ->setOption('isHtml5ParserEnabled', true)
        ->setOption('isFontSubsettingEnabled', true);

        return $pdf->stream('inventory_log_' . $log->id . '.pdf');
    }
}
