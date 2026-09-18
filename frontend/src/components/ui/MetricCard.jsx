import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export const MetricCard = ({
  title,
  value,
  subtext,
  icon: Icon,
  trend,
  trendUp = true,
  color = 'emerald',
  onClick,
  className = '',
  ...props
}) => {
  const colorMap = {
    emerald: {
      glow: 'rgba(16, 185, 129, 0.08)',
      iconBg: 'from-emerald-400 to-emerald-600 shadow-emerald-500/25',
      trendText: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
    brand: {
      glow: 'rgba(14, 165, 233, 0.08)',
      iconBg: 'from-brand-400 to-brand-600 shadow-brand-500/25',
      trendText: 'text-brand-700 bg-brand-50 border-brand-200',
    },
    teal: {
      glow: 'rgba(20, 184, 166, 0.08)',
      iconBg: 'from-teal-400 to-teal-600 shadow-teal-500/25',
      trendText: 'text-teal-700 bg-teal-50 border-teal-200',
    },
    amber: {
      glow: 'rgba(245, 158, 11, 0.08)',
      iconBg: 'from-amber-400 to-amber-600 shadow-amber-500/25',
      trendText: 'text-amber-700 bg-amber-50 border-amber-200',
    },
    rose: {
      glow: 'rgba(244, 63, 94, 0.08)',
      iconBg: 'from-rose-400 to-rose-600 shadow-rose-500/25',
      trendText: 'text-rose-700 bg-rose-50 border-rose-200',
    },
    violet: {
      glow: 'rgba(139, 92, 246, 0.08)',
      iconBg: 'from-violet-400 to-violet-600 shadow-violet-500/25',
      trendText: 'text-violet-700 bg-violet-50 border-violet-200',
    },
  };

  const scheme = colorMap[color] || colorMap.emerald;

  return (
    <div
      onClick={onClick}
      style={{ '--kpi-glow': scheme.glow }}
      className={`
        relative overflow-hidden bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm
        hover:shadow-md hover:-translate-y-0.5 transition-all duration-200
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      {...props}
    >
      {/* Decorative corner glow */}
      <div
        className="pointer-events-none absolute -right-10 -top-10 w-32 h-32 rounded-full blur-2xl"
        style={{ background: scheme.glow }}
      />

      <div className="relative flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          {title}
        </span>
        {Icon && (
          <div
            className={`w-10 h-10 rounded-xl bg-gradient-to-br ${scheme.iconBg} shadow-md flex items-center justify-center text-white`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      <div className="relative mt-3">
        <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-mono">
          {value}
        </span>
      </div>

      {(trend || subtext) && (
        <div className="relative mt-2.5 flex items-center gap-2 flex-wrap text-xs">
          {trend && (
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-bold border text-[11px] ${
                trendUp
                  ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                  : 'text-rose-700 bg-rose-50 border-rose-200'
              }`}
            >
              {trendUp ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {trend}
            </span>
          )}
          {subtext && (
            <span className="text-slate-500 text-[11px] truncate">{subtext}</span>
          )}
        </div>
      )}
    </div>
  );
};

export default MetricCard;
