<?php

namespace App\Repositories;

use App\Models\Category;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use Prettus\Repository\Eloquent\Repository;

class CategoryRepository extends Repository implements CategoryRepositoryInterface
{
    public function model(): string
    {
        return Category::class;
    }

    public function allOrdered()
    {
        return $this->model->withCount('products')->orderBy('name')->get();
    }

    public function hasProducts(int $id): bool
    {
        return $this->model->findOrFail($id)->products()->exists();
    }
}
