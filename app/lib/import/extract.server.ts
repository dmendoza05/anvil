import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { ValidationError } from "~/lib/db/validate.server";
import { MAX_IMPORT_TEXT } from "~/lib/db/resume-import.server";
import { MAX_UPLOAD_BYTES } from "./limits";

const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

// ---------- files ----------

/** Pull plain text out of an uploaded resume (PDF, Word .docx, or text). */
export async function extractTextFromFile(file: File): Promise<string> {
  if (file.size === 0) throw new ValidationError("That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ValidationError("Files can be at most 5 MB.");

  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (name.endsWith(".pdf")) return cleanText(await pdfToText(bytes));
  if (name.endsWith(".docx")) {
    const mammoth = (await import("mammoth")).default;
    try {
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      return cleanText(value);
    } catch {
      throw new ValidationError("Couldn't read that Word file. Try saving it as PDF.");
    }
  }
  if (name.endsWith(".txt") || name.endsWith(".md")) {
    return cleanText(new TextDecoder().decode(bytes));
  }
  throw new ValidationError("Upload a PDF, Word (.docx) or text file.");
}

async function pdfToText(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  try {
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  } catch {
    throw new ValidationError("Couldn't read that PDF. It may be damaged or password-protected.");
  }
}

// ---------- URLs ----------

export function isLinkedInUrl(url: URL) {
  return url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com");
}

/**
 * Download an online resume (a personal site, a hosted PDF...) and return its text.
 * Guards: http(s) only, no private or local network addresses (checked again on
 * every redirect), a 10 s timeout and a 5 MB size cap.
 */
export async function extractTextFromUrl(input: string): Promise<{ url: string; text: string }> {
  let url = parseWebUrl(input);
  if (isLinkedInUrl(url)) {
    throw new ValidationError(
      "LinkedIn only shows profiles to signed-in visitors, so Anvil can't read them. On your LinkedIn profile, choose Resources → Save to PDF, then upload that file.",
    );
  }

  for (let redirects = 0; ; redirects++) {
    await assertPublicHost(url.hostname);
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { "user-agent": "Anvil resume import", accept: "text/html, application/pdf, text/plain" },
      });
    } catch {
      throw new ValidationError("Couldn't reach that page. Check the link and try again.");
    }

    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
      if (redirects >= MAX_REDIRECTS) throw new ValidationError("That link redirects too many times.");
      url = parseWebUrl(new URL(response.headers.get("location")!, url).toString());
      if (isLinkedInUrl(url)) return extractTextFromUrl(url.toString()); // explains LinkedIn
      continue;
    }
    if (!response.ok) {
      throw new ValidationError(`That page answered with an error (${response.status}). Is it public?`);
    }

    const bytes = await readCapped(response);
    const type = response.headers.get("content-type") ?? "";
    let text: string;
    if (type.includes("application/pdf") || url.pathname.toLowerCase().endsWith(".pdf")) {
      text = await pdfToText(bytes);
    } else if (type.includes("text/html") || type.includes("application/xhtml")) {
      text = htmlToText(new TextDecoder().decode(bytes));
    } else if (type.startsWith("text/")) {
      text = new TextDecoder().decode(bytes);
    } else {
      throw new ValidationError("That link isn't a web page or PDF.");
    }
    return { url: url.toString(), text: cleanText(text) };
  }
}

function parseWebUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new ValidationError("Enter a full link, starting with https://.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ValidationError("Links must start with http:// or https://.");
  }
  if (url.username || url.password) throw new ValidationError("Links can't contain a username or password.");
  return url;
}

// Addresses that point into your own machine or network: never fetch those.
const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const)
  blocked.addSubnet(net, prefix, "ipv6");

function isPrivateAddress(address: string): boolean {
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return blocked.check(mapped[1], "ipv4");
  return blocked.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
}

async function assertPublicHost(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "");
  let addresses: { address: string }[];
  try {
    addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  } catch {
    throw new ValidationError("Couldn't find that website. Check the link.");
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new ValidationError("That link points to a private or local address, which Anvil won't open.");
  }
}

async function readCapped(response: Response): Promise<Uint8Array> {
  if (Number(response.headers.get("content-length") ?? 0) > MAX_DOWNLOAD_BYTES) {
    throw new ValidationError("That page is too large to import (over 5 MB).");
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DOWNLOAD_BYTES) {
      await reader.cancel();
      throw new ValidationError("That page is too large to import (over 5 MB).");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// ---------- text cleanup ----------

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article|\/header)\b[^>]*>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (match, code: string) => {
      if (code[0] === "#") {
        const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " ";
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    });
}

function cleanText(text: string): string {
  const cleaned = text
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .split("\n")
    .map((line) => line.replace(/ {2,}/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length < 20) {
    throw new ValidationError(
      "Couldn't find any text in it. If it's a scanned image, try a different file or enter your details by hand.",
    );
  }
  return cleaned.slice(0, MAX_IMPORT_TEXT);
}
