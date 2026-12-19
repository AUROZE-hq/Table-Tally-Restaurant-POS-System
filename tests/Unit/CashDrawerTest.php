<?php

namespace Tests\Unit;

use App\Services\CashDrawer;
use App\Services\WindowsRawPrinter;
use Tests\TestCase;

class CashDrawerTest extends TestCase
{
    public function test_kick_payload_includes_escpos_drawer_pulse(): void
    {
        config()->set('printing.cash_drawer.pin', 0);
        config()->set('printing.cash_drawer.pulse_on', 30);
        config()->set('printing.cash_drawer.pulse_off', 255);

        $drawer = new CashDrawer($this->createMock(WindowsRawPrinter::class));
        $payload = $drawer->kickPayload();

        // Exactly what the official Printer Test V3.5C sends, then the pin 1 fallback.
        $this->assertSame("\x1B\x70\x00\x1E\xFF\x1B\x70\x01\x1E\xFF", $payload);
    }

    public function test_drawer_is_not_configured_during_tests_without_a_target(): void
    {
        config()->set('printing.cash_drawer.host', '');
        config()->set('printing.cash_drawer.usb_path', '');
        config()->set('printing.cash_drawer.printer_name', '');

        $drawer = new CashDrawer($this->createMock(WindowsRawPrinter::class));

        $this->assertFalse($drawer->configured());
    }
}
