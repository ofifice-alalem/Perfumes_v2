import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { Head } from '@inertiajs/react';
import { Menu, Volume2, VolumeX, Trash2, Moon, Sun } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import './mirage.css';

interface ReportPayload {
  tool?: string;
  domain?: string;
  filters?: Record<string, string | null | undefined>;
  result?: any;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  data?: ReportPayload | null;
  needsConfirmation?: boolean;
  confirmationEntity?: 'supplier' | 'customer' | 'product' | 'stock' | null;
  suggestions?: Array<{ label: string; query: string }>;
  timestamp: string;
  elapsedSec?: string;
}

interface AiAccess {
  allowed: boolean;
  reason: string;
  message: string;
  expires_at?: string | null;
}

interface PageProps {
  assistantConfigured: boolean;
  aiAccess: AiAccess;
}

const ACK_CLIPS: Record<string, string> = {
  'ack_general.mp3': 'لحظة واحدة، أجلب لك البيانات.',
  'ack_seller.mp3': 'حسناً، سأقوم بجلب إجمالي المبيعات للبائع.',
  'ack_sellers.mp3': 'حسناً، سأقوم بجلب تفصيل مبيعات البائعين.',
  'ack_customer.mp3': 'حسناً، سأقوم بجلب مبيعات العميل.',
  'ack_product.mp3': 'حسناً، سأقوم بجلب مبيعات المنتج.',
  'ack_stock.mp3': 'حسناً، سأقوم بجلب حالة المخزون.',
  'ack_stock_details.mp3': 'حسناً، سأقوم بجلب التفاصيل الكاملة لمخزون المنتج.',
  'ack_debts.mp3': 'حسناً، سأقوم بجلب تفاصيل الديون والحسابات.',
  'ack_supplier.mp3': 'حسناً، سأقوم بجلب حساب المورد.',
  'ack_customer_debt.mp3': 'حسناً، سأقوم بجلب حساب العميل.',
  'ack_purchases.mp3': 'حسناً، سأقوم بجلب تقرير المشتريات.',
  'ack_profit.mp3': 'حسناً، سأقوم بحساب صافي الأرباح.',
  'ack_payment.mp3': 'حسناً، سأقوم بجلب تفصيل وسائل الدفع.',
  'ack_today.mp3': 'حسناً، سأقوم بجلب مبيعات اليوم.',
  'ack_yesterday.mp3': 'حسناً، سأقوم بجلب مبيعات أمس.',
  'ack_month.mp3': 'حسناً، سأقوم بجلب مبيعات الشهر المطلوب.',
};

const SUGGESTIONS = [
  { code: 'SALES // SUMMARY', label: 'مبيعات شهر 8', q: 'مبيعات شهر 8' },
  { code: 'SALES // PAYMENTS', label: 'تفصيل المبيعات حسب وسيلة الدفع لشهر 8', q: 'تفصيل المبيعات حسب وسيلة الدفع لشهر 8' },
  { code: 'SALES // SELLERS', label: 'تفصيل مبيعات البائعين هذا الشهر', q: 'تفصيل مبيعات البائعين هذا الشهر' },
  { code: 'SALES // TODAY', label: 'كم إجمالي المبيعات اليوم؟', q: 'كم إجمالي المبيعات اليوم؟' },
];

function getCsrfToken(): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
  return meta?.content ?? '';
}

