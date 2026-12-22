from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_sales_report",
    domain="sales",
    schema={
        "type": "function",
        "function": {
            "name": "get_sales_report",
            "description": "Sales summary (totals, count, paid, due, avg). Use when filtering by one payment method, seller, customer, or category.",
            "parameters": {
                "type": "object",
                "properties": {
                    "m1": {"type": "integer", "description": "Start month 1-12"},
                    "m2": {"type": "integer", "description": "End month 1-12"},
                    "y": {"type": "integer", "description": "Year e.g. 2026"},
                    "seller": {"type": "string", "description": "Salesperson"},
                    "customer": {"type": "string", "description": "Customer"},
                    "payment": {"type": "string", "description": "Payment method"},
                    "category": {"type": "string", "description": "Category"},
                    "product": {"type": "string", "description": "Product name"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset(
        {
            "date_from",
            "date_to",
            "salesperson_name",
            "customer_name",
            "payment_method_name",
            "category_name",
            "product_names",
            "m1",
            "m2",
            "y",
            "seller",
            "customer",
            "payment",
            "category",
            "product",
        }
    ),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=(),
    priority=0,
)
