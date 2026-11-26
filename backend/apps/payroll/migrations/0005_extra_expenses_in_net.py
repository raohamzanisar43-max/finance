from django.db import migrations, models


def add_extra_to_unpaid(apps, schema_editor):
    """Unpaid salaries now include extra expenses in net pay. Paid ones keep the amount that was paid."""
    PayrollEntry = apps.get_model('payroll', 'PayrollEntry')
    for e in PayrollEntry.objects.filter(payment_status='Unpaid', extra_expenses__gt=0):
        e.net_salary = e.gross_salary + e.allowances + e.extra_expenses - e.tax_deducted - e.other_deductions
        e.save(update_fields=['net_salary'])


class Migration(migrations.Migration):
    dependencies = [('payroll', '0004_payrollentry_extra')]

    operations = [
        migrations.AlterField(
            model_name='payrollentry',
            name='extra_expenses',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=12,
                                      help_text='Expenses claimed by the employee; reimbursed with the salary (added to net pay)'),
        ),
        migrations.RunPython(add_extra_to_unpaid, migrations.RunPython.noop),
    ]
