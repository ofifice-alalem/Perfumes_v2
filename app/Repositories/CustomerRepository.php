<?php

namespace App\Repositories;

use App\Repositories\Contracts\CustomerRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class CustomerRepository extends Repository implements CustomerRepositoryInterface
{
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
            ->get();
    }

    public function paginated(int $perPage = 30)
    {
        $tab = request()->input('filter.tab', 'active');
        $query = $this->model->newQuery()
            ->where('is_active', $tab !== 'inactive');

        return QueryBuilder::for($query)
            ->allowedFilters(
                AllowedFilter::callback('tab', fn($q, $v) => $q->where('is_active', $v !== 'inactive')),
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
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'phone']);
    }
}
