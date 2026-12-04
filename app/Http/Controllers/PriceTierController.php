<?php

namespace App\Http\Controllers;

use App\Models\PriceTier;
use App\Models\Size;
use App\Repositories\Contracts\PriceTierRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PriceTierController extends Controller
{
    public function __construct(private PriceTierRepositoryInterface $tiers) {}

    public function index(): Response
    {
        return Inertia::render('PriceTiers/Index', [
            'tiers' => fn() => $this->tiers->allWithPrices(),
            'sizes' => fn() => Size::where('unit', 'ml')->orderBy('value')->get(['id', 'label', 'value', 'unit']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'name'        => trim((string) $request->input('name')),
            'description' => $request->filled('description') ? trim((string) $request->input('description')) : null,
        ]);

        $data = $request->validate([
            'name'        => 'required|string|max:10|unique:price_tiers,name',
            'description' => 'nullable|string|max:255',
        ], [
            'name.required'   => 'اسم التير مطلوب',
            'name.max'        => 'اسم التير يجب ألا يتجاوز 10 أحرف',
            'name.unique'     => 'اسم التير مسجل مسبقاً',
            'description.max' => 'الوصف يجب ألا يتجاوز 255 حرفاً',
        ]);

        $this->tiers->create($data);

        return back()->with('success', 'تم إضافة التير بنجاح');
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $tier = PriceTier::findOrFail($id);

        $request->merge([
            'name'        => trim((string) $request->input('name')),
            'description' => $request->filled('description') ? trim((string) $request->input('description')) : null,
        ]);

        $data = $request->validate([
            'name'        => 'required|string|max:10|unique:price_tiers,name,' . $tier->id,
            'description' => 'nullable|string|max:255',
        ], [
            'name.required'   => 'اسم التير مطلوب',
            'name.max'        => 'اسم التير يجب ألا يتجاوز 10 أحرف',
            'name.unique'     => 'اسم التير مسجل مسبقاً',
            'description.max' => 'الوصف يجب ألا يتجاوز 255 حرفاً',
        ]);

        $tier->update($data);

        return back()->with('success', 'تم تحديث التير بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        $blocked = DB::transaction(function () use ($id) {
            $tier = PriceTier::lockForUpdate()->findOrFail($id);
            if ($tier->products()->exists()) {
                return true;
            }
            $tier->tierPrices()->delete();
            $tier->delete();
            return false;
        });

        if ($blocked) {
            return back()->with('error', 'لا يمكن حذف تير مرتبط بمنتجات');
        }

        return back()->with('success', 'تم حذف التير بنجاح');
    }

    public function updatePrices(Request $request, int $id): RedirectResponse
    {
        $tier = PriceTier::findOrFail($id);

        $data = $request->validate([
            'prices'                 => 'required|array',
            'prices.*.size_id'       => 'required|integer|exists:sizes,id',
            'prices.*.price_regular' => 'nullable|numeric|min:0',
            'prices.*.price_vip'     => 'nullable|numeric|min:0',
        ]);

        $activePrices = [];
        foreach ($data['prices'] as $idx => $price) {
            $regular = (float) ($price['price_regular'] ?? 0);
            $vip = (float) ($price['price_vip'] ?? 0);

            if ($vip > 0 && $regular > 0 && $vip > $regular) {
                throw ValidationException::withMessages([
                    "prices.{$idx}.price_vip" => 'أقل سعر يجب أن يكون أقل من أو يساوي السعر العادي',
                ]);
            }

            if ($vip > 0 && $regular <= 0) {
                throw ValidationException::withMessages([
                    "prices.{$idx}.price_regular" => 'يجب إدخال السعر العادي عند تحديد أقل سعر',
                ]);
            }

            if ($regular > 0 || $vip > 0) {
                $activePrices[] = $price;
            }
        }

        $this->tiers->syncPrices($tier->id, $activePrices, $data['prices']);

        return back()->with('success', 'تم تحديث الأسعار بنجاح');
    }
}
