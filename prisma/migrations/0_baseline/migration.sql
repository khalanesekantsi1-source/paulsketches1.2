-- The database as it was when Prisma took over from the SQL files in supabase/migrations.
-- It's the live database's structure, so there it is only marked as done (`prisma migrate resolve --applied 0_baseline`)
-- and never run. On an empty Supabase database it makes everything the site needs.

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

CREATE OR REPLACE FUNCTION "public"."admin_publish_artwork"("p_artwork_id" "uuid", "p_room" integer, "p_artist_credit" "text", "p_credited_profile_id" "uuid" DEFAULT NULL::"uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
declare
  v_slot integer;
  v_capacity integer;
  v_artwork public.artworks;
begin
  if not public.is_admin() then
    raise exception 'Only a gallery administrator can publish artwork' using errcode = '42501';
  end if;
  if p_room is null or p_room < 0 or p_room > 3 then
    raise exception 'Choose the corridor or one of the three rooms';
  end if;
  if nullif(btrim(p_artist_credit), '') is null then
    raise exception 'Enter the artist or studio name to credit';
  end if;

  select * into v_artwork
  from public.artworks
  where id = p_artwork_id and published = false
  for update;

  if not found then
    raise exception 'This artwork is no longer waiting for review. Refresh the page.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_artwork.artist_id
      and p.approved = true
      and p.role in ('artist', 'admin')
  ) then
    raise exception 'Approve the artist account before publishing this artwork';
  end if;

  if p_credited_profile_id is not null and not exists (
    select 1 from public.profiles
    where id = p_credited_profile_id and approved = true and role = 'artist'
  ) then
    raise exception 'Choose an approved artist profile or leave it unlinked';
  end if;

  perform pg_advisory_xact_lock(1937338685, p_room);
  v_capacity := case when p_room = 0 then 13 else 24 end;

  select slots.slot into v_slot
  from generate_series(0, v_capacity - 1) as slots(slot)
  where not exists (
    select 1 from public.artworks w
    where w.room = p_room and w.slot = slots.slot
  )
  order by slots.slot
  limit 1;

  if v_slot is null then
    raise exception 'That destination has no free frames. Choose another room or the corridor.';
  end if;

  update public.artworks
  set published = true,
      room = p_room,
      slot = v_slot,
      artist_credit = btrim(p_artist_credit),
      credited_profile_id = p_credited_profile_id
  where id = p_artwork_id and published = false
  returning * into v_artwork;

  if not found then
    raise exception 'This artwork is no longer waiting for review. Refresh the page.';
  end if;

  return jsonb_build_object(
    'id', v_artwork.id,
    'published', v_artwork.published,
    'room', v_artwork.room,
    'slot', v_artwork.slot,
    'artist_credit', v_artwork.artist_credit,
    'credited_profile_id', v_artwork.credited_profile_id
  );
end;
$$;

ALTER FUNCTION "public"."admin_publish_artwork"("p_artwork_id" "uuid", "p_room" integer, "p_artist_credit" "text", "p_credited_profile_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."artist_artwork_view_counts"("p_artist_id" "uuid") RETURNS TABLE("artwork_id" "uuid", "views" bigint)
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
  select w.id, count(v.id)::bigint
  from public.artworks as w
  left join public.art_views as v
    on v.artwork_id = w.id
   and v.created_at >= now() - interval '30 days'
  where w.artist_id = p_artist_id
    and (w.artist_id = auth.uid() or public.is_admin())
  group by w.id;
$$;

ALTER FUNCTION "public"."artist_artwork_view_counts"("p_artist_id" "uuid") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."get_site_visit_stats"("p_day" "date" DEFAULT (("now"() AT TIME ZONE 'Africa/Maseru'::"text"))::"date") RETURNS TABLE("visits" bigint, "unique_visitors" bigint)
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
  select
    count(*)::bigint as visits,
    count(distinct v.visitor_key)::bigint as unique_visitors
  from public.site_visits as v
  where public.is_admin()
    and v.created_at >= (p_day::timestamp at time zone 'Africa/Maseru')
    and v.created_at < ((p_day + 1)::timestamp at time zone 'Africa/Maseru');
$$;

ALTER FUNCTION "public"."get_site_visit_stats"("p_day" "date") OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."guard_artwork_publication"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      if new.published is distinct from false then
        raise exception 'Artwork must be submitted unpublished for administrator review'
          using errcode = '42501';
      end if;
      if new.room is distinct from 0 or new.slot is not null then
        raise exception 'Only a gallery administrator can assign a gallery frame'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.published is distinct from old.published then
        raise exception 'Only a gallery administrator can publish or hide artwork'
          using errcode = '42501';
      end if;
      if new.room is distinct from old.room or new.slot is distinct from old.slot then
        raise exception 'Only a gallery administrator can change gallery placement'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

ALTER FUNCTION "public"."guard_artwork_publication"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."guard_profile_privileges"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.approved is distinct from old.approved then
      raise exception 'Only a gallery administrator can change account role or approval status';
    end if;
  end if;
  return new;
end;
$$;

ALTER FUNCTION "public"."guard_profile_privileges"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', 'New artist'))
  on conflict (id) do nothing;
  return new;
end;
$$;

ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

ALTER FUNCTION "public"."is_admin"() OWNER TO "postgres";

CREATE OR REPLACE FUNCTION "public"."is_approved_artist"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (select 1 from public.profiles where id = auth.uid() and approved = true); $$;

ALTER FUNCTION "public"."is_approved_artist"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";

CREATE TABLE IF NOT EXISTS "public"."art_searches" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "query" "text" NOT NULL,
    "category" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "art_searches_query_check" CHECK ((("char_length"("query") >= 1) AND ("char_length"("query") <= 120)))
);

