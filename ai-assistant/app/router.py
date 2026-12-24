import calendar
import json
import logging
import re
import time
from datetime import date

from app.api_client import call_report_api, fetch_latest_sales_year
from app.core.arabic import (
    apply_default_year,
    extract_date_range,
    extract_explicit_year,
    normalize_arabic_numbers,
    normalize_name,
)
from app.core.base import ClarificationNeeded, DomainDefinition, ToolDefinition
from app.core.registry import discover_domains, discover_tools, get_tool
from app.llm import call_tool_llm


logger = logging.getLogger(__name__)

GREETING_WORDS = frozenset(
    {
        "مرحبا",
        "اهلا",
        "هلا",
        "السلام عليكم",
        "سلام",
        "صباح الخير",
        "مساء الخير",
        "هاي",
        "hello",
        "hi",
        "hey",
    }
)

GREETING_REPLY = (
    "أهلاً بك! أنا مساعد المبيعات لمنظومة Perfumes_v2.\n"
    "يمكنك سؤالي عن:\n"
    "- إجمالي المبيعات (مثلاً: كم إجمالي المبيعات في شهر 2 سنة 2025؟)\n"
    "- تفصيل المبيعات حسب وسيلة الدفع أو الديون\n"
    "- مبيعات منتج محدد (مثلاً: مبيعات المنتج عود ملكي لشهر 5)"
)

YES_WORDS = frozenset({"نعم", "اي", "ايوة", "ايوه", "ايه", "صح", "تمام", "موافق", "yes", "ok"})
NO_WORDS = frozenset({"لا", "غلط", "الغاء", "إلغاء", "no", "cancel"})

TOOL_ALIASES: dict[str, str] = {
    "get_product_sales": "get_product_sales_report",
    "product_sales": "get_product_sales_report",
    "sales_report": "get_sales_report",
    "get_sales": "get_sales_report",
    "sales_by_payment": "get_sales_by_payment_method",
    "payment_breakdown": "get_sales_by_payment_method",
    "sellers_payment_breakdown": "get_sellers_payment_breakdown",
    "get_sellers_sales": "get_sellers_payment_breakdown",
    "get_customer_sales_report": "get_sales_report",
    "get_customer_sales": "get_sales_report",
    "customers_sales_breakdown": "get_customers_sales_breakdown",
}

MULTI_CUSTOMER_SALES_PHRASES = (
    "العملاء",
    "للعملاء",
    "الزبائن",
    "للزبائن",
    "الزباين",
    "للزباين",
    "كل عميل",
    "لكل عميل",
    "كل زبون",
    "لكل زبون",
)

MULTI_SELLER_PHRASES = (
    "للبائعين",
    "البائعين",
    "كل البائعين",
    "جميع البائعين",
    "لكل بائع",
    "تفصيلات البائعين",
    "للكاشيرات",
    "الكاشيرات",
    "لكل كاشير",
    "بين البائعين",
    "مبيعات البائعين",
)

# Lightweight in-memory pending confirmations per browser session.
_PENDING_CONFIRMATIONS: dict[str, dict] = {}

TEXTUAL_FILTERS = frozenset(
    {
        "salesperson_name",
        "customer_name",
        "payment_method_name",
        "category_name",
        "product_names",
        "product_name",
    }
)


def select_domain(user_message: str, default_domain: str = "sales") -> DomainDefinition:
    """Stage 1: pick the best matching business domain from discovered manifests."""
    norm_message = normalize_name(user_message)
    domains = sorted(discover_domains().values(), key=lambda d: d.priority, reverse=True)
    for domain in domains:
        if domain.keywords and any(normalize_name(k) in norm_message for k in domain.keywords):
            return domain
    all_domains = discover_domains()
    if default_domain in all_domains:
        return all_domains[default_domain]
    return domains[0]


def select_tool(user_message: str, default_tool: str = "get_sales_report") -> ToolDefinition:
    """Stage 2: pick the best matching tool within the selected domain."""
    domain = select_domain(user_message)
    norm_message = normalize_name(user_message)
    candidates = sorted(domain.tools, key=lambda t: t.priority, reverse=True)
    for tool in candidates:
        if tool.keywords and any(normalize_name(k) in norm_message for k in tool.keywords):
            return tool
    if domain.default_tool:
        return get_tool(domain.default_tool)
    return get_tool(default_tool)


