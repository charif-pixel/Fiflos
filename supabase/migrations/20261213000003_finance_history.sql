-- Historique budgétaire : le rôle Finance peut consulter le journal des tables du budget.
create policy audit_log_select_finance on public.audit_log for select to authenticated
  using (
    public.has_role_in(array['finance'])
    and table_name in ('expenses', 'budget_categories', 'suppliers', 'expense_receipts')
  );

-- Audit des fournisseurs (absent de la migration précédente).
create trigger suppliers_audit after insert or update or delete on public.suppliers
  for each row execute function public.audit_row();
