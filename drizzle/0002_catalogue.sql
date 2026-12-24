CREATE TYPE "public"."anime_season" AS ENUM('WINTER', 'SPRING', 'SUMMER', 'FALL');--> statement-breakpoint
CREATE TYPE "public"."anime_status" AS ENUM('FINISHED', 'ONGOING', 'UPCOMING', 'UNKNOWN');--> statement-breakpoint
CREATE TYPE "public"."anime_type" AS ENUM('TV', 'MOVIE', 'OVA', 'ONA', 'SPECIAL', 'UNKNOWN');--> statement-breakpoint
CREATE TYPE "public"."service_cost" AS ENUM('free', 'subscription');--> statement-breakpoint
CREATE TYPE "public"."studio_role" AS ENUM('studio', 'producer');--> statement-breakpoint
CREATE TABLE "anime" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"romaji" text NOT NULL,
	"native" text,
	"synonyms" text[] DEFAULT '{}' NOT NULL,
	"type" "anime_type" NOT NULL,
	"status" "anime_status" NOT NULL,
	"start_date" date,
	"end_date" date,
	"season" "anime_season",
	"episodes" integer,
	"minutes" integer,
	"next_episode" timestamp with time zone,
	"synopsis" text NOT NULL,
	"synopsis_source" text,
	"blurb" text NOT NULL,
	"age" text,
	"age_note" text,
	"score" numeric(3, 1),
	"votes" integer NOT NULL,
	"vote_counts" integer[] NOT NULL,
	"popularity" integer NOT NULL,
	"score_rank" integer,
	"fans" integer NOT NULL,
	"favourites" integer NOT NULL,
	"trailer" text,
	"poster" text[] NOT NULL,
	"cover" text[],
	"cover_width" integer,
	"cover_focus" smallint,
	"hue" smallint,
	"chroma" real,
	"ann_url" text,
	"show" text NOT NULL,
	"names" text NOT NULL,
	"prints" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"removed_at" timestamp with time zone,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cast_checked_at" timestamp with time zone,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "anime_slug_unique" UNIQUE("slug"),
	CONSTRAINT "anime_score_range" CHECK ("anime"."score" between 1 and 10),
	CONSTRAINT "anime_ten_counts" CHECK (cardinality("anime"."vote_counts") = 10),
	CONSTRAINT "anime_three_posters" CHECK (cardinality("anime"."poster") = 3)
);
--> statement-breakpoint
CREATE TABLE "anime_character" (
	"anime_id" integer NOT NULL,
	"character_id" integer NOT NULL,
	"main" boolean NOT NULL,
	"position" smallint NOT NULL,
	"japanese_voice" integer,
	"english_voice" integer,
	CONSTRAINT "anime_character_anime_id_character_id_pk" PRIMARY KEY("anime_id","character_id")
);
--> statement-breakpoint
CREATE TABLE "anime_genre" (
	"anime_id" integer NOT NULL,
	"genre" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "anime_genre_anime_id_genre_pk" PRIMARY KEY("anime_id","genre")
);
--> statement-breakpoint
CREATE TABLE "anime_studio" (
	"anime_id" integer NOT NULL,
	"studio" text NOT NULL,
	"role" "studio_role" NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "anime_studio_anime_id_role_studio_pk" PRIMARY KEY("anime_id","role","studio")
);
--> statement-breakpoint
CREATE TABLE "character" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"image" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "critic" (
	"anime_id" integer NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "critic_anime_id_url_pk" PRIMARY KEY("anime_id","url")
);
--> statement-breakpoint
CREATE TABLE "episode" (
	"anime_id" integer NOT NULL,
	"number" integer NOT NULL,
	"title" text,
	"aired" date,
	"minutes" integer,
	"synopsis" text,
	"image" text,
	CONSTRAINT "episode_anime_id_number_pk" PRIMARY KEY("anime_id","number")
);
--> statement-breakpoint
CREATE TABLE "genre" (
	"name" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outside_link" (
	"anime_id" integer NOT NULL,
	"site" text NOT NULL,
	"url" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "outside_link_anime_id_site_pk" PRIMARY KEY("anime_id","site")
);
--> statement-breakpoint
CREATE TABLE "outside_score" (
	"anime_id" integer NOT NULL,
	"site" text NOT NULL,
	"url" text NOT NULL,
	"value" numeric(4, 1) NOT NULL,
	"out_of" smallint NOT NULL,
	"votes" integer,
	"as_of" date,
	"position" smallint NOT NULL,
	CONSTRAINT "outside_score_anime_id_site_pk" PRIMARY KEY("anime_id","site"),
	CONSTRAINT "outside_score_range" CHECK ("outside_score"."value" between 0 and "outside_score"."out_of" and "outside_score"."out_of" in (10, 100))
);
--> statement-breakpoint
CREATE TABLE "person" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "relation" (
	"anime_id" integer NOT NULL,
	"position" smallint NOT NULL,
	"other_id" integer,
	"title" text NOT NULL,
	"released" text,
	"type" "anime_type" NOT NULL,
	"episodes" integer,
	CONSTRAINT "relation_anime_id_position_pk" PRIMARY KEY("anime_id","position")
);
--> statement-breakpoint
CREATE TABLE "service" (
	"name" text PRIMARY KEY NOT NULL,
	"cost" "service_cost" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_fact" (
	"anime_id" integer NOT NULL,
	"source" text NOT NULL,
	"body" jsonb NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "source_fact_anime_id_source_pk" PRIMARY KEY("anime_id","source")
);
--> statement-breakpoint
CREATE TABLE "studio" (
	"name" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_run" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sync_run_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"job" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"ok" boolean,
	"checked" integer DEFAULT 0 NOT NULL,
	"added" integer DEFAULT 0 NOT NULL,
	"changed" integer DEFAULT 0 NOT NULL,
	"notes" text[] DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "watch_link" (
	"anime_id" integer NOT NULL,
	"service" text NOT NULL,
	"url" text NOT NULL,
	"subs" text[] DEFAULT '{}' NOT NULL,
	"dubs" text[] DEFAULT '{}' NOT NULL,
	"borrowed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "watch_link_anime_id_service_pk" PRIMARY KEY("anime_id","service")
);
--> statement-breakpoint
ALTER TABLE "anime_character" ADD CONSTRAINT "anime_character_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_character" ADD CONSTRAINT "anime_character_character_id_character_id_fk" FOREIGN KEY ("character_id") REFERENCES "public"."character"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_character" ADD CONSTRAINT "anime_character_japanese_voice_person_id_fk" FOREIGN KEY ("japanese_voice") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_character" ADD CONSTRAINT "anime_character_english_voice_person_id_fk" FOREIGN KEY ("english_voice") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_genre" ADD CONSTRAINT "anime_genre_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_genre" ADD CONSTRAINT "anime_genre_genre_genre_name_fk" FOREIGN KEY ("genre") REFERENCES "public"."genre"("name") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_studio" ADD CONSTRAINT "anime_studio_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_studio" ADD CONSTRAINT "anime_studio_studio_studio_name_fk" FOREIGN KEY ("studio") REFERENCES "public"."studio"("name") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "critic" ADD CONSTRAINT "critic_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "episode" ADD CONSTRAINT "episode_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outside_link" ADD CONSTRAINT "outside_link_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outside_score" ADD CONSTRAINT "outside_score_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relation" ADD CONSTRAINT "relation_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_fact" ADD CONSTRAINT "source_fact_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_link" ADD CONSTRAINT "watch_link_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_link" ADD CONSTRAINT "watch_link_service_service_name_fk" FOREIGN KEY ("service") REFERENCES "public"."service"("name") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anime_popularity" ON "anime" USING btree ("popularity");--> statement-breakpoint
CREATE INDEX "anime_status" ON "anime" USING btree ("status","popularity");--> statement-breakpoint
CREATE INDEX "anime_start" ON "anime" USING btree ("start_date");--> statement-breakpoint
CREATE INDEX "anime_score" ON "anime" USING btree ("score");--> statement-breakpoint
CREATE INDEX "anime_show" ON "anime" USING btree ("show","popularity");--> statement-breakpoint
CREATE INDEX "anime_checked" ON "anime" USING btree ("checked_at");--> statement-breakpoint
CREATE INDEX "anime_character_character" ON "anime_character" USING btree ("character_id");--> statement-breakpoint
CREATE INDEX "anime_genre_genre" ON "anime_genre" USING btree ("genre","anime_id");--> statement-breakpoint
CREATE INDEX "anime_studio_studio" ON "anime_studio" USING btree ("studio");--> statement-breakpoint
CREATE INDEX "relation_other" ON "relation" USING btree ("other_id");--> statement-breakpoint
CREATE INDEX "source_fact_checked" ON "source_fact" USING btree ("source","checked_at");--> statement-breakpoint
CREATE INDEX "sync_run_started" ON "sync_run" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "watch_link_service" ON "watch_link" USING btree ("service");--> statement-breakpoint
-- NOT VALID: ratings and comments made before this change are checked once the catalogue has been loaded (src/db/snapshot.ts).
ALTER TABLE "comment" ADD CONSTRAINT "comment_anime_anime_slug_fk" FOREIGN KEY ("anime") REFERENCES "public"."anime"("slug") ON DELETE no action ON UPDATE cascade NOT VALID;--> statement-breakpoint
ALTER TABLE "list_entry" ADD CONSTRAINT "list_entry_anime_anime_slug_fk" FOREIGN KEY ("anime") REFERENCES "public"."anime"("slug") ON DELETE no action ON UPDATE cascade NOT VALID;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_anime_anime_slug_fk" FOREIGN KEY ("anime") REFERENCES "public"."anime"("slug") ON DELETE no action ON UPDATE cascade NOT VALID;--> statement-breakpoint
CREATE VIEW "public"."anime_card" AS (
  select a.id, a.slug, a.title, a.romaji, a.native, a.type, a.status,
    extract(year from a.start_date)::int as year, a.start_date as start,
    a.episodes, a.minutes, a.score, a.votes, a.popularity,
    to_char(a.next_episode at time zone 'Asia/Tokyo', 'YYYY-MM-DD') as next,
    a.blurb, a.trailer, a.poster, a.cover, a.hue, a.chroma, a.show, a.names, a.cover_width, a.cover_focus,
    array(select g.genre from anime_genre g where g.anime_id = a.id order by g.position) as genres,
    (select s.studio from anime_studio s where s.anime_id = a.id and s.role = 'studio' order by s.position limit 1) as studio,
    array(select w.service from watch_link w join service v on v.name = w.service where w.anime_id = a.id order by v.cost, w.service) as services
  from anime a
  where a.removed_at is null
);