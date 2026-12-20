-- Career Coach Chatbot: database design (O*NET 31.1)
-- Run this once in Supabase: SQL Editor > New query > paste > Run.
--
-- Design idea: one main table (occupations) plus small detail tables
-- that all point back to it by the O*NET-SOC code (for example "29-1141.00").
-- We keep only the columns the chatbot needs, not every O*NET column.

-- 1. Occupations: one row per job. This is the table we search.
create table occupations (
  soc_code     text primary key,          -- O*NET-SOC code, e.g. 29-1141.00
  title        text not null,             -- e.g. "Registered Nurses"
  description  text not null,
  alt_titles   text not null default '',  -- other names people use, e.g. "Data Analyst"
  job_zone     int,                       -- 1-5: how much preparation the job needs
  outdoor_score numeric,                  -- 1-5: how often the work is outdoors (O*NET Work Context)
  -- Full-text search column, built automatically from the text above.
  -- Weights: title matters most (A), then other names (B), then description (C).
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', alt_titles), 'B') ||
    setweight(to_tsvector('english', description), 'C')
  ) stored
);
create index occupations_search_idx on occupations using gin (search_vector);

-- 2. Tasks: what people in the job do every day.
create table occupation_tasks (
  id        bigint generated always as identity primary key,
  soc_code  text not null references occupations(soc_code) on delete cascade,
  task      text not null,
  task_type text                          -- "Core" or "Supplemental"
);

-- 3. Skills (O*NET splits them into essential and transferable skills).
create table occupation_skills (
  id         bigint generated always as identity primary key,
  soc_code   text not null references occupations(soc_code) on delete cascade,
  skill      text not null,
  skill_type text not null,               -- "essential" or "transferable"
  importance numeric not null             -- 1-5, higher = more important
);

-- 4. Knowledge areas, e.g. "Medicine and Dentistry".
create table occupation_knowledge (
  id         bigint generated always as identity primary key,
  soc_code   text not null references occupations(soc_code) on delete cascade,
  knowledge  text not null,
  importance numeric not null             -- 1-5
);

-- 5. Education: what share of workers have each education level.
create table occupation_education (
  id        bigint generated always as identity primary key,
  soc_code  text not null references occupations(soc_code) on delete cascade,
  level     text not null,                -- e.g. "Bachelor's Degree"
  percent   numeric not null              -- 0-100
);

-- 6. Career interests (RIASEC): Realistic, Investigative, Artistic,
--    Social, Enterprising, Conventional. Helps match "I like working outdoors".
create table occupation_interests (
  id        bigint generated always as identity primary key,
  soc_code  text not null references occupations(soc_code) on delete cascade,
  interest  text not null,
  score     numeric not null              -- 1-7
);

-- 7. Related occupations, for "careers like this one".
create table related_occupations (
  id                bigint generated always as identity primary key,
  soc_code          text not null references occupations(soc_code) on delete cascade,
  related_soc_code  text not null,
  related_title     text not null,
  rank              int not null          -- 1 = most related
);

-- Indexes so lookups by occupation are fast.
create index on occupation_tasks (soc_code);
create index on occupation_skills (soc_code);
create index on occupation_knowledge (soc_code);
create index on occupation_education (soc_code);
create index on occupation_interests (soc_code);
create index on related_occupations (soc_code);

-- Security: turn on Row Level Security for every table.
-- O*NET is public data, so anyone may READ it, but nobody can change it
-- through the website. (Only our one-time load script, using the secret key, can write.)
do $$
declare t text;
begin
  foreach t in array array['occupations','occupation_tasks','occupation_skills',
    'occupation_knowledge','occupation_education','occupation_interests','related_occupations']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "Public read" on %I for select using (true)', t);
  end loop;
end $$;
