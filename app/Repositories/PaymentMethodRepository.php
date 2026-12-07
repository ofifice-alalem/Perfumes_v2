<?php

namespace App\Repositories;

use App\Repositories\Contracts\PaymentMethodRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;

class PaymentMethodRepository extends Repository implements PaymentMethodRepositoryInterface
{
    public function allOrdered()
    {
        return $this->model
            ->withCount(['payments', 'supplierPayments', 'settlements', 'supplierSettlements'])
            ->orderBy('id')
            ->get()
            ->map(function ($pm) {
                $pm->has_related = ($pm->payments_count + $pm->supplier_payments_count + $pm->settlements_count + $pm->supplier_settlements_count) > 0;
                return $pm;
            });
    }

    public function activeOnly()
    {
        return $this->model->where('is_active', true)->orderBy('id')->get();
    }
}
