<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Services\DailyOrderCount;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AdminSalesController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $rules = [
            'search' => ['nullable', 'string', 'max:100'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'payment_method' => ['nullable', 'in:CASH,CARD,LANKAQR,UNRECORDED'],
            'per_page' => ['nullable', 'integer', 'in:10,20,50'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
        if ($request->filled('from')) {
            $rules['to'][] = 'after_or_equal:from';
        }
        $filters = $request->validate($rules);

        $query = Order::query()
            ->where('status', 'COMPLETED')
            ->with(['items.product', 'payment', 'cashier:id,name'])
            ->latest('created_at')
            ->latest('id');

        if (! empty($filters['search'])) {
            $query->where('order_number', 'like', '%'.strtoupper(trim($filters['search'])).'%');
        }

        if (! empty($filters['from'])) {
            $query->whereDate('created_at', '>=', $filters['from']);
        }

        if (! empty($filters['to'])) {
            $query->whereDate('created_at', '<=', $filters['to']);
        }

        if (($filters['payment_method'] ?? null) === 'UNRECORDED') {
            $query->whereDoesntHave('payment');
        } elseif (! empty($filters['payment_method'])) {
            $query->whereHas('payment', fn ($payment) => $payment->where('payment_method', $filters['payment_method']));
        }

        return response()->json($query->paginate($filters['per_page'] ?? 10)->withQueryString());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'sale_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'total' => ['required', 'numeric', 'decimal:0,2', 'gt:0', 'max:9999999999.99'],
            'payment_method' => ['nullable', 'in:CASH,CARD,LANKAQR'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['nullable', 'array', 'max:100'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'items.*.unit_price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:9999999999.99'],
        ]);

        $saleAt = Carbon::createFromFormat('Y-m-d', $data['sale_date'])->startOfDay();
        $order = DB::transaction(function () use ($data, $request, $saleAt) {
            $items = $data['items'] ?? [];
            $productIds = collect($items)->pluck('product_id')->unique();
            $products = Product::query()->whereIn('id', $productIds)->get()->keyBy('id');

            abort_if($products->count() !== $productIds->count(), 422, 'One or more selected products are no longer available.');

            do {
                $orderNumber = 'MAN-'.$saleAt->format('Ymd').'-'.Str::upper(Str::random(8));
            } while (Order::query()->where('order_number', $orderNumber)->exists());

            $total = (float) $data['total'];
            $order = new Order([
                'order_number' => $orderNumber,
                'order_count' => app(DailyOrderCount::class)->next($data['sale_date']),
                'order_type' => 'TAKEAWAY',
                'cashier_id' => $request->user()->id,
                'subtotal' => $total,
                'discount' => 0,
                'total' => $total,
                'status' => 'COMPLETED',
                'notes' => $data['notes'] ?? null,
            ]);
            $order->forceFill(['created_at' => $saleAt, 'updated_at' => $saleAt])->save();

            foreach ($items as $item) {
                $product = $products->get($item['product_id']);
                $lineTotal = round((float) $item['unit_price'] * (int) $item['quantity'], 2);
                abort_if($lineTotal > 9999999999.99, 422, 'An item total exceeds the supported amount.');

                $orderItem = new OrderItem([
                    'order_id' => $order->id,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'line_total' => $lineTotal,
                ]);
                $orderItem->forceFill(['created_at' => $saleAt, 'updated_at' => $saleAt])->save();
            }

            if (! empty($data['payment_method'])) {
                $payment = $order->payment()->make([
                    'payment_method' => $data['payment_method'],
                    'amount' => $total,
                    'received_amount' => $data['payment_method'] === 'CASH' ? $total : null,
                    'change_amount' => 0,
                ]);
                $payment->forceFill(['created_at' => $saleAt, 'updated_at' => $saleAt])->save();
            }

            return $order->load(['items.product', 'payment', 'cashier:id,name']);
        });

        return response()->json($order, 201);
    }
}
