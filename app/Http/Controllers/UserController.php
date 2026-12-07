<?php

namespace App\Http\Controllers;

use App\Http\Requests\UserRequest;
use App\Models\User;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function __construct(private UserRepositoryInterface $users) {}

    public function index(): Response
    {
        return Inertia::render('Users/Index', [
            'users' => $this->users->allOrdered(),
        ]);
    }

    public function store(UserRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $role = $data['role'];
        unset($data['role']);

        $user = $this->users->create($data);
        $user->syncRoles([$role]);

        return back()->with('success', 'تم إضافة المستخدم بنجاح');
    }

    public function update(UserRequest $request, int $id): RedirectResponse
    {
        $user = User::findOrFail($id);
        $data = $request->validated();
        $role = $data['role'];
        unset($data['role']);

        if ($user->hasRole('super-admin') && $role !== 'super-admin' && User::role('super-admin')->count() <= 1) {
            return back()->with('error', 'لا يمكن تغيير صلاحية آخر مدير نظام في المنظومة');
        }

        if (empty($data['password'])) {
            unset($data['password']);
        }

        $this->users->update($data, $user->id);
        $user->refresh()->syncRoles([$role]);

        return back()->with('success', 'تم تحديث المستخدم بنجاح');
    }

    public function destroy(int $id): RedirectResponse
    {
        $user = User::findOrFail($id);

        if (auth()->id() === $user->id) {
            return back()->with('error', 'لا يمكنك حذف حسابك الحالي أثناء تسجيل الدخول');
        }

        if ($user->hasRole('super-admin') && User::role('super-admin')->count() <= 1) {
            return back()->with('error', 'لا يمكن حذف آخر مدير نظام في المنظومة');
        }

        if ($user->hasRelatedRecords()) {
            return back()->with('error', 'لا يمكن حذف مستخدم مرتبط بفواتير أو عمليات جرد أو هالك أو فترات محاسبية');
        }

        $user->syncRoles([]);
        $user->delete();

        return back()->with('success', 'تم حذف المستخدم بنجاح');
    }
}
