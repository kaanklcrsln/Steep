import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pause, Play, RotateCcw, RotateCw, SkipBack, SkipForward, Square, Volume2, VolumeX, Wallet, X, Link, Radio as RadioIcon, ZoomIn, ZoomOut, type LucideIcon } from 'lucide-react-native';
import { t } from '../i18n';
import { dateKey, formatClock } from '../domain/time';
import { audio } from '../services/audio';
import { usePomodoro, remainingMs } from '../store/pomodoro';
import { useSettings } from '../store/settings';
import { useStats } from '../store/stats';
import { useUi } from '../store/ui';
import { money, useWallet } from '../store/wallet';
import { useNow } from '../hooks/useNow';
import { colors, fonts, MIN_TOUCH, radius, space } from '../theme/tokens';
import { ICON, IconButton, Slider } from './components/kit';
import { Embed } from './components/Embed';

/** Bu genişliğin altında bar iki satıra iner, kamera düğmeleri barın üstünde durur. */
export const BAR_WIDE = 820;

function RoundBtn({ icon: Icon, label, onPress, primary, size = MIN_TOUCH }: { icon: LucideIcon; label: string; onPress: () => void; primary?: boolean; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label}
      onPress={() => { audio.pit(primary ? 1 : 0.9); onPress(); }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        st.round, { width: size, height: size, borderRadius: size / 2 },
        primary && st.roundPrimary,
        !primary && hovered && { backgroundColor: colors.panelRaised },
        pressed && { transform: [{ scale: 0.95 }] },
      ]}
    >
      <Icon size={primary ? ICON.size + 2 : ICON.size} strokeWidth={ICON.stroke} color={primary ? colors.night : colors.text} fill={primary && (Icon === Play || Icon === Pause) ? colors.night : 'none'} />
    </Pressable>
  );
}

export function CameraControls() {
  const set = useUi((s) => s.set);
  return (
    <View style={st.camRow}>
      <IconButton icon={RotateCcw} label={t('hud.rotateL')} onPress={() => set({ camRot: useUi.getState().camRot + 1 })} />
      <IconButton icon={RotateCw} label={t('hud.rotateR')} onPress={() => set({ camRot: useUi.getState().camRot - 1 })} />
      <IconButton icon={ZoomOut} label={t('hud.zoomOut')} onPress={() => set({ zoom: Math.max(0.7, useUi.getState().zoom / 1.2) })} />
      <IconButton icon={ZoomIn} label={t('hud.zoomIn')} onPress={() => set({ zoom: Math.min(2.6, useUi.getState().zoom * 1.2) })} />
    </View>
  );
}

