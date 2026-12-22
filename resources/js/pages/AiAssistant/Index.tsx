import { useState, useRef, useEffect, type FormEvent, type KeyboardEvent } from 'react';
import { Head } from '@inertiajs/react';
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Trash2,
  Sparkles,
  Loader2,
  BarChart3,
  CreditCard,
  Users,
  Package,
  Calendar,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';

interface ReportPayload {
  tool?: string;
  domain?: string;
  filters?: Record<string, string | null | undefined>;
  result?: any;
  payments?: Array<{
    payment_method: string;
    operations_count: number;
    payment_total: number;
  }>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  data?: ReportPayload | null;
  needsConfirmation?: boolean;
  timestamp: string;
}

interface PageProps {
  assistantConfigured: boolean;
}

const ACK_CLIPS = [
  'ack_general.mp3',
  'ack_seller.mp3',
  'ack_customer.mp3',
  'ack_product.mp3',
  'ack_payment.mp3',
  'ack_today.mp3',
  'ack_yesterday.mp3',
  'ack_month.mp3',
] as const;

const SUGGESTIONS = [
  { label: 'إجمالي مبيعات اليوم', prompt: 'كم إجمالي المبيعات اليوم؟' },
  { label: 'وسائل الدفع هذا الشهر', prompt: 'تفصيل المبيعات حسب وسيلة الدفع هذا الشهر' },
  { label: 'تفصيل مبيعات البائعين', prompt: 'تفصيل مبيعات البائعين هذا الشهر' },
  { label: 'مبيعات الشهر الماضي', prompt: 'كم إجمالي المبيعات الشهر الماضي؟' },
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
  return new Date().toLocaleTimeString('ar-LY', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function pickAckClip(message: string): string {
  const text = message.toLowerCase();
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
    return `${filters.date_from}  →  ${filters.date_to}`;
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

function KpiTile({
  label,
  value,
  unit,
  sub,
  tone = 'default',
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'muted';
}) {
  const valueClass =
    tone === 'primary'
      ? 'text-primary'
      : tone === 'success'
        ? 'text-emerald-600 dark:text-emerald-400'
        : tone === 'warning'
          ? 'text-amber-600 dark:text-amber-400'
          : tone === 'muted'
            ? 'text-muted-foreground/60'
            : 'text-foreground';

  const bgClass =
    tone === 'primary'
      ? 'bg-primary/5 border-primary/20'
      : tone === 'success'
        ? 'bg-emerald-500/5 border-emerald-500/20'
        : tone === 'warning'
          ? 'bg-amber-500/5 border-amber-500/20'
          : 'bg-background border-border';

  return (
    <div className={`rounded-xl border px-4 py-3.5 flex flex-col justify-between gap-1.5 ${bgClass}`}>
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className={`text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight ${valueClass}`} dir="ltr">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
      </div>
      {sub && (
        <span className="text-[11px] font-medium text-muted-foreground tabular-nums" dir="ltr">
          {sub}
        </span>
      )}
    </div>
  );
}

function PeriodBadge({ period }: { period: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-bold text-primary"
      dir="ltr"
    >
      <Calendar className="w-3.5 h-3.5" />
      <span>{period}</span>
    </span>
  );
}

function ReportCard({ data }: { data: ReportPayload }) {
  const { tool, filters, result } = data;
  if (!tool || !result) return null;

  const subject = getReportSubject(filters);
  const period = getReportPeriod(filters);

  if (tool === 'get_sales_report' && !Array.isArray(result)) {
    if (!result.invoices_count) return null;
    const payPhrase = formatPaymentPhrase(filters?.payment_method_name);
    const title = payPhrase ? `ملخص ${subject} ${payPhrase}` : `ملخص ${subject}`;

    return (
      <div className="w-full rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-foreground">{title}</h3>
          </div>
          <PeriodBadge period={period} />
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiTile label="إجمالي المبيعات" value={fmtMoney(result.total_sales)} unit="دينار" tone="primary" />
          <KpiTile label="عدد الفواتير" value={fmtInt(result.invoices_count)} unit="فاتورة" />
          <KpiTile label="إجمالي المدفوع" value={fmtMoney(result.total_paid)} unit="دينار" tone="success" />
          <KpiTile
            label="المتبقي الآجل"
            value={fmtMoney(result.total_due)}
            unit="دينار"
            tone={Number(result.total_due) > 0 ? 'warning' : 'muted'}
          />
        </div>

        <div className="px-5 py-3 border-t border-border bg-muted/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground font-medium">
            متوسط قيمة الفاتورة:{' '}
            <strong className="text-foreground tabular-nums" dir="ltr">
              {fmtMoney(result.average_invoice)}
            </strong>{' '}
            دينار
          </span>
          {Number(result.total_due) > 0 ? (
            <span className="inline-flex items-center rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 px-3 py-0.5 font-bold">
              يوجد مبلغ مستحق قدره {fmtMoney(result.total_due)} دينار
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 px-3 py-0.5 font-bold">
              تم سداد كامل قيمة الفواتير
            </span>
          )}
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
      <div className="w-full rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-foreground">{title}</h3>
          </div>
          <PeriodBadge period={period} />
        </div>

        <div className="p-5 space-y-4">
          {result.map((row: { payment_method: string; amount: number }, idx: number) => {
            const amt = Number(row.amount || 0);
            const pct = total > 0 ? (amt / total) * 100 : 0;
            const width = Math.max(pct, amt > 0 ? 2 : 0);
            const isDebt = row.payment_method.includes('ديون') || row.payment_method.includes('آجل');

            return (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm gap-2">
                  <span className="font-bold text-foreground">{row.payment_method}</span>
                  <div className="flex items-baseline gap-3">
                    <span className="font-extrabold tabular-nums text-foreground" dir="ltr">
                      {fmtMoney(amt)} <span className="text-xs font-medium text-muted-foreground">دينار</span>
                    </span>
                    <span className="text-xs font-bold text-muted-foreground w-12 text-left tabular-nums" dir="ltr">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isDebt ? 'bg-amber-500' : idx === 0 ? 'bg-primary' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${width.toFixed(1)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3.5 border-t border-border bg-primary/5 flex items-center justify-between">
          <span className="text-sm font-extrabold text-foreground">الإجمالي الكلي</span>
          <span className="text-lg font-extrabold text-primary tabular-nums" dir="ltr">
            {fmtMoney(total)} <span className="text-xs font-medium text-muted-foreground">دينار</span>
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
      <div className="w-full rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-foreground">تفصيل مبيعات البائعين حسب وسيلة الدفع</h3>
          </div>
          <PeriodBadge period={period} />
        </div>

        {/* Dedicated grand total summary card */}
        <div className="p-4 sm:p-5 pb-0">
          <div className="rounded-xl border border-primary/25 bg-primary/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-foreground">الإجمالي الكلي لكل البائعين</span>
              <span className="rounded-full bg-background/80 border border-border px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
                {fmtInt(grandInvoices)} فاتورة
              </span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-primary tabular-nums" dir="ltr">
              {fmtMoney(grandTotal)} <span className="text-xs font-medium text-muted-foreground">دينار</span>
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {sellers.map((entry, idx) => {
            const sTotal = Number(entry.total || 0);
            const methods = entry.methods || [];
            return (
              <div key={idx} className="rounded-xl border border-border bg-background/50 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-muted/40 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-foreground">{entry.seller}</span>
                    <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                      {fmtInt(entry.invoices_count)} فاتورة
                    </span>
                  </div>
                  <span className="text-base font-extrabold text-primary tabular-nums" dir="ltr">
                    {fmtMoney(sTotal)} <span className="text-xs font-medium text-muted-foreground">دينار</span>
                  </span>
                </div>

                <div className="p-3 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {methods.map((m, mIdx) => {
                    const amt = Number(m.amount || 0);
                    const isDebt = m.payment_method.includes('ديون') || m.payment_method.includes('آجل');
                    const isCash = m.payment_method.includes('نقد');
                    const isCard = m.payment_method.includes('بطاق');
                    const tone =
                      amt === 0
                        ? 'muted'
                        : isDebt
                          ? 'warning'
                          : isCash
                            ? 'success'
                            : isCard
                              ? 'primary'
                              : 'default';

                    return (
                      <KpiTile
                        key={mIdx}
                        label={m.payment_method}
                        value={fmtMoney(amt)}
                        unit="دينار"
                        sub={amt > 0 && sTotal > 0 ? `${((amt / sTotal) * 100).toFixed(1)}%` : undefined}
                        tone={tone}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tool === 'get_product_sales_report' && !Array.isArray(result)) {
    if (!result.invoices_count) return null;

    return (
      <div className="w-full rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-foreground">مبيعات {subject}</h3>
          </div>
          <PeriodBadge period={period} />
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <KpiTile label="إجمالي مبيعات الصنف" value={fmtMoney(result.product_total)} unit="دينار" tone="primary" />
          <KpiTile label="ورد في" value={fmtInt(result.invoices_count)} unit="فاتورة" tone="success" />
          <KpiTile label="إجمالي هذه الفواتير" value={fmtMoney(result.total_sales)} unit="دينار" />
        </div>

        {Number(result.total_due) > 0 && (
          <div className="px-5 py-3 border-t border-border bg-amber-500/5 text-xs font-bold text-amber-700 dark:text-amber-300">
            المتبقي الآجل على هذه الفواتير: {fmtMoney(result.total_due)} دينار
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
  return false;
}

export default function AiAssistantIndex({ assistantConfigured }: PageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Record<string, HTMLAudioElement>>({});

  const recognitionRef = useRef<any>(null);
  const userStoppedMicRef = useRef(true);
  const voiceBaseTextRef = useRef('');
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Preload static MP3 acknowledgment clips once on mount for instant playback on send.
  useEffect(() => {
    ACK_CLIPS.forEach((clip) => {
      const audio = new Audio(`/audio/ai-assistant/${clip}`);
      audio.preload = 'auto';
      audio.load();
      audioCacheRef.current[clip] = audio;
    });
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
    if (abortNow) voiceBaseTextRef.current = '';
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
      showVoiceStatus('● جاري الاستماع... اضغط على زر الميكروفون للإيقاف');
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
        voiceBaseTextRef.current = inputRef.current?.value.trim() ?? '';
        try {
          recognition.start();
          return;
        } catch {
          // Ignore
        }
      }
      setIsListening(false);
      setVoiceStatus('');
      inputRef.current?.focus();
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

  const toggleVoice = () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      showVoiceStatus('هذا المتصفح لا يدعم الإدخال الصوتي المباشر (جرّب Chrome أو Edge).', 4500);
      return;
    }
    if (!userStoppedMicRef.current) {
      stopVoiceCapture(false);
    } else {
      voiceBaseTextRef.current = input.trim();
      userStoppedMicRef.current = false;
      try {
        recognition.start();
      } catch {
        userStoppedMicRef.current = true;
        showVoiceStatus('تعذر بدء التسجيل، حاول مجدداً.', 3000);
      }
    }
  };

  const playAck = (query: string) => {
    if (!soundEnabled) return;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      const clip = pickAckClip(query);
      const audio = audioCacheRef.current[clip] ?? new Audio(`/audio/ai-assistant/${clip}`);
      audioCacheRef.current[clip] = audio;
      audio.currentTime = 0;
      audioRef.current = audio;
      void audio.play().catch(() => { });
    } catch {
      // Ignore autoplay errors
    }
  };

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    playAck(clean);
    if (!userStoppedMicRef.current) stopVoiceCapture(true);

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

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: answer,
          data: json.data ?? null,
          needsConfirmation: Boolean(json.needs_confirmation),
          timestamp: formatTimeNow(),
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
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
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

  return (
    <AppShell pageTitle="المساعد الذكي للمبيعات">
      <Head title="المساعد الذكي للمبيعات" />

      <div className="w-full max-w-6xl mx-auto flex flex-col h-[calc(100vh-5.75rem)] gap-3">
        {/* Clean workspace header */}
        <div className="rounded-2xl border border-border bg-card px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-foreground leading-snug">المساعد الذكي للمبيعات</h1>
              <p className="text-xs text-muted-foreground">
                اسأل بالكتابة أو بالصوت عن المبيعات، وسائل الدفع، البائعين، أو أي منتج
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-primary" /> : <VolumeX className="w-4 h-4 text-muted-foreground" />}
              <span>{soundEnabled ? 'الصوت مفعل' : 'صامت'}</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearChat}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>مسح المحادثة</span>
              </button>
            )}
          </div>
        </div>

        {!assistantConfigured && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-700 dark:text-amber-300">
            تنبيه: لم يتم ضبط <code>AI_ASSISTANT_URL</code> في ملف <code>.env</code>.
          </div>
        )}

        {/* Messages / Welcome canvas */}
        <div className="flex-1 overflow-y-auto rounded-2xl border border-border bg-card/40 p-4 sm:p-6 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <div className="max-w-lg space-y-2">
                <h2 className="text-xl sm:text-2xl font-extrabold text-foreground">
                  كيف يمكنني مساعدتك اليوم؟
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  اكتب سؤالك بالأسفل أو اضغط على زر الميكروفون للتحدث بالعربية، وسأعرض لك التقرير مباشرةً من بيانات المنظومة.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(s.prompt)}
                    className="rounded-full border border-border bg-card px-4 py-2 text-xs font-bold text-foreground shadow-sm hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const rich = hasRichCard(msg);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${msg.role === 'user' ? 'items-start' : 'items-stretch'}`}
                >
                  <div className="flex items-center gap-2 px-1 text-[11px] font-semibold text-muted-foreground">
                    <span className={msg.role === 'user' ? 'text-primary font-bold' : 'text-foreground font-bold'}>
                      {msg.role === 'user' ? 'أنت' : 'المساعد الذكي'}
                    </span>
                    <span className="tabular-nums">{msg.timestamp}</span>
                  </div>

                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold shadow-sm">
                      {msg.content}
                    </div>
                  ) : rich && msg.data ? (
                    <ReportCard data={msg.data} />
                  ) : (
                    <div className="rounded-2xl border border-border bg-card px-5 py-3.5 text-sm leading-relaxed text-foreground whitespace-pre-wrap shadow-sm">
                      {msg.content}
                    </div>
                  )}

                  {msg.needsConfirmation && (
                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void sendMessage('نعم')}
                        className="rounded-xl bg-emerald-600 text-white px-4 py-1.5 text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                      >
                        نعم، هذا هو المنتج
                      </button>
                      <button
                        type="button"
                        onClick={() => void sendMessage('لا')}
                        className="rounded-xl border border-border bg-card text-foreground px-4 py-1.5 text-xs font-bold hover:bg-muted transition-colors"
                      >
                        لا، إلغاء
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {loading && (
            <div className="flex flex-col items-stretch gap-1.5">
              <span className="px-1 text-[11px] font-bold text-foreground">المساعد الذكي</span>
              <div className="rounded-2xl border border-border bg-card px-5 py-4 text-sm flex items-center gap-2.5 text-muted-foreground shadow-sm">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span>جاري تحليل السؤال والاستعلام من تقارير المنظومة...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Voice recording status bar */}
        {voiceStatus && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-400"
          >
            {voiceStatus}
          </div>
        )}

        {/* Full-width spacious composer */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-border bg-card shadow-sm p-2.5 flex items-center gap-2.5 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15 transition-all"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="اكتب أو تحدّث بسؤالك عن المبيعات، وسائل الدفع، البائعين، أو منتج محدد..."
            disabled={loading}
            className="flex-1 h-11 bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />

          <button
            type="button"
            onClick={toggleVoice}
            disabled={loading}
            aria-label={isListening ? 'إيقاف التسجيل' : 'التحدث بالصوت'}
            title={isListening ? 'إيقاف التسجيل' : 'التحدث بالصوت (عربي)'}
            className={`shrink-0 h-11 w-11 rounded-xl border flex items-center justify-center transition-all disabled:opacity-40 ${
              isListening
                ? 'border-rose-500 bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/30'
                : 'border-border bg-background text-foreground hover:border-primary hover:text-primary'
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="shrink-0 h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-bold inline-flex items-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40 shadow-sm"
          >
            <Send className="w-4 h-4 rotate-180" />
            <span>إرسال</span>
          </button>
        </form>
      </div>
    </AppShell>
  );
}