def _expand_compact_args(arguments: dict, tool: ToolDefinition, user_message: str, latest_year_fn=None) -> dict:
    """Map compact LLM keys (m1, m2, y, seller, customer, ...) to canonical DB filter names."""
    expanded: dict = {}
    key_map = {
        "seller": "salesperson_name",
        "customer": "customer_name",
        "payment": "payment_method_name",
        "category": "category_name",
        "product": "product_name" if "product_name" in tool.allowed_params else "product_names",
    }

    m1 = arguments.get("m1")
    m2 = arguments.get("m2")
    y = arguments.get("y")

    for key, value in arguments.items():
        if key in {"m1", "m2", "y"}:
            continue
        expanded[key_map.get(key, key)] = value

    if m1 is not None or m2 is not None:
        start_m = int(m1 if m1 is not None else m2)
        end_m = int(m2 if m2 is not None else start_m)
        if 1 <= start_m <= 12 and 1 <= end_m <= 12 and start_m <= end_m:
            year_getter = latest_year_fn or fetch_latest_sales_year
            year = int(y) if (y is not None and 2000 <= int(y) <= 2100) else year_getter()
            if year is not None:
                last_day = calendar.monthrange(year, end_m)[1]
                expanded["date_from"] = date(year, start_m, 1).isoformat()
                expanded["date_to"] = date(year, end_m, last_day).isoformat()
    elif y is not None and 2000 <= int(y) <= 2100:
        year = int(y)
        expanded.setdefault("date_from", date(year, 1, 1).isoformat())
        expanded.setdefault("date_to", date(year, 12, 31).isoformat())

    return expanded


def validate_arguments(arguments, tool: ToolDefinition, latest_year_fn=None) -> dict:
    if not isinstance(arguments, dict):
        raise ValueError("Invalid tool arguments.")

    cleaned = {}
    for key, value in arguments.items():
        if key not in tool.allowed_params:
            logger.warning("Dropping unsupported parameter '%s' for tool '%s'", key, tool.name)
            continue
        if value is None or value == "":
            continue
        if key in {"m1", "m2", "y"}:
            try:
                num = int(value)
            except (TypeError, ValueError):
                logger.warning("Dropping invalid integer arg: %s=%r", key, value)
                continue
            cleaned[key] = num
        elif key in {"date_from", "date_to"}:
            if not isinstance(value, str) or len(value) != 10:
                logger.warning("Dropping malformed date from LLM: %s=%r", key, value)
                continue
            try:
                date.fromisoformat(value)
            except ValueError:
                logger.warning("Dropping invalid date from LLM: %s=%r", key, value)
                continue
            cleaned[key] = value
        else:
            if not isinstance(value, str) or not value.strip():
                raise ValueError(f"Invalid value for {key}.")
            cleaned[key] = value.strip(" '\"`,،.!?")
    return _expand_compact_args(cleaned, tool, "", latest_year_fn=latest_year_fn)


def remove_unrequested_filters(arguments: dict, user_message: str) -> dict:
    """Keep only textual filters explicitly mentioned by the user (Arabic-normalized)."""
    cleaned = {}
    normalized_message = normalize_name(normalize_arabic_numbers(user_message))

    for key, value in arguments.items():
        if key not in TEXTUAL_FILTERS:
            cleaned[key] = value
            continue
        if not isinstance(value, str):
            continue
        value = value.strip()
        if not value:
            continue
        normalized_value = normalize_name(normalize_arabic_numbers(value))
        if normalized_value and normalized_value in normalized_message:
            cleaned[key] = value
        else:
            logger.info("Ignored unrequested filter: %s = %s", key, value)
    return cleaned


def prepare_arguments(raw_args: dict, tool: ToolDefinition, user_message: str, latest_year_fn=None) -> dict:
    year_fn = latest_year_fn or fetch_latest_sales_year
    arguments = validate_arguments(raw_args, tool, latest_year_fn=year_fn)
    arguments = remove_unrequested_filters(arguments, user_message)

    # Guard against 4B date hallucinations when user gives explicit month/range.
    extracted_dates = extract_date_range(user_message, latest_year_fn=year_fn)
    if extracted_dates:
        if (
            arguments.get("date_from") != extracted_dates["date_from"]
            or arguments.get("date_to") != extracted_dates["date_to"]
        ):
            logger.info(
                "Date guard corrected LLM dates %s -> %s",
                {k: arguments.get(k) for k in ("date_from", "date_to")},
                extracted_dates,
            )
        arguments.update(extracted_dates)
    else:
        arguments = apply_default_year(arguments, user_message, year_fn)

    return arguments


