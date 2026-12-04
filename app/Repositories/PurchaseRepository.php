<?php

namespace App\Repositories;

use App\Models\Purchase;
use App\Repositories\Contracts\PurchaseRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class PurchaseRepository extends Repository implements PurchaseRepositoryInterface
{
    public function model(): string
    {
        return Purchase::class;
    }

    public function paginated(int $perPage = 20)
    {
        $periodId = app(\App\Services\RolloverService::class)->getCurrentPeriodId();
        $tab = request()->input('filter.tab', 'active');

        $query = $this->model->where('period_id', $periodId)
            ->with(['supplier'])
            ->withSum('payments as paid_amount_sum', 'amount')
            ->withSum('settlements as settlements_total', 'amount');

        if ($tab === 'deleted') {
            $query->onlyTrashed();
        } else {
            $query->withoutTrashed();
        }

        return QueryBuilder::for($query)
            ->allowedFilters(
                AllowedFilter::callback('tab', fn($q, $v) => $v === 'deleted' ? $q->onlyTrashed() : $q->withoutTrashed()),
                AllowedFilter::exact('id'),
                AllowedFilter::exact('supplier_id'),
                AllowedFilter::exact('payment_status'),
                AllowedFilter::callback('date_from',    fn($q, $v) => $q->whereDate('created_at', '>=', $v)),
                AllowedFilter::callback('date_to',      fn($q, $v) => $q->whereDate('created_at', '<=', $v)),
                AllowedFilter::callback('amount_from',  fn($q, $v) => $q->where('total', '>=', $v)),
                AllowedFilter::callback('amount_to',    fn($q, $v) => $q->where('total', '<=', $v)),
                AllowedFilter::callback('product_id',   fn($q, $v) => $q->whereHas('items', fn($q) => $q->where('product_id', $v))),
                AllowedFilter::callback('payment_method_id', fn($q, $v) =>
                    $v === 'hybrid'
                        ? $q->whereHas('payments', fn($q) => $q->select('purchase_id')
                            ->groupBy('purchase_id')
                            ->havingRaw('COUNT(DISTINCT payment_method_id) > 1'))
                        : $q->whereHas('payments', fn($q) => $q->where('payment_method_id', $v))
                             ->whereDoesntHave('payments', fn($q) => $q->where('payment_method_id', '!=', $v))
                ),
            )
            ->allowedSorts('created_at', 'total', 'payment_status')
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

    public function findWithRelations(int $id)
    {
        return $this->model
            ->withTrashed()
            ->with([
                'supplier',
                'user',
                'items.product.category',
                'payments.paymentMethod',
                'payments.user',
                'returns.items.product.category',
                'returns.settlement',
            ])
            ->withSum('settlements as settlements_total', 'amount')
            ->findOrFail($id);
    }
}
