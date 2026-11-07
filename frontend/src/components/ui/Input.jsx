import React, { forwardRef } from 'react';

export const Input = forwardRef(
  (
    {
      label,
      error,
      helperText,
      icon: Icon,
      prefix,
      suffix,
      className = '',
      id,
      type = 'text',
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-slate-700 tracking-wide"
          >
            {label}
            {props.required && <span className="text-rose-500" aria-hidden="true"> *</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {Icon && (
            <div className="absolute left-3 pointer-events-none text-slate-400">
              <Icon className="w-4 h-4" />
            </div>
          )}
          {prefix && (
            <span className="absolute left-3 text-slate-400 font-medium text-sm pointer-events-none">
              {prefix}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            type={type}
            className={`
              w-full rounded-xl bg-white border text-sm text-slate-800 placeholder-slate-400
              py-2 px-3 transition-colors duration-150
              focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500
              disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed
              ${Icon ? 'pl-9' : ''}
              ${prefix ? (String(prefix).length > 1 ? 'pl-10' : 'pl-7') : ''}
              ${suffix ? 'pr-8' : ''}
              ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : 'border-slate-300 hover:border-slate-400'}
              ${className}
            `}
            {...(type === 'number' ? { min: 0, step: 'any' } : {})}
            {...props}
          />
          {suffix && (
            <span className="absolute right-3 text-slate-400 font-medium text-xs pointer-events-none">
              {suffix}
            </span>
          )}
        </div>
        {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
        {!error && helperText && (
          <p className="text-xs text-slate-500">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

export default Input;
