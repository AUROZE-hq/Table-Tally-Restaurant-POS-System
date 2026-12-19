<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use LogicException;

class DailyOrderCount
{
    public function next(?string $businessDate = null): int
    {
        $connection = DB::connection();
        if ($connection->transactionLevel() === 0) {
            throw new LogicException('A daily order count must be assigned inside an order transaction.');
        }

        $businessDate ??= now('Asia/Colombo')->toDateString();
        $now = now();

        DB::table('daily_order_counters')->insertOrIgnore([
            'counter_date' => $businessDate,
            'last_count' => 0,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $counter = DB::table('daily_order_counters')
            ->where('counter_date', $businessDate)
            ->lockForUpdate()
            ->first();

        $nextCount = (int) $counter->last_count >= 999
            ? 1
            : (int) $counter->last_count + 1;

        DB::table('daily_order_counters')
            ->where('counter_date', $businessDate)
            ->update(['last_count' => $nextCount, 'updated_at' => $now]);

        return $nextCount;
    }
}
