
"use client";

import { useState, useEffect } from "react";
import {
  AudioLines,
  Download,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
  Link2,
  FileText,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

interface ExtractionResult {
  success: boolean;
  title: string;
  total_blocks: number;
  collected_blocks: number;
  missing_blocks: number;
  progress: number;
  files: {
    txt: string;
    md: string;
  };
}

interface ExtractionProgress {
  status: string;
  message: string;
  total_blocks: number;
  collected_blocks: number;
  percentage: number | null;
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [result, setResult] =
    useState<ExtractionResult | null>(null);

  const [progress, setProgress] =
    useState<ExtractionProgress | null>(null);

  useEffect(() => {
    if (!loading) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const controller = new AbortController();

    async function fetchProgress() {
      try {
        const response = await fetch(
          `${API_URL}/api/progress`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (response.ok) {
          const data: ExtractionProgress =
            await response.json();

          if (active && data.status === "running") {
            setProgress(data);
          }
        }
      } catch {
        // Uma falha na consulta de progresso
        // não deve interromper a extração.
      } finally {
        if (active) {
          timer = setTimeout(fetchProgress, 1000);
        }
      }
    }

    fetchProgress();

    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [loading]);

  async function extract(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    setProgress({
      status: "running",
      message: "Iniciando extração...",
      total_blocks: 0,
      collected_blocks: 0,
      percentage: null,
    });

    try {
      const response = await fetch(
        `${API_URL}/api/meeting/extract`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url: url.trim(),
            title: title.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Não foi possível realizar a extração."
        );
      }

      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro inesperado durante a extração."
      );
    } finally {
      setLoading(false);
    }
  }

  function download(filename: string) {
    window.location.href =
      `${API_URL}/api/download/` +
      encodeURIComponent(filename);
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-5">
          <div className="rounded-xl bg-zinc-800 p-3">
            <AudioLines size={24} />
          </div>

          <div>
            <h1 className="font-semibold">
              Transcript Extractor
            </h1>

            <p className="text-xs text-zinc-500">
              Germano Consultoria
            </p>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-xl px-6 py-16">
        <div className="mb-10 text-center">
          <h2 className="text-4xl font-bold tracking-tight">
            Suas reuniões, em texto.
          </h2>

          <p className="mt-4 text-sm leading-relaxed text-zinc-400">
            Extraia suas transcrições do tl;dv e
            exporte em TXT ou Markdown.
          </p>
        </div>

        <form
          onSubmit={extract}
          className="space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6"
        >
          <h3 className="text-lg font-semibold">
            Nova extração
          </h3>

          <div className="space-y-2">
            <label
              htmlFor="url"
              className="text-sm font-medium"
            >
              URL da reunião
            </label>

            <div className="relative">
              <Link2
                className="absolute left-3 top-3.5 text-zinc-500"
                size={18}
              />

              <input
                id="url"
                type="url"
                required
                disabled={loading}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://tldv.io/app/meetings/..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-3 pl-10 pr-4 text-sm outline-none focus:border-zinc-400 disabled:opacity-50"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="title"
              className="text-sm font-medium"
            >
              Nome do arquivo
            </label>

            <input
              id="title"
              required
              maxLength={120}
              disabled={loading}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: DIMESO - Cadastros"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-zinc-400 disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
                Extraindo transcrição...
              </>
            ) : (
              <>
                <AudioLines size={18} />
                Extrair transcrição
              </>
            )}
          </button>

          {loading && (
            <div
              aria-live="polite"
              className="space-y-5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-5"
            >
              <div className="flex items-center gap-3">
                <LoaderCircle
                  size={20}
                  className="animate-spin text-indigo-400"
                />

                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {progress?.message ||
                      "Preparando extração..."}
                  </p>

                  <p className="mt-1 text-xs text-zinc-500">
                    Processamento em andamento
                  </p>
                </div>

                {progress?.percentage != null && (
                  <span className="text-sm font-semibold text-indigo-400">
                    {progress.percentage.toFixed(1)}%
                  </span>
                )}
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                {progress?.percentage != null ? (
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(0, progress.percentage)
                      )}%`,
                    }}
                  />
                ) : (
                  <div className="h-full w-1/3 animate-pulse rounded-full bg-indigo-500" />
                )}
              </div>

              <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 text-center">
                <FileText
                  size={20}
                  className="mx-auto mb-2 text-indigo-400"
                />

                <p className="text-4xl font-bold tabular-nums text-indigo-400">
                  {progress?.collected_blocks ?? 0}
                </p>

                <p className="mt-2 text-xs text-zinc-400">
                  Blocos coletados
                </p>
              </div>

              {(progress?.total_blocks ?? 0) > 0 && (
                <p className="text-center text-xs text-zinc-400">
                  {progress?.collected_blocks} de{" "}
                  {progress?.total_blocks} blocos identificados
                </p>
              )}

              <p className="text-center text-xs text-zinc-500">
                Não feche esta página durante a extração.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-red-900 bg-red-950/30 p-4 text-sm text-red-400"
            >
              <AlertCircle
                size={20}
                className="shrink-0"
              />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div
              aria-live="polite"
              className="space-y-4 border-t border-zinc-800 pt-5"
            >
              <div className="flex items-center gap-3">
                {result.success ? (
                  <CheckCircle2
                    size={24}
                    className="text-emerald-400"
                  />
                ) : (
                  <AlertCircle
                    size={24}
                    className="text-amber-400"
                  />
                )}

                <div className="flex-1">
                  <p className="font-medium">
                    {result.success
                      ? "Extração concluída"
                      : "Extração parcial"}
                  </p>

                  <p className="text-xs text-zinc-400">
                    {result.collected_blocks} de{" "}
                    {result.total_blocks} blocos coletados
                  </p>
                </div>

                <span
                  className={`text-sm font-semibold ${
                    result.success
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }`}
                >
                  {result.progress.toFixed(2)}%
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full rounded-full ${
                    result.success
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, result.progress)
                    )}%`,
                  }}
                />
              </div>

              {!result.success && (
                <p className="text-xs text-amber-400">
                  Extração parcial. Blocos faltantes
                  identificados: {result.missing_blocks}.
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => download(result.files.txt)}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-zinc-700 p-3 text-sm transition hover:bg-zinc-800"
                >
                  <Download size={16} />
                  Baixar TXT
                </button>

                <button
                  type="button"
                  onClick={() => download(result.files.md)}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-zinc-700 p-3 text-sm transition hover:bg-zinc-800"
                >
                  <Download size={16} />
                  Baixar MD
                </button>
              </div>
            </div>
          )}
        </form>

        <footer className="mt-8 text-center text-xs text-zinc-600">
          Transcript Extractor · v1.1
        </footer>
      </section>
    </main>
  );
}
