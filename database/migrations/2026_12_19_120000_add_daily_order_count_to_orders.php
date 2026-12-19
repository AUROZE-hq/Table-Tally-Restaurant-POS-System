<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedSmallInteger('order_count')->nullable();
        });

        Schema::create('daily_order_counters', function (Blueprint $table) {
            $table->date('counter_date')->primary();
            $table->unsignedSmallInteger('last_count')->default(0);
            $table->timestamps();
        });

        $lastCountByDate = [];
        $orderCounts = [];
        foreach (DB::table('orders')->select(['id', 'created_at'])->orderBy('created_at')->orderBy('id')->get() as $order) {
            $businessDate = Carbon::parse($order->created_at, 'UTC')
                ->setTimezone('Asia/Colombo')
                ->toDateString();
            $count = (($lastCountByDate[$businessDate] ?? 0) % 999) + 1;

            $orderCounts[] = ['id' => $order->id, 'order_count' => $count];
            $lastCountByDate[$businessDate] = $count;
        }

        foreach ($orderCounts as $orderCount) {
            DB::table('orders')->where('id', $orderCount['id'])->update(['order_count' => $orderCount['order_count']]);
        }

        foreach ($lastCountByDate as $businessDate => $lastCount) {
            DB::table('daily_order_counters')->insert([
                'counter_date' => $businessDate,
                'last_count' => $lastCount,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_order_counters');

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('order_count');
        });
    }
};
