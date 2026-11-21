"""
Finance Portal — data assistant engine.

Answers questions about THIS system's data only (expenses, budgets, projects,
revenue, payroll, invoices, approvals), in English or Roman Urdu. Everything is
computed from the database at question time, so numbers are never made up, and
anything outside the portal's data is politely declined.

It deliberately uses a deterministic intent engine rather than a free-form LLM:
answers are exact, auditable and cannot leak or invent data.
"""
import datetime
import re
from decimal import Decimal

from django.db.models import Count, Sum

from apps.budgeting.models import Budget
from apps.expenses.models import Expense, Reimbursement
from apps.payroll.models import PayrollEntry
from apps.procurement.models import Procurement, VendorInvoice
from apps.projects.models import ClientInvoice, Project

# ─── Language ───────────────────────────────────────────────────────────────
URDU_MARKERS = {
    'kitna', 'kitni', 'kitne', 'hua', 'howa', 'hai', 'hain', 'kon', 'kaun', 'konse', 'konsay', 'kaunse',
    'batao', 'btao', 'bataye', 'dikhao', 'baqi', 'baki', 'bakaya', 'bkaiya', 'bacha', 'bachay', 'chal',
    'rahe', 'raha', 'rahi', 'mujhe', 'kharcha', 'kharch', 'kharche', 'aamdani', 'amdani', 'tankhwah',
    'tankhah', 'kamai', 'nafa', 'munafa', 'nuksan', 'zara', 'sab', 'wala', 'wali', 'mein', 'mai', 'ka', 'ki', 'ke',
}
URDU_SCRIPT = re.compile(r'[؀-ۿ]')


def is_urdu(text):
    if URDU_SCRIPT.search(text):
        return True
    words = set(re.findall(r'[a-z]+', text.lower()))
    # "ka/ki/ke/mein" alone are weak; need a stronger marker as well.
    strong = words & (URDU_MARKERS - {'ka', 'ki', 'ke', 'mein', 'mai', 'sab', 'zara'})
    return bool(strong)


# ─── Formatting ─────────────────────────────────────────────────────────────
def pkr(value):
    """Rs 4,20,00,000 — Pakistani/Indian digit grouping."""
    n = int(round(float(value or 0)))
    sign = '-' if n < 0 else ''
    digits = str(abs(n))
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        digits = ','.join(groups + [tail])
    return f'{sign}Rs {digits}'


def payroll_cost(qs):
    return total(qs, 'gross_salary') + total(qs, 'allowances')


def total(qs, field):
    return qs.aggregate(t=Sum(field))['t'] or Decimal('0')


# ─── Intent keywords ────────────────────────────────────────────────────────
KEYWORDS = {
    'projects':  ['project', 'projects', 'prj', 'پروجیکٹ', 'منصوبے'],
    'expenses':  ['expense', 'expenses', 'kharcha', 'kharch', 'kharche', 'akhrajat', 'spend', 'spent', 'spending',
                  'cost', 'costs', 'خرچ', 'اخراجات'],
    'budget':    ['budget', 'budgets', 'bajet', 'بجٹ'],
    'remaining': ['remaining', 'left', 'baqi', 'baki', 'bakaya', 'bkaiya', 'bacha', 'bachay', 'balance', 'باقی'],
    'revenue':   ['revenue', 'income', 'aamdani', 'amdani', 'kamai', 'received', 'client', 'clients', 'آمدنی'],
    'profit':    ['profit', 'loss', 'nafa', 'munafa', 'nuksan', 'margin', 'نفع', 'نقصان'],
    'payroll':   ['payroll', 'salary', 'salaries', 'tankhwah', 'tankhah', 'تنخواہ'],
    'approvals': ['approval', 'approvals', 'pending', 'manzoor', 'mansoor', 'approve'],
    'vendor':    ['vendor', 'vendors', 'invoice', 'invoices', 'payable', 'payables', 'overdue', 'bill', 'bills', 'due'],
    'reimb':     ['reimbursement', 'reimbursements', 'claim', 'claims'],
    'procure':   ['procurement', 'purchase', 'purchases', 'order', 'orders'],
    'running':   ['running', 'ongoing', 'active', 'chal', 'chalrahe', 'current', 'live'],
    'help':      ['help', 'madad', 'kya kar', 'what can you', 'hello', 'hi', 'salam', 'assalam', 'hey', 'مدد'],
}


