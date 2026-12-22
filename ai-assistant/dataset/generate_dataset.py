"""Generate a comprehensive, contract-aligned LoRA fine-tuning dataset for ALL Perfumes_v2 AI Assistant tools.

Covers all 4 domains (11 tools):
  - sales:     get_sales_report, get_sales_by_payment_method, get_sellers_payment_breakdown, get_product_sales_report
  - inventory: get_product_stock, get_low_stock_products
  - debts:     get_customer_debts, get_supplier_debts (with optional period m1/m2/y)
  - purchases: get_purchases_report, get_product_purchases_report, get_profit_summary

Includes rich Modern Standard Arabic + Libyan dialect (اللهجة الليبية) + real STT/typo variations.

Output: dataset/assistant_lora.jsonl
Format: ChatML-ready JSONL (system / user / assistant JSON tool call).
"""

import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SYSTEM_PROMPT = (ROOT / "prompts" / "system.txt").read_text(encoding="utf-8").strip()
OUT_FILE = Path(__file__).resolve().parent / "assistant_lora.jsonl"

SELLERS = ["سليم", "عبدو عمران", "خالد", "علي", "عمر", "طارق", "الحارث", "محمد", "ياسين", "أنس"]
CUSTOMERS = ["منصور", "أحمد", "محمد", "فاطمة", "يوسف", "شركة النور", "عبدالرحمن", "محمود", "إبراهيم", "سالم", "مصطفى"]
SUPPLIERS = ["اشتيوي", "شتوي", "شركه لطيف", "شركة لطيف", "شركة النور", "مورد نقدي", "محمد علي", "عبدالسلام", "مؤسسة الفجر", "تاجر العطور"]
PRODUCTS = [
    "اريابورا",
    "اريا بورا",
    "الريابورا",
    "لاكوست وايت",
    "لكوست وايت",
    "عطر سكاندال",
    "سكاندال نساء",
    "عود ملكي",
    "مسك أبيض",
    "سفاري فرينش افينيو",
    "لانكوم",
    "ستلر تايم",
    "بوس الكسير اصلي",
    "جانول",
    "ديور سوفاج",
    "بلاك اوبيوم",
    "خمرة لطافة",
    "كريد أفينتوس",
    "بلو دي شانيل",
    "انفكتوس",
]
CATEGORIES = ["العطور الرجالية", "العطور النسائية", "الزيوت العطرية", "البخور", "عطور", "مخلطات", "معطرات الجو", "هدايا"]

SINGLE_PAYMENTS = [
    ("نقدي", "نقدي"),
    ("النقدي", "نقدي"),
    ("نقداً", "نقدي"),
    ("كاش", "نقدي"),
    ("بالكاش", "نقدي"),
    ("بطاقة", "بطاقة"),
    ("بطاقه", "بطاقة"),
    ("البطاقة", "بطاقة"),
    ("بالبطاقة", "بطاقة"),
    ("تحويل بنكي", "تحويل بنكي"),
    ("التحويل البنكي", "تحويل بنكي"),
    ("تحويل", "تحويل بنكي"),
    ("بالتحويل", "تحويل بنكي"),
    ("آجل", "آجل"),
    ("اجل", "آجل"),
    ("بالآجل", "آجل"),
]

# Diverse month & year expressions (MSA, digits, spoken words, Libyan dialect ranges)
PERIODS: list[tuple[str, dict]] = [
    ("لشهر 1", {"m1": 1, "m2": 1}),
    ("في شهر 2", {"m1": 2, "m2": 2}),
    ("لشهر 3 سنة 2026", {"m1": 3, "m2": 3, "y": 2026}),
    ("في شهر 4", {"m1": 4, "m2": 4}),
    ("في شهر 5", {"m1": 5, "m2": 5}),
    ("لشهر 6", {"m1": 6, "m2": 6}),
    ("في شهر 6 سنة 2026", {"m1": 6, "m2": 6, "y": 2026}),
    ("في شهر 7", {"m1": 7, "m2": 7}),
    ("لشهر 7 سنة 2026", {"m1": 7, "m2": 7, "y": 2026}),
    ("لشهر 8", {"m1": 8, "m2": 8}),
    ("في شهر 9", {"m1": 9, "m2": 9}),
    ("في شهر 10", {"m1": 10, "m2": 10}),
    ("لشهر 11", {"m1": 11, "m2": 11}),
    ("في شهر 12 سنة 2025", {"m1": 12, "m2": 12, "y": 2025}),
    ("في شهر خمسه", {"m1": 5, "m2": 5}),
    ("في شهر سته", {"m1": 6, "m2": 6}),
    ("لشهر سبعه", {"m1": 7, "m2": 7}),
    ("في فبراير 2026", {"m1": 2, "m2": 2, "y": 2026}),
    ("في مايو", {"m1": 5, "m2": 5}),
    ("في يونيو", {"m1": 6, "m2": 6}),
    ("في يوليو 2026", {"m1": 7, "m2": 7, "y": 2026}),
    ("في أغسطس", {"m1": 8, "m2": 8}),
    ("في سبتمبر", {"m1": 9, "m2": 9}),
    ("من شهر 1 إلى 3", {"m1": 1, "m2": 3}),
    ("من شهر 5 إلى شهر 12", {"m1": 5, "m2": 12}),
    ("من شهر خمسه لشهر 12", {"m1": 5, "m2": 12}),
    ("من شهر خمسه الى شهر 10", {"m1": 5, "m2": 10}),
    ("من شهر 6 لشهر 9", {"m1": 6, "m2": 9}),
    ("من شهر 6 لعند 11 سنة 2026", {"m1": 6, "m2": 11, "y": 2026}),
    ("من شهر 6 لين شهر 12", {"m1": 6, "m2": 12}),
    ("بين شهرين 5 و 12", {"m1": 5, "m2": 12}),
    ("بين شهرين خمسه و 12", {"m1": 5, "m2": 12}),
    ("بين شهري 8 و 10", {"m1": 8, "m2": 10}),
    ("من 5 ل 12", {"m1": 5, "m2": 12}),
    ("من 6 إلى 9", {"m1": 6, "m2": 9}),
    ("خلال سنة 2026", {"y": 2026}),
    ("في 2025", {"y": 2025}),
    ("لسنة 2026", {"y": 2026}),
]


def make_row(example_id: str, user_query: str, tool_name: str, arguments: dict) -> dict:
    clean_args = {k: v for k, v in arguments.items() if v is not None and v != ""}
    assistant_json = json.dumps(
        {"name": tool_name, "arguments": clean_args},
        ensure_ascii=False,
    )
    return {
        "id": example_id,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_query.strip()},
            {"role": "assistant", "content": assistant_json},
        ],
    }


