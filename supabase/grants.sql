-- Career Coach Chatbot: table permissions
-- Run this after schema.sql: SQL Editor > New query > paste > Run.
--
-- New Supabase projects do not give the API roles access to new tables
-- automatically, so we grant it here:
--   anon, authenticated = website visitors -> may only READ (select)
--   service_role        = our secret key (load script, server) -> may read and write
-- Row Level Security (in schema.sql) still applies on top of this.

grant usage on schema public to anon, authenticated, service_role;

grant select on
  occupations, occupation_tasks, occupation_skills, occupation_knowledge,
  occupation_education, occupation_interests, related_occupations
to anon, authenticated;

grant select, insert, update, delete on
  occupations, occupation_tasks, occupation_skills, occupation_knowledge,
  occupation_education, occupation_interests, related_occupations
to service_role;

-- The search functions (search.sql) may be called by anyone.
grant execute on function search_occupations(text, int) to anon, authenticated, service_role;
grant execute on function outdoor_occupations(int) to anon, authenticated, service_role;
