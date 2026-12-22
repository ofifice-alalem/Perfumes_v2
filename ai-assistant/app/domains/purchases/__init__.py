"""Purchases & Profits domain manifest."""

from app.core.base import DomainDefinition
from app.domains.purchases.by_product import TOOL as PRODUCT_PURCHASES_TOOL
from app.domains.purchases.profit import TOOL as PROFIT_TOOL
from app.domains.purchases.summary import TOOL as PURCHASES_SUMMARY_TOOL


DOMAIN = DomainDefinition(
    name="purchases",
    description="المشتريات ومشتريات المنتجات حسب المورد وتحليل صافي الأرباح",
    keywords=(
        "مشتريات",
        "المشتريات",
        "فواتير الشراء",
        "فاتورة شراء",
        "اشترينا",
        "شراء",
        "ارباح",
        "أرباح",
        "الارباح",
        "الأرباح",
        "صافي الربح",
        "الربح",
        "ربح",
    ),
    default_tool=PURCHASES_SUMMARY_TOOL.name,
    priority=18,
    tools=(
        PROFIT_TOOL,
        PRODUCT_PURCHASES_TOOL,
        PURCHASES_SUMMARY_TOOL,
    ),
)

TOOLS = DOMAIN.tools