ALTER TABLE "public"."art_searches" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."art_views" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "artwork_id" "uuid" NOT NULL,
    "viewer_key" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "art_views_viewer_key_check" CHECK ((("char_length"("viewer_key") >= 4) AND ("char_length"("viewer_key") <= 128)))
);

ALTER TABLE "public"."art_views" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."artwork_engagement_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "artwork_id" "uuid" NOT NULL,
    "session_key" "text" NOT NULL,
    "duration_ms" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "artwork_engagement_events_duration_ms_check" CHECK ((("duration_ms" >= 0) AND ("duration_ms" <= 86400000))),
    CONSTRAINT "artwork_engagement_events_session_key_check" CHECK ((("char_length"("session_key") >= 8) AND ("char_length"("session_key") <= 100)))
);

ALTER TABLE "public"."artwork_engagement_events" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."artworks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "artist_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "medium" "text",
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "image_path" "text" NOT NULL,
    "thumb_path" "text",
    "status" "text" DEFAULT 'available'::"text" NOT NULL,
    "published" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "year" integer,
    "kind" "text" DEFAULT 'original'::"text" NOT NULL,
    "edition_size" integer,
    "moderation_status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "materials" "text",
    "technique" "text",
    "year_created" integer,
    "review_note" "text",
    "reviewed_by" "uuid",
    "reviewed_at" timestamp with time zone,
    "category" "text" DEFAULT 'Drawing'::"text" NOT NULL,
    "width_cm" numeric,
    "height_cm" numeric,
    "price_amount" numeric,
    "currency" "text" DEFAULT 'LSL'::"text" NOT NULL,
    "room" integer DEFAULT 0 NOT NULL,
    "slot" integer,
    "sort" integer DEFAULT 0 NOT NULL,
    "artist_credit" "text" DEFAULT ''::"text" NOT NULL,
    "credited_profile_id" "uuid",
    CONSTRAINT "artworks_status_check" CHECK (("status" = ANY (ARRAY['available'::"text", 'reserved'::"text", 'sold'::"text", 'not_for_sale'::"text"]))),
    CONSTRAINT "artworks_title_check" CHECK ((("char_length"("title") >= 1) AND ("char_length"("title") <= 120)))
);

ALTER TABLE "public"."artworks" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."community_posts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "author_id" "uuid" NOT NULL,
    "body" "text" NOT NULL,
    "image_path" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "review_note" "text",
    "reviewed_by" "uuid",
    "reviewed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "community_posts_body_length" CHECK ((("char_length"("btrim"("body")) >= 1) AND ("char_length"("btrim"("body")) <= 3000))),
    CONSTRAINT "community_posts_review_note_length" CHECK ((("review_note" IS NULL) OR ("char_length"("review_note") <= 500))),
    CONSTRAINT "community_posts_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);

