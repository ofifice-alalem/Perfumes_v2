<?php

namespace App\Http\Requests;

use App\Models\Purchase;
use App\Models\Supplier;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SupplierPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_id'       => 'required|integer|exists:suppliers,id',
            'purchase_id'       => ['nullable', 'integer', Rule::exists('purchases', 'id')->whereNull('deleted_at')],
            'payment_method_id' => 'required|integer|exists:payment_methods,id',
            'amount'            => 'required|numeric|min:0.01',
            'notes'             => 'nullable|string|max:500',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v) {
            $supplierId = (int) $this->input('supplier_id', 0);
            $purchaseId = $this->input('purchase_id');
            $amount     = (float) $this->input('amount', 0);

            if ($supplierId === 1) {
                $v->errors()->add('supplier_id', 'لا يمكن تسجيل دفعة لمورد نقدي');
                return;
            }

            if ($amount <= 0) {
                return;
            }

            if ($purchaseId) {
                $purchase = Purchase::find($purchaseId);
                if (!$purchase) {
                    return;
                }

                if ((int) $purchase->supplier_id !== $supplierId) {
                    $v->errors()->add('purchase_id', 'فاتورة الشراء لا تتبع هذا المورد.');
                    return;
                }

                if ($amount > (float) $purchase->due_amount + 0.01) {
                    $v->errors()->add(
                        'amount',
                        'المبلغ يتجاوز المتبقي من الفاتورة (' . number_format((float) $purchase->due_amount, 2) . ').'
                    );
                }

                return;
            }

            $supplier = Supplier::find($supplierId);
            if ($supplier) {
                $debt = (float) $supplier->total_debt;
                if ($debt <= 0) {
                    $v->errors()->add('amount', 'لا توجد ديون مستحقة على هذا المورد.');
                } elseif ($amount > $debt + 0.01) {
                    $v->errors()->add(
                        'amount',
                        'المبلغ يتجاوز دين المورد الحالي (' . number_format($debt, 2) . ').'
                    );
                }
            }
        });
    }

    public function messages(): array
    {
        return [
            'supplier_id.required'       => 'المورد مطلوب',
            'purchase_id.exists'         => 'فاتورة الشراء غير صالحة أو ملغاة',
            'payment_method_id.required' => 'وسيلة الدفع مطلوبة',
            'amount.required'            => 'المبلغ مطلوب',
            'amount.min'                 => 'المبلغ يجب أن يكون أكبر من صفر',
        ];
    }
}
