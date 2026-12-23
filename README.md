# Career Coach Chatbot (O*NET)

A career coaching chatbot that answers **only** from the U.S. Department of Labor's O*NET database. Ask what a job involves, which skills or education it needs, or which careers fit your interests. The coach cites every occupation it mentions and says so when the answer is not in its data.

**Live app:** https://career-coach-chatbot-alpha.vercel.app/

Built for Week 7 of the Tech Fleet AI Development Residency.

## Try these questions

- What does a data analyst do?
- What skills do I need to become a nurse?
- What careers fit someone who likes working outdoors?

## Features

- **Answers only from O*NET.** The model gets the matching O*NET records with each question and is told to use nothing else.
- **Cites its sources.** Every occupation in an answer shows its O*NET code, and the source links under each answer open that job on O*NET OnLine.
- **Says "I don't know".** If the data has no answer, the coach says so instead of guessing.
- **Coaches, not just answers.** It asks a clarifying question when a request is vague (for example "teacher"), suggests related careers, and ends with a next step.
- **Builds a career plan.** After a chat, the "Build my career plan" button turns the conversation into goals, careers to explore, skills, education and next steps.
- **Clear progress.** A 3-step indicator shows what the coach is doing while you wait.
- **Accessible.** Works with a keyboard and screen reader, has visible labels and focus, and supports dark mode.

## What the data does not include: pay and job outlook

O*NET does not include wages or job outlook. That data comes from the Bureau of Labor Statistics (BLS), which is a separate source. I chose not to add it, so the chatbot stays a closed system built on one dataset. When someone asks about pay or outlook, the coach says this is not in its data and points them to [bls.gov](https://www.bls.gov/ooh/).

## How it works

```
Browser (chat page)
   │  question
   ▼
Next.js API route  /api/chat   (server only, holds the API keys)
   │ 1. Plan:     the model turns the question into search words
   │ 2. Retrieve: search O*NET in Supabase and get details for the top matches
   │ 3. Answer:   the model replies using only those records, with citations
   ▼
Browser shows the answer and source links
```

This pattern is called **closed RAG** (retrieval-augmented generation): find the right records first, then let the model write an answer from those records only.

The app has three layers:

| Layer | Files | What it does |
|---|---|---|
| UI | `app/page.tsx`, `app/components/Chat.tsx` | Chat page, progress indicator, sources, error states |
| Service | `app/api/chat/route.ts`, `lib/openrouter.ts` | Checks input, plans the search, calls the model through OpenRouter |
| Data | `lib/onet.ts`, `supabase/*.sql` | Reads O*NET records from Supabase with full-text search |

### Tech stack

- [Next.js](https://nextjs.org) 16 (App Router, TypeScript, Tailwind CSS)
- [Supabase](https://supabase.com) Postgres with full-text search
- [OpenRouter](https://openrouter.ai) to call the model (Claude Haiku 5.5 by default)
- Hosted on [Vercel](https://vercel.com)

### Security

- API keys live only in server environment variables. They never reach the browser.
- The website uses Supabase's read-only **publishable** key. Row Level Security allows reading only. The **secret** key is used only by the local data-loading script.
- User messages are checked and limited in length. The model is told to ignore instructions inside user messages.
- The OpenRouter key has a spending limit.

## The dataset

The chatbot uses **O*NET 31.1** and keeps only what a career coach needs:

| Table | Rows | Contents |
|---|---|---|
| `occupations` | 1,016 | Title, description, other job titles, Job Zone (preparation level), outdoor work score |
| `occupation_tasks` | 18,838 | What people in the job do |
| `occupation_skills` | 31,850 | Essential and transferable skills, with importance |
| `occupation_knowledge` | 30,030 | Knowledge areas, with importance |
| `occupation_education` | 3,633 | Education levels of current workers |
| `occupation_interests` | 5,538 | Interest profile (Realistic, Investigative, Artistic, Social, Enterprising, Conventional) |
| `related_occupations` | 9,230 | Up to 10 related careers per job |

The processed dataset is in [`data/processed/`](data/processed/) as JSON files, one per table. The raw O*NET files are not in the repo because they are large.

## Run it yourself

### 1. What you need

- [Node.js](https://nodejs.org) 20 or newer
- A free [Supabase](https://supabase.com) project
- An [OpenRouter](https://openrouter.ai) account with a small amount of credit

### 2. Install

```bash
git clone https://github.com/ShiyaoLiu641/AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT.git
cd AI-DEVELOPMENT-RESIDENCY-WEEK-7-CAREER-COACHING-CHATBOT
npm install
```

### 3. Add your keys

Create a file named `.env.local` in the project folder:

```
SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
OPENROUTER_API_KEY=sk-or-...
```

`SUPABASE_SECRET_KEY` is needed only for step 4. Never commit this file; it is already in `.gitignore`.

Optional: set `OPENROUTER_MODEL` to use a different model.

### 4. Set up the database

1. In the Supabase **SQL Editor**, run these files in order: `supabase/schema.sql`, `supabase/search.sql`, `supabase/grants.sql`.
2. Download the O*NET database from [onetcenter.org/database.html](https://www.onetcenter.org/database.html) (**CSV** format, **All Files**). Unzip it into `data/onet-raw/`.
3. Load the data:

```bash
node --env-file=.env.local scripts/load-onet.mjs
```

To rebuild the JSON files in `data/processed/` instead, run `node scripts/load-onet.mjs --export`.

### 5. Start the app

```bash
npm run dev
```

Open http://localhost:3000.

### 6. Deploy to Vercel

Import the repo in Vercel and add these environment variables: `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `OPENROUTER_API_KEY`. The website does not need the secret key.

## Data source and license

This app uses data from the [O*NET 31.1 Database](https://www.onetcenter.org/database.html) by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license. The data was changed for this app: some columns and rows were removed and some values were combined. O*NET® is a trademark of USDOL/ETA.