def tokens(text):
    return re.findall(r"[a-z0-9؀-ۿ]+", text.lower())


def has(words, key):
    return any(k in words for k in KEYWORDS[key])


# ─── Period parsing ─────────────────────────────────────────────────────────
def parse_period(text, today):
    t = text.lower()
    first = today.replace(day=1)
    if any(k in t for k in ('last month', 'pichle mahine', 'pichlay mahine', 'guzishta mahine', 'pichla mahina')):
        end = first - datetime.timedelta(days=1)
        return end.replace(day=1), end, 'last month', 'pichle mahine'
    if any(k in t for k in ('this month', 'is mahine', 'iss mahine', 'is mahinay', 'current month', 'is month')):
        return first, today, 'this month', 'is mahine'
    if any(k in t for k in ('this year', 'is saal', 'iss saal', 'is sal', 'current year')):
        return today.replace(month=1, day=1), today, 'this year', 'is saal'
    if any(k in t for k in ('today', 'aaj')):
        return today, today, 'today', 'aaj'
    return None


# ─── Entity matching ────────────────────────────────────────────────────────
def find_names(message, candidates):
    found = []
    low = message.lower()
    for name in {c for c in candidates if c}:
        if re.search(r'(?<![a-z0-9])' + re.escape(name.lower()) + r'(?![a-z0-9])', low):
            found.append(name)
    return sorted(found, key=len, reverse=True)


def entities(message):
    departments = set(Expense.objects.values_list('department', flat=True)) | \
        set(Project.objects.values_list('department', flat=True)) | \
        set(PayrollEntry.objects.values_list('department', flat=True)) | \
        set(Budget.objects.filter(budget_type='department').values_list('name', flat=True))
    locations = set(Expense.objects.values_list('location', flat=True)) | \
        set(Project.objects.values_list('location', flat=True)) | \
        set(Budget.objects.filter(budget_type='location').values_list('name', flat=True))
    projects = set(Project.objects.values_list('name', flat=True)) | \
        set(Budget.objects.filter(budget_type='project').values_list('name', flat=True))
    categories = [c for c, _ in Expense.CATEGORY_CHOICES]
    return {
        'department': (find_names(message, departments) or [None])[0],
        'location': (find_names(message, locations) or [None])[0],
        'project': (find_names(message, projects) or [None])[0],
        'category': (find_names(message, categories) or [None])[0],
    }


# ─── Spend model (identical to what the Budgeting page shows) ───────────────
def spend_for(kind, name):
    """Approved expenses + approved procurement (+ payroll for dept/location)."""
    exp_q = Expense.objects.filter(status='Approved')
    prc_q = Procurement.objects.filter(cfo_approval='Approved')
    pay_q = PayrollEntry.objects.all()
    if kind == 'department':
        exp_q, prc_q, pay_q = exp_q.filter(department=name), prc_q.filter(department=name), pay_q.filter(department=name)
    elif kind == 'location':
        exp_q, prc_q, pay_q = exp_q.filter(location=name), prc_q.filter(location=name), pay_q.filter(location=name)
    elif kind == 'project':
        exp_q, prc_q, pay_q = exp_q.filter(project=name), prc_q.filter(project=name), pay_q.none()
    exp, prc, pay = total(exp_q, 'amount'), total(prc_q, 'estimated_cost'), payroll_cost(pay_q)
    return exp, prc, pay, exp + prc + pay


