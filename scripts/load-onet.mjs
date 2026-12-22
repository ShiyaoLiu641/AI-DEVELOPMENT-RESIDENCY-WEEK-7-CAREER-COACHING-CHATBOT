// Load O*NET 31.1 CSV files into Supabase (one-time setup script).
//
// Run from the project folder:
//   node --env-file=.env.local scripts/load-onet.mjs
//
// It reads data/onet-raw/*.csv, keeps only what the chatbot needs,
// empties the 7 tables, and fills them again. Safe to run more than once.
//
// Export mode (no database needed): writes the same rows as JSON files
// to data/processed/, so the dataset can be shared in the repo.
//   node scripts/load-onet.mjs --export

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { createClient } from "@supabase/supabase-js";

const exportOnly = process.argv.includes("--export");

const RAW = "data/onet-raw";
const readCsv = (name) =>
  parse(readFileSync(`${RAW}/${name}.csv`), { columns: true, skip_empty_lines: true });
const num = (value) => Number.parseFloat(value);

// ---- Build the rows ----

// Other names for each job ("Data Analyst", "RN", ...), used for search.
const altTitles = new Map();
for (const row of readCsv("job_titles")) {
  const code = row["O*NET-SOC Code"];
  if (!altTitles.has(code)) altTitles.set(code, new Set());
  altTitles.get(code).add(row["Job Title"]);
  if (row["Short Title"]) altTitles.get(code).add(row["Short Title"]);
}

const jobZones = new Map(
  readCsv("job_zones").map((row) => [row["O*NET-SOC Code"], Number.parseInt(row["Job Zone"])])
);

// Outdoor score = the higher of "Outdoors, Exposed to All Weather Conditions"
// (4.C.2.a.1.c) and "Outdoors, Under Cover" (4.C.2.a.1.d), on a 1-5 scale.
const outdoor = new Map();
for (const row of readCsv("work_context")) {
  const isOutdoor = row["Element ID"] === "4.C.2.a.1.c" || row["Element ID"] === "4.C.2.a.1.d";
  if (!isOutdoor || row["Scale ID"] !== "CX") continue;
  const code = row["O*NET-SOC Code"];
  outdoor.set(code, Math.max(outdoor.get(code) ?? 0, num(row["Data Value"])));
}

const occupations = readCsv("occupation_data").map((row) => {
  const code = row["O*NET-SOC Code"];
  return {
    soc_code: code,
    title: row["Title"],
    description: row["Description"],
    alt_titles: [...(altTitles.get(code) ?? [])].join("; "),
    job_zone: jobZones.get(code) ?? null,
    outdoor_score: outdoor.get(code) ?? null,
  };
});
const knownCodes = new Set(occupations.map((o) => o.soc_code));
const isKnown = (row) => knownCodes.has(row["O*NET-SOC Code"]);

const tasks = readCsv("task_statements").filter(isKnown).map((row) => ({
  soc_code: row["O*NET-SOC Code"],
  task: row["Task"],
  task_type: row["Task Type"] || null,
}));

// Skills and knowledge: keep only the "Importance" rating (scale IM).
const importanceRows = (name) => readCsv(name).filter((row) => isKnown(row) && row["Scale ID"] === "IM");

const skills = [
  ...importanceRows("essential_skills").map((row) => ({ row, type: "essential" })),
  ...importanceRows("transferable_skills").map((row) => ({ row, type: "transferable" })),
].map(({ row, type }) => ({
  soc_code: row["O*NET-SOC Code"],
  skill: row["Element Name"],
  skill_type: type,
  importance: num(row["Data Value"]),
}));

const knowledge = importanceRows("knowledge").map((row) => ({
  soc_code: row["O*NET-SOC Code"],
  knowledge: row["Element Name"],
  importance: num(row["Data Value"]),
}));

// Education: turn category numbers (1-12) into readable labels.
const educationLabels = new Map(
  readCsv("education_categories")
    .filter((row) => row["Scale ID"] === "RL")
    .map((row) => [row["Category"], row["Category Description"]])
);
const education = readCsv("education")
  .filter((row) => isKnown(row) && row["Scale ID"] === "RL" && num(row["Data Value"]) > 0)
  .map((row) => ({
    soc_code: row["O*NET-SOC Code"],
    level: educationLabels.get(row["Category"]) ?? `Category ${row["Category"]}`,
    percent: num(row["Data Value"]),
  }));

// Interests: the six RIASEC scores (scale OI).
const interests = readCsv("career_interest_types")
  .filter((row) => isKnown(row) && row["Scale ID"] === "OI")
  .map((row) => ({
    soc_code: row["O*NET-SOC Code"],
    interest: row["Element Name"],
    score: num(row["Data Value"]),
  }));

// Related occupations: keep the 10 closest for each job.
const related = readCsv("related_occupations")
  .filter((row) => isKnown(row) && Number.parseInt(row["Index"]) <= 10)
  .map((row) => ({
    soc_code: row["O*NET-SOC Code"],
    related_soc_code: row["Related O*NET-SOC Code"],
    related_title: row["Related Title"],
    rank: Number.parseInt(row["Index"]),
  }));

const childTables = {
  occupation_tasks: tasks,
  occupation_skills: skills,
  occupation_knowledge: knowledge,
  occupation_education: education,
  occupation_interests: interests,
  related_occupations: related,
};

// ---- Export mode: write JSON files and stop ----

if (exportOnly) {
  const OUT = "data/processed";
  mkdirSync(OUT, { recursive: true });
  for (const [table, rows] of Object.entries({ occupations, ...childTables })) {
    writeFileSync(`${OUT}/${table}.json`, JSON.stringify(rows));
    console.log(`  ${OUT}/${table}.json: ${rows.length} rows`);
  }
  process.exit(0);
}

// ---- Write to Supabase ----

const url = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
// The secret key can write to the database. It is used only in this local
// script, never in the website.
const supabase = createClient(url, secretKey, { auth: { persistSession: false } });

async function insertInBatches(table, rows) {
  const size = 1000;
  for (let i = 0; i < rows.length; i += size) {
    const { error } = await supabase.from(table).insert(rows.slice(i, i + size));
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  console.log(`  ${table}: ${rows.length} rows`);
}

try {
  console.log("Emptying tables...");
  for (const table of [...Object.keys(childTables), "occupations"]) {
    const { error } = await supabase.from(table).delete().neq("soc_code", "");
    if (error) throw new Error(`${table}: ${error.message}`);
  }

  console.log("Loading O*NET data...");
  await insertInBatches("occupations", occupations); // parent table first
  for (const [table, rows] of Object.entries(childTables)) {
    await insertInBatches(table, rows);
  }
  console.log("Done.");
} catch (err) {
  console.error("Load failed:", err.message);
  process.exit(1);
}
