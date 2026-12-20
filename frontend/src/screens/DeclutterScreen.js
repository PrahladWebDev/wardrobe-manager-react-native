import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import api from '../api/client';
import Screen from '../components/Screen';
import Card from '../components/Card';
import Chip from '../components/Chip';
import Thumb from '../components/Thumb';
import Icon from '../components/Icon';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useT } from '../i18n';
import useFocusedFetch from '../hooks/useFocusedFetch';
import { haptic } from '../utils/haptics';

// Pieces you haven't worn in a while. For each one decide: keep it, donate
// it, sell it, or mark it gone. "Keep" hides it from the list next time.
const PERIODS = [60, 90, 180, 365];
const CHOICES = [
  { key: 'keep', label: 'Keep', fa: 'heart' },
  { key: 'donate', label: 'Donate', fa: 'hand-holding-heart' },
  { key: 'sell', label: 'Sell', fa: 'tag' },
  { key: 'gone', label: 'Gone', fa: 'box-archive' },
];

const ago = (d) => {
  if (!d) return null;
  const days = Math.round((Date.now() - new Date(d).getTime()) / 86400000);
  return days >= 365 ? `${Math.round(days / 365)}y` : days >= 30 ? `${Math.round(days / 30)}mo` : `${days}d`;
};

export default function DeclutterScreen({ navigation }) {
  const theme = useTheme();
  const toast = useToast();
  const t = useT();
  const styles = makeStyles(theme);
  const [days, setDays] = useState(90);
  const [showKept, setShowKept] = useState(false);
  const { data, status, error, refreshing, refresh, reload, setData } = useFocusedFetch(
    () => api.get('/items/declutter', { params: { days } }).then((r) => r.data),
    [days]
  );

  const decide = async (item, status) => {
    const next = item.declutter === status ? '' : status;
    setData((prev) => prev && { ...prev, items: prev.items.map((i) => (i._id === item._id ? { ...i, declutter: next } : i)) });
    haptic.select();
    try {
      await api.patch(`/items/${item._id}/declutter`, { status: next });
    } catch (err) {
      toast(err.message, 'error');
      reload();
    }
  };

  const items = (data?.items || []).filter((i) => showKept || i.declutter !== 'keep');
  const counts = (data?.items || []).reduce((m, i) => ({ ...m, [i.declutter || 'none']: (m[i.declutter || 'none'] || 0) + 1 }), {});

  return (
    <Screen safeTop={false} tabInset={false} scroll refreshing={refreshing} onRefresh={refresh}>
      <Text style={theme.typography.h1}>{t('Declutter')}</Text>
      <Text style={[theme.typography.bodyMuted, { marginTop: 2, marginBottom: 14 }]}>
        {t('Pieces you have not worn in {n} days.', { n: days })}
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
        {PERIODS.map((p) => (
          <Chip key={p} small label={p >= 365 ? t('1 year') : t('{n} days', { n: p })} active={days === p} onPress={() => setDays(p)} />
        ))}
      </View>

      {status === 'ready' && data?.items?.length ? (
        <Card style={styles.summary}>
          <View style={styles.sumCell}><Text style={theme.typography.h2}>{data.items.length}</Text><Text style={theme.typography.caption}>{t('idle pieces')}</Text></View>
          <View style={styles.sumCell}><Text style={theme.typography.h2}>{counts.donate || 0}</Text><Text style={theme.typography.caption}>{t('to donate')}</Text></View>
          <View style={styles.sumCell}><Text style={theme.typography.h2}>{counts.sell || 0}</Text><Text style={theme.typography.caption}>{t('to sell')}</Text></View>
          <View style={styles.sumCell}><Text style={theme.typography.h2}>₹{Math.round(data.idleValue || 0).toLocaleString('en-IN')}</Text><Text style={theme.typography.caption}>{t('sitting idle')}</Text></View>
        </Card>
      ) : null}

      {status === 'ready' && (counts.keep || 0) > 0 ? (
        <TouchableOpacity onPress={() => setShowKept((v) => !v)} style={{ alignSelf: 'flex-start', marginBottom: 10 }} hitSlop={theme.hitSlop}>
          <Text style={[theme.typography.small, { color: theme.colors.accent, fontWeight: '700' }]}>
            {showKept ? t('Hide kept pieces') : t('Show {n} kept pieces', { n: counts.keep })}
          </Text>
        </TouchableOpacity>
      ) : null}

      {status === 'loading' ? <SkeletonList count={4} thumb={64} /> : null}
      {status === 'error' ? <ErrorState message={error} onRetry={reload} /> : null}
      {status === 'ready' && !items.length ? (
        <EmptyState icon="sparkles-outline" title={t('Nothing to declutter')} subtitle={t('Everything has been worn recently. Nice!')} />
      ) : null}

      {status === 'ready' && items.map((item) => (
        <Card key={item._id} style={{ marginBottom: 12 }}>
          <TouchableOpacity onPress={() => navigation.navigate('ItemDetail', { id: item._id })} style={{ flexDirection: 'row', alignItems: 'center' }} activeOpacity={0.8}>
            <Thumb uri={item.imageUrl} category={item.category} size={64} style={{ marginRight: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={theme.typography.h4} numberOfLines={1}>{item.name}</Text>
              <Text style={theme.typography.caption} numberOfLines={1}>
                {item.lastWornAt ? t('Last worn {when} ago', { when: ago(item.lastWornAt) }) : t('Never worn · added {when} ago', { when: ago(item.createdAt) })}
                {item.price ? ` · ₹${item.price}` : ''}
              </Text>
            </View>
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            {CHOICES.map((c) => {
              const on = item.declutter === c.key;
              return (
                <TouchableOpacity key={c.key} onPress={() => decide(item, c.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={[styles.choice, on && { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent }]}>
                  <Icon fa={c.fa} size={13} color={on ? theme.colors.onAccent : theme.colors.text} />
                  <Text style={[theme.typography.small, { marginLeft: 5, color: on ? theme.colors.onAccent : theme.colors.text, fontWeight: '700' }]}>{t(c.label)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  summary: { flexDirection: 'row', marginBottom: 12, paddingVertical: 12 },
  sumCell: { flex: 1, alignItems: 'center' },
  choice: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, marginHorizontal: 3,
    borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.border,
  },
});