def build_dataset() -> list[dict]:
    rng = random.Random(42)
    rows: list[dict] = []
    idx = 1

    def add(query: str, tool: str, args: dict) -> None:
        nonlocal idx
        rows.append(make_row(f"all_{idx:04d}", query, tool, args))
        idx += 1

    # =========================================================================
    # DOMAIN 1: SALES
    # =========================================================================

    # 1.1 General sales summaries -> get_sales_report
    general_sales_tpls = [
        "كم إجمالي المبيعات {p}؟",
        "أعطني ملخص المبيعات {p}",
        "مبيعات {p}",
        "قداش بعنا {p}؟",
        "شن قيمة مبيعاتنا {p}؟",
        "نبي نعرف إجمالي البيع {p}",
        "بالله شوفلي قداش المبيعات {p}",
        "عطيني تقرير المبيعات {p}",
        "طلع لي مبيعات {p}",
        "نبو نشوفو مبيعات المحل {p}",
        "وريني كم دخلنا من البيع {p}",
        "شن صاير في المبيعات {p}؟",
    ]
    for p_text, p_args in PERIODS:
        chosen = rng.sample(general_sales_tpls, 3)
        for tpl in chosen:
            add(tpl.format(p=p_text), "get_sales_report", p_args)
    for q in [
        "كم إجمالي المبيعات الكلي؟",
        "أعطني ملخص المبيعات العام",
        "قداش بعنا إجمالاً؟",
        "نبي ملخص المبيعات كله",
        "شوفلي كل المبيعات",
        "كم قيمة المبيعات؟",
        "شنو إجمالي البيع الكلي",
    ]:
        add(q, "get_sales_report", {})

    # 1.2 Seller / cashier queries -> get_sales_report
    seller_tpls = [
        "مبيعات البائع {s} {p}",
        "مبيعات الكاشير {s} {p}",
        "ملخص البائع {s} {p}",
        "كم باع الكاشير {s} {p}؟",
        "قداش باع البائع {s} {p}؟",
        "مبيعات {p} للكاشير {s}",
        "نبي مبيعات البائع {s} {p}",
        "بالله شوفلي {s} قداش باع {p}",
        "وريني شغل البائع {s} {p}",
        "شنو دار البائع {s} {p}؟",
        "عطيني مبيعات الكاشير {s} {p}",
    ]
    for s in SELLERS:
        add(f"مبيعات البائع {s}", "get_sales_report", {"seller": s})
        add(f"مبيعات الكاشير {s}", "get_sales_report", {"seller": s})
        add(f"قداش باع البائع {s}؟", "get_sales_report", {"seller": s})
        add(f"شوفلي مبيعات {s}", "get_sales_report", {"seller": s})
        for _ in range(10):
            p_text, p_args = rng.choice(PERIODS)
            add(rng.choice(seller_tpls).format(s=s, p=p_text), "get_sales_report", {"seller": s, **p_args})
    # STT edge cases
    add("ما هي مبيعات البائع السليم لشهر 8", "get_sales_report", {"seller": "سليم", "m1": 8, "m2": 8})
    add("مبيعات الكاشير السليم من شهر 6 إلى 8", "get_sales_report", {"seller": "سليم", "m1": 6, "m2": 8})

    # 1.3 Customer sales queries -> get_sales_report (NOT customer_debts!)
    cust_sales_tpls = [
        "مبيعات العميل {c} {p}",
        "مبيعات الزبون {c} {p}",
        "قداش اشترى العميل {c} {p}؟",
        "قداش شرى الزبون {c} {p}؟",
        "أعطني تقرير مبيعات العميل {c} {p}",
        "كم مبيعات الزبون {c} {p}؟",
        "نبي مبيعات العميل {c} {p}",
        "شوفلي الزبون {c} قداش خذى {p}",
        "فواتير البيع للعميل {c} {p}",
    ]
    for c in CUSTOMERS:
        add(f"مبيعات العميل {c}", "get_sales_report", {"customer": c})
        add(f"قداش شرى الزبون {c}؟", "get_sales_report", {"customer": c})
        for _ in range(8):
            p_text, p_args = rng.choice(PERIODS)
            add(rng.choice(cust_sales_tpls).format(c=c, p=p_text), "get_sales_report", {"customer": c, **p_args})

    # 1.4 Single payment method filter -> get_sales_report
    for _ in range(45):
        s = rng.choice(SELLERS)
        pay_text, pay_val = rng.choice(SINGLE_PAYMENTS)
        if rng.random() < 0.75:
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"مبيعات البائع {s} لوسيلة الدفع {pay_text} {p_text}",
                f"ملخص البائع {s} {p_text} بوسيلة دفع {pay_text}",
                f"مبيعات الكاشير {s} {p_text} بواسطة {pay_text}",
                f"قداش باع {s} {pay_text} {p_text}؟",
                f"نبي مبيعات {s} {pay_text} {p_text}",
                f"كم دخل البائع {s} {pay_text} {p_text}؟",
            ])
            add(q, "get_sales_report", {"seller": s, "payment": pay_val, **p_args})
        else:
            q = rng.choice([
                f"مبيعات البائع {s} بوسيلة دفع {pay_text}",
                f"قداش باع {s} {pay_text}؟",
                f"ملخص البائع {s} لوسيلة الدفع {pay_text}",
            ])
            add(q, "get_sales_report", {"seller": s, "payment": pay_val})

    for _ in range(35):
        pay_text, pay_val = rng.choice(SINGLE_PAYMENTS)
        p_text, p_args = rng.choice(PERIODS)
        q = rng.choice([
            f"كم إجمالي المبيعات {pay_text} {p_text}؟",
            f"مبيعات {pay_text} {p_text}",
            f"قداش بعنا {pay_text} {p_text}؟",
            f"نبي نشوف مبيعات {pay_text} {p_text}",
            f"شن قيمة البيع {pay_text} {p_text}؟",
        ])
        add(q, "get_sales_report", {"payment": pay_val, **p_args})

    # 1.5 Category filter -> get_sales_report
    for cat in CATEGORIES:
        add(f"مبيعات فئة {cat}", "get_sales_report", {"category": cat})
        add(f"قداش بعنا من فئة {cat}؟", "get_sales_report", {"category": cat})
        for _ in range(5):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"كم مبيعات فئة {cat} {p_text}؟",
                f"قداش بعنا من قسم {cat} {p_text}؟",
                f"نبي تقرير فئة {cat} {p_text}",
                f"مبيعات تصنيف {cat} {p_text}",
            ])
            add(q, "get_sales_report", {"category": cat, **p_args})

    # 1.6 ALL payment methods breakdown -> get_sales_by_payment_method
    pay_break_tpls = [
        "تفصيل المبيعات حسب وسيلة الدفع {p}",
        "تفاصيل وسائل الدفع {p}",
        "نبي تفصيل وسائل الدفع {p}",
        "أعطني المبيعات حسب طرق الدفع {p}",
        "نبي تفصيل المبيعات نقدي وبطاقة وتحويل {p}",
        "وريني قداش كاش وقداش بطاقة وتحويل {p}",
        "قسملي المبيعات حسب طريقة الدفع {p}",
        "شن توزيع وسائل الدفع {p}؟",
        "ما هي المبالغ الآجلة في المبيعات {p}؟",
    ]
    for p_text, p_args in PERIODS:
        for tpl in rng.sample(pay_break_tpls, 2):
            add(tpl.format(p=p_text), "get_sales_by_payment_method", p_args)
    for s in SELLERS:
        add(f"تفصيلات وسائل الدفع للبائع {s}", "get_sales_by_payment_method", {"seller": s})
        add(f"نبي تفصيل الكاش والبطاقة للبائع {s}", "get_sales_by_payment_method", {"seller": s})
        for _ in range(3):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"تفصيل مبيعات الكاشير {s} حسب وسيلة الدفع {p_text}",
                f"نبي تفصيل وسائل الدفع للبائع {s} {p_text}",
                f"قداش باع {s} كاش وبطاقة {p_text}؟",
            ])
            add(q, "get_sales_by_payment_method", {"seller": s, **p_args})
    for q in [
        "تفصيل المبيعات حسب وسيلة الدفع",
        "نبي تفصيل وسائل الدفع",
        "عطيني الكاش والبطاقة والتحويل",
        "وريني المبيعات حسب طرق الدفع",
    ]:
        add(q, "get_sales_by_payment_method", {})

    # 1.7 Plural sellers breakdown -> get_sellers_payment_breakdown
    sellers_tpls = [
        "تفصيل مبيعات البائعين {p}",
        "تصفيل مبيعات البائعين {p}",
        "نبي تفصيل وسائل الدفع للبائعين {p}",
        "مبيعات البائعين حسب وسيلة الدفع {p}",
        "تفصيل مبيعات الكاشيرات {p}",
        "شوفلي كل بائع قداش باع كاش وبطاقة {p}",
        "وريني تفصيلات البائعين {p}",
        "نبي تفصيل الكل للبائعين {p}",
        "قداش باع كل بائع حسب طريقة الدفع {p}؟",
        "مقارنة مبيعات البائعين بوسائل الدفع {p}",
        "طلع لي تفصيل البائعين {p}",
        "نبو تفصيلة البائعين {p}",
    ]
    for p_text, p_args in PERIODS:
        for tpl in rng.sample(sellers_tpls, 2):
            add(tpl.format(p=p_text), "get_sellers_payment_breakdown", p_args)
    for q in [
        "تفصيل مبيعات البائعين",
        "نبي تفصيل وسائل الدفع للبائعين",
        "وريني كل بائع قداش باع كاش وبطاقة",
        "تفصيل الكاشيرات حسب طرق الدفع",
        "مبيعات البائعين بالتفصيل",
    ]:
        add(q, "get_sellers_payment_breakdown", {})

    # 1.8 Product sales -> get_product_sales_report
    prod_sales_tpls = [
        "مبيعات المنتج {pr} {p}",
        "أريد مبيعات المنتج {pr} {p}",
        "المبيعات {p} للمنتج {pr}",
        "قداش بعنا من منتج {pr} {p}؟",
        "تقرير مبيعات المنتج {pr} {p}",
        "نبي مبيعات الصنف {pr} {p}",
        "كم باع {pr} {p}؟",
        "شوفلي قداش انباع من {pr} {p}",
        "قداش طلع من عطر {pr} {p}؟",
    ]
    for pr in PRODUCTS:
        add(f"مبيعات المنتج {pr}", "get_product_sales_report", {"product": pr})
        add(f"قداش بعنا من {pr}؟", "get_product_sales_report", {"product": pr})
        for _ in range(6):
            p_text, p_args = rng.choice(PERIODS)
            add(rng.choice(prod_sales_tpls).format(pr=pr, p=p_text), "get_product_sales_report", {"product": pr, **p_args})

    # =========================================================================
    # DOMAIN 2: INVENTORY
    # =========================================================================

    # 2.1 Single product stock (compact vs detailed) -> get_product_stock
    stock_compact_tpls = [
        "كم مخزون {pr}؟",
        "كم مخزون المنتج {pr}؟",
        "ما هو مخزون المنتج {pr}؟",
        "قداش باقي من {pr}؟",
        "قداش متوفر من {pr} في المخزن؟",
        "شوفلي رصيد {pr}",
        "نبي نعرف مخزون {pr}",
        "كم باقي من الصنف {pr}؟",
        "رصيد المنتج {pr}",
        "هل {pr} متوفر في المخزن؟",
        "عطيني كمية {pr} المتوفرة",
        "قاعد عندكم {pr}؟ قداش؟",
    ]
    stock_detailed_tpls = [
        "ما مخزون {pr} بتفاصيله؟",
        "كم مخزون المنتج {pr} مع التفاصيل؟",
        "نبي مخزون {pr} بالتفصيل",
        "شوفلي {pr} بتفاصيله وتكلفته وسعره",
        "اعطيني تفاصيل مخزون {pr}",
        "كم مخزون {pr} وسعره وتكلفته وأرباحه؟",
        "قداش قيمة رصيد {pr} وصافي أرباحه؟",
        "نبي تفاصيل المنتج {pr} في المخزن كاملة",
        "وريني مخزون {pr} مع سعر التكلفة والبيع",
        "كم رصيد {pr} مع تفاصيل الأرباح؟",
        "مخزون {pr} بتفاصيله الكاملة",
    ]
    for pr in PRODUCTS:
        for tpl in rng.sample(stock_compact_tpls, 4):
            add(tpl.format(pr=pr), "get_product_stock", {"product": pr, "detailed": False})
        for tpl in rng.sample(stock_detailed_tpls, 4):
            add(tpl.format(pr=pr), "get_product_stock", {"product": pr, "detailed": True})

    # 2.2 Low stock products -> get_low_stock_products
    low_stock_general = [
        "شنو المنتجات الناقصة في المخزن؟",
        "المنتجات الناقصة",
        "ما هي المنتجات التي قاربت على النفاد؟",
        "شوفلي البضاعة الناقصة",
        "نبي قائمة النواقص",
        "شن الأصناف اللي قريب تكمل؟",
        "شنو المنتجات اللي فضت أو نافدة؟",
        "اعطيني المنتجات اللي وصلت للحد الأدنى",
        "وريني النواقص في المخزون",
        "نبي نعرف شن اللي مخلص في المحل",
        "الأصناف الناقصة والنافدة",
        "قداش منتج ناقص عندنا؟",
        "طلع لي تقرير النواقص",
        "بضاعة ناقصة أو نافدة",
        "شن اللي يحتاج طلبية وشراء؟",
        "المنتجات المنخفضة في المخزون",
        "المخزون المنخفض",
        "ما هو المخزون الناقص؟",
        "قائمة المنتجات المنتهية",
        "الأصناف اللي رصيدها صفر",
    ]
    for q in low_stock_general:
        add(q, "get_low_stock_products", {})

    low_stock_cat_tpls = [
        "المنتجات الناقصة في فئة {cat}",
        "شنو الناقص من قسم {cat}؟",
        "وريني النواقص في تصنيف {cat}",
        "نبي البضاعة اللي قريب تكمل في فئة {cat}",
        "الأصناف النافدة في فئة {cat}",
        "شوفلي مخزون {cat} الناقص",
        "نواقص فئة {cat}",
    ]
    for cat in CATEGORIES:
        for tpl in rng.sample(low_stock_cat_tpls, 5):
            add(tpl.format(cat=cat), "get_low_stock_products", {"category": cat})

    # =========================================================================
    # DOMAIN 3: DEBTS
    # =========================================================================

    # 3.1 Customer debts (summary + single, with & without dates) -> get_customer_debts
    cust_debt_summary_tpls = [
        "ديون العملاء",
        "عرض ديون العملاء",
        "قم بعرض ديون العملاء",
        "أنا نبيك تعرض لي ديون العملاء",
        "نبي نشوف ديون الزباين",
        "قداش لينا عند العملاء؟",
        "قداش ديون الزباين؟",
        "من هم العملاء اللي عليهم ديون؟",
        "شوفلي مديونية العملاء",
        "وريني قائمة المديونين",
        "إجمالي الديون المستحقة على العملاء",
        "كم ديون العملاء الكلية؟",
        "طلع لي ديون الزباين كلها",
        "شنو الديون اللي عند الناس؟",
    ]
    for q in cust_debt_summary_tpls:
        add(q, "get_customer_debts", {})

    cust_debt_dated_tpls = [
        "ديون العملاء {p}",
        "عرض ديون العملاء {p}",
        "نديك تعرض لي ديون العملاء {p}",
        "نبي ديون الزباين {p}",
        "قداش ديون العملاء {p}؟",
        "شوفلي الديون اللي على الزباين {p}",
        "إجمالي ديون العملاء {p}",
        "كم مديونية العملاء {p}؟",
    ]
    for p_text, p_args in rng.sample(PERIODS, 22):
        for tpl in rng.sample(cust_debt_dated_tpls, 2):
            add(tpl.format(p=p_text), "get_customer_debts", p_args)

    cust_debt_single_tpls = [
        "حساب العميل {c}",
        "كم دين العميل {c}؟",
        "قداش على العميل {c}؟",
        "قداش عليه الزبون {c}؟",
        "كم لينا عند الزبون {c}؟",
        "نبي نعرف مديونية العميل {c}",
        "شوفلي حساب الزبون {c}",
        "ديون العميل {c}",
        "تفاصيل دين العميل {c}",
        "العميل {c} قداش مازال عليه؟",
    ]
    for c in CUSTOMERS:
        for tpl in rng.sample(cust_debt_single_tpls, 4):
            add(tpl.format(c=c), "get_customer_debts", {"customer": c})
        for _ in range(4):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"حساب العميل {c} {p_text}",
                f"دين العميل {c} {p_text}",
                f"قداش على الزبون {c} {p_text}؟",
                f"مديونية العميل {c} {p_text}",
            ])
            add(q, "get_customer_debts", {"customer": c, **p_args})

    # 3.2 Supplier debts (summary + single, with & without dates) -> get_supplier_debts
    sup_debt_summary_tpls = [
        "ديون الموردين",
        "قم بعرض الديون الموردين",
        "قم بعرض دين الموردين",
        "مستحقات الموردين",
        "نبي نشوف ديون الموردين",
        "قداش علينا للموردين؟",
        "كم إجمالي مستحقات الموردين؟",
        "شوفلي التجار والموردين اللي ليهم فلوس",
        "وريني الديون اللي علينا للموردين",
        "طلع لي مستحقات الموردين كلها",
        "شنو الفلوس اللي يبوها الموردين؟",
        "من هم الموردين اللي ليهم مستحقات؟",
    ]
    for q in sup_debt_summary_tpls:
        add(q, "get_supplier_debts", {})

    sup_debt_dated_tpls = [
        "ديون الموردين {p}",
        "ما هو الدين الموردين {p}",
        "عرض مستحقات الموردين {p}",
        "نبي عرض ديون الموردين {p}",
        "قداش علينا للموردين {p}؟",
        "إجمالي ديون الموردين {p}",
        "شوفلي مستحقات الموردين {p}",
        "دين الموردين {p}",
    ]
    for p_text, p_args in rng.sample(PERIODS, 22):
        for tpl in rng.sample(sup_debt_dated_tpls, 2):
            add(tpl.format(p=p_text), "get_supplier_debts", p_args)

    sup_debt_single_tpls = [
        "حساب المورد {sp}",
        "كم إجمالي دين المورد {sp}؟",
        "قداش علينا للمورد {sp}؟",
        "قداش يبي المورد {sp}؟",
        "مستحقات المورد {sp}",
        "نبي نشوف حساب المورد {sp}",
        "شوفلي دين المورد {sp}",
        "تفاصيل حساب المورد {sp}",
        "المورد {sp} قداش مازال له؟",
        "كم باقي للمورد {sp}؟",
    ]
    for sp in SUPPLIERS:
        for tpl in rng.sample(sup_debt_single_tpls, 4):
            add(tpl.format(sp=sp), "get_supplier_debts", {"supplier": sp})
        for _ in range(4):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"حساب المورد {sp} {p_text}",
                f"دين المورد {sp} {p_text}",
                f"قداش علينا للمورد {sp} {p_text}؟",
                f"مستحقات المورد {sp} {p_text}",
            ])
            add(q, "get_supplier_debts", {"supplier": sp, **p_args})

    # =========================================================================
    # DOMAIN 4: PURCHASES & PROFITS
    # =========================================================================

    # 4.1 General & supplier purchases summary -> get_purchases_report
    purch_general_tpls = [
        "ملخص المشتريات {p}",
        "إجمالي المشتريات {p}",
        "كم المشتريات {p}؟",
        "قداش شرينا {p}؟",
        "نبي نشوف مشترياتنا {p}",
        "تقرير المشتريات {p}",
        "شوفلي قداش صرفنا في المشتريات {p}",
        "وريني فواتير الشراء {p}",
        "شنو قيمة المشتريات {p}؟",
        "طلع لي ملخص الشراء {p}",
    ]
    for p_text, p_args in PERIODS:
        for tpl in rng.sample(purch_general_tpls, 2):
            add(tpl.format(p=p_text), "get_purchases_report", p_args)
    for q in [
        "قم بعرض المشتريات",
        "ملخص المشتريات",
        "إجمالي المشتريات الكلي",
        "نبي نشوف المشتريات كلها",
        "قداش شرينا إجمالاً؟",
        "كم قيمة المشتريات؟",
        "عرض المشتريات",
    ]:
        add(q, "get_purchases_report", {})

    purch_sup_tpls = [
        "إجمالي مشتريات المورد {sp}",
        "ما هو إجمالي مشتريات المورد {sp}؟",
        "مشترياتنا من المورد {sp}",
        "قداش شرينا من المورد {sp}؟",
        "ملخص مشتريات المورد {sp}",
        "شوفلي قداش خذينا من {sp}",
    ]
    for sp in SUPPLIERS:
        for tpl in rng.sample(purch_sup_tpls, 3):
            add(tpl.format(sp=sp), "get_purchases_report", {"supplier": sp})
        for _ in range(5):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"مشتريات المورد {sp} {p_text}",
                f"قداش شرينا من المورد {sp} {p_text}؟",
                f"إجمالي مشترياتنا من {sp} {p_text}",
                f"تقرير مشتريات المورد {sp} {p_text}",
            ])
            add(q, "get_purchases_report", {"supplier": sp, **p_args})

    # 4.2 Product purchases (all suppliers or specific supplier) -> get_product_purchases_report
    prod_purch_tpls = [
        "مشتريات المنتج {pr}",
        "كم اشترينا من المنتج {pr}؟",
        "قداش شرينا من {pr}؟",
        "من وين شرينا المنتج {pr}؟",
        "تقرير مشتريات المنتج {pr}",
        "نبي نعرف مشتريات الصنف {pr}",
        "شوفلي بكم خدينا {pr}",
        "وريني شراء المنتج {pr}",
    ]
    for pr in PRODUCTS:
        for tpl in rng.sample(prod_purch_tpls, 3):
            add(tpl.format(pr=pr), "get_product_purchases_report", {"product": pr})
        for _ in range(4):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"مشتريات المنتج {pr} {p_text}",
                f"قداش شرينا من {pr} {p_text}؟",
                f"كمية وسعر شراء المنتج {pr} {p_text}",
                f"نبي مشتريات الصنف {pr} {p_text}",
            ])
            add(q, "get_product_purchases_report", {"product": pr, **p_args})
        for _ in range(3):
            sp = rng.choice(SUPPLIERS)
            if rng.random() < 0.6:
                p_text, p_args = rng.choice(PERIODS)
                q = rng.choice([
                    f"مشتريات المنتج {pr} من المورد {sp} {p_text}",
                    f"قداش شرينا {pr} من {sp} {p_text}؟",
                ])
                add(q, "get_product_purchases_report", {"product": pr, "supplier": sp, **p_args})
            else:
                q = rng.choice([
                    f"مشتريات المنتج {pr} من المورد {sp}",
                    f"قداش خدينا {pr} من المورد {sp}؟",
                ])
                add(q, "get_product_purchases_report", {"product": pr, "supplier": sp})

    # 4.3 Profit summary (general & by product) -> get_profit_summary
    profit_tpls = [
        "ملخص الأرباح {p}",
        "كم صافي الربح {p}؟",
        "قداش ربحنا {p}؟",
        "أرباح المحل {p}",
        "نبي نشوف الأرباح {p}",
        "شنو مكسبنا {p}؟",
        "وريني صافي الأرباح {p}",
        "تقرير الأرباح {p}",
        "طلع لي أرباح {p}",
        "كم دخلنا صافي {p}؟",
        "شوفلي قداش صافينا {p}",
    ]
    for p_text, p_args in PERIODS:
        for tpl in rng.sample(profit_tpls, 2):
            add(tpl.format(p=p_text), "get_profit_summary", p_args)
    for q in [
        "ملخص الأرباح",
        "كم صافي الربح الكلي؟",
        "قداش ربحنا إجمالاً؟",
        "نبي نشوف الأرباح كلها",
        "أرباحنا الكلية",
        "شنو صافي الربح؟",
    ]:
        add(q, "get_profit_summary", {})

    for pr in PRODUCTS:
        add(f"أرباح المنتج {pr}", "get_profit_summary", {"product": pr})
        add(f"قداش ربحنا من {pr}؟", "get_profit_summary", {"product": pr})
        for _ in range(3):
            p_text, p_args = rng.choice(PERIODS)
            q = rng.choice([
                f"صافي الربح للمنتج {pr} {p_text}",
                f"كم ربح المنتج {pr} {p_text}؟",
                f"قداش كسبنا من {pr} {p_text}؟",
            ])
            add(q, "get_profit_summary", {"product": pr, **p_args})

    # =========================================================================
    # DIVERSITY BOOST: EXTRA LIBYAN DIALECT, MULTI-FILTER, ENGLISH/MIXED & DISAMBIGUATION
    # =========================================================================
    extra_periods = PERIODS + [
        ("في شهر واحد", {"m1": 1, "m2": 1}),
        ("لشهر اثنين", {"m1": 2, "m2": 2}),
        ("في شهر تلاته", {"m1": 3, "m2": 3}),
        ("لشهر اربعه", {"m1": 4, "m2": 4}),
        ("في شهر ثمانيه", {"m1": 8, "m2": 8}),
        ("لشهر تسعه", {"m1": 9, "m2": 9}),
        ("في شهر عشره", {"m1": 10, "m2": 10}),
        ("من شهر واحد لغاية شهر سته", {"m1": 1, "m2": 6}),
        ("من شهر 2 لعند شهر 8", {"m1": 2, "m2": 8}),
        ("من شهر 3 إلى 12 سنة 2026", {"m1": 3, "m2": 12, "y": 2026}),
    ]

    # Multi-filter sales (seller + category, customer + payment, seller + product)
    for _ in range(90):
        s = rng.choice(SELLERS)
        cat = rng.choice(CATEGORIES)
        p_text, p_args = rng.choice(extra_periods)
        q = rng.choice([
            f"مبيعات البائع {s} من فئة {cat} {p_text}",
            f"قداش باع {s} في قسم {cat} {p_text}؟",
            f"نبي مبيعات الكاشير {s} لفئة {cat} {p_text}",
        ])
        add(q, "get_sales_report", {"seller": s, "category": cat, **p_args})

    for _ in range(90):
        c = rng.choice(CUSTOMERS)
        pay_text, pay_val = rng.choice(SINGLE_PAYMENTS)
        p_text, p_args = rng.choice(extra_periods)
        q = rng.choice([
            f"مبيعات العميل {c} {pay_text} {p_text}",
            f"قداش شرى الزبون {c} بوسيلة دفع {pay_text} {p_text}؟",
            f"فواتير الزبون {c} {pay_text} {p_text}",
        ])
        add(q, "get_sales_report", {"customer": c, "payment": pay_val, **p_args})

    for _ in range(70):
        s = rng.choice(SELLERS)
        pr = rng.choice(PRODUCTS)
        p_text, p_args = rng.choice(extra_periods)
        q = rng.choice([
            f"كم باع البائع {s} من المنتج {pr} {p_text}؟",
            f"مبيعات الكاشير {s} لصنف {pr} {p_text}",
            f"شوفلي {s} قداش باع من {pr} {p_text}",
        ])
        add(q, "get_sales_report", {"seller": s, "product": pr, **p_args})

    # Extra Libyan conversational sellers breakdown
    for _ in range(110):
        p_text, p_args = rng.choice(extra_periods)
        q = rng.choice([
            f"بالله عليك وريني تفصيل البائعين {p_text}",
            f"نبو مقارنة البائعين كاش وبطاقة وتحويل {p_text}",
            f"كل بائع قداش دخل حسب وسيلة الدفع {p_text}؟",
            f"شنو مبيعات الموظفين بالتفصيل {p_text}؟",
            f"طلع لي تفصيلة الكاشيرات {p_text}",
            f"تقرير تفصيلي لجميع البائعين {p_text}",
            f"بائعين المحل قداش باع كل واحد {p_text}؟",
            f"تفصيل وسائل الدفع لكل البائعين {p_text}",
        ])
        add(q, "get_sellers_payment_breakdown", p_args)

    # Extra Libyan payment method breakdowns
    for _ in range(95):
        p_text, p_args = rng.choice(extra_periods)
        q = rng.choice([
            f"نبي نعرف قداش كاش وقداش بطاقة {p_text}",
            f"فصل لي طرق الدفع {p_text}",
            f"توزيع المبيعات نقدي وبطاقة وتحويل {p_text}",
            f"قداش دخلنا كاش وبطاقة وآجل {p_text}؟",
            f"بالله اعطيني تفاصيل وسائل الدفع {p_text}",
            f"تقرير وسائل الدفع {p_text}",
            f"شن وضع الدفع الكاش والبطاقة {p_text}؟",
        ])
        add(q, "get_sales_by_payment_method", p_args)

    # Extra low-stock variations (Libyan + MSA)
    extra_low_q = [
        "شنو العطور اللي كملت؟",
        "وريني شن ناقصنا من بضاعة",
        "البضاعة اللي على وشك النفاد",
        "أعطني الأصناف القريبة من الصفر",
        "هل فيه منتجات ناقصة؟",
        "شوفلي شنو اللي لازم نطلبوه",
        "نبي قائمة المنتجات المنخفضة",
        "المنتجات اللي رصيدها قليل",
        "الأصناف المنتهية في المخزن",
        "طلع لي كل النواقص",
        "low stock products",
        "show low stock items",
        "out of stock products",
    ]
    for q in extra_low_q:
        add(q, "get_low_stock_products", {})
    for cat in CATEGORIES:
        for tpl in [
            "هل فيه نواقص في فئة {cat}؟",
            "شن اللي كمل من {cat}؟",
            "low stock in {cat}",
            "البضاعة الناقصة في {cat}",
            "قداش صنف ناقص في قسم {cat}؟",
        ]:
            add(tpl.format(cat=cat), "get_low_stock_products", {"category": cat})

    # Extra compact vs detailed stock disambiguation (Libyan + English)
    for pr in PRODUCTS:
        add(f"كم باقي عندنا من {pr}؟", "get_product_stock", {"product": pr, "detailed": False})
        add(f"stock for {pr}", "get_product_stock", {"product": pr, "detailed": False})
        add(f"بالله شوفلي {pr} بتفاصيله الكاملة", "get_product_stock", {"product": pr, "detailed": True})
        add(f"full stock details for {pr}", "get_product_stock", {"product": pr, "detailed": True})

    # Extra customer & supplier debt variations (dated & undated, Libyan + English)
    for c in CUSTOMERS:
        p_text, p_args = rng.choice(extra_periods)
        add(f"قداش مازال عليه العميل {c} {p_text}؟", "get_customer_debts", {"customer": c, **p_args})
        add(f"بالله شوفلي حساب الزبون {c} {p_text}", "get_customer_debts", {"customer": c, **p_args})
        add(f"customer debt for {c}", "get_customer_debts", {"customer": c})
    for sp in SUPPLIERS:
        p_text, p_args = rng.choice(extra_periods)
        add(f"قداش علينا للمورد {sp} {p_text}؟", "get_supplier_debts", {"supplier": sp, **p_args})
        add(f"بالله شوفلي مستحقات المورد {sp} {p_text}", "get_supplier_debts", {"supplier": sp, **p_args})
        add(f"supplier debt for {sp}", "get_supplier_debts", {"supplier": sp})

    # Extra English / mixed queries across domains
    for _ in range(70):
        p_text, p_args = rng.choice([
            ("for month 6", {"m1": 6, "m2": 6}),
            ("for July 2026", {"m1": 7, "m2": 7, "y": 2026}),
            ("from month 5 to 9", {"m1": 5, "m2": 9}),
            ("in 2026", {"y": 2026}),
            ("for month 12 2025", {"m1": 12, "m2": 12, "y": 2025}),
        ])
        s = rng.choice(SELLERS)
        pr = rng.choice(PRODUCTS)
        sp = rng.choice(SUPPLIERS)
        add(rng.choice([
            f"total sales {p_text}",
            f"sales report {p_text}",
            f"sales summary {p_text}",
        ]), "get_sales_report", p_args)
        add(f"sales by {s} {p_text}", "get_sales_report", {"seller": s, **p_args})
        add(f"payment breakdown {p_text}", "get_sales_by_payment_method", p_args)
        add(f"sellers breakdown {p_text}", "get_sellers_payment_breakdown", p_args)
        add(f"profit summary {p_text}", "get_profit_summary", p_args)
        add(f"purchases report {p_text}", "get_purchases_report", p_args)
        add(f"purchases from supplier {sp} {p_text}", "get_purchases_report", {"supplier": sp, **p_args})
        add(f"product sales for {pr} {p_text}", "get_product_sales_report", {"product": pr, **p_args})
        add(f"purchases for product {pr} {p_text}", "get_product_purchases_report", {"product": pr, **p_args})
        add(f"customer debts {p_text}", "get_customer_debts", p_args)
        add(f"supplier debts {p_text}", "get_supplier_debts", p_args)

    # Extra Libyan supplier & product purchases
    for _ in range(95):
        pr = rng.choice(PRODUCTS)
        sp = rng.choice(SUPPLIERS)
        p_text, p_args = rng.choice(extra_periods)
        add(rng.choice([
            f"قداش شرينا {pr} من عند {sp} {p_text}؟",
            f"بكم خدينا المنتج {pr} من المورد {sp} {p_text}؟",
            f"فواتير شراء {pr} من المورد {sp} {p_text}",
        ]), "get_product_purchases_report", {"product": pr, "supplier": sp, **p_args})

    # Extra Libyan profit queries
    for _ in range(85):
        pr = rng.choice(PRODUCTS)
        p_text, p_args = rng.choice(extra_periods)
        add(rng.choice([
            f"بالله قداش صافي الربح {p_text}؟",
            f"شنو الأرباح الصافية {p_text}؟",
            f"قداش طلع لنا مكسب {p_text}؟",
        ]), "get_profit_summary", p_args)
        add(rng.choice([
            f"قداش ربحنا من بيع {pr} {p_text}؟",
            f"مكسب المنتج {pr} {p_text}",
        ]), "get_profit_summary", {"product": pr, **p_args})

    # =========================================================================
    # BALANCE GUARANTEE: BRING EVERY SINGLE TOOL TO >= 320 UNIQUE DIVERSE EXAMPLES
    # =========================================================================
    lead_ins = [
        "",
        "بالله ",
        "لو سمحت ",
        "ممكن ",
        "تقدر ",
        "نبيك ",
        "يا خوي ",
        "عطيني ",
        "وريني ",
        "شوفلي ",
    ]

    # 1) get_low_stock_products -> target >= 320 (natural Libyan + MSA + English, general + categories)
    low_stock_frames = [
        "شن اللي قريب يكمل في {cat}؟",
        "الأصناف الناقصة في قسم {cat}",
        "البضاعة المنخفضة في تصنيف {cat}",
        "نبي نواقص {cat}",
        "شنو المنتجات اللي فضت في {cat}؟",
        "اللي وصل للحد الأدنى في فئة {cat}",
        "وريني اللي مخلص من {cat}",
        "قداش صنف ناقص في {cat}؟",
        "تقرير النواقص لقسم {cat}",
        "المنتجات المنتهية في {cat}",
        "طلع لي البضاعة الناقصة من فئة {cat}",
        "هل فيه حاجات قريب تكمل في {cat}؟",
        "عرض الأصناف النافدة في {cat}",
        "مخزون {cat} اللي قارب على النفاد",
        "قائمة طلب الشراء لفئة {cat}",
        "low stock report for {cat}",
        "out of stock items in {cat}",
        "which products are low in {cat}?",
    ]
    for cat in CATEGORIES:
        for frame in low_stock_frames:
            add(frame.format(cat=cat), "get_low_stock_products", {"category": cat})
            add(rng.choice(["بالله ", "لو سمحت ", "ممكن ", "تقدر توريني ", "شوفلي "]) + frame.format(cat=cat), "get_low_stock_products", {"category": cat})

    low_stock_gen_frames = [
        "شن اللي ناقص في المحل اليوم؟",
        "الأصناف اللي تحتاج إعادة تعبئة",
        "المنتجات اللي كميتها قليلة",
        "شن البضاعة اللي فضت؟",
        "طلع لي النواقص كلها",
        "تقرير المنتجات القريبة من النفاد",
        "هل في أصناف رصيدها صفر؟",
        "وريني المنتجات اللي وصلت للحد الأدنى",
        "شنو اللي لازم نوصي عليه؟",
        "قائمة العطور الناقصة",
        "المنتجات اللي قريب تخلص",
        "المواد اللي نفدت من المخزن",
        "اعطيني ملخص النواقص",
        "جيبلي كل المنتجات المنخفضة",
        "نبو نشوفو نواقص المخزون",
        "list low stock items",
        "what products are running low?",
        "show empty stock items",
        "inventory shortage report",
        "items below minimum stock",
    ]
    for q in low_stock_gen_frames:
        add(q, "get_low_stock_products", {})
        add(rng.choice(["بالله ", "لو سمحت ", "يا خوي "]) + q, "get_low_stock_products", {})

    # 2) get_customer_debts -> target >= 330
    cd_single_frames = [
        "العميل {c} قداش عليه {p}؟",
        "حساب الزبون {c} خلال {p}",
        "تقرير ديون العميل {c} {p}",
        "شنو اللي مازال عند الزبون {c} {p}؟",
        "كم مستحق لنا على العميل {c} {p}؟",
        "مديونية الزبون {c} {p}",
        "رصيد دين العميل {c} {p}",
        "قداش دين {c} {p}؟",
        "اعطيني حساب العميل {c} {p}",
        "وريني المتبقي على الزبون {c} {p}",
        "customer balance for {c} {p}",
        "how much does customer {c} owe {p}?",
    ]
    for c in CUSTOMERS:
        for _ in range(14):
            p_text, p_args = rng.choice(extra_periods)
            frame = rng.choice(cd_single_frames)
            lead = rng.choice(lead_ins)
            add((lead + frame).format(c=c, p=p_text).strip(), "get_customer_debts", {"customer": c, **p_args})

    cd_sum_frames = [
        "قداش ديون الزباين {p}؟",
        "ملخص ديون العملاء {p}",
        "تقرير مديونية العملاء {p}",
        "شنو الفلوس اللي لينا عند الزباين {p}؟",
        "طلع لي كل ديون العملاء {p}",
        "قائمة الزباين اللي عليهم فلوس {p}",
        "المبالغ المستحقة على العملاء {p}",
        "total customer debts {p}",
        "all customer receivables {p}",
    ]
    for p_text, p_args in extra_periods:
        for frame in rng.sample(cd_sum_frames, 3):
            add(frame.format(p=p_text), "get_customer_debts", p_args)

    # 3) get_supplier_debts -> target >= 330
    sd_single_frames = [
        "المورد {sp} قداش له علينا {p}؟",
        "حساب المورد {sp} خلال {p}",
        "تقرير مستحقات المورد {sp} {p}",
        "شنو اللي يبيه المورد {sp} {p}؟",
        "كم باقي للمورد {sp} {p}؟",
        "مديونية المورد {sp} {p}",
        "رصيد دين المورد {sp} {p}",
        "قداش دين المورد {sp} {p}؟",
        "اعطيني حساب المورد {sp} {p}",
        "وريني المتبقي للمورد {sp} {p}",
        "supplier balance for {sp} {p}",
        "how much do we owe supplier {sp} {p}?",
    ]
    for sp in SUPPLIERS:
        for _ in range(16):
            p_text, p_args = rng.choice(extra_periods)
            frame = rng.choice(sd_single_frames)
            lead = rng.choice(lead_ins)
            add((lead + frame).format(sp=sp, p=p_text).strip(), "get_supplier_debts", {"supplier": sp, **p_args})

    sd_sum_frames = [
        "قداش ديون الموردين {p}؟",
        "ملخص مستحقات الموردين {p}",
        "تقرير ديون التجار والموردين {p}",
        "شنو الفلوس اللي علينا للموردين {p}؟",
        "طلع لي كل ديون الموردين {p}",
        "قائمة الموردين اللي ليهم مستحقات {p}",
        "المبالغ المستحقة للموردين {p}",
        "total supplier debts {p}",
        "all supplier payables {p}",
    ]
    for p_text, p_args in extra_periods:
        for frame in rng.sample(sd_sum_frames, 3):
            add(frame.format(p=p_text), "get_supplier_debts", p_args)

    # 4) get_sellers_payment_breakdown -> target >= 330
    sb_frames = [
        "تقرير البائعين حسب وسيلة الدفع {p}",
        "تفصيل البائعين نقدي وبطاقة وتحويل {p}",
        "مبيعات كل بائع مقسمة حسب الدفع {p}",
        "شن دخل كل كاشير كاش وبطاقة {p}؟",
        "وريني مقارنة وسائل الدفع للبائعين {p}",
        "أعطني تفصيل مبيعات البائعين {p}",
        "كم باع كل بائع بالكاش والبطاقة والآجل {p}؟",
        "توزيع مبيعات الموظفين حسب طريقة الدفع {p}",
        "ملخص البائعين التفصيلي {p}",
        "breakdown of sellers by payment method {p}",
        "all sellers sales breakdown {p}",
        "compare cashiers payment methods {p}",
    ]
    for p_text, p_args in extra_periods:
        for frame in rng.sample(sb_frames, 5):
            lead = rng.choice(lead_ins[:6])
            add((lead + frame).format(p=p_text).strip(), "get_sellers_payment_breakdown", p_args)

    # 5) get_sales_by_payment_method -> target >= 330
    pm_frames = [
        "ملخص وسائل الدفع {p}",
        "قداش كاش وقداش بطاقة وقداش تحويل {p}؟",
        "توزيع طرق الدفع في المبيعات {p}",
        "فصل لي الكاش والبطاقة والآجل {p}",
        "إجمالي المبيعات مقسم حسب وسيلة الدفع {p}",
        "شن وضع التحصيل النقدي والبطاقة {p}؟",
        "تقرير طرق الدفع {p}",
        "نسب وسائل الدفع في المبيعات {p}",
        "sales split by payment method {p}",
        "payment methods summary {p}",
    ]
    for p_text, p_args in extra_periods:
        for frame in rng.sample(pm_frames, 4):
            add(frame.format(p=p_text), "get_sales_by_payment_method", p_args)
    for s in SELLERS:
        for _ in range(8):
            p_text, p_args = rng.choice(extra_periods)
            frame = rng.choice([
                f"تفصيل وسائل الدفع للكاشير {s} {p_text}",
                f"قداش باع {s} كاش وبطاقة وتحويل {p_text}؟",
                f"توزيع طرق الدفع للبائع {s} {p_text}",
                f"payment breakdown for seller {s} {p_text}",
            ])
            add(frame, "get_sales_by_payment_method", {"seller": s, **p_args})

    # 6) get_purchases_report -> target >= 330
    pr_sup_frames = [
        "فواتير المشتريات من المورد {sp} {p}",
        "قداش صرفنا عند المورد {sp} {p}؟",
        "تقرير مشترياتنا من {sp} {p}",
        "كم قيمة المشتريات من المورد {sp} {p}؟",
        "ملخص الشراء من المورد {sp} {p}",
        "شنو خذينا من المورد {sp} {p}؟",
        "purchases summary from {sp} {p}",
        "total bought from supplier {sp} {p}",
    ]
    for sp in SUPPLIERS:
        for _ in range(12):
            p_text, p_args = rng.choice(extra_periods)
            add(rng.choice(pr_sup_frames).format(sp=sp, p=p_text), "get_purchases_report", {"supplier": sp, **p_args})
    for p_text, p_args in extra_periods:
        for frame in rng.sample([
            "ملخص فواتير المشتريات {p}",
            "قداش شرينا بضاعة {p}؟",
            "كم تكلفة المشتريات {p}؟",
            "تقرير الشراء الكلي {p}",
            "إجمالي المبالغ المشتراة {p}",
            "total purchases {p}",
        ], 2):
            add(frame.format(p=p_text), "get_purchases_report", p_args)

    # 7) get_product_sales_report -> target >= 330
    ps_frames = [
        "ملخص مبيعات الصنف {pr} {p}",
        "قداش بعنا من عطر {pr} {p}؟",
        "تقرير بيع المنتج {pr} {p}",
        "كم إجمالي مبيعات {pr} {p}؟",
        "شن وضع مبيعات {pr} {p}؟",
        "شوفلي مبيعات المنتج {pr} {p}",
        "sales of product {pr} {p}",
        "how much {pr} did we sell {p}?",
    ]
    for pr in PRODUCTS:
        for _ in range(10):
            p_text, p_args = rng.choice(extra_periods)
            add(rng.choice(ps_frames).format(pr=pr, p=p_text), "get_product_sales_report", {"product": pr, **p_args})

    # 8) get_product_stock -> target >= 330
    st_compact_extra = [
        "قداش عندنا في المخزن من {pr}؟",
        "شوفلي كمية {pr} الحالية",
        "رصيد {pr} الآن",
        "كم فاضل من {pr}؟",
        "ما هي الكمية المتاحة من {pr}؟",
        "هل مازال فيه {pr}؟",
        "current stock of {pr}",
        "how many {pr} left in stock?",
    ]
    st_detailed_extra = [
        "أعطني مخزون {pr} مع التكلفة وسعر البيع",
        "نبي تقرير مخزون {pr} المفصل",
        "كم قيمة مخزون {pr} وربحه المتوقع؟",
        "شوفلي رصيد {pr} وأرباحه وتكلفته",
        "تفاصيل رصيد المنتج {pr} الكاملة",
        "مخزون {pr} بالتفصيل الممل",
        "detailed stock info for {pr}",
        "stock cost and profit for {pr}",
    ]
    for pr in PRODUCTS:
        for frame in rng.sample(st_compact_extra, 4):
            add(frame.format(pr=pr), "get_product_stock", {"product": pr, "detailed": False})
        for frame in rng.sample(st_detailed_extra, 4):
            add(frame.format(pr=pr), "get_product_stock", {"product": pr, "detailed": True})

    # Deduplicate by exact user query (keeping first)
    seen = set()
    unique_rows = []
    for row in rows:
        q = row["messages"][1]["content"]
        if q not in seen:
            seen.add(q)
            unique_rows.append(row)

    rng.shuffle(unique_rows)
    return unique_rows


def main() -> None:
    rows = build_dataset()
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with OUT_FILE.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    counts: dict[str, int] = {}
    for row in rows:
        tool_name = json.loads(row["messages"][2]["content"])["name"]
        counts[tool_name] = counts.get(tool_name, 0) + 1

    print(f"Generated {len(rows)} unique examples -> {OUT_FILE}")
    for name, count in sorted(counts.items()):
        print(f"  - {name}: {count}")


if __name__ == "__main__":
    main()