def company_totals():
    exp = total(Expense.objects.filter(status='Approved'), 'amount')
    prc = total(Procurement.objects.filter(cfo_approval='Approved'), 'estimated_cost')
    pay = payroll_cost(PayrollEntry.objects.all())
    rev = total(ClientInvoice.objects.all(), 'amount')
    return exp, prc, pay, exp + prc + pay, rev


# ─── Answer builders (each returns text; `ur` selects Roman Urdu) ───────────
def tr(ur, en, urdu):
    return urdu if ur else en


def answer_expenses(msg, ent, today, ur):
    qs = Expense.objects.all()
    scope = []
    for key, field in (('department', 'department'), ('location', 'location'),
                       ('project', 'project'), ('category', 'category')):
        if ent[key]:
            qs = qs.filter(**{field: ent[key]})
            scope.append(ent[key])
    period = parse_period(msg, today)
    if period:
        start, end, label_en, label_ur = period
        qs = qs.filter(expense_date__gte=start, expense_date__lte=end)
        scope.append(tr(ur, label_en, label_ur))

    rows = {s: qs.filter(status=s).aggregate(t=Sum('amount'), c=Count('id')) for s in ('Approved', 'Pending', 'Rejected')}
    if not any(r['c'] for r in rows.values()):
        return tr(ur, 'No expenses found' + (f' for {", ".join(scope)}' if scope else '') + '.',
                  'Koi expense nahi mila' + (f' ({", ".join(scope)})' if scope else '') + '.')

    head = tr(ur, 'Expenses', 'Expenses') + (f' ({", ".join(scope)})' if scope else '')
    a, p, r = rows['Approved'], rows['Pending'], rows['Rejected']
    lines = [
        f"**{head}**",
        tr(ur, f"• Approved: {pkr(a['t'])} ({a['c']} entries)", f"• Approved: {pkr(a['t'])} ({a['c']} entries)"),
        tr(ur, f"• Pending approval: {pkr(p['t'])} ({p['c']} entries)", f"• Pending (approval baqi): {pkr(p['t'])} ({p['c']} entries)"),
        tr(ur, f"• Rejected: {pkr(r['t'])} ({r['c']} entries)", f"• Rejected: {pkr(r['t'])} ({r['c']} entries)"),
    ]
    if not scope and not ent.get('_staff'):
        exp, prc, pay, cost, _ = company_totals()
        lines.append(tr(ur,
                        f"Total company cost (approved expenses + procurement + payroll): {pkr(cost)}",
                        f"Company ka kul kharcha (expenses + procurement + payroll): {pkr(cost)}"))
    return '\n'.join(lines)


def answer_remaining(msg, ent, today, ur):
    lines = [tr(ur, '**Budget remaining**', '**Budget mein kitna baqi hai**')]
    named = [(k, ent[k]) for k in ('department', 'location', 'project') if ent[k]]
    budgets = Budget.objects.all()
    if not budgets.exists():
        return tr(ur, 'No budgets have been set up yet.', 'Abhi koi budget set nahi hai.')

    def line(b):
        _, _, _, spent = spend_for(b.budget_type, b.name)
        left = b.amount - spent
        flag = tr(ur, ' ⚠ over budget', ' ⚠ budget se zyada') if left < 0 else ''
        return (f"• {b.budget_type.title()} – {b.name}: limit {pkr(b.amount)}, "
                f"{tr(ur, 'spent', 'kharch')} {pkr(spent)}, "
                f"{tr(ur, 'remaining', 'baqi')} {pkr(left)}{flag}")

    if named:
        shown = 0
        for kind, name in named:
            for b in budgets.filter(budget_type=kind, name=name):
                lines.append(line(b))
                shown += 1
        if not shown:
            return tr(ur, f"No budget is set for {named[0][1]}.", f"{named[0][1]} ka budget set nahi hai.")
        return '\n'.join(lines)

    for kind in ('department', 'location', 'project'):
        group = list(budgets.filter(budget_type=kind))
        if not group:
            continue
        limit = sum((b.amount for b in group), Decimal('0'))
        spent = sum((spend_for(kind, b.name)[3] for b in group), Decimal('0'))
        over = [b.name for b in group if spend_for(kind, b.name)[3] > b.amount]
        lines.append(
            f"• {kind.title()} budgets: {tr(ur, 'limit', 'limit')} {pkr(limit)}, "
            f"{tr(ur, 'spent', 'kharch')} {pkr(spent)}, {tr(ur, 'remaining', 'baqi')} {pkr(limit - spent)}"
            + (tr(ur, f" (over budget: {', '.join(over)})", f" (budget se zyada: {', '.join(over)})") if over else ''))
    lines.append(tr(ur, 'Ask e.g. "budget remaining for Engineering" for one line item.',
                    'Kisi ek ka poochne ke liye likhein: "Engineering ka budget kitna baqi hai".'))
    return '\n'.join(lines)


