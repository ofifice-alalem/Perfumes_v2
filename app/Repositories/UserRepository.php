<?php

namespace App\Repositories;

use App\Repositories\Contracts\UserRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;

class UserRepository extends Repository implements UserRepositoryInterface
{
    public function allOrdered()
    {
        return $this->model
            ->with('roles')
            ->withExists([
                'invoices',
                'inventoryLogs',
                'wasteLogs',
                'accountingPeriods',
                'periodSnapshots',
            ])
            ->orderBy('name')
            ->get()
            ->map(fn($u) => [
                'id'          => $u->id,
                'name'        => $u->name,
                'username'    => $u->username,
                'email'       => $u->email,
                'role'        => $u->getRoleNames()->first() ?? '',
                'created_at'  => $u->created_at?->format('Y-m-d'),
                'has_related' => (bool) (
                    $u->invoices_exists
                    || $u->inventory_logs_exists
                    || $u->waste_logs_exists
                    || $u->accounting_periods_exists
                    || $u->period_snapshots_exists
                ),
            ]);
    }

    public function paginated(int $perPage = 20)
    {
        return $this->model->orderBy('name')->paginate($perPage);
    }
}
