<?php

namespace App\Http\Controllers;

use App\Http\Requests\SupplierPaymentRequest;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\SupplierPayment;
use App\Repositories\Contracts\SupplierPaymentRepositoryInterface;
use App\Repositories\Contracts\SupplierRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SupplierPaymentController extends Controller
{
    public function __construct(
        private SupplierPaymentRepositoryInterface $payments,
        private SupplierRepositoryInterface $suppliers,
    ) {}

    public function index(): Response
    {
        return Inertia::render('SupplierPayments/Index', [
            'payments'          => $this->payments->paginated(30),
            'counts'            => fn() => $this->payments->getStatusCounts(),
            'suppliers'         => fn() => $this->suppliers->forSelectList(),
            'paymentMethods'    => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'products'          => fn() => Product::orderBy('name')->get(['id', 'name']),
            'canManagePayments' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function show(int $id): Response
    {
        $payment = SupplierPayment::withTrashed()
            ->with([
                'supplier',
                'purchase' => fn($q) => $q->withTrashed(),
                'paymentMethod',
                'user',
            ])
            ->findOrFail($id);

        return Inertia::render('SupplierPayments/Show', [
            'payment'           => $payment,
            'canManagePayments' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function store(SupplierPaymentRequest $request): RedirectResponse
    {
        $data = $request->validated();

        SupplierPayment::create([
            'supplier_id'       => $data['supplier_id'],
            'user_id'           => auth()->id(),
            'purchase_id'       => $data['purchase_id'] ?? null,
            'payment_method_id' => $data['payment_method_id'],
            'amount'            => $data['amount'],
            'notes'             => $data['notes'] ?? null,
            'created_at'        => now(),
        ]);

        $redirectTo = ($data['purchase_id'] ?? null)
            ? redirect()->route('purchases.show', $data['purchase_id'])
            : back();

        return $redirectTo->with('success', 'تم تسجيل الدفعة بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح بحذف الدفعة');

        $purchaseId = DB::transaction(function () use ($id) {
            $payment = SupplierPayment::withTrashed()->lockForUpdate()->findOrFail($id);

            if ($payment->trashed()) {
                throw ValidationException::withMessages(['payment' => 'الدفعة محذوفة مسبقاً']);
            }

            $purchaseId = $payment->purchase_id;
            $payment->delete();

            return $purchaseId;
        });

        return ($purchaseId ? redirect()->route('purchases.show', $purchaseId) : back())
            ->with('success', 'تم حذف الدفعة بنجاح');
    }

    public function restore(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح باستعادة الدفعة');

        DB::transaction(function () use ($id) {
            $payment = SupplierPayment::withTrashed()->lockForUpdate()->findOrFail($id);

            if (!$payment->trashed()) {
                throw ValidationException::withMessages(['payment' => 'الدفعة نشطة بالفعل ولا تحتاج لاستعادة']);
            }

            $payment->restore();
        });

        return back()->with('success', 'تم استعادة الدفعة بنجاح');
    }
}
