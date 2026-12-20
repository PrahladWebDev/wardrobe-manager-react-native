import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, getFocusedRouteNameFromRoute, useNavigationState } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Fab from '../components/Fab';
import { haptic } from '../utils/haptics';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import VerifyEmailScreen from '../screens/VerifyEmailScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';
import WardrobeScreen from '../screens/WardrobeScreen';
import AddItemScreen from '../screens/AddItemScreen';
import ItemDetailScreen from '../screens/ItemDetailScreen';
import BarcodeScanScreen from '../screens/BarcodeScanScreen';
import OutfitsScreen from '../screens/OutfitsScreen';
import CreateOutfitScreen from '../screens/CreateOutfitScreen';
import OutfitDetailScreen from '../screens/OutfitDetailScreen';
import PollsScreen from '../screens/PollsScreen';
import CreatePollScreen from '../screens/CreatePollScreen';
import PollResultsScreen from '../screens/PollResultsScreen';
import VotePollScreen from '../screens/VotePollScreen';
import TodayScreen from '../screens/TodayScreen';
import CalendarScreen from '../screens/CalendarScreen';
import StatsScreen from '../screens/StatsScreen';
import PackingListScreen from '../screens/PackingListScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SurpriseOutfitScreen from '../screens/SurpriseOutfitScreen';
import RepairTrackerScreen from '../screens/RepairTrackerScreen';
import WishlistScreen from '../screens/WishlistScreen';
import WishlistFormScreen from '../screens/WishlistFormScreen';
import DeleteAccountScreen from '../screens/DeleteAccountScreen';
import DeclutterScreen from '../screens/DeclutterScreen';
import { useT } from '../i18n';

const AuthStack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const WardrobeStack = createNativeStackNavigator();
const OutfitsStack = createNativeStackNavigator();
const InsightsStack = createNativeStackNavigator();

// Shared native-header look for pushed screens. Tab roots hide the native
// header and draw their own via <Screen title=...> so every tab reads the same.
function useStackScreenOptions() {
  const theme = useTheme();
  return {
    headerShadowVisible: false,
    headerStyle: { backgroundColor: theme.colors.bg },
    headerTintColor: theme.colors.text,
    headerTitleStyle: { fontWeight: '700', color: theme.colors.text },
    headerBackTitleVisible: false,
    contentStyle: { backgroundColor: theme.colors.bg },
  };
}

function WardrobeStackNav() {
  const theme = useTheme();
  const screenOptions = useStackScreenOptions();
  return (
    <WardrobeStack.Navigator screenOptions={screenOptions}>
      <WardrobeStack.Screen name="Wardrobe" component={WardrobeScreen} options={{ headerShown: false }} />
      <WardrobeStack.Screen name="RepairTracker" component={RepairTrackerScreen} options={{ title: 'Repair Tracker' }} />
      <WardrobeStack.Screen name="Wishlist" component={WishlistScreen} options={{ title: 'Wishlist' }} />
      <WardrobeStack.Screen
        name="WishlistForm"
        component={WishlistFormScreen}
        options={({ route }) => ({ title: route.params?.item ? 'Edit Wishlist Item' : 'Add to Wishlist', presentation: 'modal' })}
      />
      <WardrobeStack.Screen
        name="AddItem"
        component={AddItemScreen}
        options={({ route }) => ({ title: route.params?.item ? 'Edit Item' : 'Add Item', presentation: 'modal' })}
      />
      <WardrobeStack.Screen name="ItemDetail" component={ItemDetailScreen} options={{ title: 'Item' }} />
      <WardrobeStack.Screen name="Declutter" component={DeclutterScreen} options={{ title: 'Declutter' }} />
      <WardrobeStack.Screen
        name="BarcodeScan"
        component={BarcodeScanScreen}
        options={{ title: 'Scan Barcode', presentation: 'modal', headerStyle: { backgroundColor: theme.colors.black }, headerTintColor: '#FFFFFF' }}
      />
    </WardrobeStack.Navigator>
  );
}

