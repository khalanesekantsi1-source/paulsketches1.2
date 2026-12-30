-- Copies the accounts people made through Supabase into Better Auth's tables, with their id and password, so nobody has to
-- register again. It only reads Supabase's own tables, and can be run as often as needed: whoever is there already keeps
-- their new password. The answer lists everyone who has no account afterwards, or shouldn't have one, and why. Run it as the database's owner.
begin;

insert into accounts."user" (id, name, email, email_verified, created_at)
select
  u.id,
  coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'New artist'),
  lower(u.email),
  u.email_confirmed_at is not null,
  coalesce(u.created_at, now())
from auth.users u
left join public.profiles p on p.id = u.id
where coalesce(u.email, '') <> ''
  and u.deleted_at is null
  and (u.banned_until is null or u.banned_until < now())
on conflict do nothing;

-- Confirmed through Supabase after an earlier copy.
update accounts."user" a
set email_verified = true, updated_at = now()
from auth.users u
where u.id = a.id and lower(u.email) = a.email and u.email_confirmed_at is not null and not a.email_verified;

insert into accounts.account (user_id, provider_id, account_id, password)
select u.id, 'credential', u.id::text, u.encrypted_password
from auth.users u
join accounts."user" a on a.id = u.id
where coalesce(u.encrypted_password, '') <> ''
on conflict do nothing;

commit;

select
  u.id,
  u.email,
  case
    when coalesce(u.email, '') = '' then 'has no email address'
    when u.deleted_at is not null then 'was deleted'
    when u.banned_until > now() then 'is banned'
    else 'someone already has an account with this address'
  end as reason,
  a.id is not null as can_sign_in
from auth.users u
left join accounts."user" a on a.id = u.id
where a.id is null or u.deleted_at is not null or u.banned_until > now()
order by u.created_at;
