from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_product_purchases_report",
    domain="purchases",
    schema={
        "type": "function",
        "function": {
            "name": "get_product_purchases_report",
            "description": "Purchases of a specific product with quantity & total cost per supplier, optionally filtered by supplier or period.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product": {"type": "string", "description": "Product name"},
                    "supplier": {"type": "string", "description": "Optional supplier name"},
                    "m1": {"type": "integer", "description": "Start month 1-12"},
                    "m2": {"type": "integer", "description": "End month 1-12"},
                    "y": {"type": "integer", "description": "Year e.g. 2026"},
                },
                "required": ["product"],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"date_from", "date_to", "product_name", "supplier_name", "m1", "m2", "y", "product", "supplier"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=("مشتريات المنتج", "مشتريات منتج", "شراء المنتج"),
    priority=25,
)
