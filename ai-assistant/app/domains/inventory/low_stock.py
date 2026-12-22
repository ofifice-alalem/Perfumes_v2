from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_low_stock_products",
    domain="inventory",
    schema={
        "type": "function",
        "function": {
            "name": "get_low_stock_products",
            "description": "List products that are out of stock or at/below minimum stock threshold.",
            "parameters": {
                "type": "object",
                "properties": {
                    "category": {"type": "string", "description": "Optional category name"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"category", "category_name"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=("نواقص", "النواقص", "ناقصة", "الناقصة", "منخفضة", "نافد", "نافدة"),
    priority=30,
)
