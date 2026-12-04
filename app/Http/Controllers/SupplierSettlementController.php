<?php

namespace App\Http\Controllers;

use App\Http\Requests\SupplierSettlementRequest;
use App\Models\PaymentMethod;
use App\Models\SupplierSettlement;
use App\Repositories\Contracts\SupplierRepositoryInterface;
use App\Repositories\Contracts\SupplierSettlementRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SupplierSettlementController extends Controller
{
    public function __construct(
        private SupplierSettlementRepositoryInterface $settlements,
        private SupplierRepositoryInterface $suppliers,
    ) {}

    public function index(): Response
    {
        return Inertia::render('SupplierSettlements/Index', [
            'settlements'          => $this->settlements->paginated(30),
            'counts'               => fn() => $this->settlements->getStatusCounts(),
            'suppliers'            => fn() => $this->suppliers->forSelectList(),
            'paymentMethods'       => fn() => PaymentMethod::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'canManageSettlements' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function show(int $id): Response
    {
        $settlement = SupplierSettlement::withTrashed()
            ->with([
                'supplier',
                'purchase'       => fn($q) => $q->withTrashed(),
                'purchaseReturn' => fn($q) => $q->withTrashed(),
                'paymentMethod',
                'user',
            ])
            ->findOrFail($id);

        return Inertia::render('SupplierSettlements/Show', [
            'settlement'           => $settlement,
            'canManageSettlements' => auth()->user()?->hasAnyRole(['super-admin', 'admin']) ?? false,
        ]);
    }

    public function store(SupplierSettlementRequest $request): RedirectResponse
    {
        $data = $request->validated();

        SupplierSettlement::create([
            'supplier_id'        => $data['supplier_id'],
            'user_id'            => auth()->id(),
            'purchase_id'        => $data['purchase_id'] ?? null,
            'purchase_return_id' => $data['purchase_return_id'] ?? null,
            'payment_method_id'  => $data['payment_method_id'],
            'amount'             => $data['amount'],
            'notes'              => $data['notes'] ?? null,
            'created_at'         => now(),
        ]);

        $redirectTo = ($data['purchase_return_id'] ?? null)
            ? redirect()->route('purchase-returns.show', $data['purchase_return_id'])
            : (($data['purchase_id'] ?? null)
                ? redirect()->route('purchases.show', $data['purchase_id'])
                : back());

        return $redirectTo->with('success', 'تم تسجيل التسوية بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح بحذف التسوية');

        $purchaseId = DB::transaction(function () use ($id) {
            $settlement = SupplierSettlement::withTrashed()->lockForUpdate()->findOrFail($id);

            if ($settlement->trashed()) {
                throw ValidationException::withMessages(['settlement' => 'التسوية محذوفة مسبقاً']);
            }

            $purchaseId = $settlement->purchase_id;
            $settlement->delete();

            return $purchaseId;
        });

        return ($purchaseId ? redirect()->route('purchases.show', $purchaseId) : back())
            ->with('success', 'تم حذف التسوية بنجاح');
    }

    public function restore(int $id): RedirectResponse
    {
        abort_unless(auth()->user()?->hasAnyRole(['super-admin', 'admin']), 403, 'غير مصرح باستعادة التسوية');

        DB::transaction(function () use ($id) {
            $settlement = SupplierSettlement::withTrashed()->lockForUpdate()->findOrFail($id);

            if (!$settlement->trashed()) {
                throw ValidationException::withMessages(['settlement' => 'التسوية نشطة بالفعل ولا تحتاج لاستعادة']);
            }

            $settlement->restore();
        });

        return back()->with('success', 'تم استعادة التسوية بنجاح');
    }
}
