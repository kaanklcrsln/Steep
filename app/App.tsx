import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { IBMPlexSerif_400Regular } from '@expo-google-fonts/ibm-plex-serif/400Regular';
import { IBMPlexSerif_400Regular_Italic } from '@expo-google-fonts/ibm-plex-serif/400Regular_Italic';
import { IBMPlexSerif_500Medium } from '@expo-google-fonts/ibm-plex-serif/500Medium';
import { IBMPlexSerif_600SemiBold } from '@expo-google-fonts/ibm-plex-serif/600SemiBold';
import { useHydrated } from './src/hooks/useHydrated';
import { useSystemReduceMotionListener } from './src/hooks/useReduceMotion';
import { useRoom } from './src/store/room';
import { useSettings } from './src/store/settings';
import { colors } from './src/theme/tokens';
import { MainScreen } from './src/ui/MainScreen';
import { Onboarding } from './src/ui/onboarding/Onboarding';

export default function App() {
  const [fontsLoaded] = useFonts({ IBMPlexSerif_400Regular, IBMPlexSerif_400Regular_Italic, IBMPlexSerif_500Medium, IBMPlexSerif_600SemiBold });
  const hydrated = useHydrated();
  useSystemReduceMotionListener();
  const onboarded = useSettings((s) => s.onboarded);
  const roomReady = useRoom((s) => s.initialized);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {!fontsLoaded || !hydrated ? (
        <View style={{ flex: 1, backgroundColor: colors.night, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : onboarded && roomReady ? <MainScreen /> : <Onboarding />}
    </SafeAreaProvider>
  );
}
