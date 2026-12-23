// Data layer: reads O*NET records from Supabase.
// Runs on the server only. Uses the publishable (read-only) key, because
// the tables are public-read under RLS and this code never writes.
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error("Missing SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

export type OccupationMatch = {
  soc_code: string;
  title: string;
  description: string;
  job_zone: number | null;
  outdoor_score: number | null;
};

export type OccupationDetails = OccupationMatch & {
  tasks: string[];
  skills: { skill: string; skill_type: string; importance: number }[];
  knowledge: { knowledge: string; importance: number }[];
  education: { level: string; percent: number }[];
  interests: { interest: string; score: number }[];
  related: { soc_code: string; title: string }[];
};

// Full-text search over titles, alternate titles and descriptions.
export async function searchOccupations(query: string, maxResults = 6): Promise<OccupationMatch[]> {
  const { data, error } = await supabase.rpc("search_occupations", {
    query,
    max_results: maxResults,
  });
  if (error) throw new Error(`search_occupations failed: ${error.message}`);
  return data ?? [];
}

// Jobs with the highest "works outdoors" score.
export async function outdoorOccupations(maxResults = 6): Promise<OccupationMatch[]> {
  const { data, error } = await supabase.rpc("outdoor_occupations", {
    max_results: maxResults,
  });
  if (error) throw new Error(`outdoor_occupations failed: ${error.message}`);
  return data ?? [];
}

// Look up occupations by their O*NET codes (e.g. ones cited earlier in the chat).
export async function getOccupationsByCodes(codes: string[]): Promise<OccupationMatch[]> {
  if (codes.length === 0) return [];
  const { data, error } = await supabase
    .from("occupations")
    .select("soc_code, title, description, job_zone, outdoor_score")
    .in("soc_code", codes);
  if (error) throw new Error(`occupation lookup failed: ${error.message}`);
  // Keep the order the codes were given in.
  return codes.flatMap((code) => (data ?? []).filter((o) => o.soc_code === code));
}

// Everything the coach needs to talk about one occupation.
export async function getOccupationDetails(match: OccupationMatch): Promise<OccupationDetails> {
  const code = match.soc_code;
  const [tasks, skills, knowledge, education, interests, related] = await Promise.all([
    supabase.from("occupation_tasks").select("task, task_type").eq("soc_code", code).limit(8),
    supabase
      .from("occupation_skills")
      .select("skill, skill_type, importance")
      .eq("soc_code", code)
      .order("importance", { ascending: false })
      .limit(10),
    supabase
      .from("occupation_knowledge")
      .select("knowledge, importance")
      .eq("soc_code", code)
      .order("importance", { ascending: false })
      .limit(6),
    supabase
      .from("occupation_education")
      .select("level, percent")
      .eq("soc_code", code)
      .order("percent", { ascending: false }),
    supabase
      .from("occupation_interests")
      .select("interest, score")
      .eq("soc_code", code)
      .order("score", { ascending: false }),
    supabase
      .from("related_occupations")
      .select("related_soc_code, related_title")
      .eq("soc_code", code)
      .order("rank", { ascending: true })
      .limit(6),
  ]);

  for (const result of [tasks, skills, knowledge, education, interests, related]) {
    if (result.error) throw new Error(`details for ${code} failed: ${result.error.message}`);
  }

  // Core tasks first, then supplemental ones.
  const sortedTasks = (tasks.data ?? []).sort((a, b) =>
    a.task_type === b.task_type ? 0 : a.task_type === "Core" ? -1 : 1,
  );

  return {
    ...match,
    tasks: sortedTasks.map((t) => t.task),
    skills: skills.data ?? [],
    knowledge: knowledge.data ?? [],
    education: education.data ?? [],
    interests: interests.data ?? [],
    related: (related.data ?? []).map((r) => ({ soc_code: r.related_soc_code, title: r.related_title })),
  };
}
