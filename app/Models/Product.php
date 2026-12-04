<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Product extends Model
{
    protected $fillable = [
        'name', 'qrcode', 'category_id', 'price_tier_id',
        'selling_type', 'stock', 'min_stock',
    ];

    protected $casts = [
        'stock'     => 'decimal:2',
        'min_stock' => 'decimal:2',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function priceTier(): BelongsTo
    {
        return $this->belongsTo(PriceTier::class);
    }

    public function productPrice(): HasOne
    {
        return $this->hasOne(ProductPrice::class);
    }

    public function originalPerfumeDetail(): HasOne
    {
        return $this->hasOne(OriginalPerfumeDetail::class);
    }

    public function invoiceItems(): HasMany
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public function purchaseItems(): HasMany
    {
        return $this->hasMany(PurchaseItem::class);
    }

    public function wasteItems(): HasMany
    {
        return $this->hasMany(WasteItem::class);
    }

    public function invoiceReturnItems(): HasMany
    {
        return $this->hasMany(InvoiceReturnItem::class);
    }

    public function purchaseReturnItems(): HasMany
    {
        return $this->hasMany(PurchaseReturnItem::class);
    }

    public function inventoryLogItems(): HasMany
    {
        return $this->hasMany(InventoryLogItem::class);
    }

    public function isLowStock(): bool
    {
        return $this->stock <= $this->min_stock;
    }
}
