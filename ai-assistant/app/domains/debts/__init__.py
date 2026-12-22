"""Debts domain manifest: customer receivables and supplier payables."""

from app.core.base import DomainDefinition
from app.domains.debts.customers import TOOL as CUSTOMER_DEBTS_TOOL
from app.domains.debts.suppliers import TOOL as SUPPLIER_DEBTS_TOOL


DOMAIN = DomainDefinition(
    name="debts",
    description="ديون العملاء ومستحقات الموردين وأرصدة الحسابات",
    keywords=(
        "ديون العملاء",
        "ديون الزبائن",
        "دين العميل",
        "دين الزبون",
        "ديون عميل",
        "دين عميل",
        "مديونية",
        "مديونيه",
        "اكثر العملاء",
        "أكثر العملاء",
        "حساب العميل",
        "ديون الموردين",
        "مستحقات الموردين",
        "دين المورد",
        "دين مورد",
        "مستحقات المورد",
        "حساب المورد",
        "بالمورد",
        "بالعميل",
        "الدين",
        "ديون",
        "دين ",
        "مستحقات",
        "ذمم",
    ),
    default_tool=CUSTOMER_DEBTS_TOOL.name,
    priority=25,
    tools=(
        SUPPLIER_DEBTS_TOOL,
        CUSTOMER_DEBTS_TOOL,
    ),
)

TOOLS = DOMAIN.tools
