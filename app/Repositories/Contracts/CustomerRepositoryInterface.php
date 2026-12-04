<?php

namespace App\Repositories\Contracts;

use Prettus\Repository\Contracts\Repository;

interface CustomerRepositoryInterface extends Repository
{
    public function allOrdered();
    public function paginated(int $perPage = 30);
    public function getStatusCounts(): array;
    public function getSummaryStats(): array;
    public function forSelectList();
}
