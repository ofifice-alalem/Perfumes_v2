from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_supplier_debts",
    domain="debts",
    schema={
        "type": "function",
        "function": {
            "name": "get_supplier_debts",
            "description": "Supplier payables/debts: either total & top suppliers owed, or balance details for a specific supplier.",
            "parameters": {
                "type": "object",
                "properties": {
                    "supplier": {"type": "string", "description": "Optional specific supplier name"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"supplier", "supplier_name"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=("ديون الموردين", "مستحقات الموردين", "دين المورد", "الموردين", "المورد"),
    priority=30,
)
