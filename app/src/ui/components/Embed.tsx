import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts } from '../../theme/tokens';

export interface EmbedProps { src: string; title: string; allow?: string }

/**
 * Mobil yer tutucu. Web sürümü Embed.web.tsx (iframe).
 * Mobil geçişte: `npx expo install react-native-webview` ile <WebView source={{ uri: src }} />.
 */
export function Embed({ title, style }: EmbedProps & { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night }, style]}>
      <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.textMuted }}>{title}: mobilde WebView ile açılacak</Text>
    </View>
  );
}
