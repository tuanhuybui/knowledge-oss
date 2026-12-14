-- Fresh, dedicated Knowledge installation ONLY. Do not run against an existing deployment.
begin;
create schema if not exists extensions;
create extension if not exists vector with schema extensions;
set local search_path = public, extensions, pg_catalog;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text, full_name text, avatar_url text,
 updated_at timestamptz not null default now(),
 trial_ends_at timestamptz not null default (now() + interval '14 days'),
 subscription_status text not null default 'trial'
   check (subscription_status in ('trial','active','expired','canceled','blocked')),
 reminders_sent jsonb not null default '[]'::jsonb, blocked_until timestamptz
);
create table public.projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid references auth.users(id) on delete cascade, guest_id text,
 name text not null, slug text not null unique, description text default '',
 documentation jsonb not null default '[]'::jsonb, purpose text default 'auto',
 header_links jsonb default '[]'::jsonb, is_deployed boolean not null default false,
 created_at timestamptz not null default now(),
 custom_domain text unique, custom_domain_path text, custom_domain_token text,
 is_domain_verified boolean not null default false, is_auth_enabled boolean not null default false,
 password text, logo_light_url text, logo_dark_url text, seo_title text, seo_description text,
 brand_config jsonb, check (user_id is not null or guest_id is not null)
);
create table public.documents (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 name text not null, summary text default '', content text, full_content text,
 documentation jsonb, processed_lang text, translations jsonb default '{}'::jsonb,
 created_at timestamptz not null default now(), unique (id,project_id)
);
create table public.chunks (
 id uuid primary key default gen_random_uuid(), source_id uuid not null,
 project_id uuid not null references public.projects(id) on delete cascade,
 source_name text, content text not null, embedding extensions.vector(1536),
 foreign key (source_id,project_id) references public.documents(id,project_id) on delete cascade
);
create table public.chat_sessions (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade, guest_id text,
 title text, created_at timestamptz not null default now(),
 check (user_id is not null or guest_id is not null)
);
create table public.chat_messages (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.chat_sessions(id) on delete cascade,
 role text not null check (role in ('user','assistant','system')),
 content text not null, created_at timestamptz not null default now()
);
create table public.anonymous_usage (
 identifier_type text not null, identifier_hash text not null,
 workspace_count integer not null default 0 check (workspace_count >= 0),
 document_upload_count integer not null default 0 check (document_upload_count >= 0),
 chat_count integer not null default 0 check (chat_count >= 0),
 first_seen_at timestamptz not null default now(), last_seen_at timestamptz not null default now(),
 primary key (identifier_type,identifier_hash)
);
create table public.payments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 amount numeric not null check (amount > 0),
 status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
 created_at timestamptz not null default now(), confirmed_at timestamptz
);
create index on public.projects(user_id);
create index on public.projects(guest_id);
create index on public.documents(project_id);
create index on public.chunks(project_id);
create index on public.chat_sessions(project_id,user_id);
create index on public.chat_sessions(project_id,guest_id);
create index on public.chat_messages(session_id,created_at);
create index on public.payments(user_id);
create index on public.anonymous_usage(last_seen_at);

-- Server-only application tables. Browser roles have neither grants nor RLS policies.
do $$
declare t text;
begin
 foreach t in array array['profiles','projects','documents','chunks','chat_sessions','chat_messages','anonymous_usage','payments']
 loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on table public.%I from public, anon, authenticated',t);
   execute format('grant select, insert, update, delete on table public.%I to service_role',t);
 end loop;
end $$;

create function public.match_chunks(query_embedding extensions.vector(1536),match_threshold double precision,match_count integer,p_project_id uuid)
returns table (id uuid,source_id uuid,project_id uuid,source_name text,content text,similarity double precision)
language sql stable security invoker set search_path = ''
as $$
 select c.id,c.source_id,c.project_id,c.source_name,c.content,
        1 - (c.embedding operator(extensions.<=>) query_embedding)
 from public.chunks c
 where p_project_id is not null and c.project_id=p_project_id and c.embedding is not null
   and 1 - (c.embedding operator(extensions.<=>) query_embedding) > match_threshold
 order by c.embedding operator(extensions.<=>) query_embedding
 limit greatest(0,least(coalesce(match_count,0),50))
$$;
revoke all on function public.match_chunks(extensions.vector,double precision,integer,uuid) from public,anon,authenticated;
grant execute on function public.match_chunks(extensions.vector,double precision,integer,uuid) to service_role;

create schema if not exists knowledge_private;
revoke all on schema knowledge_private from public,anon,authenticated;
create function knowledge_private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 insert into public.profiles(id,email,full_name,avatar_url)
 values (new.id,new.email,left(new.raw_user_meta_data->>'full_name',128),new.raw_user_meta_data->>'avatar_url')
 on conflict (id) do nothing;
 return new;
end $$;
revoke all on function knowledge_private.handle_new_user() from public,anon,authenticated;
create trigger knowledge_create_profile after insert on auth.users
 for each row execute function knowledge_private.handle_new_user();

create function public.confirm_knowledge_payment(p_payment_id uuid)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare payer uuid;
begin
 update public.payments set status='confirmed',confirmed_at=now()
 where id=p_payment_id and status='pending' returning user_id into payer;
 if payer is null then raise exception 'No pending payment'; end if;
 update public.profiles set subscription_status='active',blocked_until=null where id=payer;
 if not found then raise exception 'Payment user has no profile'; end if;
 return payer;
end $$;
revoke all on function public.confirm_knowledge_payment(uuid) from public,anon,authenticated;
grant execute on function public.confirm_knowledge_payment(uuid) to service_role;
commit;