ALTER TABLE "public"."community_posts" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."inquiries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "artwork_id" "uuid",
    "artist_id" "uuid",
    "kind" "text" DEFAULT 'artwork'::"text" NOT NULL,
    "name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "message" "text" DEFAULT ''::"text" NOT NULL,
    "state" "text" DEFAULT 'new'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "details" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "inquiries_email_check" CHECK ((("char_length"("email") >= 3) AND ("char_length"("email") <= 254))),
    CONSTRAINT "inquiries_kind_check" CHECK (("kind" = ANY (ARRAY['artwork'::"text", 'commission'::"text", 'general'::"text"]))),
    CONSTRAINT "inquiries_message_check" CHECK (("char_length"("message") <= 2000)),
    CONSTRAINT "inquiries_name_check" CHECK ((("char_length"("name") >= 1) AND ("char_length"("name") <= 100))),
    CONSTRAINT "inquiries_state_check" CHECK (("state" = ANY (ARRAY['new'::"text", 'replied'::"text", 'closed'::"text"])))
);

ALTER TABLE "public"."inquiries" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "display_name" "text" DEFAULT ''::"text" NOT NULL,
    "bio" "text" DEFAULT ''::"text" NOT NULL,
    "district" "text",
    "mediums" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "website" "text",
    "instagram" "text",
    "avatar_path" "text",
    "role" "text" DEFAULT 'artist'::"text" NOT NULL,
    "approved" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "art_forms" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "profile_theme" "text" DEFAULT 'violet'::"text" NOT NULL,
    CONSTRAINT "profiles_profile_theme_check" CHECK (("profile_theme" = ANY (ARRAY['violet'::"text", 'midnight'::"text", 'paper'::"text", 'forest'::"text"]))),
    CONSTRAINT "profiles_role_check" CHECK (("role" = ANY (ARRAY['artist'::"text", 'admin'::"text"])))
);

ALTER TABLE "public"."profiles" OWNER TO "postgres";

CREATE TABLE IF NOT EXISTS "public"."site_visits" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "visitor_key" "text" NOT NULL,
    "session_key" "text" NOT NULL,
    "entry_path" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "site_visits_entry_path_check" CHECK (((("char_length"("entry_path") >= 1) AND ("char_length"("entry_path") <= 200)) AND ("left"("entry_path", 1) = '/'::"text"))),
    CONSTRAINT "site_visits_session_key_check" CHECK ((("char_length"("session_key") >= 36) AND ("char_length"("session_key") <= 80))),
    CONSTRAINT "site_visits_visitor_key_check" CHECK ((("char_length"("visitor_key") >= 36) AND ("char_length"("visitor_key") <= 80)))
);

ALTER TABLE "public"."site_visits" OWNER TO "postgres";

ALTER TABLE ONLY "public"."art_searches"
    ADD CONSTRAINT "art_searches_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."art_views"
    ADD CONSTRAINT "art_views_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."artwork_engagement_events"
    ADD CONSTRAINT "artwork_engagement_events_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."artworks"
    ADD CONSTRAINT "artworks_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."artworks"
    ADD CONSTRAINT "artworks_slug_key" UNIQUE ("slug");

ALTER TABLE ONLY "public"."community_posts"
    ADD CONSTRAINT "community_posts_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."inquiries"
    ADD CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."site_visits"
    ADD CONSTRAINT "site_visits_pkey" PRIMARY KEY ("id");

ALTER TABLE ONLY "public"."site_visits"
    ADD CONSTRAINT "site_visits_session_key_key" UNIQUE ("session_key");

CREATE INDEX "art_searches_created_idx" ON "public"."art_searches" USING "btree" ("created_at" DESC);

CREATE INDEX "art_views_artwork_created_idx" ON "public"."art_views" USING "btree" ("artwork_id", "created_at" DESC);

CREATE INDEX "art_views_created_at_idx" ON "public"."art_views" USING "btree" ("created_at" DESC);

CREATE INDEX "artwork_engagement_events_artwork_created_idx" ON "public"."artwork_engagement_events" USING "btree" ("artwork_id", "created_at" DESC);

CREATE INDEX "artworks_artist_created_idx" ON "public"."artworks" USING "btree" ("artist_id", "created_at" DESC);

CREATE INDEX "artworks_credited_profile_id_idx" ON "public"."artworks" USING "btree" ("credited_profile_id");

CREATE INDEX "artworks_pending_review_created_idx" ON "public"."artworks" USING "btree" ("created_at" DESC) WHERE ("published" = false);

CREATE INDEX "artworks_published_created_idx" ON "public"."artworks" USING "btree" ("published", "created_at" DESC);

