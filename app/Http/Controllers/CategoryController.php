<?php

namespace App\Http\Controllers;

use App\Http\Requests\CategoryRequest;
use App\Models\Category;
use App\Repositories\Contracts\CategoryRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    public function __construct(private CategoryRepositoryInterface $categories) {}

    public function index(): Response
    {
        return Inertia::render('Categories/Index', [
            'categories' => fn() => $this->categories->allOrdered(),
        ]);
    }

    public function store(CategoryRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['is_operational'] = $request->boolean('is_operational');

        $this->categories->create($data);

        return back()->with('success', 'تم إضافة التصنيف بنجاح');
    }

    public function update(CategoryRequest $request, int $id): RedirectResponse
    {
        $category = Category::findOrFail($id);
        $data = $request->validated();
        $data['is_operational'] = $request->boolean('is_operational');

        if ($category->unit !== $data['unit'] && $this->categories->hasProducts($id)) {
            throw ValidationException::withMessages([
                'unit' => 'لا يمكن تغيير وحدة القياس لتصنيف مرتبط بمنتجات حالية',
            ]);
        }

        $category->update($data);

        return back()->with('success', 'تم تحديث التصنيف بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        $blocked = DB::transaction(function () use ($id) {
            $category = Category::lockForUpdate()->findOrFail($id);
            if ($category->products()->exists()) {
                return true;
            }
            $category->delete();
            return false;
        });

        if ($blocked) {
            return back()->with('error', 'لا يمكن حذف تصنيف مرتبط بمنتجات');
        }

        return back()->with('success', 'تم حذف التصنيف بنجاح');
    }
}
