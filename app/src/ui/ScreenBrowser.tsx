import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, BookOpen, ExternalLink, Link2, Play, RefreshCw, Search, Shuffle, X } from 'lucide-react-native';
import { t } from '../i18n';
import { audio } from '../services/audio';
import { WIKI_CATEGORIES, wikiArticle, wikiCategoryPicks, wikiRandomTitle, wikiSearch, type WikiArticle, type WikiCategory, type WikiHit, type WikiLang, type WikiSummary } from '../services/wiki';
import { useUi } from '../store/ui';
import { colors, fonts, radius, space } from '../theme/tokens';
import { ICON } from './components/kit';
import { Embed } from './components/Embed';
import { BAR_WIDE } from './BottomBar';

type Tab = 'article' | 'youtube';

/** YouTube linkinden gömme adresi. Video, kısa, canlı ve playlist linklerini tanır. */
export function youtubeEmbed(input: string): string | null {
  const s = input.trim();
  const list = s.match(/[?&]list=([\w-]+)/)?.[1];
  const id = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/)?.[1] ?? (/^[\w-]{11}$/.test(s) ? s : null);
  const base = 'https://www.youtube-nocookie.com/embed/';
  if (id) return `${base}${id}?autoplay=1&rel=0${list ? `&list=${list}` : ''}`;
  if (list) return `${base}videoseries?list=${list}&autoplay=1&rel=0`;
  return null;
}

