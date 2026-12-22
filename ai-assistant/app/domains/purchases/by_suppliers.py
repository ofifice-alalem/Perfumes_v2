from app.core.base import ToolDefinition


def _api_only_handler(arguments: dict, user_message: str):
    raise RuntimeError("Direct SQL execution is disabled; use Perfumes_v2 API via app.api_client.")


def _api_only_formatter(result, filters: dict) -> str:
    return ""


TOOL = ToolDefinition(
    name="get_suppliers_purchases_breakdown",
    domain="purchases",
    schema={
        "type": "function",
        "function": {
            "name": "get_suppliers_purchases_breakdown",
            "description": "Breakdown of purchases grouped by supplier (invoice count, total purchases, paid, remaining due), optionally filtered by period.",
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
    keywords=("مشتريات الموردين", "تفصيل الموردين", "كل مورد", "من كل مورد", "لكل مورد", "حسب الموردين"),
    priority=28,
)
