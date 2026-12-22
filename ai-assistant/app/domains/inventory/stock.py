from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_product_stock",
    domain="inventory",
    schema={
        "type": "function",
        "function": {
            "name": "get_product_stock",
            "description": "Current stock for a specific product. Set detailed=true when asking for details, cost, sale price, stock value, or profit.",
            "parameters": {
                "type": "object",
                "properties": {
                    "product": {"type": "string", "description": "Product name"},
                    "detailed": {"type": "boolean", "description": "Return full cost, sale price, value, and profit details"},
                },
                "required": ["product"],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"product", "product_name", "detailed"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=("مخزون", "رصيد", "كم باقي", "متوفر"),
    priority=20,
)
