<?php
mysqli_report(MYSQLI_REPORT_OFF);

$conn = new mysqli("127.0.0.1", "root", "", "", 3306);

if ($conn->connect_error) {
    echo "CONNECTION FAILED: " . $conn->connect_error;
} else {
    echo "CONNECTED: " . $conn->server_info;
}