def is_greeting(user_message: str) -> bool:
    cleaned = normalize_name(user_message).strip("!.؟?,، ")
    return cleaned in {normalize_name(g) for g in GREETING_WORDS}


def _is_affirmative(message: str) -> bool:
    return normalize_name(message).strip("!.؟?,، ") in {normalize_name(w) for w in YES_WORDS}


def _is_negative(message: str) -> bool:
    return normalize_name(message).strip("!.؟?,، ") in {normalize_name(w) for w in NO_WORDS}


def _execute_tool(tool: ToolDefinition, arguments: dict, user_message: str) -> tuple[str, dict]:
    """Dispatch extracted intent and arguments to Perfumes_v2 Laravel API (no direct SQL)."""
    logger.info("Dispatching via API %s | args=%s", tool.name, json.dumps(arguments, ensure_ascii=False))
    api_start = time.perf_counter()
    answer, report = call_report_api(tool.name, arguments)
    logger.info("API call done in %.3fs", time.perf_counter() - api_start)
    return answer, report


def _resolve_tool_and_args(
    tool_call: dict,
    allowed_tools: dict[str, ToolDefinition],
    user_message: str,
    latest_year_fn,
) -> tuple[ToolDefinition, dict]:
    fn = tool_call.get("function", {})
    raw_tool_name = fn.get("name", "")
    tool_name = TOOL_ALIASES.get(raw_tool_name, raw_tool_name)
    raw_args = fn.get("arguments", {}) or {}

    norm_msg = normalize_name(user_message)

    # Plural sellers breakdown always routes to get_sellers_payment_breakdown.
    if (
        "get_sellers_payment_breakdown" in allowed_tools
        and any(normalize_name(p) in norm_msg for p in MULTI_SELLER_PHRASES)
    ):
        logger.info("Routed plural-seller query (%s) -> get_sellers_payment_breakdown", tool_name)
        tool_name = "get_sellers_payment_breakdown"

    # Single payment filter belongs to get_sales_report.
    if (
        tool_name == "get_sales_by_payment_method"
        and ("payment" in raw_args or "payment_method_name" in raw_args)
        and "get_sales_report" in allowed_tools
    ):
        logger.info("Switched get_sales_by_payment_method -> get_sales_report (single payment filter)")
        tool_name = "get_sales_report"

    if tool_name not in allowed_tools:
        raise ValueError(f"Unexpected tool selected by model: {tool_name}")

    tool = allowed_tools[tool_name]
    arguments = prepare_arguments(raw_args, tool, user_message, latest_year_fn=latest_year_fn)

    # Product-only query routes to get_product_sales_report.
    if (
        tool.name == "get_sales_report"
        and arguments.get("product_names")
        and not any(
            arguments.get(k)
            for k in ("salesperson_name", "customer_name", "payment_method_name", "category_name")
        )
        and "get_product_sales_report" in allowed_tools
    ):
        logger.info("Routed product-only get_sales_report -> get_product_sales_report")
        tool = allowed_tools["get_product_sales_report"]
        arguments["product_name"] = arguments.pop("product_names")
        arguments = {k: v for k, v in arguments.items() if k in tool.allowed_params}

    # Payment breakdown phrase without single method routes to get_sales_by_payment_method.
    if (
        tool.name == "get_sales_report"
        and not arguments.get("payment_method_name")
        and any(w in norm_msg for w in ("وسائل الدفع", "طرق الدفع", "تفصيل وسائل", "توضيح وسائل"))
        and "get_sales_by_payment_method" in allowed_tools
    ):
        logger.info("Routed payment breakdown phrase -> get_sales_by_payment_method")
        tool = allowed_tools["get_sales_by_payment_method"]
        arguments = {k: v for k, v in arguments.items() if k in tool.allowed_params}

    # Explicit seller/cashier word fixes misclassified product field.
    has_seller_word = any(w in norm_msg for w in ("البائع", "بائع", "الكاشير", "كاشير"))
    has_product_word = any(w in norm_msg for w in ("المنتج", "منتج", "المنتجات", "منتجات"))
    if has_seller_word and not has_product_word:
        if tool.name == "get_product_sales_report" and "get_sales_report" in allowed_tools:
            logger.info("Corrected misrouted seller query from get_product_sales_report -> get_sales_report")
            tool = allowed_tools["get_sales_report"]
            if arguments.get("product_name") and not arguments.get("salesperson_name"):
                arguments["salesperson_name"] = arguments.pop("product_name")
        elif tool.name == "get_sales_report" and arguments.get("product_names") and not arguments.get("salesperson_name"):
            logger.info("Moved misclassified product_names -> salesperson_name: %s", arguments["product_names"])
            arguments["salesperson_name"] = arguments.pop("product_names")

    return tool, arguments


