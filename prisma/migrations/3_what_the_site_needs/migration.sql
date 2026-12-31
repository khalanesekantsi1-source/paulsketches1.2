-- Where the live database was stricter, looser or older than the site expects. The version of the site that signs people in
-- through Supabase keeps working with this.

-- The site sends "artwork". The older "buy" and "ask" stay for the enquiries that have them.
alter table public.inquiries drop constraint inquiries_kind_check;
alter table public.inquiries add constraint inquiries_kind_check check (kind in ('artwork', 'commission', 'general', 'buy', 'ask'));

-- Administrators may have no account in Supabase's own list any more.
alter table public.artworks drop constraint artworks_reviewed_by_fkey;
alter table public.artworks add constraint artworks_reviewed_by_fkey foreign key (reviewed_by) references public.profiles(id) on delete set null;

-- Prisma can't read a database where a table it sees points into Supabase's own. This table is empty and unused.
alter table public.artists drop constraint artists_id_fkey;

-- A piece always has an artist, and is private until someone decides otherwise.
alter table public.artworks
  alter column artist_id set not null,
  alter column description set default '',
  alter column description set not null,
  alter column currency set default 'LSL',
  alter column currency set not null,
  alter column published set default false,
  alter column moderation_status set default 'pending',
  add constraint artworks_title_check check (char_length(title) between 1 and 120);
alter table public.inquiries
  alter column kind set default 'artwork',
  alter column message set default '',
  alter column message set not null;
