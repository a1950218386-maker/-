-- 将历史记录的列表缩略图与原始生成图分开保存。
alter table public.generations
  add column if not exists original_image_url text;

alter table public.generations
  add column if not exists thumbnail_image_url text;

-- 不批量复制旧 base64，避免数据库瞬间膨胀。应用会对旧记录回退读取 image_url。
-- 已被覆盖成缩略图的旧记录无法凭数据库恢复原始图。

-- 保留原有积分结算事务，只扩展 generations 的图片字段写入。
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
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;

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

revoke all on function public.finalize_generation_credits(uuid, uuid, integer, jsonb)
  from public, anon, authenticated;
grant execute on function public.finalize_generation_credits(uuid, uuid, integer, jsonb)
  to service_role;
