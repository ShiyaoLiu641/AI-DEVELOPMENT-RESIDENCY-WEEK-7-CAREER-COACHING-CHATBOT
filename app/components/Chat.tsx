"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

type Source = { soc_code: string; title: string };
type Mode = "chat" | "plan";
type Message = { id: number; role: "user" | "assistant"; content: string; sources?: Source[]; mode?: Mode };

const EXAMPLES = [
  "What does a data analyst do?",
  "What skills do I need to become a nurse?",
  "What careers fit someone who likes working outdoors?",
];

// Shown in order while we wait, so the user knows the coach is working.
const PROGRESS_STEPS: Record<Mode, string[]> = {
  chat: ["Understanding your question…", "Searching O*NET career data…", "Writing your answer…"],
  plan: ["Reviewing our conversation…", "Gathering O*NET details…", "Writing your career plan…"],
};

const PLAN_REQUEST = "Build my career plan";

const MAX_LENGTH = 2000;

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [mode, setMode] = useState<Mode>("chat");
  const [error, setError] = useState<string | null>(null);
  const nextId = useRef(1);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Move through the progress steps while loading.
  useEffect(() => {
    if (!loading) return;
    const timers = [
      setTimeout(() => setProgressStep(1), 1500),
      setTimeout(() => setProgressStep(2), 3500),
    ];
    return () => timers.forEach(clearTimeout);
  }, [loading]);

  // Keep the newest message in view.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, loading, error]);

  async function send(history: Message[], requestMode: Mode) {
    setLoading(true);
    setMode(requestMode);
    setProgressStep(0);
    setError(null);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: requestMode,
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.reply) {
        throw new Error(data?.error || "Something went wrong. Please try again.");
      }
      setMessages([
        ...history,
        { id: nextId.current++, role: "assistant", content: data.reply, sources: data.sources ?? [] },
      ]);
    } catch (err) {
      const offline = err instanceof TypeError;
      setError(
        offline
          ? "Can't reach the coach. Check your internet connection, then try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function ask(text: string, requestMode: Mode = "chat") {
    const question = text.trim();
    if (!question || loading) return;
    const history: Message[] = [
      ...messages,
      { id: nextId.current++, role: "user", content: question, mode: requestMode },
    ];
    setMessages(history);
    if (requestMode === "chat") setInput("");
    send(history, requestMode);
  }

  const hasCoachReply = messages.some((m) => m.role === "assistant");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    ask(input);
  }

  // Enter sends; Shift + Enter adds a new line.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      ask(input);
    }
  }

  function startOver() {
    if (messages.length > 0 && !window.confirm("Start a new conversation? This clears the current chat.")) return;
    setMessages([]);
    setError(null);
    setInput("");
    inputRef.current?.focus();
  }

  return (
    <div className="flex flex-1 flex-col rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 dark:border-slate-700">
        <h2 className="text-sm font-medium text-slate-700 dark:text-slate-300">Conversation</h2>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={startOver}
            disabled={loading}
            className="min-h-9 rounded-md px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Start over
          </button>
        )}
      </div>

      <div role="log" aria-live="polite" aria-label="Conversation with the career coach" className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && !loading && (
          <div className="py-6">
            <p className="font-medium text-slate-900 dark:text-slate-100">Hi! I&apos;m your career coach.</p>
            <p className="mt-1 text-slate-700 dark:text-slate-300">
              Tell me what you enjoy or which job you&apos;re curious about. I&apos;ll share tasks, skills, education
              and related careers. Try one of these:
            </p>
            <ul className="mt-4 flex flex-col gap-2">
              {EXAMPLES.map((example) => (
                <li key={example}>
                  <button
                    type="button"
                    onClick={() => ask(example)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 text-left text-slate-800 hover:border-blue-600 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {example}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((message) =>
          message.role === "user" ? (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-blue-700 px-4 py-2 whitespace-pre-wrap text-white">
                <span className="sr-only">You said: </span>
                {message.content}
              </div>
            </div>
          ) : (
            <div key={message.id} className="max-w-[90%]">
              <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                <span className="sr-only">Coach said: </span>
                <FormattedReply text={message.content} />
              </div>
              {message.sources && message.sources.length > 0 && (
                <div className="mt-2 pl-1">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Sources from O*NET</p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {message.sources.map((source) => (
                      <li key={source.soc_code}>
                        <a
                          href={`https://www.onetonline.org/link/summary/${source.soc_code}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-8 items-center rounded-full border border-slate-300 px-3 text-sm text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-600 dark:text-blue-300 dark:hover:bg-slate-800"
                        >
                          {source.title}
                          <span className="sr-only"> (opens O*NET in a new tab)</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ),
        )}

        {loading && (
          <div role="status" className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
            <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700 motion-reduce:animate-none" />
            <span>
              {PROGRESS_STEPS[mode][progressStep]}{" "}
              <span className="text-sm text-slate-600 dark:text-slate-400">
                (step {progressStep + 1} of {PROGRESS_STEPS[mode].length})
              </span>
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
            <p>
              <strong>Error:</strong> {error}
            </p>
            <button
              type="button"
              onClick={() => send(messages, messages[messages.length - 1]?.mode ?? "chat")}
              className="mt-2 min-h-9 rounded-md border border-red-400 px-3 text-sm font-medium hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 dark:hover:bg-red-900"
            >
              Try again
            </button>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="border-t border-slate-200 p-4 dark:border-slate-700">
        {hasCoachReply && (
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => ask(PLAN_REQUEST, "plan")}
              disabled={loading}
              className="min-h-10 rounded-lg border border-blue-700 px-4 font-medium text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:border-slate-400 disabled:text-slate-500 dark:border-blue-300 dark:text-blue-300 dark:hover:bg-slate-800"
            >
              Build my career plan
            </button>
            <span className="text-sm text-slate-600 dark:text-slate-400">
              Turns this conversation into goals, skills and next steps.
            </span>
          </div>
        )}
        <label htmlFor="question" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
          Your question
        </label>
        <p id="question-hint" className="text-sm text-slate-600 dark:text-slate-400">
          Press Enter to send, Shift + Enter for a new line. Please don&apos;t share personal information.
        </p>
        <div className="mt-2 flex items-end gap-2">
          <textarea
            id="question"
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-describedby="question-hint"
            maxLength={MAX_LENGTH}
            rows={2}
            className="min-h-12 flex-1 resize-y rounded-lg border border-slate-400 bg-white px-3 py-2 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:border-slate-500 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={loading || input.trim() === ""}
            className="min-h-12 rounded-lg bg-blue-700 px-5 font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-400 dark:disabled:bg-slate-600"
          >
            {loading ? "Asking…" : "Ask coach"}
          </button>
        </div>
      </form>
    </div>
  );
}

// Light formatting for the coach's replies: **bold**, bullet lists, and
// occupation codes like [29-1141.00] shown small and muted.
// Builds React elements (no raw HTML), so replies can't inject code.
function FormattedReply({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="my-2 list-disc space-y-1 pl-5">
        {bullets.map((item, i) => (
          <li key={i}>{formatInline(item)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  for (const line of text.split("\n")) {
    const bullet = line.match(/^\s*[-*•]\s+(.*)/);
    if (bullet) {
      bullets.push(bullet[1]);
      continue;
    }
    flushBullets();
    if (line.trim() === "") continue;
    blocks.push(
      <p key={`p-${blocks.length}`} className="my-2 first:mt-0 last:mb-0">
        {formatInline(line.replace(/^#+\s*/, ""))}
      </p>,
    );
  }
  flushBullets();
  return <>{blocks}</>;
}

function formatInline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\d{2}-\d{4}\.\d{2}\])/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{formatInline(part.slice(2, -2))}</strong>;
    if (/^\[\d{2}-\d{4}\.\d{2}\]$/.test(part)) {
      return (
        <span key={i} className="text-xs text-slate-600 dark:text-slate-400">
          <span className="sr-only">O*NET code </span>
          {part.slice(1, -1)}
        </span>
      );
    }
    return part;
  });
}