CREATE INDEX "artworks_reviewed_by_idx" ON "public"."artworks" USING "btree" ("reviewed_by");

CREATE UNIQUE INDEX "artworks_room_slot_unique_idx" ON "public"."artworks" USING "btree" ("room", "slot") WHERE ("slot" IS NOT NULL);

CREATE INDEX "community_posts_author_idx" ON "public"."community_posts" USING "btree" ("author_id", "created_at" DESC);

CREATE INDEX "community_posts_public_feed_idx" ON "public"."community_posts" USING "btree" ("created_at" DESC) WHERE ("status" = 'approved'::"text");

CREATE INDEX "inquiries_artist_created_idx" ON "public"."inquiries" USING "btree" ("artist_id", "created_at" DESC);

CREATE INDEX "inquiries_artwork_id_idx" ON "public"."inquiries" USING "btree" ("artwork_id");

CREATE INDEX "profiles_pending_review_created_idx" ON "public"."profiles" USING "btree" ("created_at" DESC) WHERE ("approved" = false);

CREATE INDEX "site_visits_created_at_idx" ON "public"."site_visits" USING "btree" ("created_at" DESC);

CREATE INDEX "site_visits_visitor_created_idx" ON "public"."site_visits" USING "btree" ("visitor_key", "created_at" DESC);

CREATE OR REPLACE TRIGGER "protect_artwork_publication" BEFORE INSERT OR UPDATE ON "public"."artworks" FOR EACH ROW EXECUTE FUNCTION "public"."guard_artwork_publication"();

CREATE OR REPLACE TRIGGER "protect_profile_privileges" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."guard_profile_privileges"();

ALTER TABLE ONLY "public"."art_views"
    ADD CONSTRAINT "art_views_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."artwork_engagement_events"
    ADD CONSTRAINT "artwork_engagement_events_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."artworks"
    ADD CONSTRAINT "artworks_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."artworks"
    ADD CONSTRAINT "artworks_credited_profile_id_fkey" FOREIGN KEY ("credited_profile_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."artworks"
    ADD CONSTRAINT "artworks_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."community_posts"
    ADD CONSTRAINT "community_posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;

ALTER TABLE ONLY "public"."community_posts"
    ADD CONSTRAINT "community_posts_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."inquiries"
    ADD CONSTRAINT "inquiries_artist_id_fkey" FOREIGN KEY ("artist_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."inquiries"
    ADD CONSTRAINT "inquiries_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE SET NULL;

ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;

CREATE POLICY "Admins can read artwork engagement" ON "public"."artwork_engagement_events" FOR SELECT TO "authenticated" USING ("public"."is_admin"());

CREATE POLICY "Admins can read site visit records" ON "public"."site_visits" FOR SELECT TO "authenticated" USING ("public"."is_admin"());

CREATE POLICY "Approved artist profiles are public" ON "public"."profiles" FOR SELECT USING ((("approved" = true) OR ("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Approved artists and admins can submit community posts" ON "public"."community_posts" FOR INSERT TO "authenticated" WITH CHECK ((("author_id" = ( SELECT "auth"."uid"() AS "uid")) AND ((EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = ( SELECT "auth"."uid"() AS "uid")) AND ("p"."role" = 'artist'::"text") AND ("p"."approved" = true)))) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = ( SELECT "auth"."uid"() AS "uid")) AND ("p"."role" = 'admin'::"text")))))));

CREATE POLICY "Approved artists can submit unpublished artwork" ON "public"."artworks" FOR INSERT TO "authenticated" WITH CHECK ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("published" = false) AND ("room" = 0) AND ("slot" IS NULL) AND (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = ( SELECT "auth"."uid"() AS "uid")) AND ("p"."role" = 'artist'::"text") AND ("p"."approved" = true))))));

CREATE POLICY "Artists can create their profile" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK ((("id" = ( SELECT "auth"."uid"() AS "uid")) AND ("role" = 'artist'::"text") AND ("approved" = false)));

CREATE POLICY "Artists can read their enquiries" ON "public"."inquiries" FOR SELECT TO "authenticated" USING ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Artists can read views of their own work" ON "public"."art_views" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."artworks" "w"
  WHERE (("w"."id" = "art_views"."artwork_id") AND (("w"."artist_id" = "auth"."uid"()) OR "public"."is_admin"())))));

