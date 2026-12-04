<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\PaymentMethod;
use App\Models\Settlement;
use App\Repositories\Contracts\SettlementRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SettlementController extends Controller
{
    public function __construct(private SettlementRepositoryInterface $settlements) {}

    public function index(): Response
    {
        return Inertia::render('Settlements/Index', [
            'settlements'          => $this->settlements->paginated(30),
            'counts'               => fn() => $this->settlements->getStatusCounts(),
            'customers'            => fn() => Customer::withoutCash()->orderBy('name')->get(['id', 'name', 'total_debt', 'is_active']),
            'paymentMethods'       => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canManageSettlements' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function show(int $id): Response
    {
        $settlement = Settlement::withTrashed()
            ->with([
                'customer',
                'invoice'       => fn($q) => $q->withTrashed(),
                'invoiceReturn' => fn($q) => $q->withTrashed(),
                'paymentMethod',
                'user',
            ])
            ->findOrFail($id);

        return Inertia::render('Settlements/Show', [
            'settlement'           => $settlement,
            'canManageSettlements' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'customer_id'       => 'required|exists:customers,id',
            'invoice_id'        => ['nullable', Rule::exists('invoices', 'id')->whereNull('deleted_at')],
            'invoice_return_id' => ['nullable', Rule::exists('invoice_returns', 'id')->whereNull('deleted_at')],
            'payment_method_id' => 'required|exists:payment_methods,id',
            'amount'            => 'required|numeric|min:0.01',
            'notes'             => 'nullable|string',
        ], [
            'invoice_id.exists'        => 'لا يمكن تسجيل تسوية لفاتورة غير موجودة أو ملغية.',
            'invoice_return_id.exists' => 'لا يمكن تسجيل تسوية لمرتجع غير موجود أو ملغي.',
        ]);

        Settlement::create([
            'customer_id'       => $data['customer_id'],
            'user_id'           => auth()->id(),
            'invoice_id'        => $data['invoice_id'] ?? null,
            'invoice_return_id' => $data['invoice_return_id'] ?? null,
            'payment_method_id' => $data['payment_method_id'],
            'amount'            => $data['amount'],
            'notes'             => $data['notes'] ?? null,
            'created_at'        => now(),
        ]);

        $redirectTo = ($data['invoice_return_id'] ?? null)
            ? redirect()->route('invoice-returns.show', $data['invoice_return_id'])
            : (($data['invoice_id'] ?? null)
                ? redirect()->route('invoices.show', $data['invoice_id'])
                : back());

        return $redirectTo->with('success', 'تم تسجيل التسوية بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح لك بحذف التسويات.');

        $settlement = Settlement::findOrFail($id);
        $invoiceId  = $settlement->invoice_id;
        $settlement->delete();

        return ($invoiceId ? redirect()->route('invoices.show', $invoiceId) : back())
            ->with('success', 'تم حذف التسوية بنجاح');
    }

    public function restore(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح لك باستعادة التسويات.');

        Settlement::withTrashed()->findOrFail($id)->restore();
        return back()->with('success', 'تم استعادة التسوية بنجاح');
    }
}