function OutfitsStackNav() {
  const screenOptions = useStackScreenOptions();
  return (
    <OutfitsStack.Navigator screenOptions={screenOptions}>
      <OutfitsStack.Screen name="Outfits" component={OutfitsScreen} options={{ headerShown: false }} />
      <OutfitsStack.Screen
        name="CreateOutfit"
        component={CreateOutfitScreen}
        options={({ route }) => ({ title: route.params?.outfit ? 'Edit Outfit' : 'New Outfit', presentation: 'modal' })}
      />
      <OutfitsStack.Screen name="OutfitDetail" component={OutfitDetailScreen} options={{ title: 'Outfit' }} />
      <OutfitsStack.Screen name="Polls" component={PollsScreen} options={{ title: 'Outfit Polls' }} />
      <OutfitsStack.Screen name="CreatePoll" component={CreatePollScreen} options={{ title: 'New Poll', presentation: 'modal' }} />
      <OutfitsStack.Screen name="PollResults" component={PollResultsScreen} options={{ title: 'Poll Results' }} />
      <OutfitsStack.Screen name="VotePoll" component={VotePollScreen} options={{ title: 'Vote on a Poll', presentation: 'modal' }} />
      <OutfitsStack.Screen name="SurpriseOutfit" component={SurpriseOutfitScreen} options={{ title: 'Surprise Me', presentation: 'modal' }} />
    </OutfitsStack.Navigator>
  );
}

// Calendar and Stats share one tab; the switch at the top of each flips
// between them without an animation, so it feels like one screen.
function InsightsStackNav() {
  const screenOptions = useStackScreenOptions();
  return (
    <InsightsStack.Navigator screenOptions={{ ...screenOptions, headerShown: false, animation: 'none' }}>
      <InsightsStack.Screen name="Calendar" component={CalendarScreen} />
      <InsightsStack.Screen name="Stats" component={StatsScreen} />
    </InsightsStack.Navigator>
  );
}

// Tabs that contain a nested stack have a "root" screen — the tab bar (and
// the quick-add button) should only show while that root screen is focused,
// and hide for any screen pushed on top of it (AddItem, ItemDetail, etc.).
const TAB_ROOT_SCREEN = {
  WardrobeTab: 'Wardrobe',
  OutfitsTab: 'Outfits',
};

// Font Awesome icon for each tab: [glyph, regular-style when idle?]
const TAB_ICONS = {
  WardrobeTab: ['shirt', false],
  Today: ['sun', true],
  OutfitsTab: ['layer-group', false],
  InsightsTab: ['chart-simple', false],
  Profile: ['user', true],
};

// True while a tab's root screen is on top (nothing pushed, no root modal).
function useIsTabRootFocused() {
  return useNavigationState((state) => {
    if (!state) return true;
    if ((state.index ?? 0) !== 0) return false; // PackingList / Settings modal on top
    const tabs = state.routes[0]?.state;
    if (!tabs) return true;
    const active = tabs.routes[tabs.index ?? 0];
    const nested = active?.state;
    if (!nested) return true;
    const focused = nested.routes[nested.index ?? 0]?.name;
    const root = TAB_ROOT_SCREEN[active.name];
    return !root || focused === root;
  });
}

