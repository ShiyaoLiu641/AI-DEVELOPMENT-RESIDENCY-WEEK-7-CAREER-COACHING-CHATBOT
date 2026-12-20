-- Career Coach Chatbot: search functions (retrieval step of Closed RAG)
-- Run this once in Supabase: SQL Editor > New query > paste > Run.

-- 1. Find occupations that match some keywords, e.g. 'data analyst' or 'nurse'.
--    Any keyword can match (OR). Best matches come first:
--    1. Jobs where the whole phrase appears (e.g. "data analyst" as a job name) get a +1 bonus.
--    2. Then jobs with more matches rank higher. A match in the title counts most,
--       then other job names, then the description. Example: "nurse" appears in
--       101 other names for Registered Nurses, so it comes first.
create or replace function search_occupations(query text, max_results int default 5)
returns table (
  soc_code text,
  title text,
  description text,
  job_zone int,
  outdoor_score numeric,
  match_score real
)
language sql stable
set search_path = public
as $$
  with q as (
    -- plainto_tsquery cleans the text ("nurses" -> "nurs", drops "a", "the"...)
    -- and joins words with AND (&). We swap AND for OR (|) so any word can match.
    select nullif(replace(plainto_tsquery('english', query)::text, ' & ', ' | '), '')::tsquery as tsq,
           phraseto_tsquery('english', query) as phrase   -- the words next to each other
  )
  select o.soc_code, o.title, o.description, o.job_zone, o.outdoor_score,
         (ts_rank(o.search_vector, q.tsq)
          + case when o.search_vector @@ q.phrase then 1 else 0 end)::real as match_score
  from occupations o, q
  where q.tsq is not null and o.search_vector @@ q.tsq
  order by match_score desc
  limit max_results;
$$;

-- 2. Occupations where people work outdoors the most (O*NET Work Context, 1-5).
create or replace function outdoor_occupations(max_results int default 10)
returns table (
  soc_code text,
  title text,
  description text,
  job_zone int,
  outdoor_score numeric
)
language sql stable
set search_path = public
as $$
  select o.soc_code, o.title, o.description, o.job_zone, o.outdoor_score
  from occupations o
  where o.outdoor_score is not null
  order by o.outdoor_score desc
  limit max_results;
$$;
