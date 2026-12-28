<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Product;
use App\Models\WasteItem;
use App\Models\WasteLog;
use App\Repositories\Contracts\ReportRepositoryInterface;
use App\Services\RolloverService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ConsumptionLogController extends Controller
{
    public function __construct(protected ReportRepositoryInterface $reports) {}

    public function index(Request $request): Response
    {
        $operationalCategories = Category::where('is_operational', true)->get(['id', 'unit']);
        $operationalCategoryIds = $operationalCategories->pluck('id')->toArray();
        $searchName = $request->input('search_name');
        $dateFrom   = $request->input('date_from');
        $dateTo     = $request->input('date_to');
        $periodId   = app(RolloverService::class)->getCurrentPeriodId();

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
        $consumedByUnit = [
            'pcs' => 0.0,
            'ml'  => 0.0,
            'g'   => 0.0,
        ];

        foreach ($operationalCategories as $cat) {
            $u = trim((string) ($cat->unit ?? ''));
            if ($u !== '' && !array_key_exists($u, $consumedByUnit)) {
                $consumedByUnit[$u] = 0.0;
            }
        }

        if (!empty($productIds)) {
            $rows = DB::table('waste_items')
                ->join('waste_logs', 'waste_logs.id', '=', 'waste_items.waste_log_id')
                ->join('products', 'products.id', '=', 'waste_items.product_id')
                ->join('categories', 'categories.id', '=', 'products.category_id')
                ->leftJoin('users', 'users.id', '=', 'waste_logs.user_id')
                ->where('waste_logs.period_id', $periodId)
                ->where('waste_items.reason', 'consumed')
                ->whereIn('waste_items.product_id', $productIds)
                ->when($dateFrom, fn($q) => $q->whereDate('waste_logs.created_at', '>=', $dateFrom))
                ->when($dateTo, fn($q) => $q->whereDate('waste_logs.created_at', '<=', $dateTo))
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

                $unitKey = trim((string) ($row->unit ?? '')) ?: 'unit';
                $consumedByUnit[$unitKey] = ($consumedByUnit[$unitKey] ?? 0.0) + $qty;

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

        $consumedByUnitList = collect($consumedByUnit)
            ->map(fn($qty, $unit) => [
                'unit'     => $unit,
                'quantity' => round($qty, 2),
            ])
            ->values()
            ->all();

        return Inertia::render('ConsumptionLogs/Index', [
            'filters'  => compact('searchName', 'dateFrom', 'dateTo'),
            'products' => $operationalProducts,
            'summary'  => [
                'totalOperationalValue'     => round($totalOperationalValue, 2),
                'totalConsumedValue'        => round($totalConsumedValue, 2),
                'remainingOperationalValue' => round($remainingOperationalValue, 2),
                'totalConsumedQty'          => round($totalConsumedQty, 2),
                'consumedByUnit'            => $consumedByUnitList,
                'recordsCount'              => count($logs),
            ],
            'logs'                     => $logs,
            'canManageConsumptionLogs' => Auth::user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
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
        $userId = Auth::id();
        abort_unless($userId !== null, 403);

        $validated = $request->validate([
            'notes'              => ['nullable', 'string', 'max:500'],
            'items'              => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity'   => ['required', 'integer', 'min:1'],
            'items.*.notes'      => ['nullable', 'string', 'max:255'],
        ], [
            'items.required'              => 'يجب إضافة مادة تشغيلية واحدة على الأقل',
            'items.min'                   => 'يجب إضافة مادة تشغيلية واحدة على الأقل',
            'items.*.product_id.required' => 'يجب اختيار المادة التشغيلية',
            'items.*.quantity.required'   => 'يجب تحديد الكمية المستهلكة',
            'items.*.quantity.integer'    => 'الكمية المستهلكة يجب أن تكون رقماً صحيحاً بدون كسور',
            'items.*.quantity.min'        => 'الكمية المستهلكة يجب أن تكون 1 على الأقل',
        ]);

        $items = $validated['items'];

        $wasteLog = DB::transaction(function () use ($validated, $items, $userId) {
            $productIds = collect($items)->pluck('product_id')->unique()->values()->all();
            $lockedProducts = Product::with('category:id,name,is_operational')
                ->whereIn('id', $productIds)
                ->lockForUpdate()
                ->get(['id', 'name', 'stock', 'category_id'])
                ->keyBy('id');

            $totalsByProduct = [];
            foreach ($items as $item) {
                $pid = (int) $item['product_id'];
                $totalsByProduct[$pid] = ($totalsByProduct[$pid] ?? 0) + (int) $item['quantity'];
            }

            foreach ($totalsByProduct as $pid => $requestedQty) {
                $product = $lockedProducts->get($pid);
                if (!$product || !$product->category?->is_operational) {
                    $name = $product ? $product->name : "#{$pid}";
                    throw ValidationException::withMessages([
                        'items' => "المنتج ({$name}) غير مصنف كمادة تشغيلية",
                    ]);
                }

                if ($requestedQty > (float) $product->stock + 0.0001) {
                    throw ValidationException::withMessages([
                        'items' => "الكمية المطلوبة للمادة ({$product->name}) ({$requestedQty}) تتجاوز المخزون المتاح ({$product->stock})",
                    ]);
                }
            }

            $wasteLog = WasteLog::create([
                'user_id' => $userId,
                'notes'   => $validated['notes'] ?? 'تسجيل استهلاك مواد تشغيلية',
            ]);

            foreach ($items as $item) {
                // WasteItemObserver automatically decrements product stock and flushes catalog cache
                WasteItem::create([
                    'waste_log_id' => $wasteLog->id,
                    'product_id'   => $item['product_id'],
                    'quantity'     => $item['quantity'],
                    'reason'       => 'consumed',
                    'notes'        => $item['notes'] ?? null,
                    'created_at'   => now(),
                ]);
            }

            return $wasteLog;
        });

        return redirect()->route('consumption-logs.index')
            ->with('success', "تم تسجيل الاستهلاك التشغيلي (#{$wasteLog->id}) بنجاح.");
    }

    public function show(int $id): Response
    {
        $log = WasteLog::whereHas('items', fn($q) => $q->where('reason', 'consumed'))
            ->with([
                'user:id,name',
                'items' => fn($q) => $q->where('reason', 'consumed')->with('product.category:id,name,unit'),
            ])
            ->findOrFail($id);

        $productIds = $log->items->pluck('product_id')->filter()->unique()->values()->toArray();
        $costMap = [];
        if (!empty($productIds)) {
            $stockData = $this->reports->stockStatus(null, null, false, false, false, false, null, null, $productIds, null, null);
            foreach ($stockData as $entry) {
                $costMap[$entry['id']] = (float) ($entry['avg_purchase_cost'] ?? $entry['last_purchase_cost'] ?? 0);
            }
        }

        $totalCost = 0.0;
        $items = $log->items->map(function ($item) use ($costMap, &$totalCost) {
            $unitCost = $costMap[$item->product_id] ?? 0.0;
            $lineTotal = (float) $item->quantity * $unitCost;
            $totalCost += $lineTotal;

            return array_merge($item->toArray(), [
                'unit_cost'  => round($unitCost, 2),
                'line_total' => round($lineTotal, 2),
            ]);
        })->values()->all();

        $logData = array_merge($log->toArray(), [
            'total_cost' => round($totalCost, 2),
            'items'      => $items,
        ]);

        return Inertia::render('ConsumptionLogs/Show', [
            'log'                      => $logData,
            'canManageConsumptionLogs' => Auth::user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(
            Auth::user()?->hasAnyRole(['super-admin', 'admin']),
            403,
            'غير مصرح لك بحذف سجلات الاستهلاك'
        );

        DB::transaction(function () use ($id) {
            $log = WasteLog::whereHas('items', fn($q) => $q->where('reason', 'consumed'))
                ->with(['items' => fn($q) => $q->where('reason', 'consumed')])
                ->lockForUpdate()
                ->findOrFail($id);

            $productIds = $log->items->pluck('product_id')->unique()->values()->all();
            if (!empty($productIds)) {
                Product::whereIn('id', $productIds)->lockForUpdate()->get(['id']);
            }

            // Delete each item individually via Eloquent so WasteItemObserver::deleted fires
            // and restores stock for each product automatically
            foreach ($log->items as $item) {
                $item->delete();
            }

            if ($log->items()->count() === 0) {
                $log->delete();
            }
        });

        return redirect()->route('consumption-logs.index')
            ->with('success', "تم حذف سجل الاستهلاك #{$id} واستعادة المخزون بنجاح.");
    }
}
