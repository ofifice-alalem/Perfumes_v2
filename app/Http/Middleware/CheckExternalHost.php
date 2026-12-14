<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckExternalHost
{
    /**
     * فصل الوصول المحلي عن أي رابط خارجي وتوجيه الروابط الخارجية لصفحة اختبار مؤقتة.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $host = strtolower($request->getHost());
        $localHosts = ['localhost', '127.0.0.1', '::1'];

        if (!in_array($host, $localHosts, true)) {
            return response()->view('external-test', [
                'host'     => $request->getHost(),
                'scheme'   => $request->getScheme(),
                'isSecure' => $request->isSecure(),
                'fullUrl'  => $request->fullUrl(),
            ]);
        }

        return $next($request);
    }
}