CREATE POLICY "Artists can submit artworks for review" ON "public"."artworks" FOR INSERT TO "authenticated" WITH CHECK ((("artist_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = "auth"."uid"()) AND ("p"."role" = ANY (ARRAY['artist'::"text", 'admin'::"text"])))))));

CREATE POLICY "Artists can update their enquiries" ON "public"."inquiries" FOR UPDATE TO "authenticated" USING ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin"))) WITH CHECK ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Artists can update their profile" ON "public"."profiles" FOR UPDATE TO "authenticated" USING ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin"))) WITH CHECK ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Authors can delete their pending or rejected posts and admins c" ON "public"."community_posts" FOR DELETE TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = ( SELECT "auth"."uid"() AS "uid")) AND ("p"."role" = 'admin'::"text")))) OR (("author_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("status" = ANY (ARRAY['pending'::"text", 'rejected'::"text"])))));

CREATE POLICY "Gallery admins can read collection search activity" ON "public"."art_searches" FOR SELECT TO "authenticated" USING ("public"."is_admin"());

CREATE POLICY "Only admins can moderate community posts" ON "public"."community_posts" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = ( SELECT "auth"."uid"() AS "uid")) AND ("p"."role" = 'admin'::"text"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = ( SELECT "auth"."uid"() AS "uid")) AND ("p"."role" = 'admin'::"text")))));

CREATE POLICY "Owners can delete artworks" ON "public"."artworks" FOR DELETE TO "authenticated" USING ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Owners can update artworks" ON "public"."artworks" FOR UPDATE TO "authenticated" USING ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin"))) WITH CHECK ((("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Public can read approved posts" ON "public"."community_posts" FOR SELECT TO "authenticated", "anon" USING (((("status" = 'approved'::"text") AND (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = "community_posts"."author_id") AND ("p"."approved" = true) AND ("p"."role" = ANY (ARRAY['artist'::"text", 'admin'::"text"])))))) OR ("author_id" = ( SELECT "auth"."uid"() AS "uid")) OR "public"."is_admin"()));

CREATE POLICY "Public can read approved published artwork and owners can read " ON "public"."artworks" FOR SELECT TO "authenticated", "anon" USING (((("published" = true) AND (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = "artworks"."artist_id") AND ("p"."approved" = true))))) OR ("artist_id" = ( SELECT "auth"."uid"() AS "uid")) OR ( SELECT "public"."is_admin"() AS "is_admin")));

CREATE POLICY "Public can record anonymous site visits" ON "public"."site_visits" FOR INSERT TO "authenticated", "anon" WITH CHECK (((("char_length"("visitor_key") >= 36) AND ("char_length"("visitor_key") <= 80)) AND (("char_length"("session_key") >= 36) AND ("char_length"("session_key") <= 80)) AND (("char_length"("entry_path") >= 1) AND ("char_length"("entry_path") <= 200)) AND ("left"("entry_path", 1) = '/'::"text")));

CREATE POLICY "Public can record engagement for published artwork" ON "public"."artwork_engagement_events" FOR INSERT TO "authenticated", "anon" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."artworks" "a"
  WHERE (("a"."id" = "artwork_engagement_events"."artwork_id") AND ("a"."published" = true)))));

CREATE POLICY "Visitors can record collection searches" ON "public"."art_searches" FOR INSERT TO "authenticated", "anon" WITH CHECK ((("char_length"("query") >= 1) AND ("char_length"("query") <= 120)));

CREATE POLICY "Visitors can record views of public artwork" ON "public"."art_views" FOR INSERT TO "authenticated", "anon" WITH CHECK (((("char_length"("viewer_key") >= 4) AND ("char_length"("viewer_key") <= 128)) AND (EXISTS ( SELECT 1
   FROM "public"."artworks" "w"
  WHERE (("w"."id" = "art_views"."artwork_id") AND ("w"."published" = true))))));

CREATE POLICY "Visitors can submit enquiries" ON "public"."inquiries" FOR INSERT TO "authenticated", "anon" WITH CHECK ((("state" = 'new'::"text") AND (("char_length"("name") >= 1) AND ("char_length"("name") <= 100)) AND (("char_length"("email") >= 3) AND ("char_length"("email") <= 254)) AND ("char_length"("message") <= 2000) AND (("artwork_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM ("public"."artworks" "w"
     JOIN "public"."profiles" "p" ON (("p"."id" = "w"."artist_id")))
  WHERE (("w"."id" = "inquiries"."artwork_id") AND ("w"."published" = true) AND ("p"."approved" = true))))) AND (("artist_id" IS NULL) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."id" = "inquiries"."artist_id") AND ("p"."approved" = true) AND ("p"."role" = ANY (ARRAY['artist'::"text", 'admin'::"text"]))))))));