def answer_projects(msg, ent, today, ur):
    wanted = Project.objects.all()
    running_only = has(set(tokens(msg)), 'running') or not ent['project']
    if ent['project']:
        wanted = wanted.filter(name=ent['project'])
    elif running_only:
        wanted = wanted.filter(status='Ongoing')
    wanted = list(wanted.order_by('name'))
    if not wanted:
        return tr(ur, 'No matching projects found.', 'Koi project nahi mila.')

    if ent['project']:
        head = tr(ur, '**Project details**', '**Project ki tafseel**')
    else:
        head = tr(ur, f'**Running projects ({len(wanted)})**', f'**Chal rahe projects ({len(wanted)})**')
    lines = [head]
    for p in wanted:
        if ent.get('_staff'):
            lines.append(f"• {p.name} [{p.status}]")   # staff: names and status only
            continue
        exp, prc, _, spent = spend_for('project', p.name)
        rev = total(ClientInvoice.objects.filter(linked_project=p.name), 'amount')
        left = p.target_budget - spent
        lines.append(
            f"• {p.name} [{p.status}] – {tr(ur, 'budget', 'budget')} {pkr(p.target_budget)}, "
            f"{tr(ur, 'spent', 'kharch')} {pkr(spent)}, {tr(ur, 'remaining', 'baqi')} {pkr(left)}, "
            f"{tr(ur, 'revenue', 'revenue')} {pkr(rev)}")
    return '\n'.join(lines)


def answer_revenue(msg, ent, today, ur):
    qs = ClientInvoice.objects.all()
    if ent['project']:
        qs = qs.filter(linked_project=ent['project'])
    n = qs.count()
    if not n:
        return tr(ur, 'No client revenue recorded yet.', 'Abhi tak koi client revenue record nahi hui.')
    scope = f" ({ent['project']})" if ent['project'] else ''
    return tr(ur, f"**Client revenue{scope}**: {pkr(total(qs, 'amount'))} from {n} payments.",
              f"**Client revenue{scope}**: {pkr(total(qs, 'amount'))} ({n} payments).")


def answer_profit(msg, ent, today, ur):
    exp, prc, pay, cost, rev = company_totals()
    net = rev - cost
    margin = f"{(net / rev * 100):.1f}%" if rev else '—'
    return '\n'.join([
        tr(ur, '**Profit & loss**', '**Nafa / Nuksan**'),
        f"• Revenue: {pkr(rev)}",
        f"• {tr(ur, 'Total cost', 'Kul kharcha')}: {pkr(cost)} (expenses {pkr(exp)}, procurement {pkr(prc)}, payroll {pkr(pay)})",
        f"• {tr(ur, 'Net', 'Net nafa/nuksan')}: {pkr(net)} ({tr(ur, 'margin', 'margin')} {margin})",
    ])