/** Bilgisayar açıkken: oda kararır, önümüzde çerçevesiz, koyu bir okuma ekranı. */
export function ScreenBrowser() {
  const open = useUi((s) => s.screenOpen);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('article');
  const [lang, setLang] = useState<WikiLang>('tr');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<WikiHit[] | null>(null);
  const [article, setArticle] = useState<WikiArticle | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Kategori akışı: bir istekte gelen adaylar sırayla gösterilir, bitince yenisi çekilir
  const [cat, setCat] = useState<WikiCategory | null>(null);
  const [picks, setPicks] = useState<WikiSummary[]>([]);
  const [yt, setYt] = useState('');
  const [ytSrc, setYtSrc] = useState<string | null>(null);
  const close = () => useUi.getState().set({ screenOpen: false });

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') useUi.getState().set({ screenOpen: false }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  const wide = width >= BAR_WIDE;
  const top = insets.top + (wide ? 96 : 150);
  const bottom = insets.bottom + (wide ? 88 : 150);
  const w = Math.min(1040, width - space.lg * 2);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr(null);
    try { await fn(); } catch { setErr(t('screen.error')); } finally { setBusy(false); }
  };
  const search = () => query.trim() && run(async () => { setArticle(null); setCat(null); setHits(await wikiSearch(query.trim(), lang)); });
  const read = (title: string) => run(async () => setArticle(await wikiArticle(title, lang)));
  const random = () => run(async () => setArticle(await wikiArticle(await wikiRandomTitle(lang), lang)));
  const pickFrom = (c: WikiCategory) => run(async () => {
    setCat(c); setHits(null); setArticle(null);
    const list = await wikiCategoryPicks(c, lang);
    if (!list.length) throw new Error('empty');
    setPicks(list);
  });
  const nextPick = () => (picks.length > 1 ? setPicks(picks.slice(1)) : cat && pickFrom(cat));
  const summary = cat ? picks[0] ?? null : null;
  const home = () => { setCat(null); setPicks([]); setHits(null); setArticle(null); setErr(null); };
  const openYt = (url: string) => {
    const src = youtubeEmbed(url);
    if (!src) { setErr(t('screen.ytInvalid')); return; }
    setErr(null);
    // YouTube çalarken lofi radyo susar
    if (useUi.getState().radioPlaying) { audio.stop(); useUi.getState().set({ radioPlaying: false }); }
    setYtSrc(src);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={[StyleSheet.absoluteFill, st.scrim]} onPress={close} accessibilityLabel={t('screen.close')} />
      <View style={[st.screen, { width: w, top, bottom, left: (width - w) / 2 }]} accessibilityViewIsModal>
          {/* Üst çubuk: sekmeler, arama / link, kapat */}
          <View style={st.bar}>
            <View style={st.tabs} accessibilityRole="tablist">
              {(['article', 'youtube'] as Tab[]).map((id) => (
                <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => { setTab(id); setErr(null); }} style={[st.tab, tab === id && st.tabOn]}>
                  {id === 'article'
                    ? <BookOpen size={ICON.size - 2} strokeWidth={ICON.stroke} color={tab === id ? colors.text : colors.textDim} />
                    : <Play size={ICON.size - 2} strokeWidth={ICON.stroke} color={tab === id ? colors.text : colors.textDim} />}
                  {wide && <Text style={[st.tabText, tab === id && { color: colors.text }]}>{t(id === 'article' ? 'screen.article' : 'screen.youtube')}</Text>}
                </Pressable>
              ))}
            </View>
            <View style={st.field}>
              {tab === 'article'
                ? <Search size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.textMuted} />
                : <Link2 size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.textMuted} />}
              {tab === 'article' ? (
                <TextInput
                  value={query} onChangeText={setQuery} onSubmitEditing={search} returnKeyType="search"
                  placeholder={t('screen.search')} placeholderTextColor={colors.textMuted} style={st.input} accessibilityLabel={t('screen.search')}
                />
              ) : (
                <TextInput
                  value={yt} onChangeText={setYt} onSubmitEditing={() => openYt(yt)} returnKeyType="go" autoCapitalize="none"
                  placeholder={t('screen.ytPlaceholder')} placeholderTextColor={colors.textMuted} style={st.input} accessibilityLabel={t('screen.ytPlaceholder')}
                  autoFocus
                />
              )}
              {tab === 'youtube' && (
                <Pressable onPress={() => openYt(yt)} disabled={!yt.trim()} accessibilityRole="button" style={[st.lang, st.langOn, !yt.trim() && { opacity: 0.4 }]}>
                  <Text style={[st.langText, { color: colors.text }]}>{t('screen.ytOpen')}</Text>
                </Pressable>
              )}
              {tab === 'article' && (['tr', 'en'] as WikiLang[]).map((l) => (
                <Pressable key={l} onPress={() => setLang(l)} accessibilityRole="button" accessibilityState={{ selected: lang === l }} style={[st.lang, lang === l && st.langOn]}>
                  <Text style={[st.langText, lang === l && { color: colors.text }]}>{l.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={t('screen.close')} style={st.close}>
              <X size={ICON.size + 2} strokeWidth={ICON.stroke} color={colors.textDim} />
            </Pressable>
          </View>

          {/* İçerik */}
          <View style={st.body}>
            {err && <Text style={st.err}>{err}</Text>}
            {busy && <ActivityIndicator color={colors.accent} style={{ marginTop: space.xl }} />}

            {tab === 'article' && !busy && article && (
              <ScrollView contentContainerStyle={st.reader}>
                <View style={st.readerTop}>
                  <Pressable onPress={() => (hits || summary ? setArticle(null) : home())} style={st.textBtn} accessibilityRole="button">
                    <ArrowLeft size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.textDim} />
                    <Text style={st.textBtnText}>{t(hits ? 'screen.back' : summary ? 'screen.backSummary' : 'screen.categories')}</Text>
                  </Pressable>
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => Linking.openURL(article.url)} style={st.textBtn} accessibilityRole="link">
                    <Text style={st.textBtnText}>{t('screen.openWiki')}</Text>
                    <ExternalLink size={ICON.size - 4} strokeWidth={ICON.stroke} color={colors.textDim} />
                  </Pressable>
                </View>
                <Text style={st.h1} accessibilityRole="header">{article.title}</Text>
                {article.sections.map((sec, i) => (
                  <View key={i} style={{ gap: space.md }}>
                    {sec.heading && <Text style={sec.level <= 2 ? st.h2 : st.h3} accessibilityRole="header">{sec.heading}</Text>}
                    {sec.paragraphs.map((p, j) => <Text key={j} style={st.para} selectable>{p}</Text>)}
                  </View>
                ))}
                <Text style={st.license}>{t('screen.license')}</Text>
              </ScrollView>
            )}

            {tab === 'article' && !busy && !article && hits && (
              <ScrollView contentContainerStyle={st.list}>
                {hits.length === 0 && <Text style={st.muted}>{t('screen.noResults')}</Text>}
                {hits.map((h) => (
                  <Pressable key={h.title} onPress={() => read(h.title)} style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.hit, hovered && { backgroundColor: colors.panelRaised }]} accessibilityRole="button">
                    <Text style={st.hitTitle}>{h.title}</Text>
                    <Text style={st.hitSnip} numberOfLines={2}>{h.snippet}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {tab === 'article' && !busy && !article && !hits && summary && cat && (
              <ScrollView contentContainerStyle={st.reader}>
                <View style={st.readerTop}>
                  <Pressable onPress={home} style={st.textBtn} accessibilityRole="button">
                    <ArrowLeft size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.textDim} />
                    <Text style={st.textBtnText}>{t('screen.categories')}</Text>
                  </Pressable>
                  <View style={{ flex: 1 }} />
                  <Text style={st.kicker}>{cat.label}</Text>
                </View>
                {summary.image && <Image source={{ uri: summary.image }} style={st.cover} resizeMode="cover" accessibilityIgnoresInvertColors />}
                <Text style={st.h1} accessibilityRole="header">{summary.title}</Text>
                {summary.extract.split('\n').filter(Boolean).slice(0, 4).map((p, j) => <Text key={j} style={st.para} selectable>{p}</Text>)}
                <View style={st.actions}>
                  <Pressable onPress={() => read(summary.title)} style={st.cta} accessibilityRole="button">
                    <BookOpen size={ICON.size} strokeWidth={ICON.stroke} color={colors.night} />
                    <Text style={st.ctaText}>{t('screen.readFull')}</Text>
                  </Pressable>
                  <Pressable onPress={nextPick} style={st.ghost} accessibilityRole="button">
                    <RefreshCw size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.text} />
                    <Text style={st.ghostText}>{t('screen.another')}</Text>
                  </Pressable>
                </View>
                <Text style={st.license}>{t('screen.license')}</Text>
              </ScrollView>
            )}

            {tab === 'article' && !busy && !article && !hits && !summary && (
              <ScrollView contentContainerStyle={st.empty}>
                <Text style={st.emptyTitle}>{t('screen.emptyTitle')}</Text>
                <Text style={st.muted}>{t('screen.emptyBody')}</Text>
                <View style={st.chips}>
                  {WIKI_CATEGORIES.map((c) => (
                    <Pressable key={c.id} onPress={() => pickFrom(c)} accessibilityRole="button" style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.chip, hovered && { backgroundColor: colors.panelRaised }]}>
                      <Text style={st.chipText}>{c.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable onPress={random} accessibilityRole="button" style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [st.chip, hovered && { backgroundColor: colors.panelRaised }]}>
                    <Shuffle size={ICON.size - 4} strokeWidth={ICON.stroke} color={colors.textDim} />
                    <Text style={st.chipText}>{t('screen.random')}</Text>
                  </Pressable>
                </View>
              </ScrollView>
            )}

            {tab === 'youtube' && (ytSrc ? (
              <Embed src={ytSrc} title="YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" style={st.video} />
            ) : (
              <View style={st.empty}>
                <Play size={28} strokeWidth={ICON.stroke} color={colors.textMuted} />
                <Text style={st.emptyTitle}>{t('screen.ytTitle')}</Text>
                <Text style={st.muted}>{t('screen.ytBody')}</Text>
              </View>
            ))}
          </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  // Çerçevesiz koyu ekran: gözü yormasın diye düz, sıcak bir koyu ton ve tek kıl çizgisi
  screen: { position: 'absolute', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#17151B', borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderBottomWidth: 1, borderBottomColor: 'rgba(244,234,223,0.08)' },
  tabs: { flexDirection: 'row', gap: space.xs },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: space.md, borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.panelRaised },
  tabText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.textDim },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 36, paddingLeft: space.md, paddingRight: space.xs, borderRadius: radius.sm, backgroundColor: colors.panel },
  input: { flex: 1, minWidth: 0, height: 36, color: colors.text, fontFamily: fonts.body, fontSize: 14 },
  lang: { height: 28, paddingHorizontal: space.sm, borderRadius: 6, justifyContent: 'center' },
  langOn: { backgroundColor: colors.panelRaised },
  langText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.textMuted },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  err: { fontFamily: fonts.body, fontSize: 13, color: colors.danger, textAlign: 'center', marginTop: space.md },
  reader: { paddingHorizontal: space.xl, paddingVertical: space.lg, gap: space.lg, maxWidth: 720, width: '100%', alignSelf: 'center' },
  readerTop: { flexDirection: 'row', alignItems: 'center' },
  textBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  textBtnText: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.textDim },
  h1: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36, color: colors.text },
  h2: { fontFamily: fonts.heading, fontSize: 21, lineHeight: 28, color: colors.text, marginTop: space.sm },
  h3: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 24, color: colors.textDim },
  para: { fontFamily: fonts.body, fontSize: 17, lineHeight: 28, color: '#D9D0C4' },
  kicker: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.accent },
  cover: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.panel },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  ghost: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.panelRaised, marginTop: space.sm },
  ghostText: { fontFamily: fonts.heading, fontSize: 15, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, maxWidth: 560, marginTop: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.panel },
  chipText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.text },
  license: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: space.lg },
  list: { padding: space.md, gap: space.xs, maxWidth: 760, width: '100%', alignSelf: 'center' },
  hit: { padding: space.md, borderRadius: radius.sm, gap: 2 },
  hitTitle: { fontFamily: fonts.heading, fontSize: 16, color: colors.text },
  hitSnip: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.textDim },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl },
  emptyTitle: { fontFamily: fonts.heading, fontSize: 22, color: colors.text, textAlign: 'center' },
  muted: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.textMuted, textAlign: 'center', maxWidth: 440 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 44, paddingHorizontal: space.xl, borderRadius: radius.pill, backgroundColor: colors.accent, marginTop: space.sm },
  ctaText: { fontFamily: fonts.heading, fontSize: 16, color: colors.night },
  video: { flex: 1, backgroundColor: '#000' },
});
