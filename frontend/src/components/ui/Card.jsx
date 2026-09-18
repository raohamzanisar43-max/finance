import React from 'react';

export const Card = ({
  children,
  hoverable = false,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`
        bg-white border border-slate-200/80 rounded-2xl shadow-sm
        ${hoverable ? 'hover:border-slate-300 hover:shadow-md transition-all duration-200' : ''}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({
  children,
  className = '',
  action,
  ...props
}) => {
  return (
    <div
      className={`p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      {...props}
    >
      <div className="space-y-1">{children}</div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
};

export const CardTitle = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <h3
      className={`text-base font-bold text-slate-900 tracking-tight flex items-center gap-2 ${className}`}
      {...props}
    >
      {children}
    </h3>
  );
};

export const CardDescription = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <p
      className={`text-xs text-slate-500 font-medium ${className}`}
      {...props}
    >
      {children}
    </p>
  );
};

export const CardContent = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div className={`p-5 sm:p-6 ${className}`} {...props}>
      {children}
    </div>
  );
};

export const CardFooter = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`p-4 sm:p-6 bg-slate-50/50 border-t border-slate-100 rounded-b-2xl flex items-center justify-between gap-3 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