LOW_STOCK_PHRASES = (
    "نواقص",
    "النواقص",
    "ناقصة",
    "الناقصة",
    "ناقصه",
    "الناقصه",
    "ناقص",
    "نافد",
    "نافدة",
    "نافده",
    "منخفضة",
    "منخفضه",
    "تحت الحد",
    "اقل من الحد",
    "قريب يخلص",
    "خلصت",
)

STOCK_DETAIL_PHRASES = (
    "بتفاصيله",
    "بتفاصيلها",
    "بتفاصيل",
    "بالتفصيل",
    "تفاصيله",
    "تفاصيل",
    "تفصيل",
    "كامل",
    "كامله",
    "كاملة",
    "التكلفه",
    "تكلفه",
    "التكلفة",
    "تكلفة",
    "السعر",
    "سعر",
    "القيمه",
    "قيمه",
    "القيمة",
    "قيمة",
    "ارباح",
    "الارباح",
    "ربح",
    "الربح",
)


def _extract_inventory_intent(user_message: str) -> dict:
    """Fast, deterministic extraction for the inventory domain (ready for LoRA later)."""
    norm_msg = normalize_name(user_message).replace("ة", "ه")

    if any(normalize_name(p).replace("ة", "ه") in norm_msg for p in LOW_STOCK_PHRASES):
        args: dict = {}
        cat_match = re.search(r"(?:فئة|فئه|تصنيف|قسم)\s+([^\s،,؟?]+(?:\s+[^\s،,؟?]+)?)", user_message)
        if cat_match:
            args["category_name"] = cat_match.group(1).strip(" '\"`,،.!?؟")
        return {
            "tool": "get_low_stock_products",
            "domain": "inventory",
            "args": args,
            "needs_latest_year": False,
            "direct_reply": None,
        }

    detailed = any(normalize_name(p).replace("ة", "ه") in norm_msg for p in STOCK_DETAIL_PHRASES)

    # Extract product name cleanly from natural Arabic stock questions.
    cleaned = user_message.strip()
    cleaned = re.sub(r"[؟?!.,،\"'`]", " ", cleaned)
    # Strip known detail phrases first
    for phrase in (
        "مع تفاصيله",
        "مع تفاصيلها",
        "مع التفاصيل",
        "بتفاصيله",
        "بتفاصيلها",
        "بتفاصيل",
        "بالتفصيل",
        "تفاصيله",
        "تفاصيل",
        "تفصيل",
        "بالكامل",
        "كاملة",
        "كامله",
        "كامل",
        "وسعره",
        "وتكلفته",
        "وقيمته",
        "وارباحه",
        "وأرباحه",
        "الحالي",
        "الحاليه",
        "الحالية",
        "المتوفر",
        "المتوفره",
        "المتوفرة",
        "الكمية المتوفرة",
        "الكميه المتوفره",
    ):
        cleaned = re.sub(re.escape(phrase), " ", cleaned, flags=re.IGNORECASE)

    # Strip leading intent/question/Libyan filler words (keep "عطر" because product names can start with it, e.g. "عطر سكاندال")
    cleaned = re.sub(
        r"^(?:\s*(?:بالله(?:\s+عليك)?|لو\s+سمحت|ممكن|تقدر|يا\s*خوي|كم|ماهو|ما\s+هو|ما|شو|شنو|شن|اعطيني|أعطيني|اعطني|عطيني|عطني|طلع(?:\s+لي)?|النبي|نبي|نبو|اريد|أريد|بغيت|ابغى|ابي|وريني|شوفلي|شوف|جيبلي|جيب|هل\s+يوجد|هل\s+متوفر|باقي|متوفر|مخزون|المخزون|رصيد|الرصيد|حالة|حاله|كمية|كميه|المنتج|منتج|للمنتج|الصنف|صنف|للصنف|لـ|لي|في|عن|من|الخاص\s+بـ?))+\s*",
        "",
        cleaned.strip(),
    )
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    if not cleaned:
        return {
            "tool": None,
            "domain": "inventory",
            "args": {},
            "needs_latest_year": False,
            "direct_reply": "يرجى تحديد اسم المنتج لمعرفة مخزونه (مثلاً: كم مخزون لاكوست وايت؟).",
        }

    return {
        "tool": "get_product_stock",
        "domain": "inventory",
        "args": {
            "product_name": cleaned,
            "detailed": detailed,
        },
        "needs_latest_year": False,
        "direct_reply": None,
    }


