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
            "description": "Customer receivables/debts: either total & top debtors, or debt details for a specific customer, optionally for a period.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer": {"type": "string", "description": "Optional specific customer name"},
                    "m1": {"type": "integer", "description": "Optional start month 1-12"},
                    "m2": {"type": "integer", "description": "Optional end month 1-12"},
                    "y": {"type": "integer", "description": "Optional year e.g. 2026"},
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    allowed_params=frozenset({"customer", "customer_name", "date_from", "date_to", "m1", "m2", "y"}),
    handler=_api_only_handler,
    formatter=_api_only_formatter,
    keywords=("ديون العملاء", "دين العميل", "مديونية", "العملاء"),
    priority=20,
)
