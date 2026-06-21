create extension if not exists pgcrypto;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'generation-results',
  'generation-results',
  false,
  52428800,
  array['image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  credits integer not null default 0 check (credits >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  amount integer not null,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_url text not null,
  original_image_url text,
  thumbnail_image_url text,
  model_tier text not null,
  model_label text not null,
  aspect_ratio text,
  prompt_mode text,
  preset_label text,
  user_prompt text,
  cost_credits integer not null default 0 check (cost_credits >= 0),
  created_at timestamptz not null default now()
);

alter table public.generations
  add column if not exists original_image_url text;

alter table public.generations
  add column if not exists thumbnail_image_url text;

create table if not exists public.generation_reservations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  reserved_credits integer not null check (reserved_credits > 0),
  cost_credits integer not null default 0 check (cost_credits >= 0),
  status text not null default 'pending' check (status in ('pending', 'finalized')),
  created_at timestamptz not null default now(),
  finalized_at timestamptz
);

alter table public.profiles enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.generations enable row level security;
alter table public.generation_reservations enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

drop policy if exists "Users can read own credit transactions" on public.credit_transactions;
create policy "Users can read own credit transactions"
on public.credit_transactions for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can read own generations" on public.generations;
create policy "Users can read own generations"
on public.generations for select
to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update on auth.users
  for each row execute procedure public.handle_new_user();

insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do update set email = excluded.email;

-- 仅供 service role 调用：生成前原子预留积分，防止并发请求透支。
create or replace function public.reserve_generation_credits(
  p_reservation_id uuid,
  p_user_id uuid,
  p_amount integer,
  p_reason text
)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  remaining_credits integer;
begin
  if p_amount <= 0 then
    raise exception 'INVALID_CREDIT_AMOUNT';
  end if;

  update public.profiles
  set credits = credits - p_amount
  where id = p_user_id and credits >= p_amount
  returning credits into remaining_credits;

  if remaining_credits is null then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  insert into public.credit_transactions (user_id, type, amount, reason)
  values (p_user_id, 'generation_reserve', -p_amount, p_reason);

  insert into public.generation_reservations (id, user_id, reserved_credits)
  values (p_reservation_id, p_user_id, p_amount);

  return remaining_credits;
end;
$$;

-- 生成结束后一次性写入成功历史，并退回失败图片对应的预留积分。
create or replace function public.finalize_generation_credits(
  p_reservation_id uuid,
  p_user_id uuid,
  p_cost_amount integer,
  p_generations jsonb
)
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  refund_amount integer;
  remaining_credits integer;
  reservation public.generation_reservations%rowtype;
begin
  select * into reservation
  from public.generation_reservations
  where id = p_reservation_id and user_id = p_user_id
  for update;

  if not found then raise exception 'RESERVATION_NOT_FOUND'; end if;

  if reservation.status = 'finalized' then
    select credits into remaining_credits from public.profiles where id = p_user_id;
    return remaining_credits;
  end if;

  if p_cost_amount < 0 or p_cost_amount > reservation.reserved_credits then
    raise exception 'INVALID_SETTLEMENT_AMOUNT';
  end if;

  perform 1 from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  refund_amount := reservation.reserved_credits - p_cost_amount;
  if refund_amount > 0 then
    update public.profiles
    set credits = credits + refund_amount
    where id = p_user_id
    returning credits into remaining_credits;

    insert into public.credit_transactions (user_id, type, amount, reason)
    values (p_user_id, 'generation_refund', refund_amount, '失败图片积分退回');
  else
    select credits into remaining_credits from public.profiles where id = p_user_id;
  end if;

  insert into public.generations (
    id,
    user_id,
    image_url,
    original_image_url,
    thumbnail_image_url,
    model_tier,
    model_label,
    aspect_ratio,
    prompt_mode,
    preset_label,
    user_prompt,
    cost_credits,
    created_at
  )
  select
    item.id,
    p_user_id,
    item.image_url,
    item.original_image_url,
    item.thumbnail_image_url,
    item.model_tier,
    item.model_label,
    item.aspect_ratio,
    item.prompt_mode,
    item.preset_label,
    item.user_prompt,
    item.cost_credits,
    coalesce(item.created_at, now())
  from jsonb_to_recordset(coalesce(p_generations, '[]'::jsonb)) as item(
    id uuid,
    image_url text,
    original_image_url text,
    thumbnail_image_url text,
    model_tier text,
    model_label text,
    aspect_ratio text,
    prompt_mode text,
    preset_label text,
    user_prompt text,
    cost_credits integer,
    created_at timestamptz
  );

  update public.generation_reservations
  set status = 'finalized', cost_credits = p_cost_amount, finalized_at = now()
  where id = p_reservation_id;

  return remaining_credits;
end;
$$;

revoke all on function public.reserve_generation_credits(uuid, uuid, integer, text) from public, anon, authenticated;
revoke all on function public.finalize_generation_credits(uuid, uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.reserve_generation_credits(uuid, uuid, integer, text) to service_role;
grant execute on function public.finalize_generation_credits(uuid, uuid, integer, jsonb) to service_role;

-- 仅供 service role 调用：原子调整余额并写入管理员积分流水。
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

-- 管理员手动加积分示例（请在 Supabase SQL Editor 中替换用户邮箱和积分数）：
-- update public.profiles set credits = credits + 50 where email = 'user@example.com';
-- insert into public.credit_transactions (user_id, type, amount, reason)
-- select id, 'admin_grant', 50, '管理员手动充值' from public.profiles where email = 'user@example.com';