def answer_payroll(msg, ent, today, ur):
    qs = PayrollEntry.objects.all()
    if ent['department']:
        qs = qs.filter(department=ent['department'])
    n = qs.count()
    if not n:
        return tr(ur, 'No payroll entries found.', 'Koi payroll entry nahi mili.')
    scope = f" ({ent['department']})" if ent['department'] else ''
    return tr(ur,
              f"**Payroll{scope}**: earnings {pkr(payroll_cost(qs))}, net payable {pkr(total(qs, 'net_salary'))} for {n} employees.",
              f"**Payroll{scope}**: kul tankhwah {pkr(payroll_cost(qs))}, net ada karni hai {pkr(total(qs, 'net_salary'))} ({n} employees).")


def answer_approvals(msg, ent, today, ur):
    e = Expense.objects.filter(status='Pending')
    r = Reimbursement.objects.filter(status='Pending')
    p = Procurement.objects.filter(status='Pending Approval')
    total_n = e.count() + r.count() + p.count()
    lines = [tr(ur, f'**Pending approvals: {total_n}**', f'**Approval ke liye pending: {total_n}**'),
             f"• Expenses: {e.count()} ({pkr(total(e, 'amount'))})",
             f"• Reimbursements: {r.count()} ({pkr(total(r, 'amount'))})",
             f"• Procurement: {p.count()} ({pkr(total(p, 'estimated_cost'))})"]
    return '\n'.join(lines)


def answer_vendor(msg, ent, today, ur):
    VendorInvoice.objects.filter(status='Unpaid', due_date__lt=today).update(status='Overdue')
    unpaid = VendorInvoice.objects.filter(status='Unpaid')
    overdue = VendorInvoice.objects.filter(status='Overdue')
    return '\n'.join([
        tr(ur, '**Vendor invoices (payables)**', '**Vendor invoices (dene wali raqam)**'),
        f"• Unpaid: {unpaid.count()} ({pkr(total(unpaid, 'amount'))})",
        f"• Overdue: {overdue.count()} ({pkr(total(overdue, 'amount'))})",
        f"• {tr(ur, 'Total outstanding', 'Kul baqaya')}: {pkr(total(unpaid, 'amount') + total(overdue, 'amount'))}",
    ])


def answer_reimb(msg, ent, today, ur):
    lines = [tr(ur, '**Reimbursements**', '**Reimbursements**')]
    for s in ('Pending', 'Approved', 'Paid', 'Rejected'):
        q = Reimbursement.objects.filter(status=s)
        lines.append(f"• {s}: {q.count()} ({pkr(total(q, 'amount'))})")
    return '\n'.join(lines)


def answer_procure(msg, ent, today, ur):
    lines = [tr(ur, '**Procurement**', '**Procurement**')]
    for s in ('Pending Approval', 'Approved', 'Ordered', 'Delivered', 'Rejected'):
        q = Procurement.objects.filter(status=s)
        if q.exists():
            lines.append(f"• {s}: {q.count()} ({pkr(total(q, 'estimated_cost'))})")
    if len(lines) == 1:
        return tr(ur, 'No procurement requests yet.', 'Abhi koi procurement request nahi hai.')
    return '\n'.join(lines)


SUGGESTIONS = [
    'Kitna expense hua hai?',
    'Budget mein kitna baqi hai?',
    'Kon se projects chal rahe hain?',
    'Is mahine ka kharcha batao',
    'Profit kitna hai?',
    'Pending approvals kitne hain?',
]


def help_text(ur):
    return tr(
        ur,
        "I answer questions about this portal's data only. Try:\n"
        "• How much have we spent in expenses?\n• How much budget is remaining?\n"
        "• Which projects are running?\n• Expenses this month for Engineering\n"
        "• Profit, payroll, pending approvals, unpaid vendor invoices",
        "Main sirf is portal ke data ke baare mein jawab deta hoon. Poochein:\n"
        "• Kitna expense hua hai?\n• Budget mein kitna baqi hai?\n"
        "• Kon se projects chal rahe hain?\n• Is mahine Engineering ka kharcha\n"
        "• Profit, payroll, pending approvals, vendor invoices")


