import * as React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import HomeScreen from './src/screens/HomeScreen';
import CreateScreen from './src/screens/CreateScreen';
import PitchScreen from './src/screens/PitchScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import UpgradeScreen from './src/screens/UpgradeScreen';
import OnboardingScreen, { APP_CONFIGS } from './src/components/OnboardingScreen';
import { incrementSessionCount } from './src/utils/SmartRatingPrompt';

const Tab = createBottomTabNavigator();
const THEME_COLOR = '#059669';

export default function App() {
  const [showOnboarding, setShowOnboarding] = React.useState(false);
  const [isReady, setIsReady] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      const done = await AsyncStorage.getItem('onboarding_completed');
      if (!done) setShowOnboarding(true);
      await incrementSessionCount();
      setIsReady(true);
    })();
  }, []);

  if (!isReady) return null;

  if (showOnboarding) {
    return (
      <SafeAreaProvider>
        <OnboardingScreen
          appConfig={APP_CONFIGS.ProposalAI}
          onComplete={() => setShowOnboarding(false)}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <Tab.Navigator
          screenOptions={({ route }) => ({
            tabBarIcon: ({ focused, color, size }) => {
              let iconName;
              if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
              else if (route.name === 'Create') iconName = focused ? 'document-text' : 'document-text-outline';
              else if (route.name === 'Pitch') iconName = focused ? 'mic' : 'mic-outline';
              else if (route.name === 'History') iconName = focused ? 'time' : 'time-outline';
              else if (route.name === 'Upgrade') iconName = focused ? 'rocket' : 'rocket-outline';
              return <Ionicons name={iconName} size={size} color={color} />;
            },
            tabBarActiveTintColor: THEME_COLOR,
            tabBarInactiveTintColor: '#999',
            tabBarStyle: { paddingBottom: 5, height: 60 },
            headerShown: false,
          })}
        >
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Create" component={CreateScreen} />
          <Tab.Screen name="Pitch" component={PitchScreen} />
          <Tab.Screen name="History" component={HistoryScreen} />
          <Tab.Screen name="Upgrade" component={UpgradeScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
