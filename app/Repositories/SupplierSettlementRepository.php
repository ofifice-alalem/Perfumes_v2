<?php

namespace App\Repositories;

use App\Models\SupplierSettlement;
use App\Repositories\Contracts\SupplierSettlementRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class SupplierSettlementRepository extends Repository implements SupplierSettlementRepositoryInterface
{
    public function model(): string
    {
        return SupplierSettlement::class;
    }

    public function paginated(int $perPage = 30)
    {
        $periodId = app(\App\Services\RolloverService::class)->getCurrentPeriodId();
        $tab = request()->input('filter.tab', 'active');

        $query = $this->model->where('period_id', $periodId)
            ->with([
                'supplier',
                'purchase'       => fn($q) => $q->withTrashed(),
                'purchaseReturn' => fn($q) => $q->withTrashed(),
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