/** Ekranın üst ortasındaki pomodoro. */
export function PomodoroWidget({ wide }: { wide: boolean }) {
  const p = usePomodoro();
  const cfg = useSettings((s) => s.pomodoro);
  const tz = useSettings((s) => s.timezone);
  const now = useNow(250);
  const [goal, setGoal] = useState('');
  const idle = p.phase === 'idle';
  const left = idle ? cfg.focusMin * 60000 : remainingMs(p, now);
  const label = t(`pomodoro.${idle ? 'idle' : p.phase}` as 'pomodoro.idle');
  const roundNo = (p.doneInCycle % cfg.roundsUntilLong) + (p.phase === 'focus' || idle ? 1 : 0);
  const progress = idle ? 0 : 1 - left / p.durationMs;
  const start = () => { p.startFocus(goal, cfg); setGoal(''); };
  const isBreak = p.phase === 'short' || p.phase === 'long';

  return (
    <View style={st.pomo}>
      {p.goalToCheck && (
        <View style={st.goalCheck}>
          <Text style={st.goalCheckText} numberOfLines={1}>{t('pomodoro.goalDone')} “{p.goalToCheck}”</Text>
          <Pressable style={st.textBtn} onPress={() => { useStats.getState().addGoal(dateKey(Date.now(), tz)); p.clearGoalCheck(); }}><Text style={[st.textBtnText, { color: colors.accent }]}>{t('pomodoro.yes')}</Text></Pressable>
          <Pressable style={st.textBtn} onPress={() => p.clearGoalCheck()}><Text style={st.textBtnText}>{t('pomodoro.no')}</Text></Pressable>
        </View>
      )}
      <View style={st.pomoRow}>
        {idle && wide && (
          <TextInput
            value={goal} onChangeText={setGoal} maxLength={80}
            placeholder={t('pomodoro.goalPlaceholder')} placeholderTextColor={colors.textMuted}
            style={st.goalInput} accessibilityLabel={t('pomodoro.goalPrompt')} returnKeyType="go" onSubmitEditing={start}
          />
        )}
        <View style={st.clockCol} accessible accessibilityLabel={`${label}, kalan ${formatClock(left)}`}>
          <Text style={st.clock} maxFontSizeMultiplier={1.2}>{formatClock(left)}</Text>
          <Text style={st.phase} numberOfLines={1}>
            {label} · {t('pomodoro.round', { n: Math.max(1, roundNo), total: cfg.roundsUntilLong })}
            {p.phase === 'focus' && !!p.goal ? ` · ${p.goal}` : ''}
          </Text>
        </View>
        {idle && <RoundBtn primary icon={Play} label={t('pomodoro.start')} onPress={start} />}
        {!idle && (p.running
          ? <RoundBtn primary icon={Pause} label={t('pomodoro.pause')} onPress={p.pause} />
          : <RoundBtn primary icon={Play} label={t('pomodoro.resume')} onPress={p.resume} />)}
        {p.phase === 'focus' && <RoundBtn icon={Square} label={t('pomodoro.cancel')} onPress={p.cancel} />}
        {isBreak && <RoundBtn icon={SkipForward} label={t('pomodoro.skipBreak')} onPress={p.skipBreak} />}
      </View>
      <View style={st.progress}><View style={[st.progressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: isBreak ? colors.ok : colors.accent }]} /></View>
    </View>
  );
}

