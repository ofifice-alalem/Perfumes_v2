<?php

namespace App\Http\Controllers;

use App\Models\LanDevice;
use App\Models\RemoteSubscription;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\Permission\Models\Role;

class LanDeviceController extends Controller
{
    public function index(): Response
    {
        $sub = RemoteSubscription::current();
        if ($sub && $sub->lan_enabled) {
            LanDevice::enforceQuota($sub->lan_max_devices);
        }

        $devices = LanDevice::with('roles:id,name')
            ->orderBy('id')
            ->get()
            ->map(fn (LanDevice $device) => [
                'id' => $device->id,
                'device_name' => $device->device_name,
                'ip_address' => $device->ip_address,
                'is_active' => $device->is_active,
                'roles' => $device->roles->map(fn (Role $r) => ['id' => $r->id, 'name' => $r->name])->values(),
            ])
            ->values();

        $roles = Role::query()->orderBy('id')->get(['id', 'name']);

        $envelopeData = is_array($sub?->signed_envelope_json) ? ($sub->signed_envelope_json['data'] ?? []) : [];
        $envelopeClient = is_array($envelopeData['client'] ?? null) ? $envelopeData['client'] : [];
        $envelopeSub = is_array($envelopeData['subscription'] ?? null) ? $envelopeData['subscription'] : [];

        return Inertia::render('Settings/LanDevices', [
            'devices' => $devices,
            'roles' => $roles,
            'lanEnabled' => $sub ? $sub->lan_enabled : true,
            'lanMaxDevices' => $sub ? $sub->lan_max_devices : 0,
            'activeDevicesCount' => LanDevice::where('is_active', true)->count(),
            'hasSubscription' => $sub !== null && $sub->hasCredentials(),
            'subscriptionSummary' => $sub ? [
                'domain' => $sub->domain,
                'status' => $sub->status,
                'package_name' => is_string($envelopeSub['packageName'] ?? null) ? $envelopeSub['packageName'] : null,
                'client_name' => $envelopeClient['name'] ?? $sub->pending_activation_client_name,
            ] : null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $sub = RemoteSubscription::current();
        $lanEnabled = $sub ? $sub->lan_enabled : true;
        $lanMaxDevices = $sub ? $sub->lan_max_devices : 0;

        if (!$lanEnabled) {
            return back()->with('error', 'خدمة الشبكة المحلية (LAN) معطّلة في باقتك الحالية.');
        }

        $validated = $request->validate([
            'device_name' => ['required', 'string', 'max:191'],
            'ip_address' => ['required', 'ipv4', 'not_in:127.0.0.1,0.0.0.0', Rule::unique('lan_devices', 'ip_address')],
            'is_active' => ['boolean'],
            'role_ids' => ['array'],
            'role_ids.*' => ['integer', 'exists:roles,id'],
        ]);

        $isActive = (bool) ($validated['is_active'] ?? true);

        if ($isActive) {
            $activeCount = LanDevice::where('is_active', true)->count();
            if ($activeCount >= $lanMaxDevices) {
                return back()->with(
                    'error',
                    "لا يمكن تفعيل جهاز إضافي؛ الحد الأقصى المسموح به في باقتك هو {$lanMaxDevices} جهاز/أجهزة على الشبكة المحلية."
                );
            }
        }

        $device = LanDevice::create([
            'device_name' => trim($validated['device_name']),
            'ip_address' => trim($validated['ip_address']),
            'is_active' => $isActive,
        ]);

        $device->roles()->sync($validated['role_ids'] ?? []);

        return back()->with('success', 'تمت إضافة جهاز الشبكة المحلية بنجاح.');
    }

    public function update(Request $request, LanDevice $lanDevice): RedirectResponse
    {
        $sub = RemoteSubscription::current();
        $lanMaxDevices = $sub ? $sub->lan_max_devices : 0;

        $validated = $request->validate([
            'device_name' => ['required', 'string', 'max:191'],
            'ip_address' => [
                'required',
                'ipv4',
                'not_in:127.0.0.1,0.0.0.0',
                Rule::unique('lan_devices', 'ip_address')->ignore($lanDevice->id),
            ],
            'is_active' => ['boolean'],
            'role_ids' => ['array'],
            'role_ids.*' => ['integer', 'exists:roles,id'],
        ]);

        $willBeActive = (bool) ($validated['is_active'] ?? false);
        $lanEnabled = $sub ? $sub->lan_enabled : true;

        if ($willBeActive && !$lanEnabled) {
            return back()->with('error', 'خدمة الشبكة المحلية (LAN) معطّلة في باقتك الحالية.');
        }

        if ($willBeActive && !$lanDevice->is_active) {
            $activeCount = LanDevice::where('is_active', true)->count();
            if ($activeCount >= $lanMaxDevices) {
                return back()->with(
                    'error',
                    "تجاوزت الحد الأقصى المسموح به في باقتك ({$lanMaxDevices} جهاز/أجهزة مفعّلة)."
                );
            }
        }

        $lanDevice->update([
            'device_name' => trim($validated['device_name']),
            'ip_address' => trim($validated['ip_address']),
            'is_active' => $willBeActive,
        ]);

        $lanDevice->roles()->sync($validated['role_ids'] ?? []);

        return back()->with('success', 'تم تحديث بيانات الجهاز بنجاح.');
    }

    public function destroy(LanDevice $lanDevice): RedirectResponse
    {
        $lanDevice->delete();

        return back()->with('success', 'تم حذف الجهاز من الشبكة المحلية بنجاح.');
    }
}
