-- Better Auth's tables, beside what the site had. The version of the site that signs people in through Supabase keeps
-- working with this, so both can run on one database until everyone has moved.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "accounts";

-- CreateTable
CREATE TABLE "accounts"."user" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."session" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."account" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "provider_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "password" TEXT,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ(6),
    "refresh_token_expires_at" TIMESTAMPTZ(6),
    "scope" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts"."verification" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "accounts"."user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "accounts"."session"("token");

-- CreateIndex
CREATE INDEX "session_user_id_idx" ON "accounts"."session"("user_id");

-- CreateIndex
CREATE INDEX "account_user_id_idx" ON "accounts"."account"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "account_provider_id_account_id_key" ON "accounts"."account"("provider_id", "account_id");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "accounts"."verification"("identifier");

-- AddForeignKey
ALTER TABLE "accounts"."session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "accounts"."user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "accounts"."account" ADD CONSTRAINT "account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "accounts"."user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Supabase's API only offers the public schema, and this keeps these tables shut even if that changes.
alter table accounts."user" enable row level security;
alter table accounts.session enable row level security;
alter table accounts.account enable row level security;
alter table accounts.verification enable row level security;
revoke all on schema accounts from public, anon, authenticated;
revoke all on all tables in schema accounts from public, anon, authenticated;

-- New accounts aren't in Supabase's own list, so a profile can't be tied to it any more. Supabase sign-ups still get their
-- profile from the on_auth_user_created trigger.
do $$
declare v_name text;
begin
  for v_name in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and confrelid = 'auth.users'::regclass and contype = 'f'
  loop
    execute format('alter table public.profiles drop constraint %I', v_name);
  end loop;
end $$;

-- The site's own database user. It can change rows, and passes the row rules, but can't change tables. Nobody can sign in
-- as it until it's given a password by hand: alter role site login password '...';
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'site') then
    create role site nologin bypassrls;
  end if;
end $$;
grant usage on schema public, accounts to site;
grant select, insert, update, delete on all tables in schema public, accounts to site;
grant usage on all sequences in schema public, accounts to site;
grant execute on all functions in schema public to site;
alter default privileges in schema public, accounts grant select, insert, update, delete on tables to site;
alter default privileges in schema public, accounts grant usage on sequences to site;
alter default privileges in schema public grant execute on functions to site;

-- Prisma keeps its list of finished migrations in the public schema. It's nobody else's business.
do $$
begin
  if to_regclass('public._prisma_migrations') is not null then
    alter table public._prisma_migrations enable row level security;
    revoke all on public._prisma_migrations from public, anon, authenticated, site;
  end if;
end $$;
