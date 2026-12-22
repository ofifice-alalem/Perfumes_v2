<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'printer_bridge' => [
        'url' => env('PRINTER_BRIDGE_URL', 'http://127.0.0.1:9124'),
    ],

    'ai_assistant' => [
        'url' => rtrim((string) env('AI_ASSISTANT_URL', 'http://127.0.0.1:8000'), '/'),
        'api_token' => env('AI_ASSISTANT_API_TOKEN', ''),
        'timeout' => (int) env('AI_ASSISTANT_TIMEOUT', 120),
    ],

    'subscription' => [
        'url' => rtrim((string) env('SUBSCRIPTION_API_URL', 'http://localhost:5173'), '/'),
        'public_keys' => env('SUBSCRIPTION_PUBLIC_KEYS', ''),
        'public_key' => env('SUBSCRIPTION_PUBLIC_KEY', ''),
        'public_key_id' => env('SUBSCRIPTION_PUBLIC_KEY_ID', 'k1'),
        'timeout' => (int) env('SUBSCRIPTION_HTTP_TIMEOUT', 10),
        'clock_skew_seconds' => (int) env('SUBSCRIPTION_CLOCK_SKEW_SECONDS', 60),
        'allow_docker_host_gateway' => filter_var(env('LOCALHOST_ALLOW_DOCKER_HOST_GATEWAY', false), FILTER_VALIDATE_BOOLEAN),
        'docker_host_gateway_ips' => env('LOCALHOST_GATEWAY_IPS', ''),
    ],

];