SUPPLIER_DEBT_WORDS = (
    "موردين",
    "الموردين",
    "للموردين",
    "المورد",
    "مورد",
    "مستحقات",
)


def _extract_debts_intent(user_message: str) -> dict:
    """Fast, deterministic extraction for customer & supplier debts (with optional date range)."""
    norm_msg = normalize_name(user_message).replace("ة", "ه")
    is_supplier = any(normalize_name(w).replace("ة", "ه") in norm_msg for w in SUPPLIER_DEBT_WORDS)

    current_year = date.today().year
    explicit_year = extract_explicit_year(user_message)
    dates = extract_date_range(user_message, latest_year_fn=lambda: current_year)
    needs_latest_year = (
        explicit_year is None
        and bool(dates.get("date_from") or dates.get("date_to"))
        and not any(w in norm_msg for w in RELATIVE_DATE_WORDS)
    )

    args: dict = dict(dates)
    if needs_latest_year:
        args["needs_latest_year"] = True

    if is_supplier:
        name_match = re.search(
            r"(?:بالمورد|للمورد|المورد|مورد)\s+(.+?)"
            r"(?=\s+(?:من\s+(?:شهر|تاريخ|يوم|\d+)|إلى|الى|حتى|بين|لشهر|في\s+شهر|شهر|خلال|لسنة|في\s+سنة|سنة|هذا\s+الشهر|الشهر|اليوم|أمس|امس)\b"
            r"|[،,؟?!]|$)",
            user_message,
        )
        if name_match:
            candidate = name_match.group(1).strip(" '\"`,،.!?؟")
            candidate = re.sub(r"\s+(?:بتفاصيله|بالتفصيل|تفاصيل|حالي|الحالي|كامل)$", "", candidate).strip()
            if candidate and not any(w in normalize_name(candidate) for w in ("كل", "جميع", "الموردين")):
                args["supplier_name"] = candidate
        return {
            "tool": "get_supplier_debts",
            "domain": "debts",
            "args": args,
            "needs_latest_year": needs_latest_year,
            "direct_reply": None,
        }

    name_match = re.search(
        r"(?:العميل|عميل|للعميل|الزبون|زبون|للزبون)\s+(.+?)"
        r"(?=\s+(?:من\s+(?:شهر|تاريخ|\d+)|إلى|الى|حتى|بين|لشهر|في\s+شهر|شهر|خلال|لسنة|في\s+سنة|سنة|هذا\s+الشهر|الشهر|اليوم|أمس|امس)\b"
        r"|[،,؟?!]|$)",
        user_message,
    )
    if name_match:
        candidate = name_match.group(1).strip(" '\"`,،.!?؟")
        candidate = re.sub(r"\s+(?:بتفاصيله|بالتفصيل|تفاصيل|حالي|الحالي|كامل)$", "", candidate).strip()
        if candidate and not any(w in normalize_name(candidate) for w in ("كل", "جميع", "العملاء", "الزبائن")):
            args["customer_name"] = candidate

    return {
        "tool": "get_customer_debts",
        "domain": "debts",
        "args": args,
        "needs_latest_year": needs_latest_year,
        "direct_reply": None,
    }


PROFIT_WORDS = (
    "ارباح",
    "الارباح",
    "ربح",
    "الربح",
    "صافي الربح",
)

RELATIVE_DATE_WORDS = (
    "اليوم",
    "لليوم",
    "امس",
    "البارحه",
    "البارح",
    "هذا الاسبوع",
    "الاسبوع",
    "هذا الشهر",
    "الشهر الماضي",
    "هذه السنه",
    "السنه الحاليه",
)


