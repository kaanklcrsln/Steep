/** Wikipedia (CORS açık, anahtar gerekmez). Ekran tarayıcısının "Makale" sekmesi. */
export type WikiLang = 'tr' | 'en';
export interface WikiHit { title: string; snippet: string }
export interface WikiSection { heading: string | null; level: number; paragraphs: string[] }
export interface WikiArticle { title: string; url: string; sections: WikiSection[] }

const api = (lang: WikiLang, q: Record<string, string>) =>
  `https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ format: 'json', origin: '*', ...q })}`;

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  return res.json() as Promise<T>;
}

const stripTags = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'");

export async function wikiSearch(query: string, lang: WikiLang): Promise<WikiHit[]> {
  const d = await get<{ query?: { search: { title: string; snippet: string }[] } }>(
    api(lang, { action: 'query', list: 'search', srsearch: query, srlimit: '12' }),
  );
  return (d.query?.search ?? []).map((h) => ({ title: h.title, snippet: stripTags(h.snippet) }));
}

export async function wikiRandomTitle(lang: WikiLang): Promise<string> {
  const d = await get<{ query: { random: { title: string }[] } }>(api(lang, { action: 'query', list: 'random', rnnamespace: '0', rnlimit: '1' }));
  return d.query.random[0].title;
}

/** Düz metin özütü; "== Başlık ==" satırlarından bölümlere ayrılır. */
export async function wikiArticle(title: string, lang: WikiLang): Promise<WikiArticle> {
  const d = await get<{ query: { pages: Record<string, { title: string; extract?: string }> } }>(
    api(lang, { action: 'query', prop: 'extracts', explaintext: '1', exsectionformat: 'wiki', redirects: '1', titles: title }),
  );
  const page = Object.values(d.query.pages)[0];
  const sections: WikiSection[] = [{ heading: null, level: 1, paragraphs: [] }];
  for (const raw of (page.extract ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(={2,6})\s*(.+?)\s*\1$/);
    if (m) sections.push({ heading: m[2], level: m[1].length, paragraphs: [] });
    else sections[sections.length - 1].paragraphs.push(line);
  }
  // Boş bölümleri (ör. "Kaynakça" başlığı altında metin yoksa) at
  return {
    title: page.title,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
    sections: sections.filter((s) => s.paragraphs.length > 0),
  };
}

export interface WikiSummary { title: string; extract: string; image: string | null }

/** Okuma kategorileri: Wikipedia kategori ağaçları (deepcat), dile göre adı. */
export const WIKI_CATEGORIES = [
  { id: 'science', label: 'Bilim', tr: 'Bilim', en: 'Science' },
  { id: 'history', label: 'Tarih', tr: 'Tarih', en: 'History' },
  { id: 'sports', label: 'Spor', tr: 'Spor', en: 'Sports' },
  { id: 'tech', label: 'Teknoloji', tr: 'Teknoloji', en: 'Technology' },
  { id: 'space', label: 'Uzay', tr: 'Astronomi', en: 'Astronomy' },
  { id: 'nature', label: 'Doğa', tr: 'Biyoloji', en: 'Biology' },
  { id: 'art', label: 'Sanat', tr: 'Sanat', en: 'Arts' },
  { id: 'philosophy', label: 'Felsefe', tr: 'Felsefe', en: 'Philosophy' },
  { id: 'geography', label: 'Coğrafya', tr: 'Coğrafya', en: 'Geography' },
  { id: 'music', label: 'Müzik', tr: 'Müzik', en: 'Music' },
  { id: 'literature', label: 'Edebiyat', tr: 'Edebiyat', en: 'Literature' },
] as const;
export type WikiCategory = (typeof WIKI_CATEGORIES)[number];

/**
 * Kategoriden rastgele, okunmaya değer makale özetleri (giriş bölümü).
 * Tek istekte 20 aday gelir; kısa taslaklar atılır, görselli olanlar öne alınır.
 */
export async function wikiCategoryPicks(cat: WikiCategory, lang: WikiLang, retry = true): Promise<WikiSummary[]> {
  // Kategori ağacı araması ara sıra hız sınırına takılır ya da hep kısa taslak döner: bir kez daha dene
  const list = await categoryPicksOnce(cat, lang).catch((e) => { if (!retry) throw e; return [] as WikiSummary[]; });
  if (list.length || !retry) return list;
  await new Promise((r) => setTimeout(r, 800));
  return wikiCategoryPicks(cat, lang, false);
}

async function categoryPicksOnce(cat: WikiCategory, lang: WikiLang): Promise<WikiSummary[]> {
  const d = await get<{ query?: { pages: Record<string, { title: string; extract?: string; thumbnail?: { source: string } }> } }>(
    api(lang, {
      action: 'query', generator: 'search', gsrsearch: `deepcat:"${cat[lang]}"`, gsrsort: 'random', gsrlimit: '20', gsrnamespace: '0',
      prop: 'extracts|pageimages', exintro: '1', explaintext: '1', exlimit: '20', piprop: 'thumbnail', pithumbsize: '480',
    }),
  );
  return Object.values(d.query?.pages ?? {})
    .map((p) => ({ title: p.title, extract: (p.extract ?? '').trim(), image: p.thumbnail?.source ?? null }))
    .filter((p) => p.extract.length >= 350)
    .sort((a, b) => Number(!!b.image) - Number(!!a.image));
}