def out_of_scope(ur):
    return tr(
        ur,
        "I can only answer questions about the finance data in this system (expenses, budgets, projects, "
        "revenue, payroll, invoices, approvals). " + help_text(False),
        "Main sirf is system ke finance data (expenses, budgets, projects, revenue, payroll, invoices, "
        "approvals) ke bare mein bata sakta hoon. " + help_text(True))


# ─── Entry point ────────────────────────────────────────────────────────────
def answer(message, user, today=None):
    """Return (reply_text, suggestions)."""
    today = today or datetime.date.today()
    message = (message or '').strip()
    ur = is_urdu(message)
    words = set(tokens(message))
    ent = entities(message)
    staff = getattr(user, 'role', None) == 'staff'
    ent['_staff'] = staff

    if not words:
        return help_text(ur), SUGGESTIONS

    intents = []
    asks_remaining = has(words, 'remaining')
    mentions_budget = has(words, 'budget')

    if mentions_budget or asks_remaining:
        intents.append('remaining')
    if has(words, 'expenses'):
        intents.append('expenses')
    if has(words, 'projects') or (ent['project'] and not intents):
        intents.append('projects')
    if has(words, 'profit'):
        intents.append('profit')
    elif has(words, 'revenue'):
        intents.append('revenue')
    if has(words, 'payroll'):
        intents.append('payroll')
    if has(words, 'vendor'):
        intents.append('vendor')
    if has(words, 'reimb'):
        intents.append('reimb')
    if has(words, 'procure'):
        intents.append('procure')
    if has(words, 'approvals') and not intents:
        intents.append('approvals')
    elif has(words, 'approvals') and 'approvals' not in intents and not (set(intents) & {'expenses', 'reimb', 'procure'}):
        intents.append('approvals')

    # A bare entity question ("Engineering ka kharcha", "GRC Platform") defaults to expenses/projects.
    if not intents and (ent['department'] or ent['location'] or ent['category']):
        intents.append('expenses')

    if not intents:
        if has(words, 'help') and len(words) <= 6:
            return help_text(ur), SUGGESTIONS
        return out_of_scope(ur), SUGGESTIONS

    notice = ''
    if staff:
        # Salaries, profit, client revenue, budgets and payables are for Manager/CFO/Admin only.
        blocked = {'remaining', 'profit', 'revenue', 'payroll', 'vendor'}
        if blocked & set(intents):
            intents = [i for i in intents if i not in blocked]
            notice = tr(ur, 'That information (salaries, profit, revenue, budgets, vendor payables) is not '
                            'available for your role.',
                        'Yeh jaankari (salary, profit, revenue, budget, vendor payables) aap ke role ke liye '
                        'available nahi hai.')
            if not intents:
                return notice, SUGGESTIONS

    handlers = {
        'expenses': answer_expenses, 'remaining': answer_remaining, 'projects': answer_projects,
        'profit': answer_profit, 'revenue': answer_revenue, 'payroll': answer_payroll,
        'approvals': answer_approvals, 'vendor': answer_vendor, 'reimb': answer_reimb,
        'procure': answer_procure,
    }
    # "kitna expense hua aur kitna baqi" -> show both, in the order asked.
    word_list = tokens(message)
    groups = {'remaining': ('remaining', 'budget'), 'expenses': ('expenses',), 'projects': ('projects',),
              'profit': ('profit',), 'revenue': ('revenue',), 'payroll': ('payroll',), 'vendor': ('vendor',),
              'reimb': ('reimb',), 'procure': ('procure',), 'approvals': ('approvals',)}

    def position(intent):
        spots = [i for i, w in enumerate(word_list) for g in groups[intent] if w in KEYWORDS[g]]
        return min(spots) if spots else len(word_list)

    ordered = sorted(dict.fromkeys(intents), key=position)[:4]
    replies = [handlers[i](message, ent, today, ur) for i in ordered]
    if notice:
        replies.append(notice)
    return '\n\n'.join(replies), SUGGESTIONS