ALTER TABLE "public"."art_searches" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."art_views" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."artwork_engagement_events" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."artworks" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."community_posts" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."inquiries" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."site_visits" ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

REVOKE ALL ON FUNCTION "public"."admin_publish_artwork"("p_artwork_id" "uuid", "p_room" integer, "p_artist_credit" "text", "p_credited_profile_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."admin_publish_artwork"("p_artwork_id" "uuid", "p_room" integer, "p_artist_credit" "text", "p_credited_profile_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."admin_publish_artwork"("p_artwork_id" "uuid", "p_room" integer, "p_artist_credit" "text", "p_credited_profile_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."admin_publish_artwork"("p_artwork_id" "uuid", "p_room" integer, "p_artist_credit" "text", "p_credited_profile_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."artist_artwork_view_counts"("p_artist_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."artist_artwork_view_counts"("p_artist_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."artist_artwork_view_counts"("p_artist_id" "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."get_site_visit_stats"("p_day" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_site_visit_stats"("p_day" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_site_visit_stats"("p_day" "date") TO "service_role";

GRANT ALL ON FUNCTION "public"."guard_artwork_publication"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_artwork_publication"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_artwork_publication"() TO "service_role";

GRANT ALL ON FUNCTION "public"."guard_profile_privileges"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_profile_privileges"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_profile_privileges"() TO "service_role";

GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";

GRANT ALL ON FUNCTION "public"."is_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."is_approved_artist"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_approved_artist"() TO "service_role";

GRANT ALL ON TABLE "public"."art_searches" TO "anon";
GRANT ALL ON TABLE "public"."art_searches" TO "authenticated";
GRANT ALL ON TABLE "public"."art_searches" TO "service_role";

GRANT ALL ON TABLE "public"."art_views" TO "anon";
GRANT ALL ON TABLE "public"."art_views" TO "authenticated";
GRANT ALL ON TABLE "public"."art_views" TO "service_role";

GRANT ALL ON TABLE "public"."artwork_engagement_events" TO "anon";
GRANT ALL ON TABLE "public"."artwork_engagement_events" TO "authenticated";
GRANT ALL ON TABLE "public"."artwork_engagement_events" TO "service_role";

GRANT ALL ON TABLE "public"."artworks" TO "anon";
GRANT ALL ON TABLE "public"."artworks" TO "authenticated";
GRANT ALL ON TABLE "public"."artworks" TO "service_role";

GRANT ALL ON TABLE "public"."community_posts" TO "service_role";
GRANT SELECT ON TABLE "public"."community_posts" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."community_posts" TO "authenticated";

GRANT ALL ON TABLE "public"."inquiries" TO "anon";
GRANT ALL ON TABLE "public"."inquiries" TO "authenticated";
GRANT ALL ON TABLE "public"."inquiries" TO "service_role";

GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";

GRANT ALL ON TABLE "public"."site_visits" TO "service_role";
GRANT INSERT ON TABLE "public"."site_visits" TO "anon";
GRANT SELECT,INSERT ON TABLE "public"."site_visits" TO "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";

-- What the site needs outside the public schema.

-- A profile for everyone who signs up through Supabase, as the site did before Better Auth.
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('artworks', 'artworks', true, 12582912, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('references', 'references', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create policy "Admins can open commission references" on storage.objects for select to authenticated
  using (((bucket_id = 'references'::text) AND public.is_admin()));
create policy "Approved artists update own artwork images" on storage.objects for update to authenticated
  using (((bucket_id = 'artworks'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'artist'::text) AND (p.approved = true))))))
  with check (((bucket_id = 'artworks'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'artist'::text) AND (p.approved = true))))));
create policy "Approved artists upload artwork images" on storage.objects for insert to authenticated
  with check (((bucket_id = 'artworks'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'artist'::text) AND (p.approved = true))))));
create policy "Artists delete own images" on storage.objects for delete to authenticated
  using (((bucket_id = 'artworks'::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR public.is_admin())));
create policy "Visitors can attach commission references" on storage.objects for insert to anon, authenticated
  with check (((bucket_id = 'references'::text) AND ((storage.foldername(name))[1] = 'incoming'::text)));

-- The gallery updates by itself while it's open.
alter publication supabase_realtime add table public.artworks;
