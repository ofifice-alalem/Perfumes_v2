<?php

namespace App\Repositories\Contracts;

use Prettus\Repository\Contracts\Repository;

interface PurchaseReturnRepositoryInterface extends Repository
{
    public function paginated(int $perPage = 30);
    public function getStatusCounts(): array;
    public function findWithRelations(int $id);
}
