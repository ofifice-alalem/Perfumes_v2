<?php

namespace App\Repositories;

use App\Models\SupplierPayment;
use App\Repositories\Contracts\SupplierPaymentRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class SupplierPaymentRepository extends Repository implements SupplierPaymentRepositoryInterface
{
    public function model(): string
    {
        return SupplierPayment::class;
    }

    public function paginated(int $perPage = 30)
    {
        $periodId = app(\App\Services\RolloverService::class)->getCurrentPeriodId();
        $tab = request()->input('filter.tab', 'active');

        $query = $this->model->where('period_id', $periodId)
            ->with([
                'supplier',
                'purchase' => fn($q) => $q->withTrashed(),
                'paymentMethod',
            ]);

        if ($tab === 'deleted') {
            $query->onlyTrashed();
        } else {
            $query->withoutTrashed();
        }

        return QueryBuilder::for($query)
            ->allowedFilters(
                AllowedFilter::callback('tab', fn($q, $v) => $v === 'deleted' ? $q->onlyTrashed() : $q->withoutTrashed()),
                AllowedFilter::exact('supplier_id'),
                AllowedFilter::exact('purchase_id'),
                AllowedFilter::exact('payment_method_id'),
                AllowedFilter::callback('date_from',   fn($q, $v) => $q->whereDate('created_at', '>=', $v)),
                AllowedFilter::callback('date_to',     fn($q, $v) => $q->whereDate('created_at', '<=', $v)),
                AllowedFilter::callback('amount_from', fn($q, $v) => $q->where('amount', '>=', $v)),
                AllowedFilter::callback('amount_to',   fn($q, $v) => $q->where('amount', '<=', $v)),
                AllowedFilter::callback('product_id',  fn($q, $v) => $q->whereHas('purchase.items', fn($q) => $q->where('product_id', $v))),
            )
            ->allowedSorts('created_at', 'amount')
            ->defaultSort('-created_at')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function getStatusCounts(): array
    {
        $periodId = app(\App\Services\RolloverService::class)->getCurrentPeriodId();
        $base = $this->model->where('period_id', $periodId);

        return [
            'active'  => (clone $base)->withoutTrashed()->count(),
            'deleted' => (clone $base)->onlyTrashed()->count(),
        ];
    }
}
