<?php

use App\Http\Controllers\Api\AiReportApiController;
use Illuminate\Support\Facades\Route;

Route::prefix('ai')
    ->middleware('ai.token')
    ->name('api.ai.')
    ->group(function () {
        Route::get('meta/latest-year', [AiReportApiController::class, 'latestYear'])->name('meta.latest-year');

        Route::prefix('reports')->name('reports.')->group(function () {
            Route::post('sales-summary', [AiReportApiController::class, 'salesSummary'])->name('sales-summary');
            Route::post('sales-by-payment', [AiReportApiController::class, 'salesByPayment'])->name('sales-by-payment');
            Route::post('product-sales', [AiReportApiController::class, 'productSales'])->name('product-sales');
            Route::post('sellers-payment-breakdown', [AiReportApiController::class, 'sellersPaymentBreakdown'])->name('sellers-payment-breakdown');
            Route::post('customers-sales-breakdown', [AiReportApiController::class, 'customersSalesBreakdown'])->name('customers-sales-breakdown');
            Route::post('sold-products', [AiReportApiController::class, 'soldProducts'])->name('sold-products');
            Route::post('product-stock', [AiReportApiController::class, 'productStock'])->name('product-stock');
            Route::post('low-stock', [AiReportApiController::class, 'lowStock'])->name('low-stock');
            Route::post('customer-debts', [AiReportApiController::class, 'customerDebts'])->name('customer-debts');
            Route::post('supplier-debts', [AiReportApiController::class, 'supplierDebts'])->name('supplier-debts');
            Route::post('purchases-summary', [AiReportApiController::class, 'purchasesSummary'])->name('purchases-summary');
            Route::post('suppliers-purchases-breakdown', [AiReportApiController::class, 'suppliersPurchasesBreakdown'])->name('suppliers-purchases-breakdown');
            Route::post('product-purchases', [AiReportApiController::class, 'productPurchases'])->name('product-purchases');
            Route::post('profit-summary', [AiReportApiController::class, 'profitSummary'])->name('profit-summary');
        });
    });
