import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { EmbedProps } from './Embed';

/** Web: gömülü iframe (YouTube, Spotify). */
export function Embed({ src, title, style, allow }: EmbedProps & { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <iframe
        src={src} title={title} allow={allow} allowFullScreen loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        style={{ border: 0, width: '100%', height: '100%', borderRadius: 'inherit', display: 'block' }}
      />
    </View>
  );
}
