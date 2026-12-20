import React, { useEffect } from 'react';
import { View, ActivityIndicator, Image, Text, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { ToastProvider } from './src/context/ToastContext';
import AppNavigator from './src/navigation/AppNavigator';
import { scheduleDailyLogReminder } from './src/utils/notifications';
import ErrorBoundary from './src/components/ErrorBoundary';
import { LanguageProvider } from './src/i18n';
import { fetchUpdateInBackground } from './src/utils/appUpdates';

function StartupScreen({ message = 'Loading your wardrobe…' }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.startup,
        { backgroundColor: theme.colors.bg },
      ]}
    >
      <Image
        source={require('./assets/icon.png')}
        style={styles.logo}
        resizeMode="contain"
      />

      <Text style={styles.title}>
        <Text style={{ color: theme.colors.text }}>Fold</Text>
        <Text style={{ color: theme.colors.accent }}>D</Text>
      </Text>

      <ActivityIndicator
        size="small"
        color={theme.colors.accent}
        style={styles.spinner}
      />

      <Text
        style={[
          styles.message,
          { color: theme.colors.textFaint },
        ]}
      >
        {message}
      </Text>
    </View>
  );
}

function NotificationBootstrap() {
  const { user } = useAuth();
  const userId = user?.id || user?._id;

  useEffect(() => {
    if (userId) {
      scheduleDailyLogReminder(20, 0).catch(() => {});
    }
  }, [userId]);

  return null;
}

function ThemedApp() {
  const theme = useTheme();

  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_700Bold,
    'FontAwesome6Free-Solid': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Solid.ttf'),
    'FontAwesome6Free-Regular': require('@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/FontAwesome6_Regular.ttf'),
  });

  const fontsReady = fontsLoaded || !!fontError;
  // Font Awesome (all icons) is loaded with the other fonts below.

  return (
    <>
      <StatusBar
        style={theme.mode === 'dark' ? 'light' : 'dark'}
      />

      {!fontsReady ? (
        <StartupScreen message="Preparing the app…" />
      ) : (
        <>
          <NotificationBootstrap />
          <AppNavigator />
        </>
      )}
    </>
  );
}

function App() {
  // Download any published fix quietly; it applies on the next launch.
  useEffect(() => { fetchUpdateInBackground(); }, []);
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <LanguageProvider>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <ThemedApp />
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </LanguageProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

export default App;

const styles = StyleSheet.create({
  startup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  logo: {
    width: 150,
    height: 150,
    borderRadius: 34,
  },

  title: {
    marginTop: 18,
    fontSize: 24,
    fontWeight: '700',
  },

  spinner: {
    marginTop: 24,
  },

  message: {
    marginTop: 10,
    fontSize: 13,
  },
});