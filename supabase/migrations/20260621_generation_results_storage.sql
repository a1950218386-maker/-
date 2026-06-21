begin;

alter table public.generations
  add column if not exists original_image_url text;

alter table public.generations
  add column if not exists thumbnail_image_url text;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'generation-results',
  'generation-results',
  false,
  52428800,
  array['image/png', 'image/webp']::text[]
)
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.finalize_generation_credits(
  p_reservation_id uuid,
  p_user_id uuid,
  p_cost_amount integer,
  p_generations jsonb
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  refund_amount integer;
  remaining_credits integer;
  reserved_amount integer;
  reservation_status text;
begin
  select r.reserved_credits, r.status
  into reserved_amount, reservation_status
  from public.generation_reservations r
  where r.id = p_reservation_id
    and r.user_id = p_user_id
  for update;

  if not found then
    raise exception 'RESERVATION_NOT_FOUND';
  end if;

  if reservation_status = 'finalized' then
    select p.credits
    into remaining_credits
    from public.profiles p
    where p.id = p_user_id;

    return remaining_credits;
  end if;

  if p_cost_amount < 0
    or p_cost_amount > reserved_amount then
    raise exception 'INVALID_SETTLEMENT_AMOUNT';
  end if;

  perform 1
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  refund_amount := reserved_amount - p_cost_amount;

  if refund_amount > 0 then
    update public.profiles p
    set credits = p.credits + refund_amount
    where p.id = p_user_id
    returning p.credits into remaining_credits;

    insert into public.credit_transactions (
      user_id,
      type,
      amount,
      reason
    )
    values (
      p_user_id,
      'generation_refund',
      refund_amount,
      'Generation failure refund'
    );
  else
    select p.credits
    into remaining_credits
    from public.profiles p
    where p.id = p_user_id;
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
    coalesce(item.id, gen_random_uuid()),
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
  from jsonb_to_recordset(
    coalesce(p_generations, '[]'::jsonb)
  ) as item(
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

  update public.generation_reservations r
  set
    status = 'finalized',
    cost_credits = p_cost_amount,
    finalized_at = now()
  where r.id = p_reservation_id;

  return remaining_credits;
end;
$$;

revoke all
on function public.finalize_generation_credits(uuid, uuid, integer, jsonb)
from public, anon, authenticated;

grant execute
on function public.finalize_generation_credits(uuid, uuid, integer, jsonb)
to service_role;

commit;
