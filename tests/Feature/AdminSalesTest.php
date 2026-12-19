<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Inventory;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminSalesTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_add_and_search_a_backdated_sale_without_item_details(): void
    {
        $admin = User::factory()->create(['role' => 'ADMIN']);
        $saleDate = now()->subDay()->toDateString();

        $created = $this->actingAs($admin)->postJson('/api/admin/sales', [
            'sale_date' => $saleDate,
            'total' => 1750,
            'payment_method' => null,
            'notes' => 'Handwritten receipt',
            'items' => [],
        ]);

        $created->assertCreated()
            ->assertJsonPath('status', 'COMPLETED')
            ->assertJsonPath('total', '1750.00')
            ->assertJsonPath('items', [])
            ->assertJsonPath('payment', null);

        $orderNumber = $created->json('order_number');
        $this->assertStringStartsWith('MAN-', $orderNumber);
        $this->assertDatabaseHas('orders', [
            'order_number' => $orderNumber,
            'cashier_id' => $admin->id,
            'status' => 'COMPLETED',
            'total' => 1750,
            'notes' => 'Handwritten receipt',
        ]);

        $listed = $this->getJson('/api/admin/sales?search='.$orderNumber.'&from='.$saleDate.'&to='.$saleDate.'&per_page=10');
        $listed->assertOk()
            ->assertJsonPath('data.0.order_number', $orderNumber)
            ->assertJsonPath('data.0.items', []);

        $this->getJson('/api/reports?period=date&from='.$saleDate.'&to='.$saleDate)
            ->assertOk()
            ->assertJsonPath('revenue', 1750);
    }

    public function test_non_admin_cannot_access_the_sales_endpoints(): void
    {
        $user = User::factory()->create(['role' => 'CASHIER']);

        $this->actingAs($user)->getJson('/api/admin/sales')->assertForbidden();
        $this->actingAs($user)->postJson('/api/admin/sales', [])->assertForbidden();
    }

    public function test_manual_sale_item_details_do_not_change_inventory(): void
    {
        $admin = User::factory()->create(['role' => 'ADMIN']);
        $category = Category::create(['name' => 'Historical sales']);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Recorded item',
            'price' => 500,
            'is_available' => true,
        ]);
        Inventory::create([
            'product_id' => $product->id,
            'current_stock' => 20,
            'minimum_stock' => 2,
            'unit' => 'pcs',
        ]);

        $this->actingAs($admin)->postJson('/api/admin/sales', [
            'sale_date' => now()->subDay()->toDateString(),
            'total' => 900,
            'payment_method' => 'CASH',
            'items' => [[
                'product_id' => $product->id,
                'quantity' => 2,
                'unit_price' => 450,
            ]],
        ])->assertCreated()
            ->assertJsonPath('payment.payment_method', 'CASH')
            ->assertJsonPath('items.0.line_total', '900.00');

        $this->assertDatabaseHas('inventory', ['product_id' => $product->id, 'current_stock' => 20]);
        $this->assertDatabaseCount('stock_movements', 0);
    }
}
