<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyAiAssistantToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $expected = (string) config('services.ai_assistant.api_token', '');

        if ($expected === '') {
            return response()->json([
                'message' => 'AI Assistant API token is not configured on the server.',
            ], 503);
        }

        $provided = (string) $request->bearerToken();
        if ($provided === '') {
            $provided = (string) $request->header('X-AI-Token', '');
        }

        if ($provided === '' || !hash_equals($expected, $provided)) {
            return response()->json([
                'message' => 'Unauthorized AI Assistant API request.',
            ], 401);
        }

        return $next($request);
    }
}
