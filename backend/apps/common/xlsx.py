"""
Finance Portal — Excel workbook builder used for import templates and exports.

Lays sheets out like the paper registers the finance team already uses: a navy
title banner, an optional sub-title, a styled column-heading row, bordered data
rows and a "Grand Total" row with live SUM formulas.
"""
import datetime
import io

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

NAVY = '002060'
HEADER_BLUE = '4472C4'
TOTAL_FILL = 'D9D2E9'
MONEY_FORMAT = '#,##0.00;[Red]-#,##0.00'
DATE_FORMAT = 'dd-mmm-yyyy'


def build_workbook(headers, rows, *, title=None, subtitle=None, sum_columns=(), label_column=1,
                   info_line=False, sheet_name='Sheet1'):
    """
    headers         list of column titles
    rows            list of lists aligned with headers (dates may be datetime.date, numbers real numbers)
    sum_columns     0-based column indexes that get a SUM in the Grand Total row
    label_column    0-based column that holds the "Grand Total" label
    info_line       add the "Name: ... Month: ..." line used by the expense register
    """
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_name[:31]
    width = len(headers)
    thin = Side(style='thin', color='7F7F7F')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    navy = PatternFill('solid', fgColor=NAVY)

    row = 1
    if title:
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=width)
        cell = ws.cell(row=row, column=1, value=title)
        cell.font = Font(bold=True, italic=bool(subtitle), size=14, color='FFFFFF')
        cell.alignment = Alignment(horizontal='center', vertical='center')
        for col in range(1, width + 1):
            ws.cell(row=row, column=col).fill = navy
        ws.row_dimensions[row].height = 24
        row += 1
    if subtitle:
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=width)
        cell = ws.cell(row=row, column=1, value=subtitle)
        cell.font = Font(bold=True, italic=True, size=12, color='FFFFFF')
        cell.alignment = Alignment(horizontal='center', vertical='center')
        for col in range(1, width + 1):
            ws.cell(row=row, column=col).fill = navy
        ws.row_dimensions[row].height = 20
        row += 1
    if info_line:
        ws.cell(row=row, column=1, value='Name:').font = Font(italic=True, size=12)
        ws.cell(row=row, column=max(3, width // 2), value='Month:').font = Font(italic=True, size=12)
        row += 1

    header_row = row
    for col, header in enumerate(headers, start=1):
        cell = ws.cell(row=header_row, column=col, value=header)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = PatternFill('solid', fgColor=HEADER_BLUE)
        cell.border = border
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        ws.column_dimensions[get_column_letter(col)].width = max(13, min(38, len(str(header)) * 0.9 + 4))
    ws.row_dimensions[header_row].height = 36

    first_data = header_row + 1
    row = header_row
    for values in rows:
        row += 1
        for col, value in enumerate(values, start=1):
            if value == '' or value is None:
                value = None
            cell = ws.cell(row=row, column=col, value=value)
            cell.border = border
            if isinstance(value, (datetime.date, datetime.datetime)):
                cell.number_format = DATE_FORMAT
                cell.alignment = Alignment(horizontal='center')
            elif isinstance(value, (int, float)) and (col - 1) in sum_columns:
                cell.number_format = MONEY_FORMAT
    last_data = row if rows else header_row

    if sum_columns:
        total_row = last_data + 1
        for col in range(1, width + 1):
            cell = ws.cell(row=total_row, column=col)
            cell.fill = PatternFill('solid', fgColor=TOTAL_FILL)
            cell.border = border
            cell.font = Font(bold=True)
        label = ws.cell(row=total_row, column=label_column + 1, value='Grand Total')
        label.alignment = Alignment(horizontal='center')
        for index in sum_columns:
            letter = get_column_letter(index + 1)
            cell = ws.cell(row=total_row, column=index + 1)
            cell.value = f'=SUM({letter}{first_data}:{letter}{max(last_data, first_data)})' if rows else 0
            cell.number_format = MONEY_FORMAT

    ws.freeze_panes = ws.cell(row=first_data, column=1)
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
