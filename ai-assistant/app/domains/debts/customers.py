from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_customer_debts",
    domain="debts",
    schema={
        "type": "function",
        "function": {
            "name": "get_customer_debts",
            "description": "Customer receivables/debts: either total & top debtors, or debt details for a specific customer.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer": {"type": "string", "description": "Optional specific customer name"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"customer", "customer_name"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=("ديون العملاء", "دين العميل", "مديونية", "العملاء"),
    priority=20,
)
