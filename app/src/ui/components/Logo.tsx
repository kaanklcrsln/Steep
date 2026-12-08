import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/tokens';
import { SYMBOL, WORDMARK } from './logoPaths';

const ratio = (vb: string) => { const [, , w, h] = vb.split(' ').map(Number); return w / h; };

/** Steep kelime işareti (harfler yokuş çıkar). Yükseklik verilir, genişlik orandan gelir. */
export function Wordmark({ height = 48, color = colors.text }: { height?: number; color?: string }) {
  return (
    <Svg width={height * ratio(WORDMARK.viewBox)} height={height} viewBox={WORDMARK.viewBox} accessibilityRole="image" accessibilityLabel="Steep">
      <Path d={WORDMARK.d} fill={color} />
    </Svg>
  );
}

/** Küçük alanlar için sembol: "s" ve yükselen çizgi. */
export function LogoSymbol({ size = 32, color = colors.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox={SYMBOL.viewBox} accessibilityRole="image" accessibilityLabel="Steep">
      <Path d={SYMBOL.d} fill={color} />
    </Svg>
  );
}
