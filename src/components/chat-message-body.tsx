"use client";

import { ExternalLink, Link2 } from "lucide-react";
import { useT } from "@/i18n/locale-provider";
import { cn } from "@/lib/utils";

const URL_PATTERN = /https?:\/\/[^\s<>'"\[\]{}|\\^`]+/gi;

function trimTrailingPunctuation(url: string): string {
  return url.replace(/[.,;:!?)]+$/g, "");
}

export function extractHttpUrls(text: string): string[] {
  const matches = text.match(URL_PATTERN) ?? [];
  const cleaned = matches.map(trimTrailingPunctuation);
  return [...new Set(cleaned)];
}

function youtubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id || null;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (
        parts[0] === "shorts" ||
        parts[0] === "embed" ||
        parts[0] === "live"
      ) {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function linkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const display = `${host}${path}`;
    return display.length > 48 ? `${display.slice(0, 45)}…` : display;
  } catch {
    return url;
  }
}

function LinkifiedText({ text, mine }: { text: string; mine: boolean }) {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  const regex = new RegExp(URL_PATTERN.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const url = trimTrailingPunctuation(raw);
    const start = match.index;
    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }
    nodes.push(
      <a
        key={`${url}-${start}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "break-all underline underline-offset-2",
          mine
            ? "text-[var(--primary-fg)] decoration-[var(--primary-fg)]/50 hover:decoration-[var(--primary-fg)]"
            : "text-[var(--primary)] decoration-[var(--primary)]/50 hover:decoration-[var(--primary)]",
        )}
      >
        {url}
      </a>,
    );
    lastIndex = start + url.length;
    if (raw.length > url.length) {
      nodes.push(raw.slice(url.length));
      lastIndex = start + raw.length;
    }
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return (
    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
      {nodes.length ? nodes : text}
    </p>
  );
}

function LinkEmbed({ url, mine }: { url: string; mine: boolean }) {
  const t = useT();
  const ytId = youtubeVideoId(url);

  if (ytId) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "mt-2 block overflow-hidden rounded-[var(--radius-control)] border transition-opacity hover:opacity-95",
          mine
            ? "border-white/20 bg-black/20"
            : "border-[var(--border)] bg-[var(--surface-raised)]",
        )}
      >
        <div className="relative aspect-video bg-black/40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`}
            alt={t("issues.youtubePreviewAlt")}
            width={480}
            height={360}
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-black">
              <svg
                viewBox="0 0 24 24"
                className="ml-0.5 h-5 w-5 fill-current"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2 px-3 py-2">
          <ExternalLink
            className="h-3.5 w-3.5 shrink-0 opacity-70"
            aria-hidden="true"
          />
          <span className="truncate text-xs font-medium">
            {t("issues.watchOnYoutube")}
          </span>
        </div>
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "mt-2 flex min-w-0 items-start gap-2 rounded-[var(--radius-control)] border px-3 py-2 transition-opacity hover:opacity-95",
        mine
          ? "border-white/20 bg-black/15"
          : "border-[var(--border)] bg-[var(--surface-raised)]",
      )}
    >
      <Link2
        className="mt-0.5 h-4 w-4 shrink-0 opacity-70"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-medium">
          {t("issues.openLink")}
        </span>
        <span className="block truncate text-[11px] opacity-70">
          {linkLabel(url)}
        </span>
      </span>
      <ExternalLink
        className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70"
        aria-hidden="true"
      />
    </a>
  );
}

export function ChatMessageBody({
  body,
  mine,
}: {
  body: string;
  mine: boolean;
}) {
  const urls = extractHttpUrls(body);

  return (
    <div className="min-w-0">
      <LinkifiedText text={body} mine={mine} />
      {urls.map((url) => (
        <LinkEmbed key={url} url={url} mine={mine} />
      ))}
    </div>
  );
}
