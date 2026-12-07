import { Crown, Shield, Sparkles, UserCheck, type LucideIcon } from 'lucide-react';

export type UserRoleKey = 'super-admin' | 'admin' | 'saler' | 'cashier' | string;

export interface UserItem {
    id: number;
    name: string;
    username: string;
    email: string | null;
    role: UserRoleKey;
    created_at?: string | null;
    has_related?: boolean;
}

export interface UserFormValues {
    name: string;
    username: string;
    email: string;
    password: string;
    role: string;
}

export interface RoleOptionMeta {
    value: 'super-admin' | 'admin' | 'saler' | 'cashier';
    label: string;
    shortLabel: string;
    desc: string;
    icon: LucideIcon;
    badgeCls: string;
    iconCls: string;
    cardCls: string;
}

export const ROLE_OPTIONS: RoleOptionMeta[] = [
    {
        value: 'super-admin',
        label: 'مدير النظام (Super Admin)',
        shortLabel: 'مدير النظام',
        desc: 'كامل الصلاحيات: إدارة المستخدمين، الإعدادات، الفترات المحاسبية، التقارير، والمبيعات.',
        icon: Crown,
        badgeCls: 'bg-destructive/12 text-destructive-text border-destructive/30',
        iconCls: 'bg-destructive/15 text-destructive-text border-destructive/35',
        cardCls:
            'bg-gradient-to-br from-destructive/[0.08] via-destructive/[0.02] to-transparent border-destructive/40 dark:border-destructive/45 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
    },
    {
        value: 'admin',
        label: 'مسؤول مبيعات ومخزون (Admin)',
        shortLabel: 'مسؤول إداري',
        desc: 'إدارة المشتريات، الأصناف، المخزون، الجرد، العملاء والموردين.',
        icon: Shield,
        badgeCls: 'bg-warning/15 text-warning border-warning/35',
        iconCls: 'bg-warning/15 text-warning border-warning/35',
        cardCls:
            'bg-gradient-to-br from-warning/[0.08] via-warning/[0.02] to-transparent border-warning/40 dark:border-warning/45 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
    },
    {
        value: 'saler',
        label: 'موظف مبيعات (Saler)',
        shortLabel: 'موظف مبيعات',
        desc: 'إجراء عمليات البيع اليومية، المرتجعات، واستعراض المنتجات المتاحة.',
        icon: UserCheck,
        badgeCls: 'bg-info/15 text-info border-info/35',
        iconCls: 'bg-info/15 text-info border-info/35',
        cardCls:
            'bg-gradient-to-br from-info/[0.08] via-info/[0.02] to-transparent border-info/40 dark:border-info/45 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
    },
    {
        value: 'cashier',
        label: 'كاشير / أمين صندوق (Cashier)',
        shortLabel: 'كاشير',
        desc: 'تحصيل الفواتير النقدية والإلكترونية وإصدار إيصالات السداد السريعة.',
        icon: Sparkles,
        badgeCls: 'bg-success/15 text-success border-success/35',
        iconCls: 'bg-success/15 text-success border-success/35',
        cardCls:
            'bg-gradient-to-br from-success/[0.08] via-success/[0.02] to-transparent border-success/40 dark:border-success/45 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
    },
];

const FALLBACK_ROLE_META: RoleOptionMeta = {
    value: 'saler',
    label: 'مستخدم قياسي',
    shortLabel: 'غير محدد',
    desc: 'مستخدم بصلاحيات مخصصة.',
    icon: UserCheck,
    badgeCls: 'bg-primary/15 text-primary border-primary/30',
    iconCls: 'bg-primary/15 text-primary border-primary/35',
    cardCls:
        'bg-gradient-to-br from-primary/[0.08] via-primary/[0.02] to-transparent border-primary/40 dark:border-primary/45 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
};

export function getRoleMeta(role: string): RoleOptionMeta {
    return ROLE_OPTIONS.find((item) => item.value === role) ?? FALLBACK_ROLE_META;
}
