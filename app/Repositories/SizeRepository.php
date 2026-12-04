<?php

namespace App\Repositories;

use App\Models\Size;
use App\Repositories\Contracts\SizeRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;

class SizeRepository extends Repository implements SizeRepositoryInterface
{
    public function model(): string
    {
        return Size::class;
    }

    public function allOrdered()
    {
        return $this->model
            ->withCount(['tierPrices', 'invoiceItems'])
            ->orderBy('unit')
            ->orderBy('value')
            ->get();
    }

    public function isUsed(int $id): bool
    {
        $size = $this->model->findOrFail($id);

        return $size->tierPrices()->exists() || $size->invoiceItems()->exists();
    }
}
