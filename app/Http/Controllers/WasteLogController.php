<?php

namespace App\Http\Controllers;

use App\Http\Requests\WasteLogRequest;
use App\Models\Product;
use App\Models\User;
use App\Models\WasteLog;
use App\Repositories\Contracts\WasteLogRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WasteLogController extends Controller
{
    public function __construct(
        private WasteLogRepositoryInterface $wasteLogs,
    ) {}

    public function index(): Response
    {
        return Inertia::render('WasteLogs/Index', [
            'wasteLogs'          => fn() => $this->wasteLogs->paginated(30),
            'users'              => fn() => User::orderBy('name')->get(['id', 'name']),
            'products'           => fn() => Product::with('category:id,name,unit')->orderBy('name')->get(['id', 'name', 'stock', 'category_id', 'qrcode']),
            'canManageWasteLogs' => Auth::user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('WasteLogs/Create', [
            'products' => fn() => Product::with('category:id,name,unit')->orderBy('name')->get(['id', 'name', 'stock', 'category_id', 'qrcode']),
        ]);
    }

    public function store(WasteLogRequest $request): RedirectResponse
    {
        $userId = Auth::id();
        abort_unless($userId !== null, 403);

        $data = $request->validated();
        $items = $data['items'];

        $wasteLog = DB::transaction(function () use ($data, $items, $userId) {
            $productIds = collect($items)->pluck('product_id')->unique()->values()->all();
            $lockedProducts = Product::whereIn('id', $productIds)
                ->lockForUpdate()
                ->get(['id', 'name', 'stock'])
                ->keyBy('id');

            $totalsByProduct = [];
            foreach ($items as $item) {
                $pid = (int) $item['product_id'];
                $totalsByProduct[$pid] = ($totalsByProduct[$pid] ?? 0) + (float) $item['quantity'];
            }

            foreach ($totalsByProduct as $pid => $requestedQty) {
                $product = $lockedProducts->get($pid);
                if (!$product || $requestedQty > (float) $product->stock + 0.0001) {
                    $available = $product ? $product->stock : 0;
                    $name = $product ? $product->name : "#{$pid}";
                    throw ValidationException::withMessages([
                        'items' => "الكمية المطلوبة للمنتج ({$name}) تتجاوز المخزون المتاح حالياً ({$available})",
                    ]);
                }
            }

            $wasteLog = WasteLog::create([
                'user_id' => $userId,
                'notes'   => $data['notes'] ?? null,
            ]);

            foreach ($items as $item) {
                // WasteItemObserver automatically decrements product stock and flushes catalog cache
                $wasteLog->items()->create([
                    'product_id' => $item['product_id'],
                    'quantity'   => $item['quantity'],
                    'reason'     => $item['reason'],
                    'notes'      => $item['notes'] ?? null,
                    'created_at' => now(),
                ]);
            }

            return $wasteLog;
        });

        return redirect()->route('waste-logs.index')
            ->with('success', "تم تسجيل التالف (#{$wasteLog->id}) وخصم الكمية من المخزن بنجاح");
    }

    public function show(int $id): Response
    {
        return Inertia::render('WasteLogs/Show', [
            'wasteLog'           => $this->wasteLogs->findWithRelations($id),
            'canManageWasteLogs' => Auth::user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(
            Auth::user()?->hasAnyRole(['super-admin', 'admin']),
            403,
            'غير مصرح لك بحذف سجلات التالف'
        );

        DB::transaction(function () use ($id) {
            $wasteLog = WasteLog::whereHas('items', fn($q) => $q->where('reason', '!=', 'consumed'))
                ->with(['items' => fn($q) => $q->where('reason', '!=', 'consumed')])
                ->lockForUpdate()
                ->findOrFail($id);

            $productIds = $wasteLog->items->pluck('product_id')->unique()->values()->all();
            if (!empty($productIds)) {
                Product::whereIn('id', $productIds)->lockForUpdate()->get(['id']);
            }

            // Delete each WasteItem individually so WasteItemObserver restores stock safely
            foreach ($wasteLog->items as $item) {
                $item->delete();
            }

            if ($wasteLog->items()->count() === 0) {
                $wasteLog->delete();
            }
        });

        return redirect()->route('waste-logs.index')
            ->with('success', 'تم حذف سجل التالف وإعادة الكميات للمخزن بنجاح');
    }
}
