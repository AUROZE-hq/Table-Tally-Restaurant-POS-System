<?php

namespace Tests\Feature;

use App\Services\DailyOrderCount;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DailyOrderCountTest extends TestCase
{
    use RefreshDatabase;

    public function test_daily_count_wraps_after_999_and_resets_on_the_next_day(): void
    {
        $businessDate = now('Asia/Colombo')->toDateString();
        $nextBusinessDate = now('Asia/Colombo')->addDay()->toDateString();
        DB::table('daily_order_counters')->insert([
            'counter_date' => $businessDate,
            'last_count' => 998,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $counter = app(DailyOrderCount::class);

        $atLimit = DB::transaction(fn () => $counter->next($businessDate));
        $afterLimit = DB::transaction(fn () => $counter->next($businessDate));
        $nextDay = DB::transaction(fn () => $counter->next($nextBusinessDate));

        $this->assertSame(999, $atLimit);
        $this->assertSame(1, $afterLimit);
        $this->assertSame(1, $nextDay);
    }
}
