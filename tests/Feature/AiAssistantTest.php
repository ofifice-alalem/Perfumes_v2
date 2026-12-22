<?php

use App\Repositories\AiReportRepository;
use App\Services\AiAssistant\EntityMatcherService;
use App\Services\AiAssistant\SalesAssistantService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

uses(Tests\TestCase::class, RefreshDatabase::class);

beforeEach(function () {
    Config::set('services.ai_assistant.api_token', 'test-secret-token');
    Config::set('services.ai_assistant.url', 'http://127.0.0.1:8000');
});

test('ai report api rejects requests without valid bearer token', function () {
    $this->getJson('/api/ai/meta/latest-year')->assertStatus(401);

    $this->withToken('wrong-token')
        ->getJson('/api/ai/meta/latest-year')
        ->assertStatus(401);
});

test('ai report api returns exact payment share for split-payment invoice', function () {
    $userId = DB::table('users')->insertGetId([
        'name' => 'أحمد',
        'username' => 'ahmed_ai_test',
        'email' => 'ahmed_ai@example.com',
        'password' => bcrypt('secret'),
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $customerId = DB::table('customers')->insertGetId([
        'name' => 'عميل عام',
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $cashId = DB::table('payment_methods')->insertGetId([
        'name' => 'نقدي',
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $cardId = DB::table('payment_methods')->insertGetId([
        'name' => 'بطاقة',
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    // Invoice total = 100 (paid 40 cash + 60 card, due = 0)
    $invoiceId = DB::table('invoices')->insertGetId([
        'user_id' => $userId,
        'customer_id' => $customerId,
        'total' => 100,
        'paid_amount' => 100,
        'due_amount' => 0,
        'payment_status' => 'paid',
        'created_at' => '2026-05-10 12:00:00',
        'updated_at' => '2026-05-10 12:00:00',
    ]);

    DB::table('payments')->insert([
        [
            'invoice_id' => $invoiceId,
            'customer_id' => $customerId,
            'payment_method_id' => $cashId,
            'amount' => 40,
            'user_id' => $userId,
            'created_at' => '2026-05-10 12:00:00',
        ],
        [
            'invoice_id' => $invoiceId,
            'customer_id' => $customerId,
            'payment_method_id' => $cardId,
            'amount' => 60,
            'user_id' => $userId,
            'created_at' => '2026-05-10 12:00:00',
        ],
    ]);

    $response = $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/sales-summary', [
            'date_from' => '2026-05-01',
            'date_to' => '2026-05-31',
            'payment_method_name' => 'النقدي',
        ]);

    $response->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('filters.payment_method_name', 'نقدي')
        ->assertJsonPath('result.total_sales', 40)
        ->assertJsonPath('result.total_paid', 40)
        ->assertJsonPath('result.total_due', 0)
        ->assertJsonPath('result.invoices_count', 1);

    // Full breakdown should show 40 cash, 60 card, 0 debt
    $breakdown = $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/sales-by-payment', [
            'date_from' => '2026-05-01',
            'date_to' => '2026-05-31',
        ])
        ->assertOk()
        ->json('result');

    expect($breakdown)->toEqual([
        ['payment_method' => 'نقدي', 'amount' => 40],
        ['payment_method' => 'بطاقة', 'amount' => 60],
        ['payment_method' => 'ديون (آجل)', 'amount' => 0],
    ]);

    // Core ReportRepository::sales() and salesCustomerInvoices() must match the exact 40 cash share too.
    $coreRepo = app(\App\Repositories\Contracts\ReportRepositoryInterface::class);
    $coreSales = $coreRepo->sales('2026-05-01', '2026-05-31', null, null, $cashId, null);

    expect($coreSales['totalSales'])->toBe(40.0)
        ->and($coreSales['totalPaid'])->toBe(40.0)
        ->and($coreSales['totalDue'])->toBe(0.0)
        ->and($coreSales['invoicesCount'])->toBe(1)
        ->and($coreSales['daily'][0]['total'])->toBe(40.0)
        ->and(count($coreSales['paymentMethodsBreakdown']))->toBe(1)
        ->and($coreSales['paymentMethodsBreakdown'][0]['total_amount'])->toBe(40.0);

    $coreCustomerInvoices = $coreRepo->salesCustomerInvoices('2026-05-01', '2026-05-31', null, null, $cashId, null);
    expect($coreCustomerInvoices[0]['total_amount'])->toBe(40.0)
        ->and($coreCustomerInvoices[0]['total_paid'])->toBe(40.0)
        ->and($coreCustomerInvoices[0]['total_due'])->toBe(0.0);
});

test('sales assistant service calls /extract and formats report from AiReportRepository', function () {
    Http::fake([
        'http://127.0.0.1:8000/extract' => Http::response([
            'tool' => 'get_sales_report',
            'domain' => 'sales',
            'args' => [
                'date_from' => '2026-05-01',
                'date_to' => '2026-05-31',
            ],
            'needs_latest_year' => false,
            'direct_reply' => null,
        ], 200),
    ]);

    $service = app(SalesAssistantService::class);
    $result = $service->handleMessage('كم إجمالي المبيعات في شهر 5 سنة 2026؟');

    expect($result['data']['tool'])->toBe('get_sales_report')
        ->and($result['answer'])->toContain('لم يتم العثور على فواتير مطابقة');
});

test('entity matcher handles Arabic normalization and fuzzy confirmation', function () {
    $catId = DB::table('categories')->insertGetId([
        'name' => 'عطور',
        'unit' => 'ml',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    DB::table('products')->insert([
        'category_id' => $catId,
        'name' => 'عود ملكي فاخر',
        'selling_type' => 'tier_based',
        'stock' => 10,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $matcher = new EntityMatcherService();

    expect($matcher->matchProduct('عود ملكي')['status'])->toBe('matched');
    expect($matcher->matchProduct('عودملكي فاخر')['status'])->toBe('matched');
    expect($matcher->matchProduct('شيء مختلف تماماً')['status'])->toBe('not_found');
});

test('ai inventory api returns compact stock, detailed stock, and low-stock products', function () {
    $catId = DB::table('categories')->insertGetId([
        'name' => 'عطور',
        'unit' => 'ml',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    DB::table('products')->insert([
        [
            'category_id' => $catId,
            'name' => 'لاكوست وايت',
            'selling_type' => 'tier_based',
            'stock' => 250,
            'min_stock' => 50,
            'created_at' => now(),
            'updated_at' => now(),
        ],
        [
            'category_id' => $catId,
            'name' => 'مسك أبيض',
            'selling_type' => 'tier_based',
            'stock' => 10,
            'min_stock' => 30,
            'created_at' => now(),
            'updated_at' => now(),
        ],
    ]);

    // Compact stock
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/product-stock', [
            'product_name' => 'لاكوست وايت',
            'detailed' => false,
        ])
        ->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('result.name', 'لاكوست وايت')
        ->assertJsonPath('result.stock', 250)
        ->assertJsonPath('result.detailed', false);

    // Detailed stock
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/product-stock', [
            'product_name' => 'لاكوست وايت',
            'detailed' => true,
        ])
        ->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('result.name', 'لاكوست وايت')
        ->assertJsonPath('result.detailed', true)
        ->assertJsonStructure([
            'result' => ['stock', 'min_stock', 'cost_price', 'sale_price', 'stock_value', 'profit'],
        ]);

    // Low stock list
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/low-stock', [])
        ->assertOk()
        ->assertJsonPath('result.total_count', 1)
        ->assertJsonPath('result.items.0.name', 'مسك أبيض')
        ->assertJsonPath('result.items.0.status', 'warning');
});

test('ai debts api returns customer and supplier debts summary and single account', function () {
    // ID 1 walk-in customer (excluded from aggregate debt summary)
    DB::table('customers')->insert([
        [
            'id' => 1,
            'name' => 'عميل عام',
            'total_debt' => 999,
            'total_purchases' => 0,
            'total_paid' => 0,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ],
        [
            'id' => 2,
            'name' => 'محمد الليبي',
            'total_debt' => 350,
            'total_purchases' => 500,
            'total_paid' => 150,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ],
    ]);

    DB::table('suppliers')->insert([
        'id' => 2,
        'name' => 'شركة النور للعطور',
        'phone' => '0911111111',
        'total_debt' => 1200,
        'total_purchases' => 3000,
        'total_paid' => 1800,
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    // Aggregate customer debts (excludes id=1)
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/customer-debts', [])
        ->assertOk()
        ->assertJsonPath('result.mode', 'summary')
        ->assertJsonPath('result.total_debt', 350)
        ->assertJsonPath('result.debtors_count', 1)
        ->assertJsonPath('result.items.0.name', 'محمد الليبي');

    // Single customer debt
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/customer-debts', ['customer_name' => 'العميل محمد الليبي'])
        ->assertOk()
        ->assertJsonPath('result.mode', 'single')
        ->assertJsonPath('result.found', true)
        ->assertJsonPath('result.customer.total_debt', 350);

    // Aggregate supplier debts
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/supplier-debts', [])
        ->assertOk()
        ->assertJsonPath('result.mode', 'summary')
        ->assertJsonPath('result.total_debt', 1200)
        ->assertJsonPath('result.creditors_count', 1);

    // Single supplier debt
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/supplier-debts', ['supplier_name' => 'المورد شركة النور'])
        ->assertOk()
        ->assertJsonPath('result.mode', 'single')
        ->assertJsonPath('result.found', true)
        ->assertJsonPath('result.supplier.total_debt', 1200);

    // Fuzzy typo on customer name triggers clarification confirmation
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/customer-debts', ['customer_name' => 'محممد الليبيي'])
        ->assertOk()
        ->assertJsonPath('status', 'clarification')
        ->assertJsonPath('suggested_name', 'محمد الليبي');

    // Short Arabic supplier name with clear lead margin ("شتوي" -> "اشتيوي") triggers confirmation
    DB::table('suppliers')->insert([
        'name' => 'اشتيوي',
        'phone' => '0922222222',
        'total_debt' => 450,
        'total_purchases' => 450,
        'total_paid' => 0,
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/supplier-debts', ['supplier_name' => 'شتوي'])
        ->assertOk()
        ->assertJsonPath('status', 'clarification')
        ->assertJsonPath('suggested_name', 'اشتيوي');

    // Date-filtered customer and supplier debts
    $userId = DB::table('users')->insertGetId([
        'name' => 'بائع ديون',
        'username' => 'debt_seller',
        'email' => 'debt_seller@example.com',
        'password' => bcrypt('secret'),
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    $supplierId = DB::table('suppliers')->where('name', 'اشتيوي')->value('id');

    DB::table('invoices')->insert([
        [
            'customer_id' => 2,
            'user_id' => $userId,
            'total' => 200,
            'paid_amount' => 50,
            'due_amount' => 150,
            'payment_status' => 'partial',
            'created_at' => '2026-06-15 12:00:00',
            'updated_at' => '2026-06-15 12:00:00',
        ],
        [
            'customer_id' => 2,
            'user_id' => $userId,
            'total' => 200,
            'paid_amount' => 0,
            'due_amount' => 200,
            'payment_status' => 'unpaid',
            'created_at' => '2026-07-10 12:00:00',
            'updated_at' => '2026-07-10 12:00:00',
        ],
    ]);

    DB::table('purchases')->insert([
        [
            'supplier_id' => $supplierId,
            'user_id' => $userId,
            'total' => 300,
            'paid_amount' => 100,
            'due_amount' => 200,
            'payment_status' => 'partial',
            'created_at' => '2026-06-20 12:00:00',
            'updated_at' => '2026-06-20 12:00:00',
        ],
        [
            'supplier_id' => $supplierId,
            'user_id' => $userId,
            'total' => 250,
            'paid_amount' => 0,
            'due_amount' => 250,
            'payment_status' => 'unpaid',
            'created_at' => '2026-07-05 12:00:00',
            'updated_at' => '2026-07-05 12:00:00',
        ],
    ]);

    $pmId = DB::table('payment_methods')->insertGetId([
        'name' => 'نقدي', 'is_active' => true, 'created_at' => now(), 'updated_at' => now(),
    ]);
    $juneInvoiceId = DB::table('invoices')->where('customer_id', 2)->where('total', 200)->orderBy('id')->value('id');
    $junePurchaseId = DB::table('purchases')->where('supplier_id', $supplierId)->orderBy('id')->value('id');
    DB::table('payments')->insert([
        'invoice_id' => $juneInvoiceId, 'customer_id' => 2, 'payment_method_id' => $pmId,
        'amount' => 50, 'user_id' => $userId, 'created_at' => '2026-06-15 13:00:00',
    ]);
    DB::table('supplier_payments')->insert([
        'supplier_id' => $supplierId, 'purchase_id' => $junePurchaseId, 'payment_method_id' => $pmId,
        'amount' => 100, 'created_at' => '2026-06-20 13:00:00',
    ]);

    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/customer-debts', [
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('result.total_debt', 150)
        ->assertJsonPath('result.debtors_count', 1)
        ->assertJsonPath('result.date_from', '2026-06-01');

    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/supplier-debts', [
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('result.total_debt', 200)
        ->assertJsonPath('result.creditors_count', 1)
        ->assertJsonPath('result.items.0.name', 'اشتيوي');

    // Unlinked supplier payment inside the period reduces the period debt (200 - 50 = 150)
    DB::table('supplier_payments')->insert([
        'supplier_id' => $supplierId,
        'purchase_id' => null,
        'payment_method_id' => $pmId,
        'amount' => 50,
        'created_at' => '2026-06-25 12:00:00',
    ]);

    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/supplier-debts', [
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('result.total_debt', 150);
});

test('ai purchases and profit apis return summary, per-supplier product purchases, and net profit', function () {
    $userId = DB::table('users')->insertGetId([
        'name' => 'مدير',
        'username' => 'admin_purch_test',
        'email' => 'admin_purch@example.com',
        'password' => bcrypt('secret'),
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $catId = DB::table('categories')->insertGetId([
        'name' => 'عطور',
        'unit' => 'ml',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $productId = DB::table('products')->insertGetId([
        'category_id' => $catId,
        'name' => 'عود ملكي',
        'selling_type' => 'tier_based',
        'stock' => 500,
        'min_stock' => 50,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    // id=1 is the cash supplier (excluded from debt formulas)
    DB::table('suppliers')->insert(['id' => 1, 'name' => 'مورد نقدي', 'phone' => '0900000000', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);

    $sup1 = DB::table('suppliers')->insertGetId([
        'name' => 'اشتيوي',
        'phone' => '0910000001',
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $sup2 = DB::table('suppliers')->insertGetId([
        'name' => 'شركة لطيف',
        'phone' => '0910000002',
        'is_active' => true,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $p1 = DB::table('purchases')->insertGetId([
        'supplier_id' => $sup1,
        'user_id' => $userId,
        'total' => 600,
        'paid_amount' => 400,
        'due_amount' => 200,
        'payment_status' => 'partial',
        'created_at' => '2026-06-05 10:00:00',
        'updated_at' => '2026-06-05 10:00:00',
    ]);

    $p2 = DB::table('purchases')->insertGetId([
        'supplier_id' => $sup2,
        'user_id' => $userId,
        'total' => 350,
        'paid_amount' => 350,
        'due_amount' => 0,
        'payment_status' => 'paid',
        'created_at' => '2026-06-15 10:00:00',
        'updated_at' => '2026-06-15 10:00:00',
    ]);

    $purchPmId = DB::table('payment_methods')->insertGetId([
        'name' => 'نقدي مشتريات', 'is_active' => true, 'created_at' => now(), 'updated_at' => now(),
    ]);
    DB::table('supplier_payments')->insert([
        ['supplier_id' => $sup1, 'purchase_id' => $p1, 'payment_method_id' => $purchPmId, 'amount' => 400, 'created_at' => '2026-06-06 10:00:00'],
        ['supplier_id' => $sup2, 'purchase_id' => $p2, 'payment_method_id' => $purchPmId, 'amount' => 350, 'created_at' => '2026-06-15 11:00:00'],
    ]);

    DB::table('purchase_items')->insert([
        [
            'purchase_id' => $p1,
            'product_id' => $productId,
            'quantity' => 300,
            'unit_cost' => 2,
            'line_total' => 600,
            'created_at' => '2026-06-05 10:00:00',
        ],
        [
            'purchase_id' => $p2,
            'product_id' => $productId,
            'quantity' => 200,
            'unit_cost' => 1.75,
            'line_total' => 350,
            'created_at' => '2026-06-15 10:00:00',
        ],
    ]);

    // General purchases summary
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/purchases-summary', [
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('result.total_purchases', 950)
        ->assertJsonPath('result.purchases_count', 2)
        ->assertJsonPath('result.total_due', 200);

    // All suppliers purchases breakdown
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/suppliers-purchases-breakdown', [
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('tool', 'get_suppliers_purchases_breakdown')
        ->assertJsonPath('result.suppliers_count', 2)
        ->assertJsonPath('result.grand_total', 950)
        ->assertJsonPath('result.grand_paid', 750)
        ->assertJsonPath('result.grand_due', 200);

    // Product purchases across ALL suppliers (per-supplier breakdown)
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/product-purchases', [
            'product_name' => 'عود ملكي',
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('result.total_quantity', 500)
        ->assertJsonPath('result.total_cost', 950)
        ->assertJsonPath('result.suppliers.0.supplier_name', 'اشتيوي')
        ->assertJsonPath('result.suppliers.0.total_quantity', 300)
        ->assertJsonPath('result.suppliers.0.total_cost', 600)
        ->assertJsonPath('result.suppliers.1.supplier_name', 'شركة لطيف')
        ->assertJsonPath('result.suppliers.1.total_quantity', 200)
        ->assertJsonPath('result.suppliers.1.total_cost', 350);

    // Product purchases filtered to one supplier
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/product-purchases', [
            'product_name' => 'عود ملكي',
            'supplier_name' => 'اشتيوي',
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('result.total_quantity', 300)
        ->assertJsonPath('result.total_cost', 600)
        ->assertJsonCount(1, 'result.suppliers');

    // Profit summary endpoint
    $this->withToken('test-secret-token')
        ->postJson('/api/ai/reports/profit-summary', [
            'date_from' => '2026-06-01',
            'date_to' => '2026-06-30',
        ])
        ->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('result.date_from', '2026-06-01');
});
