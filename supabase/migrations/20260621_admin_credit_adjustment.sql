-- 管理员人工充值/扣减：余额调整与流水写入在同一事务内完成。
create or replace function public.admin_adjust_credits(
  p_email text,
  p_amount integer,
  p_reason text
)
returns table(user_id uuid, email text, credits integer)
language plpgsql
security definer set search_path = public
as $$
declare
  target_id uuid;
  target_email text;
  updated_credits integer;
begin
  if p_amount = 0 then raise exception 'INVALID_CREDIT_AMOUNT'; end if;

  select p.id, p.email into target_id, target_email
  from public.profiles p
  where lower(p.email) = lower(trim(p_email))
  limit 1
  for update;

  if target_id is null then raise exception 'USER_NOT_FOUND'; end if;

  update public.profiles p
  set credits = p.credits + p_amount
  where p.id = target_id and p.credits + p_amount >= 0
  returning p.credits into updated_credits;

  if updated_credits is null then raise exception 'INSUFFICIENT_CREDITS'; end if;

  insert into public.credit_transactions (user_id, type, amount, reason)
  values (
    target_id,
    case when p_amount > 0 then 'admin_topup' else 'admin_adjustment' end,
    p_amount,
    p_reason
  );

  return query select target_id, target_email, updated_credits;
end;
$$;

revoke all on function public.admin_adjust_credits(text, integer, text)
  from public, anon, authenticated;
grant execute on function public.admin_adjust_credits(text, integer, text)
  to service_role;
