<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UserRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        $routeUser = $this->route('user');
        $userId    = is_object($routeUser) ? $routeUser->getKey() : $routeUser;
        $isUpdate  = $this->isMethod('PUT') || $this->isMethod('PATCH');

        return [
            'name'     => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:255', Rule::unique('users', 'username')->ignore($userId)],
            'email'    => ['nullable', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'password' => $isUpdate ? ['nullable', 'string', 'min:6'] : ['required', 'string', 'min:6'],
            'role'     => ['required', 'string', 'in:super-admin,admin,saler,cashier'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required'     => 'الاسم الكامل مطلوب',
            'name.max'          => 'الاسم الكامل يجب ألا يتجاوز 255 حرفاً',
            'username.required' => 'اسم الدخول مطلوب',
            'username.max'      => 'اسم الدخول يجب ألا يتجاوز 255 حرفاً',
            'username.unique'   => 'اسم الدخول مستخدم مسبقاً',
            'email.email'       => 'صيغة البريد الإلكتروني غير صحيحة',
            'email.max'         => 'البريد الإلكتروني يجب ألا يتجاوز 255 حرفاً',
            'email.unique'      => 'البريد الإلكتروني مستخدم مسبقاً',
            'password.required' => 'كلمة المرور مطلوبة',
            'password.min'      => 'كلمة المرور يجب أن تكون 6 أحرف على الأقل',
            'role.required'     => 'يرجى اختيار الصلاحية الوظيفية',
            'role.in'           => 'الصلاحية المختارة غير صالحة',
        ];
    }
}
