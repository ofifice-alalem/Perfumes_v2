<?php

use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\SizeController;
use App\Http\Controllers\PriceTierController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\SupplierController;
use App\Http\Controllers\PaymentMethodController;
use App\Http\Controllers\PurchaseController;
use App\Http\Controllers\SupplierPaymentController;
use App\Http\Controllers\SupplierSettlementController;
use App\Http\Controllers\PurchaseReturnController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\SettlementController;
use App\Http\Controllers\InvoiceReturnController;
use App\Http\Controllers\WasteLogController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\AiAssistantController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\PeriodController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PolicyController;
use App\Http\Controllers\LicenseController;
use App\Http\Controllers\SettingController;
use App\Http\Controllers\ThermalReceiptController;
use App\Http\Controllers\NodeThermalPrinterController;
use App\Http\Controllers\CloudSubscriptionController;
use App\Http\Controllers\LanDeviceController;
use App\Http\Controllers\SetupWizardController;

// ─── Setup Wizard (First-Run Configuration) ──────────────────────────────────
Route::middleware('ensure.setup.incomplete')->group(function () {
    Route::get('/setup', [SetupWizardController::class, 'index'])->name('setup.index');
    Route::post('/setup/test-db', [SetupWizardController::class, 'testDatabase'])->name('setup.test-db');
    Route::post('/setup/test-host', [SetupWizardController::class, 'testHost'])->name('setup.test-host');
    Route::post('/setup/apply-master', [SetupWizardController::class, 'applyMaster'])->name('setup.apply-master');
    Route::post('/setup/apply-client', [SetupWizardController::class, 'applyClient'])->name('setup.apply-client');
    Route::post('/setup/create-pos-shortcut', [SetupWizardController::class, 'createPosShortcutEndpoint'])->name('setup.create-pos-shortcut');
});

// ─── Cloud Subscription Wake-Up Trigger (rate-limited, untrusted ping) ───────
Route::post('/cloud/wake', [CloudSubscriptionController::class, 'wake'])
    ->middleware('throttle:12,1')
    ->name('cloud.wake');

// ─── License ─────────────────────────────────────────────────────────────────
Route::get('/license', [LicenseController::class, 'index'])->name('license.index');
Route::post('/license/activate', [LicenseController::class, 'activate'])->name('license.activate');
Route::post('/license/deactivate', [LicenseController::class, 'deactivate'])->name('license.deactivate');

// ─── Auth (guest only) ───────────────────────────────────────────────────────
Route::middleware('guest')->group(function () {
    Route::get('login', [LoginController::class, 'create'])->name('login');
    Route::post('login', [LoginController::class, 'store']);
});

Route::post('logout', [LoginController::class, 'destroy'])
    ->middleware('auth')
    ->name('logout');

