<?php

namespace Tests\Unit;

use App\Models\KitchenTicket;
use App\Services\KitchenPrinter;
use App\Services\KitchenTickets;
use Tests\TestCase;

class KitchenPrinterTest extends TestCase
{
    public function test_disabling_the_kitchen_printer_skips_printing_even_when_a_host_is_configured(): void
    {
        config()->set('printing.kitchen.enabled', false);
        config()->set('printing.kitchen.host', '192.0.2.1');
        $printer = new KitchenPrinter;

        $result = (new KitchenTickets($printer))->printTicket(new KitchenTicket(['id' => 1]));

        $this->assertFalse($printer->configured());
        $this->assertFalse($result['printed']);
        $this->assertTrue($result['skipped']);
        $this->assertSame('Kitchen printing is disabled by KITCHEN_PRINTER_ENABLED.', $result['message']);
    }

    public function test_kitchen_printer_is_enabled_by_default_when_a_host_is_configured(): void
    {
        config()->set('printing.kitchen.enabled', true);
        config()->set('printing.kitchen.host', '192.0.2.1');

        $this->assertTrue((new KitchenPrinter)->configured());
    }
}
