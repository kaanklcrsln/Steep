import { View } from 'react-native';
import { RoomScene } from '../scene/RoomScene';
import { colors } from '../theme/tokens';
import { useAppActive, useAudioController, usePomodoroController, useWeatherController } from '../hooks/controllers';
import { Hud } from './Hud';

export function MainScreen() {
  const active = useAppActive();
  usePomodoroController();
  useWeatherController();
  useAudioController();
  return (
    <View style={{ flex: 1, backgroundColor: colors.void }}>
      <RoomScene active={active} />
      <Hud />
    </View>
  );
}
