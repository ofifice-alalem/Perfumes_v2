<?php

namespace App\Repositories;

use App\Models\Category;
use App\Models\OriginalPerfumeDetail;
use App\Models\Product;
use App\Models\ProductPrice;
use App\Repositories\Contracts\ProductRepositoryInterface;
use Illuminate\Support\Facades\DB;
use Prettus\Repository\Eloquent\Repository;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\IOFactory;

class ProductRepository extends Repository implements ProductRepositoryInterface
{
    public function model(): string
    {
        return Product::class;
    }

    /**
     * تطبيع وتوحيد النصوص العربية للبحث (الهمزات أ/إ/آ إلى ا، ة إلى ه، ى إلى ي)
     */
    private function normalizeArabicText(string $text): string
    {
        $patterns = [
            '/[أإآٱ]/u' => 'ا',
            '/ة/u'      => 'ه',
            '/[ىي]/u'   => 'ي',
            '/ؤ/u'      => 'و',
            '/ئ/u'      => 'ي',
        ];
        return preg_replace(array_keys($patterns), array_values($patterns), trim($text));
    }

    /**
     * تعبير SQL الموحد لتطبيع عمود الاسم في MySQL لمطابقة الأخطاء الإملائية
     */
    private function getNormalizedNameSql(): string
    {
        return "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(name, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ئ', 'ي')";
    }

