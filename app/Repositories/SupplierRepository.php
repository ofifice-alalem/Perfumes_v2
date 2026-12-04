<?php

namespace App\Repositories;

use App\Repositories\Contracts\SupplierRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class SupplierRepository extends Repository implements SupplierRepositoryInterface
{
    private function applyCashSupplierStats($supplier)
    {
        if ((int) $supplier->id !== 1) {
            return $supplier;
        }

        $periodId = app(\App\Services\RolloverService::class)->getCurrentPeriodId();
        $periodScope = function ($query) use ($periodId) {
            if ($periodId) {
                $query->where(function ($q) use ($periodId) {
                    $q->where('period_id', $periodId)->orWhereNull('period_id');
                });
            }
        };

        $supplier->total_purchases   = \App\Models\Purchase::where('supplier_id', 1)->where($periodScope)->sum('total');
        $supplier->total_paid        = \App\Models\SupplierPayment::where('supplier_id', 1)->where($periodScope)->sum('amount');
        $supplier->total_returns     = \App\Models\PurchaseReturn::where('supplier_id', 1)->where($periodScope)->sum('total');
        $supplier->total_settlements = \App\Models\SupplierSettlement::where('supplier_id', 1)->where($periodScope)->sum('amount');

        return $supplier;
    }

    public function allOrdered()
    {
        return QueryBuilder::for($this->model->newQuery())
            ->allowedFilters(
                AllowedFilter::partial('name'),
                AllowedFilter::partial('phone'),
                AllowedFilter::exact('is_active'),
            )
            ->allowedSorts('name', 'total_debt', 'created_at')
            ->defaultSort('name')
            ->get()
            ->map(fn($supplier) => $this->applyCashSupplierStats($supplier));
    }

    public function allWithoutCash()
    {
        return QueryBuilder::for($this->model->withoutCash())
            ->allowedFilters(
                AllowedFilter::partial('name'),
                AllowedFilter::partial('phone'),
                AllowedFilter::exact('is_active'),
            )
            ->allowedSorts('name', 'total_debt', 'created_at')
            ->defaultSort('name')
            ->get();
    }

    public function paginated(int $perPage = 30)
    {
        $tab = request()->input('filter.tab', 'active');
        $query = $this->model->newQuery()
            ->where('is_active', $tab !== 'inactive');

        $paginator = QueryBuilder::for($query)
            ->allowedFilters(
                AllowedFilter::callback('tab', fn($q, $v) => $v === 'inactive' ? $q->where('is_active', false) : $q->where('is_active', true)),
                AllowedFilter::callback('search', function ($q, $v) {
                    $term = trim((string) $v);
                    if ($term === '') {
                        return;
                    }
                    $q->where(function ($sub) use ($term) {
                        $sub->where('name', 'like', "%{$term}%")
                            ->orWhere('phone', 'like', "%{$term}%")
                            ->orWhere('email', 'like', "%{$term}%")
                            ->orWhere('address', 'like', "%{$term}%");
                    });
                }),
                AllowedFilter::callback('debt', function ($q, $v) {
                    if ($v === 'indebted') {
                        $q->where('total_debt', '>', 0);
                    } elseif ($v === 'clear') {
                        $q->where('total_debt', '<=', 0);
                    }
                }),
                AllowedFilter::partial('name'),
                AllowedFilter::partial('phone'),
                AllowedFilter::exact('is_active'),
            )
            ->allowedSorts('name', 'total_debt', 'created_at')
            ->defaultSort('name')
            ->paginate($perPage)
            ->withQueryString();

        $paginator->getCollection()->transform(fn($supplier) => $this->applyCashSupplierStats($supplier));

        return $paginator;
    }

    public function getStatusCounts(): array
    {
        return [
            'active'   => $this->model->where('is_active', true)->count(),
            'inactive' => $this->model->where('is_active', false)->count(),
        ];
    }

    public function getSummaryStats(): array
    {
        $row = $this->model->newQuery()
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('COALESCE(SUM(total_purchases), 0) as purchases')
            ->selectRaw('COALESCE(SUM(total_paid), 0) as paid')
            ->selectRaw('COALESCE(SUM(total_debt), 0) as debt')
            ->selectRaw('COALESCE(SUM(CASE WHEN total_debt > 0 THEN 1 ELSE 0 END), 0) as indebted_count')
            ->first();

        return [
            'total'          => (int) ($row->total ?? 0),
            'purchases'      => (float) ($row->purchases ?? 0),
            'paid'           => (float) ($row->paid ?? 0),
            'debt'           => (float) ($row->debt ?? 0),
            'indebted_count' => (int) ($row->indebted_count ?? 0),
        ];
    }

    public function forSelectList()
    {
        return $this->model->withoutCash()
            ->orderBy('name')
            ->get(['id', 'name', 'phone', 'total_debt', 'is_active']);
    }
}
