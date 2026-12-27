<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\LanDevice;
use App\Services\Subscription\NetworkAccessClassifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\Response;

class LoginController extends Controller
{
    public function create(Request $request, NetworkAccessClassifier $classifier): InertiaResponse|RedirectResponse
    {
        if (Auth::check()) {
            $isWan = $classifier->classify($request) === NetworkAccessClassifier::CHANNEL_WAN;

            return redirect()->route($isWan ? 'invoices.index' : 'invoices.create');
        }

        $storeName = 'منظومة السحابة';
        $storeLogo = null;
        try {
            $storeName = \App\Models\Setting::get('store_name', env('APP_NAME', 'منظومة السحابة'));
            $storeLogo = \App\Models\Setting::get('store_logo');
        } catch (\Throwable $e) {}

        return Inertia::render('Auth/Login', [
            'storeName' => $storeName,
            'storeLogo' => $storeLogo,
        ]);
    }

    public function store(LoginRequest $request, NetworkAccessClassifier $classifier): Response
    {
        // 1. التحقق من بيانات الدخول
        $request->authenticate();

        // 2. التحقق من صلاحية الدور على جهاز الشبكة المحلية (LAN) إن كان الطلب عبر LAN
        if ($classifier->classify($request) === NetworkAccessClassifier::CHANNEL_LAN) {
            $clientIp = $classifier->resolveLanClientIp($request);
            $device = LanDevice::with('roles')
                ->where('ip_address', $clientIp)
                ->where('is_active', true)
                ->first();

            $user = Auth::user();
            if ($device && $device->roles->isNotEmpty() && $user && !$user->hasAnyRole($device->roles->pluck('name')->all())) {
                Auth::logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                throw ValidationException::withMessages([
                    'username' => 'غير مصرح لدور هذا الحساب بتسجيل الدخول من هذا الجهاز (' . $device->device_name . ').',
                ]);
            }
        }

        // 3. تجديد معرّف الجلسة لمنع هجمات Session Fixation وتثبيت الجلسة
        $request->session()->regenerate();
        $request->session()->forget('url.intended');

        $isWan = $classifier->classify($request) === NetworkAccessClassifier::CHANNEL_WAN;
        $targetUrl = route($isWan ? 'invoices.index' : 'invoices.create');

        if ($request->header('X-Inertia')) {
            return Inertia::location($targetUrl);
        }

        return redirect()->to($targetUrl);
    }

    public function destroy(Request $request): Response
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->header('X-Inertia')) {
            return Inertia::location(route('login'));
        }

        return redirect()->route('login');
    }
}
