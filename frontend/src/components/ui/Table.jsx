import React from 'react';

export const TableContainer = ({ children, className = '', ...props }) => {
  return (
    <div
      className={`w-full overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-sm ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const Table = ({ children, className = '', ...props }) => {
  return (
    <table
      className={`w-full border-collapse text-left text-sm ${className}`}
      {...props}
    >
      {children}
    </table>
  );
};

export const TableHead = ({ children, className = '', ...props }) => {
  return (
    <thead
      className={`bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider ${className}`}
      {...props}
    >
      {children}
    </thead>
  );
};

export const TableHeader = ({
  children,
  className = '',
  align = 'left',
  ...props
}) => {
  const alignClass =
    align === 'right'
      ? 'text-right'
      : align === 'center'
      ? 'text-center'
      : 'text-left';

  return (
    <th
      className={`py-3.5 px-4 font-bold ${alignClass} ${className}`}
      {...props}
    >
      {children}
    </th>
  );
};

export const TableFooter = ({ children, className = '', ...props }) => {
  return (
    <tfoot
      className={`bg-slate-100 border-t-2 border-slate-300 text-sm font-extrabold text-slate-900 ${className}`}
      {...props}
    >
      {children}
    </tfoot>
  );
};

export const TableBody = ({ children, className = '', ...props }) => {
  return (
    <tbody className={`divide-y divide-slate-100 ${className}`} {...props}>
      {children}
    </tbody>
  );
};

export const TableRow = ({
  children,
  className = '',
  hover = true,
  onClick,
  ...props
}) => {
  return (
    <tr
      onClick={onClick}
      className={`
        ${hover ? 'hover:bg-slate-50/70 transition-colors' : ''}
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      {...props}
    >
      {children}
    </tr>
  );
};

export const TableCell = ({
  children,
  className = '',
  align = 'left',
  ...props
}) => {
  const alignClass =
    align === 'right'
      ? 'text-right'
      : align === 'center'
      ? 'text-center'
      : 'text-left';

  return (
    <td
      className={`py-3.5 px-4 text-slate-700 align-middle ${alignClass} ${className}`}
      {...props}
    >
      {children}
    </td>
  );
};

export default Table;
