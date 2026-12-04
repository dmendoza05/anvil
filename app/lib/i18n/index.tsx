/**
 * Anvil's translations. English (messages/en.ts) is the source: every other
 * language has the same keys, which TypeScript checks, so a missing one fails
 * the build.
 *
 * - t("settings.title"): a string.
 * - t("cleanup.chats", { count: 3 }): {name} placeholders filled in; a key whose
 *   value is { one, other } picks the plural form for `count`.
 * - t.rich("apiKeys.savedAs", { env: <code>…</code>, link: (text) => <a>{text}</a> }):
 *   a React node, for text with markup. {name} takes a node, <tag>text</tag> a
 *   function of its text.
 *
 * In components, useT() follows the language in the root loader; on the server,
 * createTranslator(getLanguage()).
 */
import { Fragment, useMemo, type ReactNode } from "react"
import { useRouteLoaderData } from "react-router"

import type { loader as rootLoader } from "~/root"
import { DEFAULT_LANGUAGE, LANGUAGE_INFO, type Language } from "./languages"
import { en, type Messages } from "./messages/en"
import { es } from "./messages/es"
import { fr } from "./messages/fr"
import { ja } from "./messages/ja"
import { zh } from "./messages/zh"

export { DEFAULT_LANGUAGE, LANGUAGE_INFO, LANGUAGES, isLanguage, type Language } from "./languages"

const CATALOGS: Record<Language, Messages> = { en, es, fr, zh, ja }

type Plural = { one: string; other: string }

/** "settings.title", "cleanup.chats"…: every path to a string or plural in the catalog. */
type Paths<T> = {
  [K in keyof T & string]: T[K] extends string | Plural ? K : `${K}.${Paths<T[K]>}`
}[keyof T & string]

export type MessageKey = Paths<Messages>

type Vars = Record<string, string | number>
type RichVars = Record<string, string | number | ReactNode | ((text: string) => ReactNode)>

export type Translator = {
  (key: MessageKey, vars?: Vars): string
  rich: (key: MessageKey, vars: RichVars) => ReactNode
  language: Language
}

function lookup(catalog: unknown, key: string): string | Plural | undefined {
  let node = catalog
  for (const part of key.split(".")) {
    if (node === null || typeof node !== "object") return undefined
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === "string" || (node !== null && typeof node === "object" && "other" in node)
    ? (node as string | Plural)
    : undefined
}

export function createTranslator(language: Language): Translator {
  const plurals = new Intl.PluralRules(LANGUAGE_INFO[language].tag)

  const template = (key: string, vars?: Record<string, unknown>): string => {
    const value = lookup(CATALOGS[language], key) ?? lookup(en, key) ?? key
    if (typeof value === "string") return value
    const count = Number(vars?.count ?? 0)
    const form = plurals.select(count) as keyof Plural
    return value[form] ?? value.other
  }

  const t = ((key, vars) =>
    template(key, vars).replace(/\{(\w+)\}/g, (match, name: string) =>
      vars && name in vars ? String(vars[name]) : match,
    )) as Translator

  t.rich = (key, vars) => {
    // Plain values first, so they also fill in the text inside tags.
    const text = template(key, vars).replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = vars[name]
      return typeof value === "string" || typeof value === "number" ? String(value) : match
    })
    const out: ReactNode[] = []
    const pattern = /<(\w+)>([\s\S]*?)<\/\1>|\{(\w+)\}/g
    let last = 0
    for (const match of text.matchAll(pattern)) {
      out.push(text.slice(last, match.index))
      const [whole, tag, inner, name] = match
      const value = vars[tag ?? name]
      if (tag) out.push(typeof value === "function" ? value(inner) : inner)
      else out.push(value === undefined ? whole : typeof value === "function" ? whole : (value as ReactNode))
      last = (match.index ?? 0) + whole.length
    }
    out.push(text.slice(last))
    return out.map((node, i) => <Fragment key={i}>{node}</Fragment>)
  }

  t.language = language
  return t
}

/** The language picked in the Settings menu. */
export function useLanguage(): Language {
  return useRouteLoaderData<typeof rootLoader>("root")?.language ?? DEFAULT_LANGUAGE
}

/** A translator for the language picked in the Settings menu. */
export function useT(): Translator {
  const language = useLanguage()
  return useMemo(() => createTranslator(language), [language])
}