function fmtMoney(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function fmtInt(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-US', { maximumFractionDigits: 0 });
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function pickAckClip(
  message: string,
  pendingEntity?: 'supplier' | 'customer' | 'product' | 'stock' | null
): string {
  const text = message.toLowerCase().trim();
  const isYes = ['نعم', 'اي', 'ايوة', 'ايوه', 'ايه', 'صح', 'تمام', 'موافق', 'yes', 'ok'].includes(text);
  if (isYes && pendingEntity) {
    if (pendingEntity === 'supplier') return 'ack_supplier.mp3';
    if (pendingEntity === 'customer') return 'ack_customer_debt.mp3';
    if (pendingEntity === 'stock') return 'ack_stock.mp3';
    return 'ack_product.mp3';
  }
  const isStockQuery =
    text.includes('مخزون') ||
    text.includes('رصيد') ||
    text.includes('نواقص') ||
    text.includes('ناقصة') ||
    text.includes('ناقصه') ||
    text.includes('كم باقي') ||
    text.includes('متوفر');
  const asksDetails =
    text.includes('بتفاصيل') ||
    text.includes('تفاصيل') ||
    text.includes('بالتفصيل') ||
    text.includes('تكلفة') ||
    text.includes('تكلفه') ||
    text.includes('قيمة') ||
    text.includes('قيمه') ||
    text.includes('ارباح') ||
    text.includes('أرباح');

  if (isStockQuery && asksDetails) {
    return 'ack_stock_details.mp3';
  }
  if (isStockQuery) {
    return 'ack_stock.mp3';
  }
  if (
    text.includes('ارباح') ||
    text.includes('أرباح') ||
    text.includes('صافي الربح') ||
    text.includes('الربح') ||
    text.includes('ربح')
  ) {
    return 'ack_profit.mp3';
  }
  if (
    text.includes('مشتريات') ||
    text.includes('فواتير الشراء') ||
    text.includes('اشترينا') ||
    text.includes('اشتريت') ||
    text.includes('شريت') ||
    text.includes('شرينا') ||
    text.includes('اخذت') ||
    text.includes('أخذت') ||
    text.includes('خذيت') ||
    text.includes('خذينا') ||
    text.includes('شراء')
  ) {
    return 'ack_purchases.mp3';
  }
  if (text.includes('المورد ') || text.includes('مورد ') || text.includes('للمورد ')) {
    return 'ack_supplier.mp3';
  }
  if (
    text.includes('حساب العميل') ||
    text.includes('دين العميل') ||
    text.includes('دين الزبون')
  ) {
    return 'ack_customer_debt.mp3';
  }
  if (
    text.includes('ديون العملاء') ||
    text.includes('مديونية') ||
    text.includes('مديونيه') ||
    text.includes('ديون الموردين') ||
    text.includes('مستحقات') ||
    text.includes('حساب المورد') ||
    text.includes('ذمم')
  ) {
    return 'ack_debts.mp3';
  }
  if (
    text.includes('للبائعين') ||
    text.includes('البائعين') ||
    text.includes('كل بائع') ||
    text.includes('لكل بائع') ||
    text.includes('الكاشيرات') ||
    text.includes('للكاشيرات')
  ) {
    return 'ack_sellers.mp3';
  }
  if (text.includes('اليوم') || text.includes('لليوم')) return 'ack_today.mp3';
  if (text.includes('امس') || text.includes('أمس') || text.includes('البارح')) return 'ack_yesterday.mp3';
  if (text.includes('بائع') || text.includes('كاشير')) return 'ack_seller.mp3';
  if (text.includes('عميل') || text.includes('زبون')) return 'ack_customer.mp3';
  if (text.includes('منتج') || text.includes('صنف')) return 'ack_product.mp3';
  if (text.includes('دفع') || text.includes('نقدي') || text.includes('بطاقة') || text.includes('ديون') || text.includes('آجل')) {
    return 'ack_payment.mp3';
  }
  if (text.includes('شهر')) return 'ack_month.mp3';
  return 'ack_general.mp3';
}

function getReportSubject(filters?: Record<string, string | null | undefined>): string {
  if (!filters) return 'المبيعات';
  if (filters.customer_name) return `العميل ${filters.customer_name}`;
  if (filters.salesperson_name) return `البائع ${filters.salesperson_name}`;
  if (filters.product_names) return `المنتج ${filters.product_names}`;
  if (filters.product_name) return `المنتج ${filters.product_name}`;
  if (filters.category_name) return `فئة ${filters.category_name}`;
  return 'المبيعات';
}

function getReportPeriod(filters?: Record<string, string | null | undefined>): string {
  if (filters?.date_from && filters?.date_to) {
    return `${filters.date_from} → ${filters.date_to}`;
  }
  return 'كل الفترات';
}

function formatPaymentPhrase(method?: string | null): string {
  if (!method) return '';
  const m = method.trim();
  if (m === 'نقدي') return 'للتحصيل النقدي';
  if (m === 'بطاقة') return 'للتحصيل بالبطاقة';
  if (m === 'تحويل بنكي') return 'للتحصيل بالتحويل البنكي';
  return `لوسيلة الدفع ${m}`;
}

function KpiBox({
  label,
  value,
  unit,
  sub,
  accentClass = '',
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  accentClass?: string;
}) {
  return (
    <div className={`kpi-box ${accentClass}`.trim()}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">
        <span className="kpi-num">{value}</span>
        {unit && <span className="kpi-unit">{unit}</span>}
      </span>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  );
}

function MirageReportCard({
  data,
  onQuickQuery,
}: {
  data: ReportPayload;
  onQuickQuery?: (q: string) => void;
}) {
  const { tool, filters, result } = data;
  if (!tool || !result) return null;

  const subject = getReportSubject(filters);
  const period = getReportPeriod(filters);

  if (tool === 'get_sales_report' && !Array.isArray(result)) {
    if (!result.invoices_count) return null;
    const payPhrase = formatPaymentPhrase(filters?.payment_method_name);
    const title = payPhrase ? `ملخص ${subject} ${payPhrase}` : `ملخص ${subject}`;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">{title}</span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {period}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="إجمالي المبيعات" value={fmtMoney(result.total_sales)} unit="دينار" accentClass="accent-magenta" />
          <KpiBox label="عدد الفواتير" value={fmtInt(result.invoices_count)} unit="فاتورة" />
          <KpiBox label="إجمالي المدفوع" value={fmtMoney(result.total_paid)} unit="دينار" accentClass="accent-cyan" />
          <KpiBox
            label="المتبقي الآجل"
            value={fmtMoney(result.total_due)}
            unit="دينار"
            accentClass={Number(result.total_due) > 0 ? 'accent-warning' : ''}
          />
        </div>

        <div className="report-note">
          {Number(result.total_due) > 0
            ? `متوسط الفاتورة: ${fmtMoney(result.average_invoice)} دينار · يوجد مبلغ مستحق قدره ${fmtMoney(result.total_due)} دينار.`
            : `متوسط الفاتورة: ${fmtMoney(result.average_invoice)} دينار · تم سداد كامل قيمة الفواتير.`}
        </div>
      </div>
    );
  }

  if (tool === 'get_sales_by_payment_method' && Array.isArray(result)) {
    if (result.length === 0) return null;
    const total = result.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const title =
      subject === 'المبيعات'
        ? 'تفصيل المبيعات حسب وسيلة الدفع'
        : `تفصيل مبيعات ${subject} حسب وسيلة الدفع`;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">{title}</span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {period}
          </span>
        </div>

        <div className="bar-list">
          {result.map((row: { payment_method: string; amount: number }, idx: number) => {
            const amt = Number(row.amount || 0);
            const pct = total > 0 ? (amt / total) * 100 : 0;
            const width = Math.max(pct, amt > 0 ? 2 : 0);
            return (
              <div key={idx} className="bar-row">
                <div className="bar-meta">
                  <span className="bar-name">{row.payment_method}</span>
                  <div className="bar-nums">
                    <span className="bar-amount">
                      <span className="kpi-num">{fmtMoney(amt)}</span>
                      <span className="kpi-unit">دينار</span>
                    </span>
                    <span className="bar-pct" dir="ltr">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="bar-track">
                  <div className={`bar-fill ${idx === 0 ? 'magenta' : ''}`} style={{ width: `${width.toFixed(1)}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="report-total-strip">
          <span>الإجمالي الكلي</span>
          <span className="num">
            <span className="kpi-num">{fmtMoney(total)}</span>
            <span className="kpi-unit">دينار</span>
          </span>
        </div>
      </div>
    );
  }

  if (tool === 'get_sellers_payment_breakdown' && Array.isArray(result)) {
    if (result.length === 0) return null;
    const sellers = result as Array<{
      seller: string;
      invoices_count: number;
      total: number;
      methods: Array<{ payment_method: string; amount: number }>;
    }>;

    const grandTotal = sellers.reduce((sum, s) => sum + Number(s.total || 0), 0);
    const grandInvoices = sellers.reduce((sum, s) => sum + Number(s.invoices_count || 0), 0);

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">تفصيل مبيعات البائعين حسب وسيلة الدفع</span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {period}
          </span>
        </div>

        <div className="sellers-sections">
          {sellers.map((entry, idx) => {
            const sTotal = Number(entry.total || 0);
            return (
              <div key={idx} className="seller-section">
                <div className="seller-section-head">
                  <div className="seller-section-title">
                    <span className="seller-section-name">{entry.seller}</span>
                    <span className="seller-section-count">{fmtInt(entry.invoices_count)} فاتورة</span>
                  </div>
                  <span className="seller-section-total">
                    <span className="kpi-num">{fmtMoney(sTotal)}</span>
                    <span className="kpi-unit">دينار</span>
                  </span>
                </div>

                <div className="kpi-grid">
                  {(entry.methods || []).map((m, mIdx) => {
                    const amt = Number(m.amount || 0);
                    const isDebt = m.payment_method.includes('ديون') || m.payment_method.includes('آجل');
                    const isCash = m.payment_method.includes('نقد');
                    const isCard = m.payment_method.includes('بطاق');
                    const accentClass =
                      amt === 0
                        ? 'accent-muted'
                        : isDebt
                          ? 'accent-warning'
                          : isCash
                            ? 'accent-magenta'
                            : isCard
                              ? 'accent-cyan'
                              : '';

                    return (
                      <KpiBox
                        key={mIdx}
                        label={m.payment_method}
                        value={fmtMoney(amt)}
                        unit="دينار"
                        sub={amt > 0 && sTotal > 0 ? `${((amt / sTotal) * 100).toFixed(1)}%` : undefined}
                        accentClass={accentClass}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="sellers-grand-strip">
          <span>الإجمالي الكلي لكل البائعين ({fmtInt(grandInvoices)} فاتورة)</span>
          <span className="num">
            <span className="kpi-num">{fmtMoney(grandTotal)}</span>
            <span className="kpi-unit">دينار</span>
          </span>
        </div>
      </div>
    );
  }

  if (tool === 'get_product_sales_report' && !Array.isArray(result)) {
    if (!result.invoices_count) return null;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">مبيعات {subject}</span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {period}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="إجمالي مبيعات الصنف" value={fmtMoney(result.product_total)} unit="دينار" accentClass="accent-magenta" />
          <KpiBox label="ورد في" value={fmtInt(result.invoices_count)} unit="فاتورة" accentClass="accent-cyan" />
          <KpiBox label="إجمالي هذه الفواتير" value={fmtMoney(result.total_sales)} unit="دينار" />
        </div>

        {Number(result.total_due) > 0 && (
          <div className="report-note">المتبقي الآجل على هذه الفواتير: {fmtMoney(result.total_due)} دينار</div>
        )}
      </div>
    );
  }

  if (tool === 'get_product_stock' && !Array.isArray(result)) {
    const unit = result.unit || '';
    const statusLabel =
      result.status === 'critical'
        ? 'نافد'
        : result.status === 'warning'
          ? 'منخفض'
          : 'متوفر';
    const statusAccent =
      result.status === 'critical'
        ? 'accent-magenta'
        : result.status === 'warning'
          ? 'accent-warning'
          : 'accent-cyan';

    if (!result.detailed) {
      return (
        <div className="report-card">
          <div className="report-head">
            <span className="report-title">مخزون المنتج «{result.name}»</span>
            <span className="report-period" dir="rtl">
              {result.category}
            </span>
          </div>

          <div className="kpi-grid">
            <KpiBox label="الرصيد الحالي" value={fmtMoney(result.stock)} unit={unit} accentClass={statusAccent} />
            <KpiBox label="الحد الأدنى" value={fmtMoney(result.min_stock)} unit={unit} />
            <KpiBox label="حالة المخزون" value={statusLabel} accentClass={statusAccent} />
          </div>

          {onQuickQuery && (
            <div className="stock-actions">
              <button
                type="button"
                className="outline-btn active"
                onClick={() => onQuickQuery(`ما مخزون ${result.name} بتفاصيله`)}
              >
                عرض التفاصيل الكاملة (التكلفة، القيمة، الأرباح)
              </button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">تفاصيل مخزون «{result.name}»</span>
          <span className="report-period" dir="rtl">
            {result.category} · {statusLabel}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="الرصيد الحالي" value={fmtMoney(result.stock)} unit={unit} accentClass={statusAccent} />
          <KpiBox
            label="سعر التكلفة"
            value={result.cost_price !== null && result.cost_price !== undefined ? fmtMoney(result.cost_price) : '—'}
            unit={result.cost_price !== null && result.cost_price !== undefined ? 'دينار' : undefined}
          />
          {!result.is_operational && (
            <KpiBox
              label="سعر البيع"
              value={result.sale_price !== null && result.sale_price !== undefined ? fmtMoney(result.sale_price) : '—'}
              unit={result.sale_price !== null && result.sale_price !== undefined ? 'دينار' : undefined}
              accentClass="accent-cyan"
            />
          )}
          <KpiBox
            label="قيمة الرصيد"
            value={result.stock_value !== null && result.stock_value !== undefined ? fmtMoney(result.stock_value) : '—'}
            unit={result.stock_value !== null && result.stock_value !== undefined ? 'دينار' : undefined}
            accentClass="accent-magenta"
          />
          <KpiBox
            label="صافي الأرباح"
            value={fmtMoney(result.profit)}
            unit="دينار"
            accentClass={Number(result.profit) < 0 ? 'accent-warning' : 'accent-cyan'}
          />
        </div>

        <div className="report-note">
          الحد الأدنى: {fmtMoney(result.min_stock)} {unit}
          {result.total_sold !== null && result.total_sold !== undefined ? ` · إجمالي المباع: ${fmtMoney(result.total_sold)} ${unit}` : ''}
          {result.total_wasted !== null && result.total_wasted !== undefined && Number(result.total_wasted) > 0
            ? ` · التالف: ${fmtMoney(result.total_wasted)} ${unit}`
            : ''}
        </div>
      </div>
    );
  }

  if (tool === 'get_low_stock_products' && result && Array.isArray(result.items)) {
    const items = result.items as Array<{
      id: number;
      name: string;
      category: string;
      unit: string;
      stock: number;
      min_stock: number;
      status: string;
    }>;
    if (items.length === 0) return null;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">نواقص المخزون ({fmtInt(result.total_count)} منتج)</span>
          <span className="report-period" dir="rtl">
            نافد: {fmtInt(result.out_of_stock_count)}
          </span>
        </div>

        <div className="low-stock-list">
          {items.map((item) => (
            <div key={item.id} className="low-stock-row">
              <div className="low-stock-info">
                <span className="low-stock-name">{item.name}</span>
                <span className="low-stock-cat">{item.category}</span>
              </div>
              <div className="low-stock-meta">
                <span className="low-stock-qty">
                  <span className="kpi-num">{fmtMoney(item.stock)}</span>
                  <span className="kpi-unit">{item.unit}</span>
                </span>
                <span className={`low-stock-badge ${item.status === 'critical' ? 'critical' : 'warning'}`}>
                  {item.status === 'critical' ? 'نافد' : 'منخفض'}
                </span>
                {onQuickQuery && (
                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => onQuickQuery(`ما مخزون ${item.name} بتفاصيله`)}
                  >
                    تفاصيل
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if ((tool === 'get_customer_debts' || tool === 'get_supplier_debts') && result) {
    const isSupplier = tool === 'get_supplier_debts';
    const entityLabel = isSupplier ? 'المورد' : 'العميل';

    if (result.mode === 'single') {
      const entity = isSupplier ? result.supplier : result.customer;
      if (!result.found || !entity) return null;
      const unpaidCount = isSupplier ? entity.unpaid_purchases_count : entity.unpaid_invoices_count;
      const hasDateRange = Boolean(filters?.date_from && filters?.date_to);

      return (
        <div className="report-card">
          <div className="report-head">
            <span className="report-title">
              حساب {entityLabel} «{entity.name}»
            </span>
            {hasDateRange ? (
              <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
                {period}
              </span>
            ) : entity.phone ? (
              <span className="report-period" dir="ltr">
                {entity.phone}
              </span>
            ) : null}
          </div>

          <div className="kpi-grid">
            <KpiBox
              label={isSupplier ? 'المستحقات المتبقية' : 'الدين المستحق'}
              value={fmtMoney(entity.total_debt)}
              unit="دينار"
              accentClass={Number(entity.total_debt) > 0 ? 'accent-warning' : 'accent-cyan'}
            />
            <KpiBox label="إجمالي المشتريات" value={fmtMoney(entity.total_purchases)} unit="دينار" accentClass="accent-magenta" />
            <KpiBox label="إجمالي المدفوع" value={fmtMoney(entity.total_paid)} unit="دينار" accentClass="accent-cyan" />
            <KpiBox label="فواتير غير مسددة" value={fmtInt(unpaidCount)} unit="فاتورة" />
          </div>

          {(Number(entity.total_returns) > 0 || Number(entity.total_settlements) > 0) && (
            <div className="report-note">
              {Number(entity.total_returns) > 0 ? `المرتجعات: ${fmtMoney(entity.total_returns)} دينار` : ''}
              {Number(entity.total_returns) > 0 && Number(entity.total_settlements) > 0 ? ' · ' : ''}
              {Number(entity.total_settlements) > 0 ? `التسويات: ${fmtMoney(entity.total_settlements)} دينار` : ''}
            </div>
          )}
        </div>
      );
    }

    const items = (result.items || []) as Array<{
      id: number;
      name: string;
      phone?: string | null;
      total_debt: number;
      total_purchases: number;
      total_paid: number;
    }>;
    if (items.length === 0) return null;

    const countVal = isSupplier ? result.creditors_count : result.debtors_count;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">
            {isSupplier ? `مستحقات الموردين (${fmtInt(countVal)} مورد)` : `ديون العملاء (${fmtInt(countVal)} عميل)`}
          </span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {filters?.date_from && filters?.date_to ? period : 'الرصيد الحالي'}
          </span>
        </div>

        <div className="sellers-grand-strip">
          <span>{isSupplier ? 'إجمالي مستحقات الموردين' : 'إجمالي ديون العملاء'}</span>
          <span className="num">
            <span className="kpi-num">{fmtMoney(result.total_debt)}</span>
            <span className="kpi-unit">دينار</span>
          </span>
        </div>

        <div className="low-stock-list">
          {items.map((item) => (
            <div key={item.id} className="low-stock-row">
              <div className="low-stock-info">
                <span className="low-stock-name">{item.name}</span>
                {item.phone && (
                  <span className="low-stock-cat" dir="ltr">
                    {item.phone}
                  </span>
                )}
              </div>
              <div className="low-stock-meta">
                <span className="low-stock-qty">
                  <span className="kpi-num">{fmtMoney(item.total_debt)}</span>
                  <span className="kpi-unit">دينار</span>
                </span>
                {onQuickQuery && (
                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => {
                      const dateSuffix =
                        filters?.date_from && filters?.date_to
                          ? ` من ${filters.date_from} إلى ${filters.date_to}`
                          : '';
                      onQuickQuery(
                        isSupplier
                          ? `حساب المورد ${item.name}${dateSuffix}`
                          : `حساب العميل ${item.name}${dateSuffix}`,
                      );
                    }}
                  >
                    تفاصيل
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tool === 'get_purchases_report' && !Array.isArray(result)) {
    if (!result.purchases_count) return null;
    const title = filters?.supplier_name
      ? `ملخص مشتريات المورد «${filters.supplier_name}»`
      : 'ملخص المشتريات';

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">{title}</span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {period}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="إجمالي المشتريات" value={fmtMoney(result.total_purchases)} unit="دينار" accentClass="accent-magenta" />
          <KpiBox label="فواتير الشراء" value={fmtInt(result.purchases_count)} unit="فاتورة" />
          <KpiBox label="إجمالي المدفوع" value={fmtMoney(result.total_paid)} unit="دينار" accentClass="accent-cyan" />
          <KpiBox
            label="المتبقي الآجل"
            value={fmtMoney(result.total_due)}
            unit="دينار"
            accentClass={Number(result.total_due) > 0 ? 'accent-warning' : ''}
          />
        </div>

        <div className="report-note">
          متوسط فاتورة الشراء: {fmtMoney(result.average_purchase)} دينار
        </div>
      </div>
    );
  }

  if (tool === 'get_sold_products_report' && !Array.isArray(result)) {
    const items = (result.items || []) as Array<{
      product_id: number;
      product_name: string;
      category?: string;
      unit?: string;
      total_quantity: number;
      total_sales: number;
      invoices_count: number;
      avg_unit_price: number;
    }>;
    if (items.length === 0) return null;

    const showQty = Boolean(result.include_quantities);
    const title = filters?.salesperson_name
      ? `${showQty ? 'الكميات والمنتجات المباعة' : 'المنتجات المباعة'} للبائع «${filters.salesperson_name}»`
      : showQty
        ? 'الكميات والمنتجات المباعة'
        : 'المنتجات المباعة';

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">
            {title} ({fmtInt(result.products_count)} منتج)
          </span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {filters?.date_from && filters?.date_to ? period : 'كل الفترات'}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="عدد المنتجات" value={fmtInt(result.products_count)} unit="منتج" accentClass="accent-cyan" />
          <KpiBox label="إجمالي المبيعات" value={fmtMoney(result.grand_total_sales)} unit="دينار" accentClass="accent-magenta" />
          {showQty && (
            <KpiBox label="إجمالي الكميات" value={fmtMoney(result.grand_total_quantity)} unit="وحدة" />
          )}
        </div>

        <div className="low-stock-list">
          {items.map((item) => (
            <div key={item.product_id} className="low-stock-row">
              <div className="low-stock-info">
                <span className="low-stock-name">{item.product_name}</span>
                <span
                  className="low-stock-cat"
                  style={{ color: 'var(--text-secondary)', fontWeight: 600, opacity: 1 }}
                >
                  {`عدد الفواتير: ${fmtInt(item.invoices_count)}  |  الكمية: ${fmtMoney(item.total_quantity)}${item.unit ? ` ${item.unit}` : ''}`}
                </span>
              </div>
              <div className="low-stock-meta">
                {showQty ? (
                  <>
                    <span className="low-stock-badge">
                      {fmtMoney(item.total_quantity)} {item.unit || ''}
                    </span>
                    <span className="low-stock-qty">
                      <span className="kpi-num">{fmtMoney(item.total_sales)}</span>
                      <span className="kpi-unit">دينار</span>
                    </span>
                  </>
                ) : (
                  <span className="low-stock-qty">
                    <span className="kpi-num">{fmtMoney(item.total_sales)}</span>
                    <span className="kpi-unit">دينار</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tool === 'get_customers_sales_breakdown' && !Array.isArray(result)) {
    const customers = (result.customers || []) as Array<{
      customer_id: number;
      customer_name: string;
      phone?: string | null;
      invoices_count: number;
      total_sales: number;
      total_paid: number;
      total_due: number;
    }>;
    if (customers.length === 0) return null;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">
            تفصيل مبيعات العملاء ({fmtInt(result.customers_count)} عميل)
          </span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {filters?.date_from && filters?.date_to ? period : 'كل الفترات'}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="إجمالي المبيعات" value={fmtMoney(result.grand_total)} unit="دينار" accentClass="accent-magenta" />
          <KpiBox label="عدد الفواتير" value={fmtInt(result.total_invoices)} unit="فاتورة" />
          <KpiBox label="إجمالي المدفوع" value={fmtMoney(result.grand_paid)} unit="دينار" accentClass="accent-cyan" />
          <KpiBox
            label="المتبقي الآجل"
            value={fmtMoney(result.grand_due)}
            unit="دينار"
            accentClass={Number(result.grand_due) > 0 ? 'accent-warning' : ''}
          />
        </div>

        <div className="low-stock-list">
          {customers.map((c) => (
            <div key={c.customer_id} className="low-stock-row">
              <div className="low-stock-info">
                <span className="low-stock-name">{c.customer_name}</span>
                <span className="low-stock-cat">
                  {fmtInt(c.invoices_count)} فاتورة · المدفوع: {fmtMoney(c.total_paid)} دينار
                  {Number(c.total_due) > 0 ? ` · المتبقي: ${fmtMoney(c.total_due)} دينار` : ''}
                </span>
              </div>
              <div className="low-stock-meta">
                <span className="low-stock-qty">
                  <span className="kpi-num">{fmtMoney(c.total_sales)}</span>
                  <span className="kpi-unit">دينار</span>
                </span>
                {onQuickQuery && (
                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => {
                      const dateSuffix =
                        filters?.date_from && filters?.date_to
                          ? ` من ${filters.date_from} إلى ${filters.date_to}`
                          : '';
                      onQuickQuery(`حساب العميل ${c.customer_name}${dateSuffix}`);
                    }}
                  >
                    تفاصيل
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tool === 'get_suppliers_purchases_breakdown' && !Array.isArray(result)) {
    const suppliers = (result.suppliers || []) as Array<{
      supplier_id: number;
      supplier_name: string;
      phone?: string | null;
      purchases_count: number;
      total_purchases: number;
      total_paid: number;
      total_due: number;
    }>;
    if (suppliers.length === 0) return null;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">
            تفصيل مشتريات الموردين ({fmtInt(result.suppliers_count)} مورد)
          </span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {filters?.date_from && filters?.date_to ? period : 'كل الفترات'}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="إجمالي المشتريات" value={fmtMoney(result.grand_total)} unit="دينار" accentClass="accent-magenta" />
          <KpiBox label="فواتير الشراء" value={fmtInt(result.total_invoices)} unit="فاتورة" />
          <KpiBox label="إجمالي المدفوع" value={fmtMoney(result.grand_paid)} unit="دينار" accentClass="accent-cyan" />
          <KpiBox
            label="المتبقي الآجل"
            value={fmtMoney(result.grand_due)}
            unit="دينار"
            accentClass={Number(result.grand_due) > 0 ? 'accent-warning' : ''}
          />
        </div>

        <div className="low-stock-list">
          {suppliers.map((s) => (
            <div key={s.supplier_id} className="low-stock-row">
              <div className="low-stock-info">
                <span className="low-stock-name">{s.supplier_name}</span>
                <span className="low-stock-cat">
                  {fmtInt(s.purchases_count)} فاتورة · المدفوع: {fmtMoney(s.total_paid)} دينار
                  {Number(s.total_due) > 0 ? ` · المتبقي: ${fmtMoney(s.total_due)} دينار` : ''}
                </span>
              </div>
              <div className="low-stock-meta">
                <span className="low-stock-qty">
                  <span className="kpi-num">{fmtMoney(s.total_purchases)}</span>
                  <span className="kpi-unit">دينار</span>
                </span>
                {onQuickQuery && (
                  <button
                    type="button"
                    className="outline-btn"
                    onClick={() => {
                      const dateSuffix =
                        filters?.date_from && filters?.date_to
                          ? ` من ${filters.date_from} إلى ${filters.date_to}`
                          : '';
                      onQuickQuery(`مشتريات المورد ${s.supplier_name}${dateSuffix}`);
                    }}
                  >
                    تفاصيل
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tool === 'get_product_purchases_report' && !Array.isArray(result)) {
    if (!result.purchases_count) return null;
    const unit = result.unit || '';
    const suppliers = (result.suppliers || []) as Array<{
      supplier_id: number;
      supplier_name: string;
      purchases_count: number;
      total_quantity: number;
      total_cost: number;
      avg_unit_cost: number;
    }>;

    const title = filters?.supplier_name
      ? `مشتريات المنتج «${result.product_name}» من المورد «${filters.supplier_name}»`
      : `مشتريات المنتج «${result.product_name}»`;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">{title}</span>
          <span className="report-period" dir={period.includes('→') ? 'ltr' : 'rtl'}>
            {period}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="إجمالي الكمية" value={fmtMoney(result.total_quantity)} unit={unit} accentClass="accent-cyan" />
          <KpiBox label="إجمالي التكلفة" value={fmtMoney(result.total_cost)} unit="دينار" accentClass="accent-magenta" />
          <KpiBox label="فواتير الشراء" value={fmtInt(result.purchases_count)} unit="فاتورة" />
          <KpiBox label="متوسط تكلفة الوحدة" value={fmtMoney(result.avg_unit_cost)} unit="دينار" />
        </div>

        {suppliers.length > 0 && (
          <div className="low-stock-list">
            {suppliers.map((s) => (
              <div key={s.supplier_id} className="low-stock-row">
                <div className="low-stock-info">
                  <span className="low-stock-name">{s.supplier_name}</span>
                  <span className="low-stock-cat">
                    {fmtInt(s.purchases_count)} فاتورة · متوسط الوحدة: {fmtMoney(s.avg_unit_cost)} دينار
                  </span>
                </div>
                <div className="low-stock-meta">
                  <span className="low-stock-badge">
                    {fmtMoney(s.total_quantity)} {unit}
                  </span>
                  <span className="low-stock-qty">
                    <span className="kpi-num">{fmtMoney(s.total_cost)}</span>
                    <span className="kpi-unit">دينار</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tool === 'get_profit_summary' && !Array.isArray(result)) {
    const profitPeriod = `${result.date_from} → ${result.date_to}`;
    const title = filters?.product_name
      ? `صافي أرباح المنتج «${filters.product_name}»`
      : 'ملخص صافي الأرباح';
    const monthly = (result.monthly || []) as Array<{
      month: string;
      net_sales?: number;
      profit: number;
      days_count: number;
    }>;

    return (
      <div className="report-card">
        <div className="report-head">
          <span className="report-title">{title}</span>
          <span className="report-period" dir="ltr">
            {profitPeriod}
          </span>
        </div>

        <div className="kpi-grid">
          <KpiBox label="صافي البيع" value={fmtMoney(result.net_sales)} unit="دينار" accentClass="accent-cyan" />
          <KpiBox
            label="صافي الربح الإجمالي"
            value={fmtMoney(result.total_profit)}
            unit="دينار"
            accentClass={Number(result.total_profit) < 0 ? 'accent-warning' : 'accent-magenta'}
          />
          <KpiBox label="أيام التداول" value={fmtInt(result.days_count)} unit="يوم" />
          <KpiBox label="متوسط الربح اليومي" value={fmtMoney(result.avg_daily_profit)} unit="دينار" />
        </div>

        {Number(result.total_returns) > 0 && (
          <div className="report-note">
            إجمالي المبيعات: {fmtMoney(result.total_sales)} دينار · المرتجعات: {fmtMoney(result.total_returns)} دينار
          </div>
        )}

        {monthly.length > 1 && (
          <div className="low-stock-list">
            {monthly.map((m, idx) => (
              <div key={idx} className="low-stock-row">
                <div className="low-stock-info">
                  <span className="low-stock-name" dir="ltr">{m.month}</span>
                  <span className="low-stock-cat">
                    {fmtInt(m.days_count)} يوم · صافي البيع: {fmtMoney(m.net_sales)} دينار
                  </span>
                </div>
                <div className="low-stock-meta">
                  <span className="low-stock-qty">
                    <span className="kpi-num">{fmtMoney(m.profit)}</span>
                    <span className="kpi-unit">دينار</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return null;
}

function hasRichCard(msg: ChatMessage): boolean {
  if (msg.role !== 'assistant' || !msg.data?.tool || !msg.data?.result) return false;
  const { tool, result } = msg.data;
  if (tool === 'get_sales_report' && !Array.isArray(result)) return Number(result.invoices_count) > 0;
  if (tool === 'get_sales_by_payment_method' && Array.isArray(result)) return result.length > 0;
  if (tool === 'get_sellers_payment_breakdown' && Array.isArray(result)) return result.length > 0;
  if (tool === 'get_product_sales_report' && !Array.isArray(result)) return Number(result.invoices_count) > 0;
  if (tool === 'get_product_stock' && !Array.isArray(result)) return Boolean(result.name);
  if (tool === 'get_low_stock_products' && Array.isArray(result.items)) return result.items.length > 0;
  if (tool === 'get_customer_debts' || tool === 'get_supplier_debts') {
    if (result.mode === 'single') return Boolean(result.found);
    return Array.isArray(result.items) && result.items.length > 0;
  }
  if (tool === 'get_purchases_report' && !Array.isArray(result)) return Number(result.purchases_count) > 0;
  if (tool === 'get_suppliers_purchases_breakdown' && !Array.isArray(result)) {
    return Array.isArray(result.suppliers) && result.suppliers.length > 0;
  }
  if (tool === 'get_customers_sales_breakdown' && !Array.isArray(result)) {
    return Array.isArray(result.customers) && result.customers.length > 0;
  }
  if (tool === 'get_sold_products_report' && !Array.isArray(result)) {
    return Array.isArray(result.items) && result.items.length > 0;
  }
  if (tool === 'get_product_purchases_report' && !Array.isArray(result)) return Number(result.purchases_count) > 0;
  if (tool === 'get_profit_summary' && !Array.isArray(result)) return true;
  return false;
}

export default function AiAssistantIndex({ assistantConfigured, aiAccess }: PageProps) {
  const isSubscribed = aiAccess?.allowed ?? false;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [thinkingText, setThinkingText] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class', 'data-color-mode'] });
    return () => observer.disconnect();
  }, []);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Record<string, HTMLElement | null>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Record<string, HTMLAudioElement>>({});
  const typingTimerRef = useRef<number | null>(null);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const abortMediaUploadRef = useRef(false);
  const userStoppedMicRef = useRef(true);
  const voiceBaseTextRef = useRef('');
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!loading && last?.role === 'assistant') {
      const el = messageRefs.current[last.id];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    Object.keys(ACK_CLIPS).forEach((clip) => {
      const audio = new Audio(`/audio/ai-assistant/${clip}`);
      audio.preload = 'auto';
      audio.load();
      audioCacheRef.current[clip] = audio;
    });
    return () => {
      if (typingTimerRef.current) window.clearInterval(typingTimerRef.current);
    };
  }, []);

  const showVoiceStatus = (text: string, autoHideMs = 0) => {
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    setVoiceStatus(text);
    if (autoHideMs > 0) {
      statusTimerRef.current = window.setTimeout(() => setVoiceStatus(''), autoHideMs);
    }
  };

  const stopVoiceCapture = (abortNow = false) => {
    userStoppedMicRef.current = true;
    if (abortNow) {
      voiceBaseTextRef.current = '';
      abortMediaUploadRef.current = true;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
      return;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        if (abortNow) recognitionRef.current.abort();
        else recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsListening(false);
    setVoiceStatus('');
  };

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = 'ar-LY';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.addEventListener('start', () => {
      setIsListening(true);
      showVoiceStatus('● جاري الاستماع... اضغط على الميكروفون للإيقاف');
    });

    recognition.addEventListener('result', (event: any) => {
      if (userStoppedMicRef.current) return;
      let finalText = '';
      let interimText = '';
      for (let i = 0; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText += piece + ' ';
        } else {
          interimText += piece;
        }
      }
      const combined = [voiceBaseTextRef.current, finalText.trim(), interimText.trim()]
        .filter(Boolean)
        .join(' ');
      setInput(combined);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
      }
    });

    recognition.addEventListener('error', (event: any) => {
      if (event.error === 'no-speech' && !userStoppedMicRef.current) return;
      userStoppedMicRef.current = true;
      setIsListening(false);
      const errMap: Record<string, string> = {
        'not-allowed': 'يرجى السماح بصلاحية الميكروفون في المتصفح (يتطلب HTTPS أو localhost).',
        'no-speech': 'لم يتم التقاط صوت، حاول مرة أخرى.',
        network: 'تأكد من الاتصال بالإنترنت لاستخدام الإدخال الصوتي.',
        'audio-capture': 'لم يتم العثور على ميكروفون.',
      };
      showVoiceStatus(errMap[event.error] || 'تعذر تشغيل الإدخال الصوتي.', 4000);
    });

    recognition.addEventListener('end', () => {
      if (!userStoppedMicRef.current) {
        voiceBaseTextRef.current = textareaRef.current?.value.trim() ?? '';
        try {
          recognition.start();
          return;
        } catch {
          // Ignore
        }
      }
      setIsListening(false);
      setVoiceStatus('');
      textareaRef.current?.focus();
    });

    recognitionRef.current = recognition;

    return () => {
      userStoppedMicRef.current = true;
      try {
        recognition.abort();
      } catch {
        // Ignore
      }
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const transcribeRecordedBlob = async (blob: Blob, baseText: string) => {
    showVoiceStatus('● جاري تحويل الصوت إلى نص محلياً...');
    try {
      const formData = new FormData();
      const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'mp4' : 'webm';
      formData.append('audio', blob, `recording.${ext}`);

      const resp = await fetch('/ai-assistant/transcribe', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-CSRF-TOKEN': getCsrfToken(),
        },
        body: formData,
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showVoiceStatus(payload.message || 'تعذّر تحويل الصوت إلى نص.', 4000);
        return;
      }
      const text = String(payload.text ?? '').trim();
      if (!text) {
        showVoiceStatus('لم يتم التقاط كلام واضح، حاول مجدداً.', 3000);
        return;
      }
      const combined = [baseText, text].filter(Boolean).join(' ');
      setInput(combined);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
        textareaRef.current.focus();
      }
      setVoiceStatus('');
    } catch {
      showVoiceStatus('تعذّر الاتصال بمحرك الصوت المحلي.', 4000);
    }
  };

  const startMediaRecorderVoice = async () => {
    if (
      typeof window === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showVoiceStatus('الميكروفون غير متاح أو غير مسموح في هذا التطبيق.', 4500);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      abortMediaUploadRef.current = false;
      voiceBaseTextRef.current = input.trim();

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
          ? 'audio/ogg;codecs=opus'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.addEventListener('dataavailable', (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      });

      recorder.addEventListener('stop', () => {
        const shouldAbort = abortMediaUploadRef.current;
        const chunks = audioChunksRef.current;
        const baseText = voiceBaseTextRef.current;
        const blobType = recorder.mimeType || 'audio/webm';

        audioChunksRef.current = [];
        mediaRecorderRef.current = null;
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        setIsListening(false);

        if (shouldAbort || chunks.length === 0) {
          setVoiceStatus('');
          return;
        }
        void transcribeRecordedBlob(new Blob(chunks, { type: blobType }), baseText);
      });

      recorder.start();
      setIsListening(true);
      showVoiceStatus('● جاري التسجيل محلياً... اضغط على الميكروفون للإيقاف والتحويل');
    } catch {
      showVoiceStatus('تعذّر الوصول إلى الميكروفون. تأكد من منح الإذن للتطبيق.', 4500);
    }
  };

  const toggleVoice = async () => {
    // If already recording (either MediaRecorder or SpeechRecognition), stop now.
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      stopVoiceCapture(false);
      return;
    }
    if (!userStoppedMicRef.current && recognitionRef.current) {
      stopVoiceCapture(false);
      return;
    }

    // 1) Primary: Web Speech API when available & online (0 MB RAM, instant in Chrome/Edge)
    const recognition = recognitionRef.current;
    if (recognition && navigator.onLine !== false) {
      voiceBaseTextRef.current = input.trim();
      userStoppedMicRef.current = false;
      try {
        recognition.start();
        return;
      } catch {
        userStoppedMicRef.current = true;
        // Fall through to local MediaRecorder + faster-whisper
      }
    }

    // 2) Fallback: MediaRecorder -> local offline faster-whisper (/ai-assistant/transcribe)
    // Works automatically in Electron, Firefox, or when offline / SpeechRecognition fails.
    await startMediaRecorderVoice();
  };

  const startSyncedThinkingText = (clip: string, audio?: HTMLAudioElement) => {
    if (typingTimerRef.current) {
      window.clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }

    const fullText = ACK_CLIPS[clip] ?? ACK_CLIPS['ack_general.mp3'];
    const chars = Array.from(fullText);
    const durationMs =
      audio && Number.isFinite(audio.duration) && audio.duration > 0.3
        ? audio.duration * 1000
        : 1500;
    const stepMs = Math.max(16, Math.floor((durationMs * 0.55) / Math.max(chars.length, 1)));

    let index = 0;
    setThinkingText('');

    typingTimerRef.current = window.setInterval(() => {
      index += 1;
      setThinkingText(chars.slice(0, index).join(''));
      if (index >= chars.length && typingTimerRef.current) {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    }, stepMs);
  };

  const playAck = (
    query: string,
    pendingEntity?: 'supplier' | 'customer' | 'product' | 'stock' | null
  ) => {
    const clip = pickAckClip(query, pendingEntity);
    const audio = audioCacheRef.current[clip] ?? new Audio(`/audio/ai-assistant/${clip}`);
    audioCacheRef.current[clip] = audio;

    startSyncedThinkingText(clip, audio);

    if (!soundEnabled) return;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      audio.currentTime = 0;
      audioRef.current = audio;
      void audio.play().catch(() => {});
    } catch {
      // Ignore
    }
  };

  const sendMessage = async (
    text: string,
    overrideEntity?: 'supplier' | 'customer' | 'product' | 'stock' | null
  ) => {
    const clean = text.trim();
    if (!clean || loading || !isSubscribed) return;

    const lastMsg = messages[messages.length - 1];
    const activePendingEntity =
      overrideEntity ?? (lastMsg?.needsConfirmation ? lastMsg.confirmationEntity : null);

    playAck(clean, activePendingEntity);
    if (!userStoppedMicRef.current) stopVoiceCapture(true);

    const startedAt = performance.now();

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        content: clean,
        timestamp: formatTimeNow(),
      },
    ]);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setLoading(true);

    try {
      const response = await fetch('/ai-assistant/ask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-CSRF-TOKEN': getCsrfToken(),
        },
        body: JSON.stringify({ message: clean }),
      });

      const json = await response.json().catch(() => ({}));
      const answer = response.ok
        ? json.answer ?? 'تمت معالجة الطلب.'
        : json.message ?? 'حدث خطأ أثناء معالجة السؤال.';
      const elapsedSec = `${((performance.now() - startedAt) / 1000).toFixed(2)}s`;

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: answer,
          data: json.data ?? null,
          needsConfirmation: Boolean(json.needs_confirmation),
          confirmationEntity: json.confirmation_entity ?? null,
          suggestions: Array.isArray(json.suggestions) ? json.suggestions : [],
          timestamp: formatTimeNow(),
          elapsedSec,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: 'تعذّر الاتصال بالخادم. يرجى المحاولة مرة أخرى.',
          timestamp: formatTimeNow(),
        },
      ]);
    } finally {
      if (typingTimerRef.current) {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const clearChat = () => {
    setMessages([]);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const toggleTheme = () => {
    window.dispatchEvent(new CustomEvent('app:toggle-theme'));
  };

  return (
    <AppShell pageTitle="المساعد الذكي للمبيعات" hideTopNav noPadding>
      <Head title="المساعد الذكي للمبيعات" />

      <div className="mirage-ai-root">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="brand-group">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('app:open-sidebar'))}
                className="outline-btn mobile-menu-btn"
                aria-label="فتح القائمة الجانبية"
                title="القائمة الجانبية"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="brand desktop-only" dir="ltr">PERFUMES // AI</span>
              <span className="divider-v desktop-only" aria-hidden="true" />
              <span className="brand-sub desktop-only">مساعد المبيعات المحلي · Perfumes_v2</span>
            </div>

            <div className="header-actions">
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className={`outline-btn icon-responsive-btn ${soundEnabled ? 'active' : ''}`}
                aria-label={soundEnabled ? 'إيقاف الصوت' : 'تشغيل الصوت'}
                title={soundEnabled ? 'الصوت: تشغيل' : 'الصوت: إيقاف'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span className="btn-label">{soundEnabled ? 'الصوت: تشغيل' : 'الصوت: إيقاف'}</span>
              </button>
              <button
                type="button"
                onClick={clearChat}
                className="outline-btn icon-responsive-btn"
                aria-label="مسح المحادثة"
                title="مسح"
              >
                <Trash2 className="w-4 h-4" />
                <span className="btn-label">مسح</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="outline-btn icon-responsive-btn"
                aria-label="تبديل المظهر"
                title={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span className="btn-label">{isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="chat-shell">
          <div className="chat-container">
            {!isSubscribed && (
              <div className="message error" role="alert">
                <div className="message-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <strong>اشتراك المساعد الذكي غير فعّال</strong>
                  <span>{aiAccess?.message || 'لا يوجد اشتراك مفعّل للمساعد الذكي حالياً.'}</span>
                  <div>
                    <a href="/settings/subscription" className="outline-btn active" style={{ display: 'inline-flex', textDecoration: 'none' }}>
                      الانتقال إلى إعدادات الاشتراك
                    </a>
                  </div>
                </div>
              </div>
            )}

            {!assistantConfigured && (
              <div className="message error">
                <div className="message-body">
                  تنبيه: لم يتم ضبط <code>AI_ASSISTANT_URL</code> في ملف <code>.env</code>.
                </div>
              </div>
            )}

            {messages.length === 0 ? (
              <section className="hero hero-centered">
                <div className="hero-robot-wrap">
                  <img
                    src="/images/taqniya-ai-robot-perfume.png"
                    alt="روبوت المساعد الذكي — شركة تقنية"
                    className="hero-robot-img"
                  />
                </div>

                <div className="hero-content">
                  <div className="hero-tag">
                    <span className="hero-tag-dot" />
                    <span>مدعوم بالذكاء الاصطناعي · تقنية السحابة</span>
                  </div>
                  <h1>المساعد الذكي للمبيعات</h1>
                  <p>
                    ذكاء اصطناعي محلي لتحليل مبيعاتك وتقاريرك فوراً بالكتابة أو بالصوت.
                  </p>
                </div>
              </section>
            ) : (
              messages.map((msg) => {
                const rich = hasRichCard(msg);
                return (
                  <article
                    key={msg.id}
                    ref={(el) => {
                      messageRefs.current[msg.id] = el;
                    }}
                    className={`message ${msg.role}`}
                    style={{ scrollMarginTop: '16px' }}
                  >
                    <div className="message-meta">
                      <span className="message-dot" />
                      <span className="message-role">{msg.role === 'user' ? 'أنت' : 'المساعد'}</span>
                      <span dir="ltr">{msg.timestamp}</span>
                      {msg.elapsedSec && <span className="elapsed-tag">{msg.elapsedSec}</span>}
                    </div>

                    <div className="message-body">
                      {rich && msg.data ? (
                        <MirageReportCard data={msg.data} onQuickQuery={(q) => void sendMessage(q)} />
                      ) : (
                        msg.content
                      )}
                    </div>

                    {msg.needsConfirmation && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="outline-btn active"
                          onClick={() => void sendMessage('نعم', msg.confirmationEntity)}
                        >
                          {msg.confirmationEntity === 'supplier'
                            ? 'نعم، هذا هو المورد'
                            : msg.confirmationEntity === 'customer'
                              ? 'نعم، هذا هو العميل'
                              : 'نعم، هذا هو المنتج'}
                        </button>
                        <button
                          type="button"
                          className="outline-btn"
                          onClick={() => void sendMessage('لا')}
                        >
                          لا، إلغاء
                        </button>
                      </div>
                    )}

                    {!msg.needsConfirmation && msg.suggestions && msg.suggestions.length > 0 && (
                      <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                        {msg.suggestions.map((s, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            className="outline-btn active"
                            onClick={() => void sendMessage(s.query)}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })
            )}

            {loading && (
              <article className="message assistant">
                <div className="message-meta">
                  <span className="message-dot" />
                  <span className="message-role">المساعد</span>
                </div>
                <div className="message-body">
                  <div className="thinking-bar">
                    <span className="pulse-square" />
                    <span>{thinkingText}</span>
                  </div>
                </div>
              </article>
            )}

            <div ref={bottomRef} />
          </div>
        </main>

        <footer className="composer-wrap">
          <div className="composer-inner">
            {voiceStatus && (
              <div className="voice-status" role="status" aria-live="polite">
                {voiceStatus}
              </div>
            )}

            <form className="composer" onSubmit={handleSubmit}>
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder={
                  isSubscribed
                    ? 'اكتب سؤالك عن المبيعات، العملاء، الديون، أو منتج محدد...'
                    : 'يلزم اشتراك فعّال للمساعد الذكي لإرسال الأسئلة...'
                }
                autoComplete="off"
                disabled={loading || !isSubscribed}
              />

              <button
                type="button"
                onClick={toggleVoice}
                disabled={loading || !isSubscribed}
                className={`mic-btn ${isListening ? 'recording' : ''}`}
                aria-label={isListening ? 'إيقاف التسجيل' : 'التحدث بالصوت'}
                title={isListening ? 'إيقاف التسجيل' : 'التحدث بالصوت (عربي)'}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  aria-hidden="true"
                >
                  <rect x="9" y="3" width="6" height="11" />
                  <path d="M5 11a7 7 0 0 0 14 0" />
                  <line x1="12" y1="18" x2="12" y2="21" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                </svg>
              </button>

              <button type="submit" className="send-btn" disabled={loading || !isSubscribed || !input.trim()}>
                إرسال
              </button>
            </form>
          </div>
        </footer>
      </div>
    </AppShell>
  );
}