    public function paginated(int $perPage = 20)
    {
        $normNameSql = $this->getNormalizedNameSql();

        return QueryBuilder::for($this->model->with(['category', 'priceTier', 'productPrice', 'originalPerfumeDetail']))
            ->allowedFilters(
                AllowedFilter::exact('category_id'),
                AllowedFilter::exact('selling_type'),
                AllowedFilter::exact('price_tier_id'),
                AllowedFilter::callback('low_stock', fn($q, $val) => $val ? $q->whereColumn('stock', '<=', 'min_stock')->where('min_stock', '>', 0) : $q),
                AllowedFilter::callback('search', function ($query, $value) use ($normNameSql) {
                    if (empty($value)) return;
                    $terms = is_array($value) ? $value : explode(',', (string)$value);
                    $query->where(function ($q) use ($terms, $normNameSql) {
                        foreach ($terms as $term) {
                            $term = trim($term);
                            if (empty($term)) continue;
                            if (is_numeric($term)) {
                                $q->orWhere('id', (int)$term)
                                  ->orWhere('qrcode', 'like', "%{$term}%");
                            } else {
                                $normTerm = $this->normalizeArabicText($term);
                                $q->orWhere('name', 'like', "%{$term}%")
                                  ->orWhereRaw("{$normNameSql} LIKE ?", ["%{$normTerm}%"])
                                  ->orWhere('qrcode', 'like', "%{$term}%");
                            }
                        }
                    });
                }),
                AllowedFilter::partial('name'),
                AllowedFilter::exact('qrcode'),
            )
            ->allowedSorts('name', 'stock', 'created_at')
            ->defaultSort('name')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function getFilteredProductsForPrint()
    {
        $normNameSql = $this->getNormalizedNameSql();

        return QueryBuilder::for($this->model->with([
            'category:id,name,unit,is_operational',
            'productPrice:id,product_id,price_per_unit_regular,full_bottle_regular',
            'priceTier:id,name',
        ]))
            ->allowedFilters(
                AllowedFilter::exact('category_id'),
                AllowedFilter::exact('selling_type'),
                AllowedFilter::exact('price_tier_id'),
                AllowedFilter::callback('low_stock', fn($q, $val) => $val ? $q->whereColumn('stock', '<=', 'min_stock')->where('min_stock', '>', 0) : $q),
                AllowedFilter::callback('search', function ($query, $value) use ($normNameSql) {
                    if (empty($value)) return;
                    $terms = is_array($value) ? $value : explode(',', (string)$value);
                    $query->where(function ($q) use ($terms, $normNameSql) {
                        foreach ($terms as $term) {
                            $term = trim($term);
                            if (empty($term)) continue;
                            if (is_numeric($term)) {
                                $q->orWhere('id', (int)$term)
                                  ->orWhere('qrcode', 'like', "%{$term}%");
                            } else {
                                $normTerm = $this->normalizeArabicText($term);
                                $q->orWhere('name', 'like', "%{$term}%")
                                  ->orWhereRaw("{$normNameSql} LIKE ?", ["%{$normTerm}%"])
                                  ->orWhere('qrcode', 'like', "%{$term}%");
                            }
                        }
                    });
                }),
                AllowedFilter::partial('name'),
                AllowedFilter::exact('qrcode'),
            )
            ->allowedSorts('name', 'stock', 'created_at')
            ->defaultSort('name')
            ->get(['id', 'name', 'qrcode', 'category_id', 'price_tier_id', 'selling_type', 'stock', 'min_stock']);
    }

    public function getMissingQrcodesCount(): int
    {
        return $this->model->whereNull('qrcode')->orWhere('qrcode', '')->count();
    }

    public function getCatalogNamesOnly()
    {
        return $this->model
            ->select(['id', 'name', 'qrcode', 'category_id'])
            ->with('category:id,name')
            ->orderBy('name')
            ->get();
    }

    public function searchSuggestions(string $query, int $limit = 12)
    {
        $term = trim($query);
        if ($term === '') {
            return collect();
        }

        return $this->model
            ->select(['id', 'name', 'qrcode', 'category_id'])
            ->with('category:id,name')
            ->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                  ->orWhere('qrcode', 'like', "%{$term}%");
                if (is_numeric($term)) {
                    $q->orWhere('id', (int)$term);
                }
            })
            ->orderBy('name')
            ->limit($limit)
            ->get();
    }

    public function allWithRelations(array $filters = [])
    {
        return QueryBuilder::for($this->model->with(['category', 'priceTier', 'productPrice', 'originalPerfumeDetail']))
            ->allowedFilters(
                AllowedFilter::exact('category_id'),
                AllowedFilter::exact('selling_type'),
                AllowedFilter::exact('price_tier_id'),
                AllowedFilter::callback('low_stock', fn($q) => $q->whereColumn('stock', '<=', 'min_stock')),
                AllowedFilter::partial('name'),
            )
            ->allowedSorts('name', 'stock', 'created_at')
            ->defaultSort('name')
            ->get();
    }

    public function findWithRelations(int $id)
    {
        return $this->model
            ->with(['category', 'priceTier', 'productPrice', 'originalPerfumeDetail'])
            ->findOrFail($id);
    }

    public function createWithRelations(array $data)
    {
        return DB::transaction(function () use ($data) {
            $product = $this->create([
                'name'          => $data['name'],
                'qrcode'        => $data['qrcode'] ?? null,
                'category_id'   => $data['category_id'],
                'price_tier_id' => $data['price_tier_id'] ?? null,
                'selling_type'  => $data['selling_type'],
                'min_stock'     => $data['min_stock'] ?? 0,
            ]);

            if ($data['selling_type'] === 'unit_priced') {
                $category = Category::findOrFail($data['category_id']);

                if (!$category->is_operational) {
                    ProductPrice::create([
                        'product_id'             => $product->id,
                        'price_per_unit_regular' => $data['price_per_unit_regular'] ?? 0,
                        'price_per_unit_vip'     => $data['price_per_unit_vip'] ?? 0,
                        'full_bottle_regular'    => $data['full_bottle_regular'] ?? null,
                        'full_bottle_vip'        => $data['full_bottle_vip'] ?? null,
                    ]);

                    if (!empty($data['bottle_volume'])) {
                        OriginalPerfumeDetail::create([
                            'product_id'    => $product->id,
                            'bottle_volume' => $data['bottle_volume'],
                        ]);
                    }
                }
            }

            return $product->load(['category', 'priceTier', 'productPrice', 'originalPerfumeDetail']);
        });
    }

    public function updateWithRelations(int $id, array $data)
    {
        return DB::transaction(function () use ($id, $data) {
            $product = $this->model->findOrFail($id);

            $product->update([
                'name'          => $data['name'],
                'qrcode'        => $data['qrcode'] ?? null,
                'category_id'   => $data['category_id'],
                'price_tier_id' => $data['price_tier_id'] ?? null,
                'selling_type'  => $data['selling_type'],
                'min_stock'     => $data['min_stock'] ?? 0,
            ]);

            if ($data['selling_type'] === 'unit_priced') {
                $category = Category::findOrFail($data['category_id']);

                if (!$category->is_operational) {
                    ProductPrice::updateOrCreate(
                        ['product_id' => $product->id],
                        [
                            'price_per_unit_regular' => $data['price_per_unit_regular'] ?? 0,
                            'price_per_unit_vip'     => $data['price_per_unit_vip'] ?? 0,
                            'full_bottle_regular'    => $data['full_bottle_regular'] ?? null,
                            'full_bottle_vip'        => $data['full_bottle_vip'] ?? null,
                        ]
                    );

                    if (!empty($data['bottle_volume'])) {
                        OriginalPerfumeDetail::updateOrCreate(
                            ['product_id' => $product->id],
                            ['bottle_volume' => $data['bottle_volume']]
                        );
                    } else {
                        OriginalPerfumeDetail::where('product_id', $product->id)->delete();
                    }
                } else {
                    ProductPrice::where('product_id', $product->id)->delete();
                    OriginalPerfumeDetail::where('product_id', $product->id)->delete();
                }
            } else {
                ProductPrice::where('product_id', $product->id)->delete();
                OriginalPerfumeDetail::where('product_id', $product->id)->delete();
            }

            return $product->fresh(['category', 'priceTier', 'productPrice', 'originalPerfumeDetail']);
        });
    }

    public function isUsed(int $id): bool
    {
        $product = $this->model->findOrFail($id);
        return $product->invoiceItems()->exists()
            || $product->purchaseItems()->exists()
            || $product->wasteItems()->exists()
            || $product->invoiceReturnItems()->exists()
            || $product->purchaseReturnItems()->exists()
            || $product->inventoryLogItems()->exists();
    }

    public function exportCatalogExcel(?array $productIds = null): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        @ini_set('memory_limit', '512M');
        @set_time_limit(180);

        $spreadsheet = new Spreadsheet();
        $spreadsheet->getDefaultStyle()->getFont()->setName('Tajawal')->setSize(12);

        $headerStyle = [
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => '1E3A5F'],
            ],
            'font' => [
                'bold' => true,
                'color' => ['rgb' => 'FFFFFF'],
                'size' => 13,
            ],
            'borders' => [
                'allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'CBD5E1']],
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
            ],
        ];

        $dataRowStyle = fn($bg) => [
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => $bg],
            ],
            'borders' => [
                'allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'E2E8F0']],
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
            ],
        ];

        // ═════════════════════════════════════════════════════════════════
        // الورقة 1: المنتجات
        // ═════════════════════════════════════════════════════════════════
        $sheetProducts = $spreadsheet->getActiveSheet();
        $sheetProducts->setTitle('المنتجات');
        $sheetProducts->setRightToLeft(true);

        $prodHeaders = [
            '#',
            'اسم المنتج',
            'التصنيف',
            'نوع البيع',
            'التير (لحساب الحجم)',
            'الباركود / QR',
            'المخزون الحالي',
            'حد التنبيه (الأدنى)',
            'سعر الوحدة عادي',
            'سعر الوحدة VIP',
            'سعر العبوة كاملة عادي',
            'سعر العبوة كاملة VIP',
            'حجم القنينة (مل)',
        ];

        $sheetProducts->fromArray($prodHeaders, null, 'A1');
        $lastColProd = chr(ord('A') + count($prodHeaders) - 1);
        $sheetProducts->getStyle('A1:' . $lastColProd . '1')->applyFromArray($headerStyle);
        $sheetProducts->getRowDimension(1)->setRowHeight(28);

        $query = $this->model->with(['category', 'priceTier', 'productPrice', 'originalPerfumeDetail'])->orderBy('name');
        if ($productIds !== null) {
            $query->whereIn('id', $productIds);
        }
        $products = $query->get();

        $rowIdx = 2;
        foreach ($products as $i => $p) {
            $bg = $i % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
            $sellingTypeLabel = $p->selling_type === 'unit_priced' ? 'سعر الوحدة' : 'حسب الحجم والتير';
            
            $rowData = [
                $i + 1,
                $p->name,
                $p->category?->name ?? '',
                $sellingTypeLabel,
                $p->priceTier?->name ?? '',
                $p->qrcode ?? '',
                (float)$p->stock,
                (float)$p->min_stock,
                $p->productPrice ? (float)$p->productPrice->price_per_unit_regular : '',
                $p->productPrice ? (float)$p->productPrice->price_per_unit_vip : '',
                $p->productPrice && $p->productPrice->full_bottle_regular !== null ? (float)$p->productPrice->full_bottle_regular : '',
                $p->productPrice && $p->productPrice->full_bottle_vip !== null ? (float)$p->productPrice->full_bottle_vip : '',
                $p->originalPerfumeDetail ? (float)$p->originalPerfumeDetail->bottle_volume : '',
            ];

            $sheetProducts->fromArray($rowData, null, 'A' . $rowIdx);
            $sheetProducts->getStyle('A' . $rowIdx . ':' . $lastColProd . $rowIdx)->applyFromArray($dataRowStyle($bg));
            
            // محاذاة حقل المعرف (#) واسم المنتج ليبدأا من البداية (Start / Right في RTL)
            $sheetProducts->getStyle('A' . $rowIdx . ':B' . $rowIdx)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
            
            $sheetProducts->getRowDimension($rowIdx)->setRowHeight(22);
            $rowIdx++;
        }

        foreach (range('A', $lastColProd) as $c) {
            $sheetProducts->getColumnDimension($c)->setAutoSize(true);
        }

        // ═════════════════════════════════════════════════════════════════
        // الورقة 2: التصنيفات
        // ═════════════════════════════════════════════════════════════════
        $sheetCats = $spreadsheet->createSheet();
        $sheetCats->setTitle('التصنيفات');
        $sheetCats->setRightToLeft(true);

        $catHeaders = ['#', 'اسم التصنيف', 'وحدة القياس', 'منتج تشغيلي؟'];
        $lastColCat = chr(ord('A') + count($catHeaders) - 1);
        $sheetCats->fromArray($catHeaders, null, 'A1');
        $sheetCats->getStyle('A1:' . $lastColCat . '1')->applyFromArray($headerStyle);
        $sheetCats->getRowDimension(1)->setRowHeight(28);

        $categories = \App\Models\Category::orderBy('id')->get();
        $rowIdx = 2;
        foreach ($categories as $i => $cat) {
            $bg = $i % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
            $rowData = [
                $i + 1,
                $cat->name,
                $cat->unit,
                $cat->is_operational ? 'نعم' : 'لا',
            ];
            $sheetCats->fromArray($rowData, null, 'A' . $rowIdx);
            $sheetCats->getStyle('A' . $rowIdx . ':' . $lastColCat . $rowIdx)->applyFromArray($dataRowStyle($bg));
            $sheetCats->getRowDimension($rowIdx)->setRowHeight(22);
            $rowIdx++;
        }
        foreach (range('A', $lastColCat) as $c) {
            $sheetCats->getColumnDimension($c)->setAutoSize(true);
        }

        // ═════════════════════════════════════════════════════════════════
        // الورقة 3: الأحجام
        // ═════════════════════════════════════════════════════════════════
        $sheetSizes = $spreadsheet->createSheet();
        $sheetSizes->setTitle('الأحجام');
        $sheetSizes->setRightToLeft(true);

        $sizeHeaders = ['#', 'اسم الحجم', 'القيمة الرقمية', 'الوحدة'];
        $lastColSize = chr(ord('A') + count($sizeHeaders) - 1);
        $sheetSizes->fromArray($sizeHeaders, null, 'A1');
        $sheetSizes->getStyle('A1:' . $lastColSize . '1')->applyFromArray($headerStyle);
        $sheetSizes->getRowDimension(1)->setRowHeight(28);

        $sizes = \App\Models\Size::orderBy('value')->get();
        $rowIdx = 2;
        foreach ($sizes as $i => $size) {
            $bg = $i % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
            $rowData = [
                $i + 1,
                $size->label,
                (float)$size->value,
                $size->unit,
            ];
            $sheetSizes->fromArray($rowData, null, 'A' . $rowIdx);
            $sheetSizes->getStyle('A' . $rowIdx . ':' . $lastColSize . $rowIdx)->applyFromArray($dataRowStyle($bg));
            $sheetSizes->getRowDimension($rowIdx)->setRowHeight(22);
            $rowIdx++;
        }
        foreach (range('A', $lastColSize) as $c) {
            $sheetSizes->getColumnDimension($c)->setAutoSize(true);
        }

        // ═════════════════════════════════════════════════════════════════
        // الورقة 4: التيرات والأسعار (جداول منفصلة لكل تير تشمل جميع الأحجام)
        // ═════════════════════════════════════════════════════════════════
        $sheetTiers = $spreadsheet->createSheet();
        $sheetTiers->setTitle('التيرات والأسعار');
        $sheetTiers->setRightToLeft(true);

        $tierBannerStyle = [
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => '0F172A'], // كحلي داكن فاخر
            ],
            'font' => [
                'bold' => true,
                'color' => ['rgb' => 'F8FAFC'],
                'size' => 13,
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
            ],
            'borders' => [
                'allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => '334155']],
            ],
        ];

        $subHeaderStyle = [
            'fill' => [
                'fillType' => Fill::FILL_SOLID,
                'startColor' => ['rgb' => '1E3A5F'],
            ],
            'font' => [
                'bold' => true,
                'color' => ['rgb' => 'FFFFFF'],
                'size' => 12,
            ],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical' => Alignment::VERTICAL_CENTER,
            ],
            'borders' => [
                'allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => '94A3B8']],
            ],
        ];

        $tiers = \App\Models\PriceTier::with('tierPrices.size')->orderBy('name')->get();
        $allSizes = \App\Models\Size::orderBy('value')->get();

        $tierCols = ['#', 'اسم التير', 'الوصف', 'اسم الحجم', 'السعر العادي', 'سعر VIP'];
        $lastColTier = chr(ord('A') + count($tierCols) - 1); // F

        $rowIdx = 1;

        foreach ($tiers as $tier) {
            // خريطة أسعار التير الحالية حسب size_id
            $priceMap = [];
            foreach ($tier->tierPrices as $tp) {
                $priceMap[$tp->size_id] = $tp;
            }

            // 1. عنوان / بانر التير المدمج
            $sheetTiers->mergeCells("A{$rowIdx}:{$lastColTier}{$rowIdx}");
            $sheetTiers->setCellValue("A{$rowIdx}", "جدول أسعار تير: " . $tier->name . ($tier->description ? " (" . $tier->description . ")" : ''));
            $sheetTiers->getStyle("A{$rowIdx}:{$lastColTier}{$rowIdx}")->applyFromArray($tierBannerStyle);
            $sheetTiers->getRowDimension($rowIdx)->setRowHeight(30);
            $rowIdx++;

            // 2. رؤوس أعمدة جدول هذا التير
            $sheetTiers->fromArray($tierCols, null, "A{$rowIdx}");
            $sheetTiers->getStyle("A{$rowIdx}:{$lastColTier}{$rowIdx}")->applyFromArray($subHeaderStyle);
            $sheetTiers->getRowDimension($rowIdx)->setRowHeight(26);
            $rowIdx++;

            // 3. صفوف كل الأحجام المسجلة في المنظومة
            foreach ($allSizes as $sIdx => $size) {
                $bg = $sIdx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
                $existingPrice = $priceMap[$size->id] ?? null;

                $regVal = ($existingPrice && $existingPrice->price_regular !== null) ? (float)$existingPrice->price_regular : '';
                $vipVal = ($existingPrice && $existingPrice->price_vip !== null) ? (float)$existingPrice->price_vip : '';

                $rowData = [
                    $sIdx + 1,
                    $tier->name,
                    $tier->description ?? '',
                    $size->label,
                    $regVal,
                    $vipVal,
                ];

                $sheetTiers->fromArray($rowData, null, "A{$rowIdx}");
                $sheetTiers->getStyle("A{$rowIdx}:{$lastColTier}{$rowIdx}")->applyFromArray($dataRowStyle($bg));
                $sheetTiers->getRowDimension($rowIdx)->setRowHeight(22);
                $rowIdx++;
            }

            // سطر فارغ فاصل بين جداول التيرات لتسهيل القراءة والتنظيم
            $rowIdx++;
        }

        foreach (range('A', $lastColTier) as $c) {
            $sheetTiers->getColumnDimension($c)->setAutoSize(true);
        }

        // Set active sheet to Products
        $spreadsheet->setActiveSheetIndex(0);

        $filename = ($productIds !== null && count($productIds) < $this->model->count())
            ? 'perfumes-filtered-' . count($productIds) . '-' . now()->format('Y-m-d') . '.xlsx'
            : 'perfumes-catalog-' . now()->format('Y-m-d') . '.xlsx';

        return response()->streamDownload(function () use ($spreadsheet) {
            (new Xlsx($spreadsheet))->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Cache-Control' => 'max-age=0',
        ]);
    }

    public function importCatalogExcel(\Illuminate\Http\UploadedFile $file, string $mode = 'add_only'): array
    {
        @ini_set('memory_limit', '512M');
        @set_time_limit(300);

        $spreadsheet = IOFactory::load($file->getRealPath());

        return DB::transaction(function () use ($spreadsheet, $mode) {
            $stats = [
                'categories' => 0,
                'sizes'      => 0,
                'tiers'      => 0,
                'tier_prices'=> 0,
                'products'   => 0,
                'skipped'    => 0,
            ];

            // في وضع مسح البيانات السابقة واستبدالها: مسح كافة الجداول الحالية بالكامل (المنتجات، التيرات، الأسعار، الأحجام، التصنيفات)
            if ($mode === 'wipe_and_replace') {
                $hasTransactions = \App\Models\InvoiceItem::exists() || \App\Models\PurchaseItem::exists();
                if ($hasTransactions) {
                    throw new \Exception('لا يمكن مسح البيانات السابقة لوجود فواتير مبيعات أو مشتريات مسجلة مرتبطة بها. يمكنك استخدام خيار "إضافة الجديد فقط".');
                }

                // 1. مسح المنتجات وتفاصيلها وأسعارها
                \App\Models\OriginalPerfumeDetail::query()->delete();
                \App\Models\ProductPrice::query()->delete();
                \App\Models\Product::query()->delete();

                // 2. مسح أسعار التيرات والتيرات
                \App\Models\TierPrice::query()->delete();
                \App\Models\PriceTier::query()->delete();

                // 3. مسح الأحجام
                \App\Models\Size::query()->delete();

                // 4. مسح التصنيفات
                \App\Models\Category::query()->delete();
            }

            // 1. استيراد التصنيفات إذا كانت الورقة موجودة
            $catSheet = $spreadsheet->getSheetByName('التصنيفات');
            if ($catSheet) {
                $rows = $catSheet->toArray();
                for ($i = 1; $i < count($rows); $i++) {
                    $row = $rows[$i];
                    $name = trim($row[1] ?? '');
                    if (empty($name)) continue;

                    $rawUnit = strtolower(trim($row[2] ?? 'ml'));
                    $unit = in_array($rawUnit, ['ml', 'pcs', 'g']) ? $rawUnit : (str_contains($rawUnit, 'قطعة') ? 'pcs' : (str_contains($rawUnit, 'غرام') ? 'g' : 'ml'));
                    $rawOp = trim($row[3] ?? 'لا');
                    $isOp = in_array($rawOp, ['نعم', 'true', '1', 'yes']);

                    if ($mode === 'add_only') {
                        $cat = \App\Models\Category::where('name', $name)->first();
                        if (!$cat) {
                            \App\Models\Category::create([
                                'name' => $name,
                                'unit' => $unit,
                                'is_operational' => $isOp
                            ]);
                            $stats['categories']++;
                        }
                    } else {
                        \App\Models\Category::create([
                            'name' => $name,
                            'unit' => $unit,
                            'is_operational' => $isOp
                        ]);
                        $stats['categories']++;
                    }
                }
            }

            // 2. استيراد الأحجام إذا كانت الورقة موجودة
            $sizeSheet = $spreadsheet->getSheetByName('الأحجام');
            if ($sizeSheet) {
                $rows = $sizeSheet->toArray();
                for ($i = 1; $i < count($rows); $i++) {
                    $row = $rows[$i];
                    $label = trim($row[1] ?? '');
                    if (empty($label)) continue;

                    $val = (float)($row[2] ?? 0);
                    $rawUnit = strtolower(trim($row[3] ?? 'ml'));
                    $unit = in_array($rawUnit, ['ml', 'pcs', 'g']) ? $rawUnit : 'ml';

                    if ($mode === 'add_only') {
                        $size = \App\Models\Size::where('label', $label)->first();
                        if (!$size) {
                            \App\Models\Size::create([
                                'label' => $label,
                                'value' => $val > 0 ? $val : 1,
                                'unit'  => $unit
                            ]);
                            $stats['sizes']++;
                        }
                    } else {
                        \App\Models\Size::create([
                            'label' => $label,
                            'value' => $val > 0 ? $val : 1,
                            'unit'  => $unit
                        ]);
                        $stats['sizes']++;
                    }
                }
            }

            // 3. استيراد التيرات والأسعار إذا كانت الورقة موجودة (يدعم الجداول المنفصلة أو الجدول الموحد)
            $tierSheet = $spreadsheet->getSheetByName('التيرات والأسعار');
            if ($tierSheet) {
                $rows = $tierSheet->toArray();
                for ($i = 0; $i < count($rows); $i++) {
                    $row = $rows[$i];
                    $tierName = trim($row[1] ?? '');

                    // تجاهل الأسطر الفارغة، وأسطر العناوين الرئيسية أو عناوين الأعمدة
                    if (empty($tierName) || $tierName === 'اسم التير' || str_starts_with($tierName, 'جدول أسعار تير')) {
                        continue;
                    }

                    $desc = trim($row[2] ?? '');
                    $sizeLabel = trim($row[3] ?? '');
                    $hasReg = isset($row[4]) && trim((string)$row[4]) !== '';
                    $hasVip = isset($row[5]) && trim((string)$row[5]) !== '';
                    $regPrice = $hasReg ? (float)$row[4] : null;
                    $vipPrice = $hasVip ? (float)$row[5] : null;

                    $tier = \App\Models\PriceTier::where('name', $tierName)->first();
                    if (!$tier) {
                        $tier = \App\Models\PriceTier::create([
                            'name' => $tierName,
                            'description' => $desc ?: null
                        ]);
                        $stats['tiers']++;
                    }

                    // الحجم الذي له سعر (عادي أو VIP) يتم تسجيله، وما عدا ذلك يترك فارغاً بدون سعر
                    if (!empty($sizeLabel) && ($regPrice !== null || $vipPrice !== null)) {
                        $size = \App\Models\Size::where('label', $sizeLabel)->first();
                        if ($size) {
                            $existingPrice = \App\Models\TierPrice::where('tier_id', $tier->id)
                                ->where('size_id', $size->id)
                                ->first();

                            if ($mode === 'add_only' && $existingPrice) {
                                // تخطي السعر الموجود مسبقاً
                            } else {
                                if ($existingPrice) {
                                    $existingPrice->update([
                                        'price_regular' => $regPrice ?? 0,
                                        'price_vip'     => $vipPrice ?? 0,
                                    ]);
                                } else {
                                    \App\Models\TierPrice::create([
                                        'tier_id'       => $tier->id,
                                        'size_id'       => $size->id,
                                        'price_regular' => $regPrice ?? 0,
                                        'price_vip'     => $vipPrice ?? 0,
                                    ]);
                                    $stats['tier_prices']++;
                                }
                            }
                        }
                    }
                }
            }


            // 4. استيراد المنتجات (Sheet 'المنتجات' أو الورقة الأولى)
            $prodSheet = $spreadsheet->getSheetByName('المنتجات') ?: $spreadsheet->getSheet(0);
            if ($prodSheet) {
                $rows = $prodSheet->toArray();
                $batchQrcodes = [];

                for ($i = 1; $i < count($rows); $i++) {
                    $row = $rows[$i];
                    $name = trim(preg_replace('/\s+/u', ' ', (string)($row[1] ?? '')));
                    if (empty($name)) continue;

                    $catName = trim($row[2] ?? '');
                    $sellingTypeStr = trim($row[3] ?? '');
                    $tierName = trim($row[4] ?? '');

                    $rawQr = trim((string)($row[5] ?? ''));
                    $qrcode = (!empty($rawQr) && !in_array(strtolower($rawQr), ['null', 'none', '-', 'undefined', '0'], true)) ? $rawQr : null;

                    $stock = isset($row[6]) && $row[6] !== '' ? (float)$row[6] : 0;
                    $minStock = isset($row[7]) && $row[7] !== '' ? (float)$row[7] : 0;

                    $priceReg = isset($row[8]) && $row[8] !== '' ? (float)$row[8] : 0;
                    $priceVip = isset($row[9]) && $row[9] !== '' ? (float)$row[9] : 0;
                    $fullBottleReg = isset($row[10]) && $row[10] !== '' ? (float)$row[10] : null;
                    $fullBottleVip = isset($row[11]) && $row[11] !== '' ? (float)$row[11] : null;
                    $bottleVolume = isset($row[12]) && $row[12] !== '' ? (float)$row[12] : null;

                    // Resolve Category
                    $category = null;
                    if (!empty($catName)) {
                        $category = \App\Models\Category::where('name', $catName)->first();
                        if (!$category) {
                            $category = \App\Models\Category::create([
                                'name' => $catName,
                                'unit' => 'ml',
                                'is_operational' => false,
                            ]);
                            $stats['categories']++;
                        }
                    } else {
                        $category = \App\Models\Category::first();
                    }

                    // Resolve Selling Type (enum: tier_based, unit_priced)
                    $sellingType = 'unit_priced';
                    if (
                        str_contains($sellingTypeStr, 'حجم') ||
                        str_contains($sellingTypeStr, 'تير') ||
                        $sellingTypeStr === 'tier_based' ||
                        $sellingTypeStr === 'size_based' ||
                        (!empty($tierName) && $category && str_contains($category->name, 'زيت'))
                    ) {
                        $sellingType = 'tier_based';
                    }

                    // Resolve Price Tier
                    $tierId = null;
                    if ($sellingType === 'tier_based' && !empty($tierName)) {
                        $tier = \App\Models\PriceTier::where('name', $tierName)->first();
                        if (!$tier) {
                            $tier = \App\Models\PriceTier::create(['name' => $tierName]);
                            $stats['tiers']++;
                        }
                        $tierId = $tier->id;
                    }

                    // فحص وجود المنتج مسبقاً
                    $existingProduct = \App\Models\Product::where('name', $name)->first();
                    if ($mode === 'add_only' && $existingProduct) {
                        $stats['skipped']++;
                        if (!empty($existingProduct->qrcode)) {
                            $batchQrcodes[$existingProduct->qrcode] = $existingProduct->id;
                        }
                        continue; // تخطي المنتجات المشتركة تماماً، وإضافة المنتجات الجديدة فقط
                    }

                    $product = $existingProduct;

                    // دالة التحقق من أن كود QR مستخدم مسبقاً في قاعدة البيانات أو في نفس دفعة الاستيراد
                    $isQrTaken = function (?string $code, ?int $ignoreProductId = null) use (&$batchQrcodes): bool {
                        if (empty($code)) return false;
                        if (isset($batchQrcodes[$code]) && $batchQrcodes[$code] !== $ignoreProductId) {
                            return true;
                        }
                        return \App\Models\Product::where('qrcode', $code)
                            ->when($ignoreProductId, fn($q) => $q->where('id', '!=', $ignoreProductId))
                            ->exists();
                    };

                    // التعامل الذكي مع QR: منع التكرار وتوليد كود فريد عند وجود تضارب (SQLSTATE 1062)
                    $finalQr = $qrcode;
                    if (empty($finalQr)) {
                        if ($product && !empty($product->qrcode) && !$isQrTaken($product->qrcode, $product->id)) {
                            $finalQr = $product->qrcode;
                        } else {
                            do {
                                $finalQr = (string)random_int(1000000000, 9999999999);
                            } while ($isQrTaken($finalQr, $product?->id));
                        }
                    } else {
                        // إذا زُوّد كود QR من ملف الإكسل ولكنه متضارب مع منتج آخر مسجل أو مكرر في الشيت
                        if ($isQrTaken($finalQr, $product?->id)) {
                            do {
                                $finalQr = (string)random_int(1000000000, 9999999999);
                            } while ($isQrTaken($finalQr, $product?->id));
                        }
                    }

                    $productData = [
                        'name'          => $name,
                        'qrcode'        => $finalQr,
                        'category_id'   => $category->id,
                        'price_tier_id' => $tierId,
                        'selling_type'  => $sellingType,
                        'stock'         => $stock,
                        'min_stock'     => $minStock,
                    ];

                    if ($product) {
                        $product->update($productData);
                    } else {
                        $product = \App\Models\Product::create($productData);
                    }

                    if (!empty($finalQr)) {
                        $batchQrcodes[$finalQr] = $product->id;
                    }

                    // Handle Unit Priced Product Details
                    if ($sellingType === 'unit_priced' && !$category->is_operational) {
                        \App\Models\ProductPrice::updateOrCreate(
                            ['product_id' => $product->id],
                            [
                                'price_per_unit_regular' => $priceReg,
                                'price_per_unit_vip'     => $priceVip,
                                'full_bottle_regular'    => $fullBottleReg,
                                'full_bottle_vip'        => $fullBottleVip,
                            ]
                        );

                        if ($bottleVolume !== null && $bottleVolume > 0) {
                            \App\Models\OriginalPerfumeDetail::updateOrCreate(
                                ['product_id' => $product->id],
                                ['bottle_volume' => $bottleVolume]
                            );
                        }
                    }

                    $stats['products']++;
                }
            }

            return $stats;
        });
    }

    public function generateMissingQrcodes(): int
    {
        return DB::transaction(function () {
            $products = $this->model->where(function ($q) {
                $q->whereNull('qrcode')->orWhere('qrcode', '');
            })->lockForUpdate()->get();
            $count = 0;
            foreach ($products as $product) {
                do {
                    $barcode = (string) mt_rand(1000000000, 9999999999);
                } while ($this->model->where('qrcode', $barcode)->exists());

                $product->update(['qrcode' => $barcode]);
                $count++;
            }
            return $count;
        });
    }
}
