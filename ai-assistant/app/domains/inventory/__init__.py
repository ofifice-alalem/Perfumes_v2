"""Inventory domain manifest: product stock levels, detailed valuation/profit, and low-stock alerts."""

from app.core.base import DomainDefinition
from app.domains.inventory.low_stock import TOOL as LOW_STOCK_TOOL
from app.domains.inventory.stock import TOOL as STOCK_TOOL


DOMAIN = DomainDefinition(
    name="inventory",
    description="المخزون والأرصدة الحالية ونواقص المنتجات وتفاصيل التكلفة وقيمة الرصيد",
    keywords=(
        "مخزون",
        "المخزون",
        "رصيد",
        "الرصيد",
        "نواقص",
        "النواقص",
        "ناقصة",
        "الناقصة",
        "ناقص",
        "نافد",
        "نافدة",
        "منخفضة",
        "كم باقي",
        "باقي من",
        "متوفر من",
        "الكمية المتوفرة",
        "تفاصيل المنتج",
        "تفاصيل الصنف",
        "بتفاصيله",
    ),
    default_tool=STOCK_TOOL.name,
    priority=20,
    tools=(
        LOW_STOCK_TOOL,
        STOCK_TOOL,
    ),
)

TOOLS = DOMAIN.tools
