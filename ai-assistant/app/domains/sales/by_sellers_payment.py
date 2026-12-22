from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_sellers_payment_breakdown",
    domain="sales",
    schema={
        "type": "function",
        "function": {
            "name": "get_sellers_payment_breakdown",
            "description": "Breakdown of sales by payment method for ALL sellers/cashiers.",
            "parameters": {
                "type": "object",
                "properties": {
                    "m1": {"type": "integer", "description": "Start month 1-12"},
                    "m2": {"type": "integer", "description": "End month 1-12"},
                    "y": {"type": "integer", "description": "Year e.g. 2026"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"date_from", "date_to", "m1", "m2", "y"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=(
        "للبائعين",
        "البائعين",
        "كل البائعين",
        "جميع البائعين",
        "لكل بائع",
        "للكاشيرات",
        "الكاشيرات",
        "لكل كاشير",
        "بين البائعين",
        "البيع للبائعين",
        "مبيعات البائعين",
    ),
    priority=25,
)
