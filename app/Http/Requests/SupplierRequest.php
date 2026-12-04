<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SupplierRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'name'    => is_string($this->name) ? trim($this->name) : $this->name,
            'phone'   => is_string($this->phone) ? trim($this->phone) : $this->phone,
            'email'   => is_string($this->email) && trim($this->email) !== '' ? trim($this->email) : null,
            'address' => is_string($this->address) && trim($this->address) !== '' ? trim($this->address) : null,
        ]);
    }

    public function rules(): array
    {
        $supplierId = $this->route('supplier');

        return [
            'name'      => 'required|string|max:255',
            'phone'     => ['required', 'string', 'max:20', Rule::unique('suppliers', 'phone')->ignore($supplierId)],
            'email'     => ['nullable', 'email', 'max:255', Rule::unique('suppliers', 'email')->ignore($supplierId)],
            'address'   => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ];
    }

    public function messages(): array
    {
        return [
            'name.required'  => 'اسم المورد مطلوب',
            'name.max'       => 'اسم المورد يجب ألا يتجاوز 255 حرفاً',
            'phone.required' => 'رقم الهاتف مطلوب',
            'phone.max'      => 'رقم الهاتف يجب ألا يتجاوز 20 رقماً',
            'phone.unique'   => 'رقم الهاتف مستخدم مسبقاً',
            'email.email'    => 'صيغة البريد الإلكتروني غير صحيحة',
            'email.max'      => 'البريد الإلكتروني يجب ألا يتجاوز 255 حرفاً',
            'email.unique'   => 'البريد الإلكتروني مستخدم مسبقاً',
            'address.max'    => 'العنوان يجب ألا يتجاوز 500 حرف',
        ];
    }
}
