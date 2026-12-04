<?php

namespace App\Http\Controllers;

use App\Models\Size;
use App\Repositories\Contracts\SizeRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SizeController extends Controller
{
    public function __construct(private SizeRepositoryInterface $sizes) {}

    public function index(): Response
    {
        return Inertia::render('Sizes/Index', [
            'sizes' => fn() => $this->sizes->allOrdered(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge([
            'label' => trim((string) $request->input('label')),
        ]);

        $data = $request->validate([
            'label' => 'required|string|max:50|unique:sizes,label',
            'value' => 'required|numeric|min:0.01|max:100000',
        ], [
            'label.required' => 'تسمية الحجم مطلوبة',
            'label.max'      => 'تسمية الحجم يجب ألا تتجاوز 50 حرفاً',
            'label.unique'   => 'تسمية الحجم مسجلة مسبقاً',
            'value.required' => 'قيمة الحجم مطلوبة',
            'value.numeric'  => 'قيمة الحجم يجب أن تكون رقماً صحيحاً',
            'value.min'      => 'قيمة الحجم يجب أن تكون أكبر من صفر',
        ]);

        $data['unit'] = 'ml';

        $this->sizes->create($data);

        return back()->with('success', 'تم إضافة الحجم بنجاح');
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $size = Size::findOrFail($id);

        $request->merge([
            'label' => trim((string) $request->input('label')),
        ]);

        $data = $request->validate([
            'label' => 'required|string|max:50|unique:sizes,label,' . $id,
            'value' => 'required|numeric|min:0.01|max:100000',
        ], [
            'label.required' => 'تسمية الحجم مطلوبة',
            'label.max'      => 'تسمية الحجم يجب ألا تتجاوز 50 حرفاً',
            'label.unique'   => 'تسمية الحجم مسجلة مسبقاً',
            'value.required' => 'قيمة الحجم مطلوبة',
            'value.numeric'  => 'قيمة الحجم يجب أن تكون رقماً صحيحاً',
            'value.min'      => 'قيمة الحجم يجب أن تكون أكبر من صفر',
        ]);

        if (abs((float) $size->value - (float) $data['value']) > 0.0001 && $size->invoiceItems()->exists()) {
            throw ValidationException::withMessages([
                'value' => 'لا يمكن تعديل القيمة الحجمية لحجم مرتبط بفواتير مبيعات سابقة',
            ]);
        }

        $data['unit'] = 'ml';

        $size->update($data);

        return back()->with('success', 'تم تحديث الحجم بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        DB::transaction(function () use ($id) {
            $size = Size::lockForUpdate()->findOrFail($id);

            // 1. فك ارتباط الحجم بأسعار التيرات (Tier Prices)
            DB::table('tier_prices')->where('size_id', $size->id)->delete();

            // 2. تحويل جميع الفواتير والمردودات المرتبطة بهذا الحجم إلى "حجم مخصص"
            DB::table('invoice_items')->where('size_id', $size->id)->update(['size_id' => null]);
            DB::table('invoice_return_items')->where('size_id', $size->id)->update(['size_id' => null]);

            // 3. حذف الحجم بأمان
            $size->delete();
        });

        return back()->with('success', 'تم حذف الحجم بنجاح');
    }
}
