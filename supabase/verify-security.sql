-- Read-only checks for a dedicated Knowledge database. First query must return zero rows.
select c.relname as object, 'RLS disabled or client role has table access' as finding
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public'
and c.relname in ('profiles','projects','documents','chunks','chat_sessions','chat_messages','anonymous_usage','payments')
and (not c.relrowsecurity or
 has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or
 has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
union all
select p.proname,'Client role can execute privileged RPC'
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('match_chunks','confirm_knowledge_payment')
and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'));
select count(*) as expected_8_tables from information_schema.tables
where table_schema='public' and table_name in ('profiles','projects','documents','chunks','chat_sessions','chat_messages','anonymous_usage','payments');
