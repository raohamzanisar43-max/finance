import React from 'react';

export const Badge = ({
  children,
  variant = 'default',
  size = 'md',
  dot = false,
  icon: Icon,
  className = '',
  ...props
}) => {
  // Normalize variant key
  const normalized = String(variant).toLowerCase().trim();

  const variantStyles = {
    // Status types
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',

    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',

    rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    overdue: 'bg-rose-50 text-rose-700 border-rose-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',

    ordered: 'bg-teal-50 text-teal-700 border-teal-200',
    ongoing: 'bg-teal-50 text-teal-700 border-teal-200',
    unpaid: 'bg-teal-50 text-teal-700 border-teal-200',
    info: 'bg-sky-50 text-sky-700 border-sky-200',

    // Roles
    cfo: 'bg-purple-50 text-purple-700 border-purple-200',
    manager: 'bg-blue-50 text-blue-700 border-blue-200',
    staff: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    admin: 'bg-pink-50 text-pink-700 border-pink-200',

    // Defaults
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const dotColors = {
    approved: 'bg-emerald-500',
    paid: 'bg-emerald-500',
    delivered: 'bg-emerald-500',
    active: 'bg-emerald-500',
    success: 'bg-emerald-500',
    pending: 'bg-amber-500',
    warning: 'bg-amber-500',
    rejected: 'bg-rose-500',
    overdue: 'bg-rose-500',
    danger: 'bg-rose-500',
    ordered: 'bg-teal-500',
    ongoing: 'bg-teal-500',
    unpaid: 'bg-teal-500',
    info: 'bg-sky-500',
    cfo: 'bg-purple-500',
    manager: 'bg-blue-500',
    staff: 'bg-emerald-500',
    admin: 'bg-pink-500',
    default: 'bg-slate-400',
    neutral: 'bg-slate-400',
  };

  const currentStyle = variantStyles[normalized] || variantStyles.default;
  const currentDot = dotColors[normalized] || dotColors.default;

  const sizes = {
    sm: 'text-[10px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-0.5 gap-1.5',
    lg: 'text-sm px-3 py-1 gap-2',
  };

  return (
    <span
      className={`
        inline-flex items-center font-bold tracking-wide uppercase rounded-full border
        ${currentStyle}
        ${sizes[size] || sizes.md}
        ${className}
      `}
      {...props}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${currentDot}`} />
      )}
      {Icon && <Icon className="w-3 h-3 shrink-0" />}
      <span>{children}</span>
    </span>
  );
};

export default Badge;
