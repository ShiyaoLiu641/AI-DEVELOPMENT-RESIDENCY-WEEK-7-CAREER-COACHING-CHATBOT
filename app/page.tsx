import Chat from "./components/Chat";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center bg-slate-50 dark:bg-slate-950">
      <header className="w-full max-w-3xl px-4 pt-8 pb-4 sm:px-6">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50">Career Coach</h1>
        <p className="mt-1 text-slate-700 dark:text-slate-300">
          Explore careers, skills and education. Answers come only from{" "}
          <a
            href="https://www.onetonline.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200"
          >
            O*NET
            <span className="sr-only"> (opens in a new tab)</span>
          </a>{" "}
          career data.
        </p>
      </header>

      <main className="flex w-full max-w-3xl flex-1 flex-col px-4 pb-6 sm:px-6">
        <Chat />
      </main>

      <footer className="w-full max-w-3xl px-4 pb-6 text-sm text-slate-600 sm:px-6 dark:text-slate-400">
        Data from O*NET 31.1 by the U.S. Department of Labor, Employment and Training Administration
        (USDOL/ETA), used under the CC BY 4.0 license. Pay and job outlook are not included.
      </footer>
    </div>
  );
}
