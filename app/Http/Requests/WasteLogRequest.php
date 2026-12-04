<?php

namespace App\Http\Requests;

use App\Models\Product;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class WasteLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'notes'              => ['nullable', 'string', 'max:500'],
            'items'              => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'distinct:false', 'exists:products,id'],
            'items.*.quantity'   => ['required', 'numeric', 'gt:0'],
            'items.*.reason'     => ['required', 'in:broken,spilled,expired,lost,other'],
            'items.*.notes'      => ['nullable', 'string', 'max:255'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $items = $this->input('items', []);
            if (!is_array($items) || empty($items)) {
                return;
            }

            $totalsByProduct = [];
            $firstIndexByProduct = [];

            foreach ($items as $idx => $item) {
                $pid = isset($item['product_id']) ? (int) $item['product_id'] : 0;
                $qty = isset($item['quantity']) && is_numeric($item['quantity']) ? (float) $item['quantity'] : 0;
                if ($pid <= 0 || $qty <= 0) {
                    continue;
                }
                if (!isset($firstIndexByProduct[$pid])) {
                    $firstIndexByProduct[$pid] = $idx;
                }
                $totalsByProduct[$pid] = ($totalsByProduct[$pid] ?? 0) + $qty;
            }

            if (empty($totalsByProduct)) {
                return;
            }

            $products = Product::whereIn('id', array_keys($totalsByProduct))
                ->get(['id', 'name', 'stock'])
                ->keyBy('id');

            foreach ($totalsByProduct as $pid => $requestedQty) {
                $product = $products->get($pid);
                if (!$product) {
                    continue;
                }
                if ($requestedQty > (float) $product->stock + 0.0001) {
                    $idx = $firstIndexByProduct[$pid];
                    $validator->errors()->add(
                        "items.{$idx}.quantity",
                        "إجمالي الكمية المطلوبة للمنتج ({$product->name}) ({$requestedQty}) يتجاوز المخزون المتاح ({$product->stock})"
                    );
                }
            }
        });
    }

    public function messages(): array
    {
        return [
            'items.required'              => 'يجب إضافة منتج تالف واحد على الأقل',
            'items.min'                   => 'يجب إضافة منتج تالف واحد على الأقل',
            'items.*.product_id.required' => 'يجب اختيار المنتج',
            'items.*.product_id.exists'   => 'المنتج المختار غير موجود',
            'items.*.quantity.required'   => 'يجب تحديد الكمية التالفة',
            'items.*.quantity.numeric'    => 'الكمية التالفة يجب أن تكون رقماً صحيحاً',
            'items.*.quantity.gt'         => 'الكمية التالفة يجب أن تكون أكبر من صفر',
            'items.*.reason.required'     => 'يجب تحديد سبب التلف',
            'items.*.reason.in'           => 'سبب التلف المختار غير صالح',
        ];
    }
}
