<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CustomerRequest extends FormRequest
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
        $customerId = $this->route('customer');

        return [
            'name'      => 'required|string|max:255',
            'phone'     => ['required', 'string', 'max:20', Rule::unique('customers', 'phone')->ignore($customerId)],
            'email'     => ['nullable', 'email', 'max:255', Rule::unique('customers', 'email')->ignore($customerId)],
            'address'   => 'nullable|string|max:500',
            'is_active' => 'boolean',
        ];
    }

    public function messages(): array
    {
        return [
            'name.required'  => 'اسم العميل مطلوب',
            'name.max'       => 'اسم العميل يجب ألا يتجاوز 255 حرفاً',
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