// ─── Authenticated ────────────────────────────────────────────────────────────
Route::middleware('auth')->group(function () {

    // Dashboard — super-admin فقط
    Route::get('/', [DashboardController::class, 'index'])->middleware('role:super-admin');

    // Policy & Documentation — متاح لجميع المستخدمين المسجلين
    Route::get('/policy', [PolicyController::class, 'index'])->name('policy.index');

    // ── النسخ الاحتياطية — super-admin فقط ──────────────────────────────────
    Route::middleware('role:super-admin')->prefix('backups')->name('backups.')->group(function () {
        Route::get('/',                    [BackupController::class, 'index'])  ->name('index');
        Route::post('/create',             [BackupController::class, 'create']) ->name('create');
        Route::post('/upload',             [BackupController::class, 'upload']) ->name('upload');
        Route::post('/restore/{filename}', [BackupController::class, 'restore'])->where('filename', '[A-Za-z0-9_.\-]+')->name('restore');
        Route::get('/download/{filename}', [BackupController::class, 'download'])->where('filename', '[A-Za-z0-9_.\-]+')->name('download');
        Route::delete('/{filename}',       [BackupController::class, 'delete']) ->where('filename', '[A-Za-z0-9_.\-]+')->name('delete');
    });

    // ── الفترات المحاسبية — super-admin فقط ─────────────────────────────────
    Route::middleware('role:super-admin')->prefix('periods')->name('periods.')->group(function () {
        Route::get('/',              [PeriodController::class, 'index'])    ->name('index');
        Route::get('/rollover',      [PeriodController::class, 'rollover']) ->name('rollover');
        Route::post('/execute',      [PeriodController::class, 'execute'])  ->name('execute');
        Route::post('/start-first',  [PeriodController::class, 'startFirst'])->name('start-first');
        Route::get('/{id}/snapshot', [PeriodController::class, 'snapshot'])->whereNumber('id')->name('snapshot');
        Route::delete('/{id}/purge', [PeriodController::class, 'purge'])   ->whereNumber('id')->name('purge');
    });

    // ── الاشتراك السحابي وأجهزة الشبكة المحلية — super-admin فقط ─────────────
    Route::middleware('role:super-admin')->prefix('settings')->group(function () {
        Route::get('subscription', [CloudSubscriptionController::class, 'index'])->name('subscription.index');
        Route::post('subscription/onboarding/submit', [CloudSubscriptionController::class, 'submitOnboarding'])->name('subscription.onboarding.submit');
        Route::post('subscription/onboarding/status', [CloudSubscriptionController::class, 'checkOnboardingStatus'])->name('subscription.onboarding.status');
        Route::post('subscription/onboarding/confirm', [CloudSubscriptionController::class, 'confirmOnboarding'])->name('subscription.onboarding.confirm');
        Route::post('subscription/onboarding/reset', [CloudSubscriptionController::class, 'resetOnboarding'])->name('subscription.onboarding.reset');
        Route::post('subscription/credentials', [CloudSubscriptionController::class, 'saveCredentials'])->name('subscription.credentials.save');
        Route::post('subscription/sync', [CloudSubscriptionController::class, 'sync'])->name('subscription.sync');
        Route::post('subscription/wan-check', [CloudSubscriptionController::class, 'wanCheck'])->name('subscription.wan-check');
        Route::post('subscription/poll-commands', [CloudSubscriptionController::class, 'pollCommands'])->name('subscription.poll-commands');

        Route::get('lan-devices', [LanDeviceController::class, 'index'])->name('lan-devices.index');
        Route::post('lan-devices', [LanDeviceController::class, 'store'])->name('lan-devices.store');
        Route::put('lan-devices/{lanDevice}', [LanDeviceController::class, 'update'])->whereNumber('lanDevice')->name('lan-devices.update');
        Route::delete('lan-devices/{lanDevice}', [LanDeviceController::class, 'destroy'])->whereNumber('lanDevice')->name('lan-devices.destroy');
    });

    // ── إدارة النظام — super-admin + admin ──────────────────────────────────
    Route::middleware('role:super-admin|admin')->group(function () {
        // الإعدادات العامة للمحل والفاتورة
        Route::get('settings', [SettingController::class, 'index'])->name('settings.index');
        Route::post('settings', [SettingController::class, 'update'])->name('settings.update');

    // محرك الفواتير والملصقات الحرارية المباشر باستعمال Node.js (متاح للجميع: super-admin + admin + saler)
    Route::middleware('role:super-admin|admin|saler')->group(function () {
        Route::get('settings/node-printer/printers', [NodeThermalPrinterController::class, 'getPrinters'])->name('settings.node-printer.printers');
        Route::post('settings/node-printer/preview', [NodeThermalPrinterController::class, 'generatePreview'])->name('settings.node-printer.preview');
        Route::post('settings/node-printer/print', [NodeThermalPrinterController::class, 'printDirect'])->name('settings.node-printer.print');
        Route::post('settings/node-printer/print-label', [NodeThermalPrinterController::class, 'printLabelDirect'])->name('settings.node-printer.print-label');
        Route::post('settings/node-printer/print-batch-labels', [NodeThermalPrinterController::class, 'printBatchLabelsDirect'])->name('settings.node-printer.print-batch-labels');
    });

        Route::resource('categories', CategoryController::class)->except(['create', 'edit', 'show'])->whereNumber('category');
        Route::resource('sizes', SizeController::class)->except(['create', 'edit', 'show'])->whereNumber('size');
        Route::resource('price-tiers', PriceTierController::class)->except(['create', 'edit', 'show'])->whereNumber('price_tier');
        Route::put('price-tiers/{id}/prices', [PriceTierController::class, 'updatePrices'])->whereNumber('id')->name('price-tiers.prices');
        Route::match(['get', 'post'], 'products/export/excel', [ProductController::class, 'exportExcel'])->name('products.export.excel');
        Route::post('products/import/excel', [ProductController::class, 'importExcel'])->name('products.import.excel');
        Route::post('products/generate-all-qrcodes', [ProductController::class, 'generateAllQrcodes'])->name('products.generate-all-qrcodes');
        Route::get('products/print-list', [ProductController::class, 'printList'])->name('products.print-list');
        Route::get('products/search-suggestions', [ProductController::class, 'searchSuggestions'])->name('products.search-suggestions');
        Route::resource('products', ProductController::class)->except(['create', 'edit', 'show'])->whereNumber('product');
        Route::patch('products/{id}/qrcode', [ProductController::class, 'updateQrcode'])->whereNumber('id')->name('products.qrcode');
        Route::resource('payment-methods', PaymentMethodController::class)->except(['create', 'edit', 'show'])->whereNumber('payment_method');
        Route::resource('users', UserController::class)->except(['create', 'edit', 'show'])->whereNumber('user');

        // Reports
        Route::get('reports', [ReportController::class, 'index'])->name('reports.index');

        // AI Sales Assistant
        Route::get('ai-assistant', [AiAssistantController::class, 'index'])->name('ai-assistant.index');
        Route::post('ai-assistant/ask', [AiAssistantController::class, 'ask'])->name('ai-assistant.ask');
        Route::post('ai-assistant/transcribe', [AiAssistantController::class, 'transcribe'])->name('ai-assistant.transcribe');
        Route::get('ai-assistant/audio/{filename}', [AiAssistantController::class, 'audio'])->name('ai-assistant.audio');
        Route::get('reports/product-movement', [ReportController::class, 'productMovement'])->name('reports.product-movement');
        Route::get('reports/product-movement/load-more', [ReportController::class, 'productMovementLoadMore'])->name('reports.product-movement.load-more');
        Route::get('reports/product-movement/excel', [ReportController::class, 'productMovementExcel'])->name('reports.product-movement.excel');
        Route::get('reports/product-movement/pdf', [ReportController::class, 'productMovementPdf'])->name('reports.product-movement.pdf');
        Route::get('reports/stock-status', [ReportController::class, 'stockStatus'])->name('reports.stock-status');
        Route::get('reports/stock-status/excel', [ReportController::class, 'stockStatusExcel'])->name('reports.stock-status.excel');
        Route::get('reports/stock-status/pdf', [ReportController::class, 'stockStatusPdf'])->name('reports.stock-status.pdf');
        
        Route::get('reports/profit-analysis', [ReportController::class, 'profitAnalysisSummary'])->name('reports.profit-analysis');
        Route::get('reports/profit-analysis/excel', [ReportController::class, 'profitAnalysisExcel'])->name('reports.profit-analysis.excel');
        Route::get('reports/profit-analysis/pdf', [ReportController::class, 'profitAnalysisPdf'])->name('reports.profit-analysis.pdf');

        Route::get('reports/inventory-count', [ReportController::class, 'inventoryCount'])->name('reports.inventory-count');
        Route::get('reports/inventory-count/excel', [ReportController::class, 'inventoryCountExcel'])->name('reports.inventory-count.excel');
        Route::get('reports/inventory-count/pdf', [ReportController::class, 'inventoryCountPdf'])->name('reports.inventory-count.pdf');
        Route::post('reports/inventory-count/apply', [ReportController::class, 'applyInventoryCount'])->name('reports.inventory-count.apply');

        Route::get('consumption-logs', [\App\Http\Controllers\ConsumptionLogController::class, 'index'])->name('consumption-logs.index');
        Route::get('consumption-logs/create', [\App\Http\Controllers\ConsumptionLogController::class, 'create'])->name('consumption-logs.create');
        Route::post('consumption-logs', [\App\Http\Controllers\ConsumptionLogController::class, 'store'])->name('consumption-logs.store');
        Route::get('consumption-logs/{id}', [\App\Http\Controllers\ConsumptionLogController::class, 'show'])->whereNumber('id')->name('consumption-logs.show');
        Route::delete('consumption-logs/{id}', [\App\Http\Controllers\ConsumptionLogController::class, 'destroy'])->whereNumber('id')->name('consumption-logs.destroy');
        
        Route::get('inventory-logs', [\App\Http\Controllers\InventoryLogController::class, 'index'])->name('inventory-logs.index');
        Route::get('inventory-logs/{id}', [\App\Http\Controllers\InventoryLogController::class, 'show'])->name('inventory-logs.show');
        Route::get('inventory-logs/{id}/pdf', [\App\Http\Controllers\InventoryLogController::class, 'pdf'])->name('inventory-logs.pdf');
        Route::delete('inventory-logs/{id}', [\App\Http\Controllers\InventoryLogController::class, 'destroy'])->name('inventory-logs.destroy');

        Route::get('reports/customer-aging', [ReportController::class, 'customerAging'])->name('reports.customer-aging');
        Route::get('reports/customer-aging/load-more', [ReportController::class, 'customerAgingLoadMore'])->name('reports.customer-aging.load-more');
        Route::get('reports/customer-aging/excel', [ReportController::class, 'customerAgingExcel'])->name('reports.customer-aging.excel');
        Route::get('reports/customer-aging/pdf', [ReportController::class, 'customerAgingPdf'])->name('reports.customer-aging.pdf');
        Route::get('reports/supplier-aging', [ReportController::class, 'supplierAging'])->name('reports.supplier-aging');
        Route::get('reports/supplier-aging/load-more', [ReportController::class, 'supplierAgingLoadMore'])->name('reports.supplier-aging.load-more');
        Route::get('reports/supplier-aging/excel', [ReportController::class, 'supplierAgingExcel'])->name('reports.supplier-aging.excel');
        Route::get('reports/supplier-aging/pdf', [ReportController::class, 'supplierAgingPdf'])->name('reports.supplier-aging.pdf');
        Route::get('reports/sales', [ReportController::class, 'sales'])->name('reports.sales');
        Route::get('reports/sales/excel', [ReportController::class, 'salesExcel'])->name('reports.sales.excel');
        Route::get('reports/sales/pdf', [ReportController::class, 'salesPdf'])->name('reports.sales.pdf');
        Route::get('reports/sales/customer-invoices', [ReportController::class, 'salesCustomerInvoices'])->name('reports.sales.customer-invoices');
        Route::get('reports/sales/customer-invoices/load-more', [ReportController::class, 'salesCustomerInvoicesLoadMore'])->name('reports.sales.customer-invoices.load-more');
        Route::get('reports/sales/customer-invoices/excel', [ReportController::class, 'salesCustomerInvoicesExcel'])->name('reports.sales.customer-invoices.excel');
        Route::get('reports/sales/customer-invoices/pdf', [ReportController::class, 'salesCustomerInvoicesPdf'])->name('reports.sales.customer-invoices.pdf');
        Route::get('reports/purchases', [ReportController::class, 'purchases'])->name('reports.purchases');
        Route::get('reports/purchases/excel', [ReportController::class, 'purchasesExcel'])->name('reports.purchases.excel');
        Route::get('reports/purchases/pdf', [ReportController::class, 'purchasesPdf'])->name('reports.purchases.pdf');
        Route::get('reports/purchases/supplier-invoices', [ReportController::class, 'purchasesSupplierInvoices'])->name('reports.purchases.supplier-invoices');
        Route::get('reports/purchases/supplier-invoices/load-more', [ReportController::class, 'purchasesSupplierInvoicesLoadMore'])->name('reports.purchases.supplier-invoices.load-more');
        Route::get('reports/purchases/supplier-invoices/excel', [ReportController::class, 'purchasesSupplierInvoicesExcel'])->name('reports.purchases.supplier-invoices.excel');
        Route::get('reports/purchases/supplier-invoices/pdf', [ReportController::class, 'purchasesSupplierInvoicesPdf'])->name('reports.purchases.supplier-invoices.pdf');
        Route::get('reports/returns', [ReportController::class, 'returns'])->name('reports.returns');
        Route::get('reports/returns/excel', [ReportController::class, 'returnsExcel'])->name('reports.returns.excel');
        Route::get('reports/returns/pdf', [ReportController::class, 'returnsPdf'])->name('reports.returns.pdf');
        Route::get('reports/returns/details', [ReportController::class, 'returnsDetails'])->name('reports.returns.details');
        Route::get('reports/returns/details/excel', [ReportController::class, 'returnsDetailsExcel'])->name('reports.returns.details.excel');
        Route::get('reports/returns/details/pdf', [ReportController::class, 'returnsDetailsPdf'])->name('reports.returns.details.pdf');
    });

    // ── العمليات اليومية — super-admin + admin + saler ───────────────────────────
    Route::middleware('role:super-admin|admin|saler')->group(function () {

        // Customers & Suppliers
        Route::resource('customers', CustomerController::class)->except(['create', 'edit', 'show', 'destroy'])->whereNumber('customer');
        Route::patch('customers/{customer}/toggle', [CustomerController::class, 'toggle'])->whereNumber('customer')->name('customers.toggle');
        Route::resource('suppliers', SupplierController::class)->except(['create', 'edit', 'show', 'destroy'])->whereNumber('supplier');
        Route::patch('suppliers/{supplier}/toggle', [SupplierController::class, 'toggle'])->whereNumber('supplier')->name('suppliers.toggle');

        // Purchases
        Route::resource('purchases', PurchaseController::class)->except(['edit'])->whereNumber('purchase');
        Route::get('purchases/{purchase}/edit', [PurchaseController::class, 'edit'])->whereNumber('purchase')->name('purchases.edit');
        Route::post('purchases/{id}/restore', [PurchaseController::class, 'restore'])->whereNumber('id')->name('purchases.restore');

        // Supplier Payments
        Route::get('supplier-payments', [SupplierPaymentController::class, 'index'])->name('supplier-payments.index');
        Route::get('supplier-payments/{id}', [SupplierPaymentController::class, 'show'])->whereNumber('id')->name('supplier-payments.show');
        Route::post('supplier-payments', [SupplierPaymentController::class, 'store'])->name('supplier-payments.store');
        Route::delete('supplier-payments/{id}', [SupplierPaymentController::class, 'destroy'])->whereNumber('id')->name('supplier-payments.destroy');
        Route::post('supplier-payments/{id}/restore', [SupplierPaymentController::class, 'restore'])->whereNumber('id')->name('supplier-payments.restore');

        // Supplier Settlements
        Route::get('supplier-settlements', [SupplierSettlementController::class, 'index'])->name('supplier-settlements.index');
        Route::get('supplier-settlements/{id}', [SupplierSettlementController::class, 'show'])->whereNumber('id')->name('supplier-settlements.show');
        Route::post('supplier-settlements', [SupplierSettlementController::class, 'store'])->name('supplier-settlements.store');
        Route::delete('supplier-settlements/{id}', [SupplierSettlementController::class, 'destroy'])->whereNumber('id')->name('supplier-settlements.destroy');
        Route::post('supplier-settlements/{id}/restore', [SupplierSettlementController::class, 'restore'])->whereNumber('id')->name('supplier-settlements.restore');

        // Purchase Returns
        Route::get('purchase-returns', [PurchaseReturnController::class, 'index'])->name('purchase-returns.index');
        Route::get('purchase-returns/create', [PurchaseReturnController::class, 'create'])->name('purchase-returns.create');
        Route::post('purchase-returns', [PurchaseReturnController::class, 'store'])->name('purchase-returns.store');
        Route::get('purchase-returns/{id}', [PurchaseReturnController::class, 'show'])->whereNumber('id')->name('purchase-returns.show');
        Route::delete('purchase-returns/{id}', [PurchaseReturnController::class, 'destroy'])->whereNumber('id')->name('purchase-returns.destroy');
        Route::post('purchase-returns/{id}/restore', [PurchaseReturnController::class, 'restore'])->whereNumber('id')->name('purchase-returns.restore');

        // Waste Logs
        Route::resource('waste-logs', WasteLogController::class)->except(['edit', 'update'])->whereNumber('waste_log');
    });

    // ── عمليات العملاء — super-admin + admin + saler + cashier ────────────────────
    Route::middleware('role:super-admin|admin|saler|cashier')->group(function () {

        // Invoices
        Route::get('/thermal-receipt/{id?}', [ThermalReceiptController::class, 'show'])->name('thermal-receipt');
        Route::post('invoices/refresh-catalog', [InvoiceController::class, 'refreshCatalog'])->name('invoices.refresh-catalog');
        Route::resource('invoices', InvoiceController::class)->except(['edit'])->whereNumber('invoice');
        Route::get('invoices/{invoice}/edit', [InvoiceController::class, 'edit'])->whereNumber('invoice')->name('invoices.edit');
        Route::post('invoices/{id}/restore', [InvoiceController::class, 'restore'])->whereNumber('id')->name('invoices.restore');

        // Payments (Customer)
        Route::get('payments', [PaymentController::class, 'index'])->name('payments.index');
        Route::get('payments/{id}', [PaymentController::class, 'show'])->whereNumber('id')->name('payments.show');
        Route::post('payments', [PaymentController::class, 'store'])->name('payments.store');
        Route::delete('payments/{id}', [PaymentController::class, 'destroy'])->whereNumber('id')->name('payments.destroy');
        Route::post('payments/{id}/restore', [PaymentController::class, 'restore'])->whereNumber('id')->name('payments.restore');

        // Settlements (Customer)
        Route::get('settlements', [SettlementController::class, 'index'])->name('settlements.index');
        Route::get('settlements/{id}', [SettlementController::class, 'show'])->whereNumber('id')->name('settlements.show');
        Route::post('settlements', [SettlementController::class, 'store'])->name('settlements.store');
        Route::delete('settlements/{id}', [SettlementController::class, 'destroy'])->whereNumber('id')->name('settlements.destroy');
        Route::post('settlements/{id}/restore', [SettlementController::class, 'restore'])->whereNumber('id')->name('settlements.restore');

        // Invoice Returns
        Route::get('invoice-returns', [InvoiceReturnController::class, 'index'])->name('invoice-returns.index');
        Route::get('invoice-returns/create', [InvoiceReturnController::class, 'create'])->name('invoice-returns.create');
        Route::post('invoice-returns', [InvoiceReturnController::class, 'store'])->name('invoice-returns.store');
        Route::get('invoice-returns/{id}', [InvoiceReturnController::class, 'show'])->whereNumber('id')->name('invoice-returns.show');
        Route::delete('invoice-returns/{id}', [InvoiceReturnController::class, 'destroy'])->whereNumber('id')->name('invoice-returns.destroy');
        Route::post('invoice-returns/{id}/restore', [InvoiceReturnController::class, 'restore'])->whereNumber('id')->name('invoice-returns.restore');
    });
});
