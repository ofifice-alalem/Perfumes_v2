from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_sales_by_payment_method",
    domain="sales",
    schema={
        "type": "function",
        "function": {
            "name": "get_sales_by_payment_method",
            "description": "Breakdown of ALL payment methods, or debts/unpaid credit (ديون/آجل).",
            "parameters": {
                "type": "object",
                "properties": {
                    "m1": {"type": "integer", "description": "Start month 1-12"},
                    "m2": {"type": "integer", "description": "End month 1-12"},
                    "y": {"type": "integer", "description": "Year e.g. 2026"},
                    "seller": {"type": "string", "description": "Salesperson"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"date_from", "date_to", "salesperson_name", "m1", "m2", "y", "seller"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=(
        "تفصيل",
        "تفاصيل",
        "حسب وسيلة الدفع",
        "وسائل الدفع",
        "طريقة الدفع",
        "طرق الدفع",
        "وسيلة الدفع",
        "نقدي",
        "بطاقة",
        "تحويل بنكي",
        "تحويل مصرفي",
        "ديون",
        "آجل",
        "اجل",
    ),
    priority=10,
)
