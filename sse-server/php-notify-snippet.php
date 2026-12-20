<?php
/**
 * Helper to notify the local Node.js SSE relay server after a room's
 * seat count or availability changes in MySQL.
 *
 * Uses short timeouts and never throws so booking requests stay fast and safe
 * even if the SSE server is temporarily down.
 */
function notifyRoomUpdate(
    $hostelName,
    $roomNo,
    $vacantSeats,
    $totalSeats = null,
    $available = 1,
    $block = 0
) {
    $sseNotifyUrl = getenv('SSE_NOTIFY_URL') ?: 'http://127.0.0.1:5001/notify';
    $sseSecret = getenv('SSE_SECRET') ?: '';

    $payload = [
        'hostel_name' => $hostelName,
        'room_no' => $roomNo,
        'vacant_seats' => (int) $vacantSeats,
        'available' => (int) $available,
        'block' => (int) $block,
    ];

    if ($totalSeats !== null) {
        $payload['total_seats'] = (int) $totalSeats;
    }

    $headers = ['Content-Type: application/json'];
    if ($sseSecret !== '') {
        $headers[] = 'X-SSE-Secret: ' . $sseSecret;
    }

    $ch = curl_init($sseNotifyUrl);
    if ($ch === false) {
        error_log('notifyRoomUpdate: failed to initialize cURL');
        return false;
    }

    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT_MS => 300,
        CURLOPT_TIMEOUT_MS => 500,
    ]);

    $response = curl_exec($ch);
    $curlErr = curl_error($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($response === false || $httpCode >= 400) {
        error_log(
            "notifyRoomUpdate failed (HTTP {$httpCode}): " .
            ($curlErr !== '' ? $curlErr : $response)
        );
        return false;
    }

    return true;
}

/*
 * Example usage inside book_room.php:
 *
 * Right AFTER your MySQL UPDATE / COMMIT succeeds (and you know the new
 * vacant_seats count for the room):
 *
 *   require_once __DIR__ . '/php-notify-snippet.php';
 *   notifyRoomUpdate($hostel_name, $room_no, $new_vacant_seats, $total_seats, 1, 0);
 */
