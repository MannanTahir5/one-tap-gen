create or replace function public.update_qr_destination(p_qr_id uuid, p_activation_hash text, p_destination text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.qr_codes set destination_url=p_destination, updated_at=now()
  where id=p_qr_id and activation_code_hash=p_activation_hash
    and status='active' and activation_code_consumed_at is not null;
  get diagnostics v_count = row_count;
  return v_count=1;
end; $$;
revoke all on function public.update_qr_destination(uuid,text,text) from public,anon,authenticated;
grant execute on function public.update_qr_destination(uuid,text,text) to service_role;
