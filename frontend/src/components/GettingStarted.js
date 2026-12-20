import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from './Icon';
import { useTheme } from '../context/ThemeContext';
import { useT } from '../i18n';
import { haptic } from '../utils/haptics';

// Shown on the Closet while it's still small: three steps that unlock the
// rest of the app (suggestions need a few tops, bottoms and shoes).
//   steps: [{ key, label, done, onPress, progress? }]
export default function GettingStarted({ steps, onDismiss }) {
  const theme = useTheme();
  const t = useT();
  const styles = makeStyles(theme);
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={styles.spark}><Icon fa="wand-magic-sparkles" size={16} color={theme.colors.onAccent} /></View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={theme.typography.h3}>{t('Get started')}</Text>
          <Text style={theme.typography.caption}>{t('{a} of {b} done', { a: doneCount, b: steps.length })}</Text>
        </View>
        {onDismiss ? (
          <TouchableOpacity onPress={onDismiss} hitSlop={theme.hitSlop} accessibilityRole="button" accessibilityLabel={t('Hide')}>
            <Icon name="close" size={16} color={theme.colors.textFaint} />
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.bar}><View style={[styles.fill, { width: `${(doneCount / steps.length) * 100}%` }]} /></View>
      {steps.map((s) => (
        <TouchableOpacity key={s.key} disabled={s.done} onPress={() => { haptic.select(); s.onPress(); }} activeOpacity={0.75}
          accessibilityRole="button" accessibilityState={{ checked: s.done }} style={styles.step}>
          <Icon fa={s.done ? 'circle-check' : 'circle'} solid={s.done} size={18} color={s.done ? theme.colors.accent : theme.colors.textFaint} />
          <Text style={[theme.typography.body, { flex: 1, marginLeft: 10 }, s.done && { color: theme.colors.textMuted, textDecorationLine: 'line-through' }]}>{s.label}</Text>
          {s.progress ? <Text style={theme.typography.caption}>{s.progress}</Text> : null}
          {!s.done ? <Icon name="chevron-forward" size={12} color={theme.colors.textFaint} style={{ marginLeft: 6 }} /> : null}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  card: {
    marginHorizontal: 16, marginBottom: 14, padding: 14, borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface, borderWidth: theme.border.width, borderColor: theme.colors.text, ...theme.shadow.subtle,
  },
  spark: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.colors.accent, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 6, borderRadius: 3, backgroundColor: theme.colors.accentSoft, marginTop: 12, marginBottom: 6, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: theme.colors.accent },
  step: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
});