def _extract_product_fragment(user_message: str) -> str | None:
    match = re.search(
        r"(?:المنتج|منتج|للمنتج|الصنف|صنف|للصنف|عطر)\s+(.+?)"
        r"(?=\s+(?:من\s+المورد|عند\s+المورد|للمورد|المورد|مورد|من\s+(?:شهر|تاريخ|يوم|\d)|إلى|الى|حتى|بين|لشهر|في\s+شهر|شهر|خلال|لسنة|في\s+سنة|سنة|هذا\s+الشهر|الشهر|اليوم|أمس|امس)\b"
        r"|[،,؟?!]|$)",
        user_message,
        re.IGNORECASE,
    )
    if not match:
        return None
    val = match.group(1).strip(" '\"`,،.!?؟")
    return val or None


def _extract_supplier_fragment(user_message: str) -> str | None:
    match = re.search(
        r"(?<!كل\s)(?<!لكل\s)(?:من\s+المورد|عند\s+المورد|للمورد|المورد|مورد)\s+(.+?)"
        r"(?=\s+(?:من\s+(?:شهر|تاريخ|\d+)|إلى|الى|حتى|بين|لشهر|في\s+شهر|شهر|خلال|لسنة|في\s+سنة|سنة|هذا\s+الشهر|الشهر|اليوم|أمس|امس|المنتج|منتج|للمنتج)\b"
        r"|[،,؟?!]|$)",
        user_message,
        re.IGNORECASE,
    )
    if not match:
        return None
    val = match.group(1).strip(" '\"`,،.!?؟")
    if not val or any(w in normalize_name(val) for w in ("كل", "جميع", "الموردين")):
        return None
    return val


def _extract_purchases_intent(user_message: str) -> dict:
    """Fast, deterministic extraction for purchases, product purchases, and net profit."""
    norm_msg = normalize_name(user_message).replace("ة", "ه")
    current_year = date.today().year
    explicit_year = extract_explicit_year(user_message)
    dates = extract_date_range(user_message, latest_year_fn=lambda: current_year)

    needs_latest_year = (
        explicit_year is None
        and bool(dates.get("date_from") or dates.get("date_to"))
        and not any(w in norm_msg for w in RELATIVE_DATE_WORDS)
    )

    args: dict = dict(dates)
    if needs_latest_year:
        args["needs_latest_year"] = True

    product_name = _extract_product_fragment(user_message)
    supplier_name = _extract_supplier_fragment(user_message)

    # 1) Profit queries
    if any(normalize_name(w).replace("ة", "ه") in norm_msg for w in PROFIT_WORDS):
        if product_name:
            args["product_name"] = product_name
        return {
            "tool": "get_profit_summary",
            "domain": "purchases",
            "args": args,
            "needs_latest_year": needs_latest_year,
            "direct_reply": None,
        }

    # 2) Product purchases (with optional supplier + period)
    if product_name:
        args["product_name"] = product_name
        if supplier_name:
            args["supplier_name"] = supplier_name
        return {
            "tool": "get_product_purchases_report",
            "domain": "purchases",
            "args": args,
            "needs_latest_year": needs_latest_year,
            "direct_reply": None,
        }

    # 2b) All suppliers purchases breakdown ("كل مورد قداش اخذت منه", "الموردين الذين قمت بشراء منهم", "تفصيل مشتريات الموردين")
    multi_supplier_phrases = (
        "كل مورد",
        "لكل مورد",
        "من كل مورد",
        "حسب المورد",
        "حسب الموردين",
        "تفصيل الموردين",
        "تفاصيل الموردين",
        "مشتريات الموردين",
        "تفصيل مشتريات",
        "توزيع المشتريات",
        "الموردين",
        "موردين",
        "التجار",
        "كل واحد",
        "لكل واحد",
    )
    if not supplier_name and any(normalize_name(p).replace("ة", "ه") in norm_msg for p in multi_supplier_phrases):
        args.pop("supplier_name", None)
        return {
            "tool": "get_suppliers_purchases_breakdown",
            "domain": "purchases",
            "args": args,
            "needs_latest_year": needs_latest_year,
            "direct_reply": None,
        }

    # 3) General or supplier purchases summary
    if supplier_name:
        args["supplier_name"] = supplier_name

    return {
        "tool": "get_purchases_report",
        "domain": "purchases",
        "args": args,
        "needs_latest_year": needs_latest_year,
        "direct_reply": None,
    }