function MainTabs() {
  const theme = useTheme();
  const t = useT();
  const showFab = useIsTabRootFocused();

  return (
    <View style={{ flex: 1 }}>
      <Tabs.Navigator
        screenOptions={({ route }) => {
          const focusedRouteName = getFocusedRouteNameFromRoute(route);
          const rootName = TAB_ROOT_SCREEN[route.name];
          const hideChrome = !!rootName && !!focusedRouteName && focusedRouteName !== rootName;
          return {
            headerShown: false,
            tabBarActiveTintColor: theme.colors.text,
            tabBarInactiveTintColor: theme.colors.textFaint,
            tabBarActiveBackgroundColor: theme.colors.accentSoft,
            tabBarShowLabel: true,
            tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginTop: 2, marginBottom: 2 },
            tabBarIconStyle: { flex: 0, height: 24, width: 24, marginTop: 0 },
            tabBarStyle: {
              display: hideChrome ? 'none' : 'flex',
              position: 'absolute',
              left: 16,
              right: 16,
              bottom: 12,
              height: theme.layout.tabBarHeight,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.surface,
              borderWidth: theme.border.width,
              borderColor: theme.colors.text,
              borderTopWidth: theme.border.width,
              borderTopColor: theme.colors.text,
              paddingTop: 0,
              paddingBottom: 0,
              paddingHorizontal: 4,
              ...theme.shadow.card,
            },
            tabBarItemStyle: {
              borderRadius: theme.radius.pill,
              marginHorizontal: 2,
              marginVertical: 6,
              paddingVertical: 0,
              justifyContent: 'center',
            },
            tabBarIcon: ({ color, focused }) => {
              const [glyph, regularWhenIdle] = TAB_ICONS[route.name] || ['circle', false];
              return (
                <Icon
                  fa={glyph}
                  solid={focused || !regularWhenIdle}
                  size={focused ? 22 : 20}
                  color={focused ? theme.colors.accent : color}
                />
              );
            },
          };
        }}
        screenListeners={{ tabPress: () => haptic.select() }}
      >
        <Tabs.Screen name="WardrobeTab" component={WardrobeStackNav} options={{ title: t('Closet'), tabBarAccessibilityLabel: t('Closet') }} />
        <Tabs.Screen name="Today" component={TodayScreen} options={{ title: t('Today'), tabBarAccessibilityLabel: t('Today') }} />
        <Tabs.Screen name="OutfitsTab" component={OutfitsStackNav} options={{ title: t('Outfits'), tabBarAccessibilityLabel: t('Outfits') }} />
        <Tabs.Screen name="InsightsTab" component={InsightsStackNav} options={{ title: t('Insights'), tabBarAccessibilityLabel: t('Insights') }} />
        <Tabs.Screen name="Profile" component={ProfileScreen} options={{ title: t('Profile'), tabBarAccessibilityLabel: t('Profile') }} />
      </Tabs.Navigator>
      <Fab visible={showFab} />
    </View>
  );
}

function AuthStackNav() {
  const screenOptions = useStackScreenOptions();
  return (
    <AuthStack.Navigator screenOptions={{ ...screenOptions, headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <AuthStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: true, title: 'Settings', presentation: 'modal' }}
      />
    </AuthStack.Navigator>
  );
}

function StartupLoading() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bg }}>
      <ActivityIndicator size="small" color={theme.colors.accent} />
    </View>
  );
}

// foldd://poll/CODE (from a shared poll link) opens the vote screen with the
// code filled in. Also: foldd://closet, foldd://today, foldd://outfits, foldd://insights.
const linking = {
  prefixes: ['foldd://'],
  config: {
    screens: {
      Main: {
        screens: {
          WardrobeTab: { screens: { Wardrobe: 'closet', Declutter: 'declutter' } },
          Today: 'today',
          OutfitsTab: { screens: { Outfits: 'outfits', VotePoll: 'poll/:code' } },
          InsightsTab: { screens: { Calendar: 'insights', Stats: 'stats' } },
          Profile: 'profile',
        },
      },
    },
  },
};

export default function AppNavigator() {
  const { user, loading } = useAuth();
  const theme = useTheme();
  const rootOptions = useStackScreenOptions();
  if (loading) return <StartupLoading />;

  const navTheme = {
    ...(theme.mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      primary: theme.colors.accent,
    },
  };

  return (
    <NavigationContainer theme={navTheme} linking={linking}>
      <RootStack.Navigator screenOptions={{ ...rootOptions, headerShown: false }}>
        {user ? (
          <RootStack.Group>
            <RootStack.Screen name="Main" component={MainTabs} />
            <RootStack.Screen
              name="PackingList"
              component={PackingListScreen}
              options={{ headerShown: true, title: 'Packing List', presentation: 'modal' }}
            />
            <RootStack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{ headerShown: true, title: 'Settings', presentation: 'modal' }}
            />
            <RootStack.Screen
              name="DeleteAccount"
              component={DeleteAccountScreen}
              options={{ headerShown: true, title: 'Delete account', presentation: 'modal' }}
            />
          </RootStack.Group>
        ) : (
          <RootStack.Screen name="Auth" component={AuthStackNav} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}