/** Spotify linkinden gömme adresi (playlist, albüm, şarkı, sanatçı, podcast). */
export function spotifyEmbed(input: string): string | null {
  const m = input.trim().match(/(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?|spotify:)(playlist|album|track|episode|show|artist)[/:]([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator&theme=0` : null;
}

function SpotifyConnect({ onClose }: { onClose: () => void }) {
  const cur = useSettings((s) => s.spotifyUrl);
  const [url, setUrl] = useState(cur ?? '');
  const [err, setErr] = useState(false);
  const save = () => {
    if (!spotifyEmbed(url)) { setErr(true); return; }
    if (useUi.getState().radioPlaying) { audio.stop(); useUi.getState().set({ radioPlaying: false }); }
    useSettings.getState().set({ spotifyUrl: url.trim(), musicSource: 'spotify' });
    onClose();
  };
  return (
    <View style={st.connect} accessibilityViewIsModal>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[st.station, { flex: 1, fontSize: 16 }]}>{t('spotify.title')}</Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} style={st.mute}>
          <X size={ICON.size} strokeWidth={ICON.stroke} color={colors.textDim} />
        </Pressable>
      </View>
      <Text style={st.connectBody}>{t('spotify.body')}</Text>
      <TextInput
        value={url} onChangeText={(v) => { setUrl(v); setErr(false); }} onSubmitEditing={save} autoCapitalize="none" autoFocus
        placeholder={t('spotify.placeholder')} placeholderTextColor={colors.textMuted} style={[st.goalInput, { width: '100%' }]}
        accessibilityLabel={t('spotify.title')}
      />
      {err && <Text style={[st.connectBody, { color: colors.danger }]}>{t('spotify.invalid')}</Text>}
      <Pressable onPress={save} accessibilityRole="button" style={st.connectBtn}><Text style={st.connectBtnText}>{t('spotify.save')}</Text></Pressable>
    </View>
  );
}

function RadioPlayer({ wide }: { wide: boolean }) {
  const a = useSettings((s) => s.audio);
  const source = useSettings((s) => s.musicSource);
  const spotifyUrl = useSettings((s) => s.spotifyUrl);
  const setS = useSettings((s) => s.set);
  const playing = useUi((s) => s.radioPlaying);
  const [connecting, setConnecting] = useState(false);
  const lastVol = useRef(a.music || 0.6);
  const n = audio.stations.length;
  const station = a.station % n;
  const play = (i: number) => {
    const k = ((i % n) + n) % n;
    audio.play(k);
    useUi.getState().set({ radioPlaying: true });
    setS({ audio: { ...useSettings.getState().audio, station: k } });
  };
  const toggle = () => {
    if (playing) { audio.stop(); useUi.getState().set({ radioPlaying: false }); }
    else play(station);
  };
  const setVol = (music: number) => {
    if (music > 0) lastVol.current = music;
    setS({ audio: { ...useSettings.getState().audio, music } });
  };
  const toSpotify = () => {
    audio.pit();
    if (!spotifyUrl) { setConnecting(true); return; }
    if (playing) { audio.stop(); useUi.getState().set({ radioPlaying: false }); }
    setS({ musicSource: 'spotify' });
  };
  const muted = a.music === 0;
  const embed = source === 'spotify' && spotifyUrl ? spotifyEmbed(spotifyUrl) : null;

  return (
    <View style={st.radio}>
      {connecting && <SpotifyConnect onClose={() => setConnecting(false)} />}
      {embed ? (
        <>
          <Embed src={embed} title="Spotify" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" style={[st.spotify, !wide && { flex: 1, width: undefined }]} />
          <View style={{ gap: 2 }}>
            <Pressable onPress={() => setConnecting(true)} accessibilityRole="button" accessibilityLabel={t('spotify.change')} style={st.mute}>
              <Link size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.textDim} />
            </Pressable>
            <Pressable onPress={() => { audio.pit(); setS({ musicSource: 'lofi' }); }} accessibilityRole="button" accessibilityLabel={t('spotify.backToLofi')} style={st.mute}>
              <RadioIcon size={ICON.size - 2} strokeWidth={ICON.stroke} color={colors.textDim} />
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <View style={st.nowPlaying}>
            <Text style={st.station} numberOfLines={1}>{audio.stations[station].name}</Text>
            <Pressable onPress={toSpotify} accessibilityRole="button" accessibilityLabel={spotifyUrl ? t('spotify.useSpotify') : t('spotify.connect')} hitSlop={6}>
              <Text style={st.spotifyLink} numberOfLines={1}>{spotifyUrl ? t('spotify.useSpotify') : t('spotify.connect')}</Text>
            </Pressable>
          </View>
          <View style={st.transport}>
            <RoundBtn icon={SkipBack} label={t('radio.prev')} onPress={() => play(station - 1)} size={36} />
            <RoundBtn primary icon={playing ? Pause : Play} label={playing ? t('radio.pause') : t('radio.play')} onPress={toggle} size={40} />
            <RoundBtn icon={SkipForward} label={t('radio.next')} onPress={() => play(station + 1)} size={36} />
          </View>
          <View style={st.volume}>
            <Pressable
              accessibilityRole="button" accessibilityLabel={muted ? t('radio.unmute') : t('radio.mute')}
              onPress={() => setVol(muted ? lastVol.current : 0)} style={st.mute} hitSlop={4}
            >
              {muted
                ? <VolumeX size={ICON.size} strokeWidth={ICON.stroke} color={colors.textDim} />
                : <Volume2 size={ICON.size} strokeWidth={ICON.stroke} color={colors.textDim} />}
            </Pressable>
            <Slider label={t('radio.volume')} value={a.music} onChange={setVol} width={80} />
          </View>
        </>
      )}
    </View>
  );
}

function WalletChip() {
  const balance = useWallet((s) => s.balance);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${t('market.balance')} ${money(balance)}, ${t('market.open')}`}
      onPress={() => { audio.pit(); useUi.getState().set({ marketOpen: true, settingsOpen: false }); }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [st.wallet, hovered && { backgroundColor: colors.panelRaised }, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <Wallet size={ICON.size} strokeWidth={ICON.stroke} color={colors.textDim} />
      <Text style={st.walletText}>{money(balance)}</Text>
    </Pressable>
  );
}

/** Ekranın altı: kamera solda, bakiye ortada, radyo sağda. Dar ekranda bar yalnızca radyo. */
export function BottomBar() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= BAR_WIDE;
  return (
    <View style={[st.bar, { paddingBottom: insets.bottom + space.sm }, !wide && st.barNarrow]}>
      {wide ? (
        <>
          <View style={st.side}><CameraControls /></View>
          <WalletChip />
        </>
      ) : (
        <View style={st.floatRow} pointerEvents="box-none"><CameraControls /><WalletChip /></View>
      )}
      <View style={[st.side, { alignItems: 'flex-end' }, !wide && { alignItems: 'stretch' }]}><RadioPlayer wide={wide} /></View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', alignItems: 'center', gap: space.lg,
    paddingTop: space.sm, paddingHorizontal: space.lg,
    backgroundColor: 'rgba(26,22,32,0.92)', borderTopWidth: 1, borderTopColor: 'rgba(244,234,223,0.08)',
  },
  barNarrow: { flexDirection: 'column', alignItems: 'stretch', gap: space.sm },
  side: { flex: 1, minWidth: 0 },
  floatRow: { position: 'absolute', bottom: '100%', left: space.lg, right: space.lg, marginBottom: space.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: space.sm, height: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: 'rgba(37,31,44,0.92)', borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)' },
  walletText: { fontFamily: fonts.heading, fontSize: 18, color: colors.text, fontVariant: ['tabular-nums'] },
  camRow: { flexDirection: 'row', gap: space.sm },

  pomo: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, borderRadius: radius.md, backgroundColor: 'rgba(26,22,32,0.9)', borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)' },
  pomoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  clockCol: { alignItems: 'center', minWidth: 120 },
  clock: { fontFamily: fonts.headingBold, fontSize: 32, lineHeight: 36, color: colors.text, fontVariant: ['tabular-nums'] },
  phase: { fontFamily: fonts.body, fontSize: 12, color: colors.textDim, maxWidth: 220 },
  goalInput: { width: 200, height: 40, borderRadius: radius.sm, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panelBorder, color: colors.text, paddingHorizontal: space.md, fontFamily: fonts.body, fontSize: 14 },
  progress: { width: 200, height: 3, borderRadius: 2, backgroundColor: colors.panelBorder, overflow: 'hidden' },
  progressFill: { height: '100%' },
  goalCheck: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: 360 },
  goalCheckText: { fontFamily: fonts.body, fontSize: 13, color: colors.text, flexShrink: 1 },
  textBtn: { minHeight: 32, paddingHorizontal: space.sm, justifyContent: 'center' },
  textBtnText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textDim },

  round: { alignItems: 'center', justifyContent: 'center' },
  roundPrimary: { backgroundColor: colors.text },

  radio: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nowPlaying: { flexShrink: 1, flexGrow: 1, minWidth: 0, maxWidth: 160 },
  station: { fontFamily: fonts.heading, fontSize: 14, color: colors.text },
  spotifyLink: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.ok, marginTop: 2 },
  spotify: { width: 340, height: 80, borderRadius: 12, overflow: 'hidden' },
  connect: {
    position: 'absolute', bottom: '100%', right: 0, marginBottom: space.md, width: 340, maxWidth: '100%', padding: space.lg, gap: space.sm,
    backgroundColor: colors.panel, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(244,234,223,0.08)',
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 0, height: 8 },
  },
  connectBody: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.textDim },
  connectBtn: { height: 40, borderRadius: radius.sm, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  connectBtnText: { fontFamily: fonts.heading, fontSize: 15, color: colors.night },
  transport: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  volume: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  mute: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
