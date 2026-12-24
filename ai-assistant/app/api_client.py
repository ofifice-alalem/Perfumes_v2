import logging

import httpx

from app.config import get_perfumes_api_token, get_perfumes_api_url
from app.core.base import ClarificationNeeded


logger = logging.getLogger(__name__)

TOOL_ENDPOINTS: dict[str, str] = {
    "get_sales_report": "/api/ai/reports/sales-summary",
    "get_sales_by_payment_method": "/api/ai/reports/sales-by-payment",
    "get_product_sales_report": "/api/ai/reports/product-sales",
    "get_sellers_payment_breakdown": "/api/ai/reports/sellers-payment-breakdown",
    "get_customers_sales_breakdown": "/api/ai/reports/customers-sales-breakdown",
    "get_sold_products_report": "/api/ai/reports/sold-products",
    "get_product_stock": "/api/ai/reports/product-stock",
    "get_low_stock_products": "/api/ai/reports/low-stock",
    "get_customer_debts": "/api/ai/reports/customer-debts",
    "get_supplier_debts": "/api/ai/reports/supplier-debts",
    "get_purchases_report": "/api/ai/reports/purchases-summary",
    "get_suppliers_purchases_breakdown": "/api/ai/reports/suppliers-purchases-breakdown",
    "get_product_purchases_report": "/api/ai/reports/product-purchases",
    "get_profit_summary": "/api/ai/reports/profit-summary",
}


def _headers() -> dict[str, str]:
    headers = {"Accept": "application/json", "Content-Type": "application/json"}
    token = get_perfumes_api_token()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def fetch_latest_sales_year(timeout: float = 10.0) -> int | None:
    """Fetch the latest non-deleted invoice year from Perfumes_v2 API."""
    url = f"{get_perfumes_api_url()}/api/ai/meta/latest-year"
    try:
        with httpx.Client(timeout=timeout) as client:
            resp = client.get(url, headers=_headers())
            resp.raise_for_status()
            data = resp.json()
            year = data.get("latest_year")
            return int(year) if year is not None else None
    except Exception as exc:
        logger.warning("Failed to fetch latest_year from Perfumes_v2 API: %s", exc)
        return None


def call_report_api(tool_name: str, arguments: dict, timeout: float = 30.0) -> tuple[str, dict]:
    """Send extracted JSON arguments to Perfumes_v2 API instead of running raw SQL."""
    endpoint = TOOL_ENDPOINTS.get(tool_name)
    if not endpoint:
        raise ValueError(f"Unsupported report tool for API dispatch: {tool_name}")

    url = f"{get_perfumes_api_url()}{endpoint}"
    logger.info("Calling Perfumes_v2 API: POST %s | args=%s", endpoint, arguments)

    with httpx.Client(timeout=timeout) as client:
        resp = client.post(url, headers=_headers(), json=arguments)
        resp.raise_for_status()
        payload = resp.json()

    if payload.get("status") == "clarification":
        raise ClarificationNeeded(
            payload.get("message", "يرجى توضيح اسم المنتج."),
            suggested_name=payload.get("suggested_name"),
        )

    answer = payload.get("answer", "")
    data = {
        "tool": payload.get("tool", tool_name),
        "domain": "sales",
        "filters": payload.get("filters", arguments),
        "result": payload.get("result"),
    }
    if "payments" in payload:
        data["payments"] = payload["payments"]

    return answer, data
