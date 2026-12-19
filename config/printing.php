<?php

return [
    'kitchen' => [
        'enabled' => env('KITCHEN_PRINTER_ENABLED', true),
        'host' => env('KITCHEN_PRINTER_HOST'),
        'port' => (int) env('KITCHEN_PRINTER_PORT', 9100),
        'timeout' => (float) env('KITCHEN_PRINTER_TIMEOUT', 6),
    ],
    'cash_drawer' => [
        // LAN receipt printer only. Leave empty for the USB till printer on the cashier PC.
        'host' => env('CASH_DRAWER_PRINTER_HOST', env('RECEIPT_PRINTER_HOST')),
        'port' => (int) env('CASH_DRAWER_PRINTER_PORT', env('RECEIPT_PRINTER_PORT', 9100)),
        'timeout' => (float) env('CASH_DRAWER_PRINTER_TIMEOUT', 4),
        // Windows USB till printer name. Empty = POS/receipt printer, else the Windows default printer.
        'printer_name' => env('CASH_DRAWER_PRINTER_NAME', env('RECEIPT_PRINTER_NAME')),
        // Optional serial path such as COM3 when the USB printer exposes a COM port.
        'usb_path' => env('CASH_DRAWER_USB_PATH', env('RECEIPT_USB_PATH')),
        'pin' => (int) env('CASH_DRAWER_PIN', 0),
        // ESC p pulse times in units of 2 ms. Defaults match ref/Printer Test V3.5C (1B 70 00 1E FF).
        'pulse_on' => (int) env('CASH_DRAWER_PULSE_ON', 30),
        'pulse_off' => (int) env('CASH_DRAWER_PULSE_OFF', 255),
    ],
];
