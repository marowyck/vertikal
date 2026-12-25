<?php
$secret = getenv('VERTIKAL_WEBHOOK_SECRET');
$rawBody = file_get_contents('php://input');
$header = $_SERVER['HTTP_VERTIKAL_SIGNATURE'] ?? '';

function isFromVertikal(string $rawBody, string $header, string $secret): bool
{
    if (!preg_match('/^t=(\d+),v1=([0-9a-f]{64})$/D', $header, $match)) return false;
    [, $time, $signature] = $match;
    if (abs(time() - (int) $time) > 300) return false;
    return hash_equals(hash_hmac('sha256', "$time.$rawBody", $secret), $signature);
}

if (!isFromVertikal($rawBody, $header, $secret)) {
    http_response_code(401);
    exit;
}

$message = json_decode($rawBody, true);
error_log($message['event'] . ' ' . $message['data']['id']);
http_response_code(204);
