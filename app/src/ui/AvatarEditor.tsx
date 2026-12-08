import { View } from 'react-native';
import { t } from '../i18n';
import { AVATAR_OPTIONS } from '../data';
import { useAvatar } from '../store/avatar';
import { AvatarPreview } from '../scene/AvatarPreview';
import { space } from '../theme/tokens';
import { ChipRow, Row, Swatches } from './components/kit';

type Opt = { id: string; name: string };
const ids = (o: Opt[]) => o.map((x) => x.id);
const namer = (o: Opt[]) => (id: string) => o.find((x) => x.id === id)?.name ?? id;

export function AvatarEditor() {
  const { avatar: a, setAvatar } = useAvatar();
  const O = AVATAR_OPTIONS;
  return (
    <View style={{ gap: space.lg }}>
      <AvatarPreview cfg={a} />
      <Row label={t('avatar.skin')}><Swatches label={t('avatar.skin')} colors={O.skin} value={a.skin} onChange={(skin) => setAvatar({ skin })} /></Row>
      <Row label={t('avatar.hairStyle')}><ChipRow options={ids(O.hairStyle)} value={a.hairStyle} format={namer(O.hairStyle)} onChange={(hairStyle) => setAvatar({ hairStyle })} /></Row>
      <Row label={t('avatar.hairColor')}><Swatches label={t('avatar.hairColor')} colors={O.hairColor} value={a.hairColor} onChange={(hairColor) => setAvatar({ hairColor })} /></Row>
      <Row label={t('avatar.eyes')}><ChipRow options={ids(O.eyes)} value={a.eyes} format={namer(O.eyes)} onChange={(eyes) => setAvatar({ eyes })} /></Row>
      <Row label={t('avatar.top')}><ChipRow options={ids(O.top)} value={a.top} format={namer(O.top)} onChange={(top) => setAvatar({ top })} /></Row>
      <Row label={t('avatar.topColor')}><Swatches label={t('avatar.topColor')} colors={O.clothColor} value={a.topColor} onChange={(topColor) => setAvatar({ topColor })} /></Row>
      <Row label={t('avatar.bottom')}><ChipRow options={ids(O.bottom)} value={a.bottom} format={namer(O.bottom)} onChange={(bottom) => setAvatar({ bottom })} /></Row>
      <Row label={t('avatar.bottomColor')}><Swatches label={t('avatar.bottomColor')} colors={O.clothColor} value={a.bottomColor} onChange={(bottomColor) => setAvatar({ bottomColor })} /></Row>
      <Row label={t('avatar.glasses')}><ChipRow options={ids(O.glasses)} value={a.glasses} format={namer(O.glasses)} onChange={(glasses) => setAvatar({ glasses })} /></Row>
      <Row label={t('avatar.hat')}><ChipRow options={ids(O.hat)} value={a.hat} format={namer(O.hat)} onChange={(hat) => setAvatar({ hat })} /></Row>
    </View>
  );
}
