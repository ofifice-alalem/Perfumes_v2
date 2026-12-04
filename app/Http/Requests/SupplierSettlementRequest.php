<?php

namespace App\Http\Requests;

use App\Models\Purchase;
use App\Models\PurchaseReturn;
use App\Models\Supplier;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SupplierSettlementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_id'        => 'required|integer|exists:suppliers,id',
            'purchase_id'        => ['nullable', 'integer', Rule::exists('purchases', 'id')->whereNull('deleted_at')],
            'purchase_return_id' => ['nullable', 'integer', Rule::exists('purchase_returns', 'id')->whereNull('deleted_at')],
            'payment_method_id'  => 'required|integer|exists:payment_methods,id',
            'amount'             => 'required|numeric|min:0.01',
            'notes'              => 'nullable|string|max:500',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v) {
            $supplierId       = (int) $this->input('supplier_id', 0);
            $purchaseId       = $this->input('purchase_id');
            $purchaseReturnId = $this->input('purchase_return_id');
            $amount           = (float) $this->input('amount', 0);

            if ($supplierId === 1) {
                $v->errors()->add('supplier_id', 'لا يمكن إنشاء تسوية لمورد نقدي');
                return;
            }

            $supplier = Supplier::find($supplierId);
            if (!$supplier) {
                return;
            }

            $debt = (float) $supplier->total_debt;
            if ($debt > 0) {
                $v->errors()->add(
                    'supplier_id',
                    'لا يمكن إنشاء تسوية والمورد لا يزال مديناً (' . number_format($debt, 2) . '). استخدم الدفعة بدلاً.'
                );
                return;
            }

            if ($debt >= 0) {
                $v->errors()->add('amount', 'لا يوجد رصيد مستحق للاسترداد عند هذا المورد حالياً.');
                return;
            }

            $creditLimit = abs($debt);

            if ($purchaseId) {
                $purchase = Purchase::find($purchaseId);
                if ($purchase && (int) $purchase->supplier_id !== $supplierId) {
                    $v->errors()->add('purchase_id', 'فاتورة الشراء لا تتبع هذا المورد.');
                    return;
                }
            }

            if ($purchaseReturnId) {
                $return = PurchaseReturn::find($purchaseReturnId);
                if ($return) {
                    if ((int) $return->supplier_id !== $supplierId) {
                        $v->errors()->add('purchase_return_id', 'مرتجع الشراء لا يتبع هذا المورد.');
                        return;
                    }
                    $maxAllowed = min($creditLimit, (float) $return->due_recovery);
                    if ($amount > $maxAllowed + 0.01) {
                        $v->errors()->add(
                            'amount',
                            'المبلغ يتجاوز الحد المتاح للتسوية (' . number_format($maxAllowed, 2) . ').'
                        );
                    }
                    return;
                }
            }

            if ($amount > $creditLimit + 0.01) {
                $v->errors()->add(
                    'amount',
                    'المبلغ يتجاوز الرصيد المستحق من المورد (' . number_format($creditLimit, 2) . ').'
                );
            }
        });
    }

    public function messages(): array
    {
        return [
            'supplier_id.required'       => 'المورد مطلوب',
            'purchase_id.exists'         => 'فاتورة الشراء غير صالحة أو ملغاة',
            'purchase_return_id.exists'  => 'مرتجع الشراء غير صالح أو ملغى',
            'payment_method_id.required' => 'وسيلة الدفع مطلوبة',
            'amount.required'            => 'المبلغ مطلوب',
            'amount.min'                 => 'المبلغ يجب أن يكون أكبر من صفر',
        ];
    }
}