def extract_intent(user_message: str) -> dict:
    """Extract normalized tool name and JSON arguments with zero DB access.

    Used by POST /extract so Perfumes_v2 executes the query directly inside Laravel.
    """
    if is_greeting(user_message):
        return {
            "tool": None,
            "domain": None,
            "args": {},
            "needs_latest_year": False,
            "direct_reply": GREETING_REPLY,
        }

    domain = select_domain(user_message)
    norm_check = normalize_name(user_message).replace("ة", "ه")
    if (
        any(w in norm_check for w in ("مشتريات", "شراء", "اشتريت", "اشترينا", "شريت", "شرينا", "اخذت", "خذيت"))
        and not re.search(r"\b(?:ديون|دين|الدين|مديونيه|مستحق|مستحقات|ذمم)\b", norm_check)
    ):
        return _extract_purchases_intent(user_message)
    if domain.name == "inventory":
        return _extract_inventory_intent(user_message)
    if domain.name == "debts":
        return _extract_debts_intent(user_message)
    if domain.name == "purchases":
        return _extract_purchases_intent(user_message)

    norm_msg = norm_check
    # Fast deterministic route for sold products & quantities report
    # e.g. "ماهي المنتجات التي بيعت في شهر 6", "ماهي الكميات التي بيعت في شهر 6 من البائع سليم"
    sold_products_verbs = ("بيعت", "انباعت", "اتباعت", "تم بيعها", "اللي انباعت", "التي بيعت", "المباعه", "المباعة")
    sold_products_nouns = ("المنتجات", "منتجات", "الاصناف", "اصناف", "الكميات", "كميات", "كميه", "الكميه")
    if (
        any(normalize_name(v).replace("ة", "ه") in norm_msg for v in sold_products_verbs)
        and any(normalize_name(n).replace("ة", "ه") in norm_msg for n in sold_products_nouns)
    ):
        current_year = date.today().year
        explicit_year = extract_explicit_year(user_message)
        dates = extract_date_range(user_message, latest_year_fn=lambda: current_year)
        needs_latest_year = (
            explicit_year is None
            and bool(dates.get("date_from") or dates.get("date_to"))
            and not any(w in norm_msg for w in RELATIVE_DATE_WORDS)
        )
        include_quantities = any(w in norm_msg for w in ("الكميات", "كميات", "الكميه", "كميه"))
        args = dict(dates)
        args["include_quantities"] = include_quantities
        if needs_latest_year:
            args["needs_latest_year"] = True
        seller_match = re.search(
            r"(?:من\s+البائع|للبائع|البائع|بائع|من\s+الكاشير|للكاشير|الكاشير|كاشير)\s+(.+?)"
            r"(?=\s+(?:من\s+(?:شهر|تاريخ|يوم|\d)|إلى|الى|حتى|بين|لشهر|في\s+شهر|شهر|خلال|لسنة|في\s+سنة|سنة|هذا\s+الشهر|الشهر|اليوم|أمس|امس|مع)\b"
            r"|[،,؟?!]|$)",
            user_message,
        )
        if seller_match:
            args["salesperson_name"] = seller_match.group(1).strip(" '\"`,،.!?؟")
        return {
            "tool": "get_sold_products_report",
            "domain": "sales",
            "args": args,
            "needs_latest_year": needs_latest_year,
            "direct_reply": None,
        }

    # Fast deterministic route for plural customer sales breakdown (e.g. "تفاصيل مبيعات العملاء لشهر 7")
    norm_msg = normalize_name(user_message).replace("ة", "ه")
    if (
        any(normalize_name(p).replace("ة", "ه") in norm_msg for p in MULTI_CUSTOMER_SALES_PHRASES)
        and any(w in norm_msg for w in ("مبيعات", "المبيعات", "باع", "اشترى", "شرى", "فواتير", "تفصيل", "تفاصيل"))
        and not any(w in norm_msg for w in ("ديون", "دين", "مديونيه", "مديونية", "مستحق"))
    ):
        current_year = date.today().year
        explicit_year = extract_explicit_year(user_message)
        dates = extract_date_range(user_message, latest_year_fn=lambda: current_year)
        needs_latest_year = (
            explicit_year is None
            and bool(dates.get("date_from") or dates.get("date_to"))
            and not any(w in norm_msg for w in RELATIVE_DATE_WORDS)
        )
        args = dict(dates)
        if needs_latest_year:
            args["needs_latest_year"] = True
        return {
            "tool": "get_customers_sales_breakdown",
            "domain": "sales",
            "args": args,
            "needs_latest_year": needs_latest_year,
            "direct_reply": None,
        }

    all_tools = discover_tools()
    allowed_tools = {t.name: t for t in all_tools.values()}
    tool_calls, metrics = call_tool_llm(user_message, list(domain.tools))

    if not tool_calls:
        fallback_text = metrics.get("content") or (
            "لم أفهم طلب التقرير المطلوب. يمكنك السؤال عن إجمالي المبيعات، "
            "تفصيل وسائل الدفع، أو مبيعات منتج محدد."
        )
        return {
            "tool": None,
            "domain": domain.name,
            "args": {},
            "needs_latest_year": False,
            "direct_reply": fallback_text,
        }

    # Placeholder year when user didn't mention a year; Laravel resolves latest DB year.
    current_year = date.today().year
    placeholder_year_fn = lambda: current_year
    explicit_year = extract_explicit_year(user_message)

    tool, arguments = _resolve_tool_and_args(
        tool_calls[0],
        allowed_tools,
        user_message,
        latest_year_fn=placeholder_year_fn,
    )

    needs_latest_year = (
        explicit_year is None
        and bool(arguments.get("date_from") or arguments.get("date_to"))
        and not any(
            w in normalize_name(user_message).replace("ة", "ه")
            for w in ("اليوم", "لليوم", "امس", "البارحه", "البارح", "هذا الاسبوع", "الاسبوع", "هذا الشهر", "الشهر الماضي", "هذه السنه", "السنه الحاليه")
        )
    )
    if needs_latest_year:
        arguments["needs_latest_year"] = True

    return {
        "tool": tool.name,
        "domain": tool.domain,
        "args": arguments,
        "needs_latest_year": needs_latest_year,
        "direct_reply": None,
    }


