<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Product;
use App\Models\WasteItem;
use App\Models\WasteLog;
use App\Repositories\Contracts\ReportRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ConsumptionLogController extends Controller
{
    public function __construct(protected ReportRepositoryInterface $reports) {}

    public function index(Request $request): Response
    {
        $operationalCategoryIds = Category::where('is_operational', true)->pluck('id')->toArray();
        $searchName = $request->input('search_name');
        $dateFrom   = $request->input('date_from');
        $dateTo     = $request->input('date_to');

        $productIds = !empty($operationalCategoryIds)
            ? Product::whereIn('category_id', $operationalCategoryIds)
                ->when($searchName, fn($q) => $q->where('name', 'like', '%' . trim($searchName) . '%'))
                ->pluck('id')
                ->toArray()
            : [];

        $stockData = !empty($productIds)
            ? $this->reports->stockStatus(null, null, false, false, false, false, null, null, $productIds, null, null)
            : [];

        $costMap = [];
        $remainingOperationalValue = 0.0;
        foreach ($stockData as $item) {
            $cost = (float) ($item['avg_purchase_cost'] ?? $item['last_purchase_cost'] ?? 0);
            $costMap[$item['id']] = $cost;
            $remainingOperationalValue += max(0, (float) $item['stock']) * $cost;
        }

        $logs = [];
        $totalConsumedValue = 0.0;
        $totalConsumedQty = 0.0;

        if (!empty($productIds)) {
            $rows = DB::table('waste_items')
                ->join('waste_logs', 'waste_logs.id', '=', 'waste_items.waste_log_id')
                ->join('products', 'products.id', '=', 'waste_items.product_id')
                ->join('categories', 'categories.id', '=', 'products.category_id')
                ->leftJoin('users', 'users.id', '=', 'waste_logs.user_id')
                ->where('waste_items.reason', 'consumed')
                ->whereIn('waste_items.product_id', $productIds)
                ->when($dateFrom, fn($q) => $q->where('waste_logs.created_at', '>=', $dateFrom . ' 00:00:00'))
                ->when($dateTo, fn($q) => $q->where('waste_logs.created_at', '<=', $dateTo . ' 23:59:59'))
                ->select(
                    'waste_items.id',
                    'waste_items.waste_log_id',
                    'waste_items.product_id',
                    'waste_items.quantity',
                    'products.name as product_name',
                    'categories.unit',
                    'waste_logs.notes',
                    'waste_logs.created_at',
                    'users.name as user_name'
                )
                ->orderByDesc('waste_logs.created_at')
                ->get();

            $groupedLogs = [];
            foreach ($rows as $row) {
                $qty = (float) $row->quantity;
                $unitCost = $costMap[$row->product_id] ?? 0.0;
                $value = $qty * $unitCost;
                $totalConsumedQty += $qty;
                $totalConsumedValue += $value;

                $logId = $row->waste_log_id;
                if (!isset($groupedLogs[$logId])) {
                    $groupedLogs[$logId] = [
                        'id'          => $logId,
                        'items_count' => 0,
                        'total_qty'   => 0.0,
                        'total_cost'  => 0.0,
                        'notes'       => $row->notes,
                        'user_name'   => $row->user_name ?? '—',
                        'created_at'  => $row->created_at,
                    ];
                }
                $groupedLogs[$logId]['items_count'] += 1;
                $groupedLogs[$logId]['total_qty']   += $qty;
                $groupedLogs[$logId]['total_cost']  += $value;
            }
            $logs = array_values($groupedLogs);
        }

        $totalOperationalValue = $remainingOperationalValue + $totalConsumedValue;

        $operationalProducts = !empty($operationalCategoryIds)
            ? Product::whereIn('category_id', $operationalCategoryIds)->orderBy('name')->get(['id', 'name'])
            : collect();

        return Inertia::render('ConsumptionLogs/Index', [
            'filters'  => compact('searchName', 'dateFrom', 'dateTo'),
            'products' => $operationalProducts,
            'summary'  => [
                'totalOperationalValue'     => round($totalOperationalValue, 2),
                'totalConsumedValue'        => round($totalConsumedValue, 2),
                'remainingOperationalValue' => round($remainingOperationalValue, 2),
                'totalConsumedQty'          => round($totalConsumedQty, 2),
                'recordsCount'              => count($logs),
            ],
            'logs' => $logs,
        ]);
    }

    public function create(): Response
    {
        $products = Product::with('category:id,name,unit')
            ->whereHas('category', fn($q) => $q->where('is_operational', true))
            ->orderBy('name')
            ->get(['id', 'name', 'stock', 'category_id', 'qrcode']);

        return Inertia::render('ConsumptionLogs/Create', [
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'notes'              => ['nullable', 'string', 'max:500'],
            'items'              => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity'   => ['required', 'numeric', 'gt:0'],
            'items.*.notes'      => ['nullable', 'string', 'max:255'],
        ]);

        DB::transaction(function () use ($validated) {
            $wasteLog = WasteLog::create([
                'user_id' => auth()->id(),
                'notes'   => $validated['notes'] ?? 'تسجيل استهلاك مواد تشغيلية',
            ]);

            foreach ($validated['items'] as $item) {
                WasteItem::create([
                    'waste_log_id' => $wasteLog->id,
                    'product_id'   => $item['product_id'],
                    'quantity'     => $item['quantity'],
                    'reason'       => 'consumed',
                    'notes'        => $item['notes'] ?? null,
                    'created_at'   => now(),
                ]);
            }
        });

        return redirect()->route('consumption-logs.index')->with('success', 'تم تسجيل الاستهلاك التشغيلي بنجاح.');
    }

    public function show(int $id): Response
    {
        $log = WasteLog::with(['user:id,name', 'items' => fn($q) => $q->where('reason', 'consumed')->with('product.category:id,name,unit')])
            ->findOrFail($id);

        return Inertia::render('ConsumptionLogs/Show', [
            'log' => $log,
        ]);
    }

    public function destroy(int $id): RedirectResponse
    {
        $log = WasteLog::with(['items' => fn($q) => $q->where('reason', 'consumed')])->findOrFail($id);

        DB::transaction(function () use ($log) {
            // Delete each item individually via Eloquent so WasteItemObserver::deleted fires
            // and restores stock for each product automatically
            foreach ($log->items as $item) {
                $item->delete();
            }
            $log->delete();
        });

        return redirect()->route('consumption-logs.index')->with('success', "تم حذف سجل الاستهلاك #{$id} واستعادة المخزون بنجاح.");
    }
}
