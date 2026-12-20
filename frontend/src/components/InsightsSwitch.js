import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from './Icon';
import { useTheme } from '../context/ThemeContext';
import { useT } from '../i18n';
import { haptic } from '../utils/haptics';

// The two halves of the Insights tab: Calendar and Stats.
export default function InsightsSwitch({ active }) {
  const theme = useTheme();
  const t = useT();
  const navigation = useNavigation();
  const tabs = [['Calendar', 'calendar-days', t('Calendar')], ['Stats', 'chart-simple', t('Stats')]];
  return (
    <View style={{ flexDirection: 'row', backgroundColor: theme.colors.surface, borderRadius: theme.radius.pill, borderWidth: theme.border.width, borderColor: theme.colors.text, padding: 3 }}>
      {tabs.map(([route, fa, label]) => {
        const on = active === route;
        return (
          <TouchableOpacity key={route} onPress={() => { if (!on) { haptic.select(); navigation.navigate(route); } }}
            accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: theme.radius.pill, backgroundColor: on ? theme.colors.accent : 'transparent' }}>
            <Icon fa={fa} size={13} color={on ? theme.colors.onAccent : theme.colors.textMuted} />
            <Text style={{ marginLeft: 5, fontSize: 12, fontWeight: '700', color: on ? theme.colors.onAccent : theme.colors.textMuted }}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