def chat_with_data(user_message: str, session_id: str = "default") -> tuple[str, dict | None]:
    total_start = time.perf_counter()

    # Handle pending product confirmation ("نعم" / "لا") instantly with zero LLM call.
    pending = _PENDING_CONFIRMATIONS.get(session_id)
    if pending:
        if _is_affirmative(user_message):
            _PENDING_CONFIRMATIONS.pop(session_id, None)
            tool = pending["tool"]
            args = dict(pending["arguments"])
            suggested = pending["suggested_name"]
            if "product_name" in tool.allowed_params:
                args["product_name"] = suggested
            else:
                args["product_names"] = suggested
            answer, report = _execute_tool(tool, args, pending["original_message"])
            logger.info("Confirmed pending product '%s' in %.2fs", suggested, time.perf_counter() - total_start)
            return answer, report
        if _is_negative(user_message):
            _PENDING_CONFIRMATIONS.pop(session_id, None)
            return "تم الإلغاء. يرجى كتابة اسم المنتج الصحيح.", None
        # Any other message starts a fresh turn.
        _PENDING_CONFIRMATIONS.pop(session_id, None)

    if is_greeting(user_message):
        logger.info("Handled greeting directly (no LLM call)")
        return GREETING_REPLY, None

    domain = select_domain(user_message)
    allowed_tools = {t.name: t for t in domain.tools}
    logger.info("Routed domain=%s | candidate_tools=%s", domain.name, list(allowed_tools))

    tool_calls, metrics = call_tool_llm(user_message, list(domain.tools))
    if not tool_calls:
        fallback_text = metrics.get("content") or (
            "لم أفهم طلب التقرير المطلوب. يمكنك السؤال عن إجمالي المبيعات، "
            "تفصيل وسائل الدفع، أو مبيعات منتج محدد."
        )
        logger.info("No tool call returned; replying conversationally")
        return fallback_text, None

    answers = []
    reports = []
    for tool_call in tool_calls:
        tool, arguments = _resolve_tool_and_args(
            tool_call,
            allowed_tools,
            user_message,
            latest_year_fn=fetch_latest_sales_year,
        )

        try:
            answer, report = _execute_tool(tool, arguments, user_message)
        except ClarificationNeeded as prompt:
            if prompt.suggested_name:
                _PENDING_CONFIRMATIONS[session_id] = {
                    "tool": tool,
                    "arguments": arguments,
                    "suggested_name": prompt.suggested_name,
                    "original_message": user_message,
                }
            raise

        answers.append(answer)
        reports.append(report)

    logger.info("Total request time: %.2fs", time.perf_counter() - total_start)
    payload = reports[0] if len(reports) == 1 else {"reports": reports}
    return "\n\n".join(answers), payload


def chat(user_message: str) -> str:
    answer, _ = chat_with_data(user_message)
    return answer
