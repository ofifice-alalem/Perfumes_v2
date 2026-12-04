<?php

namespace App\Http\Controllers;

use App\Http\Requests\PurchaseRequest;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\SupplierPayment;
use App\Models\SupplierSettlement;
use App\Observers\PurchaseItemObserver;
use App\Repositories\Contracts\PurchaseRepositoryInterface;
use App\Repositories\Contracts\SupplierRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PurchaseController extends Controller
{
    public function __construct(
        private PurchaseRepositoryInterface $purchases,
        private SupplierRepositoryInterface $suppliers,
    ) {}

    public function index(): Response
    {
        return Inertia::render('Purchases/Index', [
            'purchases'          => $this->purchases->paginated(30),
            'counts'             => fn() => $this->purchases->getStatusCounts(),
            'suppliers'          => fn() => $this->suppliers->forSelectList(),
            'products'           => fn() => Product::orderBy('name')->get(['id', 'name']),
            'paymentMethods'     => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canManagePurchases' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Purchases/Create', [
            'suppliers'      => $this->suppliers->forSelectList()->filter->is_active->values(),
            'products'       => Product::with('category')->orderBy('name')->get(['id', 'name', 'stock', 'category_id', 'qrcode']),
            'paymentMethods' => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(PurchaseRequest $request): RedirectResponse
    {
        $data = $request->validated();

        $purchase = DB::transaction(function () use ($data) {
            $isCash = (int) $data['supplier_id'] === 1;

            $purchase = $this->purchases->create([
                'supplier_id'    => $data['supplier_id'],
                'user_id'        => auth()->id(),
                'notes'          => $data['notes'] ?? null,
                'total'          => 0,
                'paid_amount'    => 0,
                'due_amount'     => 0,
                'payment_status' => 'unpaid',
            ]);

            foreach ($data['items'] as $item) {
                $lineTotal = (float) $item['line_total'];
                $quantity  = (float) $item['quantity'];
                $unitCost  = $quantity > 0 ? $lineTotal / $quantity : 0;

                PurchaseItem::create([
                    'purchase_id' => $purchase->id,
                    'product_id'  => $item['product_id'],
                    'quantity'    => $quantity,
                    'unit_cost'   => $unitCost,
                    'line_total'  => $lineTotal,
                    'created_at'  => now(),
                ]);
            }

            $purchase->refresh();

            foreach ($data['payments'] ?? [] as $payment) {
                $amount = (float) $payment['amount'];
                if ($amount <= 0) continue;

                SupplierPayment::create([
                    'supplier_id'       => $purchase->supplier_id,
                    'user_id'           => auth()->id(),
                    'purchase_id'       => $purchase->id,
                    'payment_method_id' => $payment['payment_method_id'],
                    'amount'            => $amount,
                    'notes'             => $payment['notes'] ?? null,
                    'created_at'        => now(),
                ]);
            }

            return $purchase;
        });

        \Illuminate\Support\Facades\Cache::forget('pos_products_catalog_base');

        return redirect()->route('purchases.show', $purchase->id)
            ->with('success', 'تم إنشاء فاتورة الشراء بنجاح');
    }

    public function show(int $id): Response
    {
        return Inertia::render('Purchases/Show', [
            'purchase'           => $this->purchases->findWithRelations($id),
            'paymentMethods'     => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canManagePurchases' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function edit(int $id): Response
    {
        return Inertia::render('Purchases/Edit', [
            'purchase' => $this->purchases->findWithRelations($id),
        ]);
    }

    public function update(PurchaseRequest $request, int $id): RedirectResponse
    {
        $this->purchases->update(['notes' => $request->validated()['notes'] ?? null], $id);

        return redirect()->route('purchases.show', $id)->with('success', 'تم تحديث الفاتورة بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح بإلغاء فاتورة الشراء');

        $deletePayments    = request()->boolean('delete_payments', false);
        $deleteSettlements = request()->boolean('delete_settlements', false);

        DB::transaction(function () use ($id, $deletePayments, $deleteSettlements) {
            $purchase = Purchase::withTrashed()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($id);

            if ($purchase->trashed()) {
                throw ValidationException::withMessages(['purchase' => 'فاتورة الشراء ملغاة مسبقاً']);
            }

            $isCash = (int) $purchase->supplier_id === 1;

            // 1. Restore stock manually — do NOT delete items (they stay as historical record)
            foreach ($purchase->items as $item) {
                Product::where('id', $item->product_id)
                    ->decrement('stock', $item->quantity);
            }

            // 2. Handle linked payments
            if ($isCash || $deletePayments) {
                SupplierPayment::where('purchase_id', $purchase->id)->delete();
            } else {
                SupplierPayment::where('purchase_id', $purchase->id)
                    ->update(['purchase_id' => null]);
            }

            // 3. Handle linked settlements
            if ($isCash || $deleteSettlements) {
                SupplierSettlement::where('purchase_id', $purchase->id)->delete();
            } else {
                SupplierSettlement::where('purchase_id', $purchase->id)
                    ->update(['purchase_id' => null]);
            }

            // 4. Soft delete the purchase
            $purchase->delete();

            // 5. Recalculate supplier totals
            if ($purchase->supplier_id) {
                PurchaseItemObserver::recalculateSupplier($purchase->supplier_id);
            }
        });

        Cache::forget('pos_products_catalog_base');

        return redirect()->route('purchases.index')->with('success', 'تم إلغاء الفاتورة بنجاح');
    }

    public function restore(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح باستعادة فاتورة الشراء');

        DB::transaction(function () use ($id) {
            $purchase = Purchase::withTrashed()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($id);

            if (!$purchase->trashed()) {
                throw ValidationException::withMessages(['purchase' => 'فاتورة الشراء نشطة بالفعل ولا تحتاج لاستعادة']);
            }

            // 1. Restore purchase
            $purchase->restore();

            // 2. Restore soft-deleted linked payments & settlements
            SupplierPayment::onlyTrashed()->where('purchase_id', $purchase->id)->restore();
            SupplierSettlement::onlyTrashed()->where('purchase_id', $purchase->id)->restore();

            // 3. Re-add stock for all items (items were never deleted)
            foreach ($purchase->items as $item) {
                Product::where('id', $item->product_id)
                    ->increment('stock', $item->quantity);
            }

            // 4. Sync totals and supplier balance
            $purchase->recalculate();
            if ($purchase->supplier_id) {
                PurchaseItemObserver::recalculateSupplier($purchase->supplier_id);
            }
        });

        Cache::forget('pos_products_catalog_base');

        return redirect()->route('purchases.show', $id)->with('success', 'تم استعادة الفاتورة بنجاح');
    }
}
