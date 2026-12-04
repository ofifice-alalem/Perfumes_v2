<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\InvoiceReturn;
use App\Models\InvoiceReturnItem;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\Settlement;
use App\Observers\InvoiceItemObserver;
use App\Repositories\Contracts\InvoiceReturnRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class InvoiceReturnController extends Controller
{
    public function __construct(private InvoiceReturnRepositoryInterface $returns) {}

    public function index(): Response
    {
        return Inertia::render('InvoiceReturns/Index', [
            'returns'          => $this->returns->paginated(30),
            'counts'           => fn() => $this->returns->getStatusCounts(),
            'customers'        => fn() => Customer::withoutCash()->orderBy('name')->get(['id', 'name', 'is_active']),
            'products'         => fn() => Product::orderBy('name')->get(['id', 'name']),
            'paymentMethods'   => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canManageReturns' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function create(Request $request): Response
    {
        $customerId = $request->query('customer_id', 1);
        $invoiceId  = $request->query('invoice_id');

        $invoiceItems = [];
        if ($invoiceId) {
            $invoice = \App\Models\Invoice::with(['items.product', 'items.size'])->find($invoiceId);
            if ($invoice) {
                $invoiceItems = $invoice->items->map(fn($i) => [
                    'id'           => $i->id,
                    'product_id'   => $i->product_id,
                    'product_name' => $i->product->name,
                    'sale_type'    => $i->sale_type,
                    'size_id'      => $i->size_id,
                    'size_label'   => $i->size?->label,
                    'quantity'     => $i->quantity,
                    'unit_price'   => $i->unit_price,
                    'line_total'   => $i->line_total,
                ]);
            }
        }

        return Inertia::render('InvoiceReturns/Create', [
            'customers'      => Customer::where('is_active', true)->orderBy('name')->get(['id', 'name', 'total_debt']),
            'products'       => Product::with(['category', 'priceTier.tierPrices', 'productPrice', 'originalPerfumeDetail'])
                ->whereHas('category', fn($q) => $q->where('is_operational', false))
                ->orderBy('name')
                ->get()
                ->map(fn($p) => [
                    'id' => $p->id,
                    'name' => $p->name,
                    'stock' => $p->stock,
                    'selling_type' => $p->selling_type,
                    'category' => $p->category ? [
                        'id' => $p->category->id,
                        'name' => $p->category->name,
                        'unit' => $p->category->unit,
                    ] : null,
                    'price_tier' => $p->priceTier ? [
                        'id' => $p->priceTier->id,
                        'name' => $p->priceTier->name,
                        'tier_prices' => $p->priceTier->tierPrices->map(fn($tp) => [
                            'size_id' => $tp->size_id,
                            'price_regular' => $tp->price_regular,
                            'price_vip' => $tp->price_vip,
                        ]),
                    ] : null,
                    'product_price' => $p->productPrice ? [
                        'price_per_unit_regular' => $p->productPrice->price_per_unit_regular,
                        'price_per_unit_vip' => $p->productPrice->price_per_unit_vip,
                        'full_bottle_regular' => $p->productPrice->full_bottle_regular,
                        'full_bottle_vip' => $p->productPrice->full_bottle_vip,
                    ] : null,
                    'original_perfume_detail' => $p->originalPerfumeDetail ? [
                        'bottle_volume' => $p->originalPerfumeDetail->bottle_volume,
                    ] : null,
                ]),
            'sizes' => \App\Models\Size::orderBy('value')->get(['id', 'label', 'value']),
            'paymentMethods' => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'selected_customer_id' => (int) $customerId,
            'selected_invoice_id'  => $invoiceId ? (int) $invoiceId : null,
            'invoice_items'        => $invoiceItems,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'customer_id'                      => 'required|exists:customers,id',
            'invoice_id'                       => ['nullable', Rule::exists('invoices', 'id')->whereNull('deleted_at')],
            'notes'                            => 'nullable|string',
            'items'                            => 'required|array|min:1',
            'items.*.product_id'               => 'required|exists:products,id',
            'items.*.size_id'                  => 'nullable|exists:sizes,id',
            'items.*.count'                    => 'nullable|integer|min:1',
            'items.*.quantity'                 => 'required|numeric|min:0.01',
            'items.*.unit_price'               => 'required|numeric|min:0',
            'items.*.line_total'               => 'required|numeric|min:0',
            'settlements'                      => 'nullable|array',
            'settlements.*.payment_method_id'  => 'required|exists:payment_methods,id',
            'settlements.*.amount'             => 'required|numeric|min:0.01',
            'settlements.*.notes'              => 'nullable|string',
        ]);

        $invoiceReturn = DB::transaction(function () use ($data) {
            $ret = InvoiceReturn::create([
                'customer_id'      => $data['customer_id'],
                'user_id'          => auth()->id(),
                'invoice_id'       => $data['invoice_id'] ?? null,
                'total'            => 0,
                'recovered_amount' => 0,
                'due_recovery'     => 0,
                'recovery_status'  => 'unpaid',
                'notes'            => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                InvoiceReturnItem::create([
                    'invoice_return_id' => $ret->id,
                    'product_id'        => $item['product_id'],
                    'size_id'           => $item['size_id'] ?? null,
                    'quantity'          => (float) $item['quantity'],
                    'unit_price'        => (float) $item['unit_price'],
                    'line_total'        => (float) $item['line_total'],
                ]);
            }

            $ret->refresh();

            // حفظ جميع التسويات
            if (!empty($data['settlements'])) {
                foreach ($data['settlements'] as $s) {
                    Settlement::create([
                        'customer_id'       => $data['customer_id'],
                        'user_id'           => auth()->id(),
                        'invoice_id'        => $data['invoice_id'] ?? null,
                        'invoice_return_id' => $ret->id,
                        'payment_method_id' => $s['payment_method_id'],
                        'amount'            => $s['amount'],
                        'notes'             => $s['notes'] ?? null,
                        'created_at'        => now(),
                    ]);
                }
            }

            return $ret;
        });

        return redirect()->route('invoice-returns.show', $invoiceReturn->id)
            ->with('success', 'تم تسجيل المرتجع بنجاح');
    }

    public function show(int $id): Response
    {
        return Inertia::render('InvoiceReturns/Show', [
            'return'           => $this->returns->findWithRelations($id),
            'paymentMethods'   => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canManageReturns' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح بإلغاء المرتجع');

        $deleteSettlements = request()->boolean('delete_settlements', false);

        DB::transaction(function () use ($id, $deleteSettlements) {
            $ret = InvoiceReturn::withTrashed()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($id);

            if ($ret->trashed()) {
                throw ValidationException::withMessages(['return' => 'المرتجع ملغي مسبقاً']);
            }

            foreach ($ret->items as $item) {
                Product::where('id', $item->product_id)->decrement('stock', $item->quantity);
            }

            if ($ret->customer_id === 1 || $deleteSettlements) {
                Settlement::where('invoice_return_id', $ret->id)->delete();
            } else {
                Settlement::where('invoice_return_id', $ret->id)->update(['invoice_return_id' => null]);
            }

            $ret->delete();

            if ($ret->customer_id) {
                InvoiceItemObserver::recalculateCustomer($ret->customer_id);
            }
        });

        return redirect()->route('invoice-returns.index')->with('success', 'تم إلغاء المرتجع بنجاح');
    }

    public function restore(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح باستعادة المرتجع');

        DB::transaction(function () use ($id) {
            $ret = InvoiceReturn::withTrashed()
                ->with('items')
                ->lockForUpdate()
                ->findOrFail($id);

            if (!$ret->trashed()) {
                throw ValidationException::withMessages(['return' => 'المرتجع نشط بالفعل ولا يحتاج لاستعادة']);
            }

            $ret->restore();

            // استعادة التسويات المحذوفة المرتبطة بالمرتجع
            Settlement::onlyTrashed()
                ->where('invoice_return_id', $ret->id)
                ->restore();

            $ret->recalculate();

            foreach ($ret->items as $item) {
                Product::where('id', $item->product_id)->increment('stock', $item->quantity);
            }

            if ($ret->customer_id) {
                InvoiceItemObserver::recalculateCustomer($ret->customer_id);
            }
        });

        return redirect()->route('invoice-returns.show', $id)->with('success', 'تم استعادة المرتجع بنجاح');
    }
}
