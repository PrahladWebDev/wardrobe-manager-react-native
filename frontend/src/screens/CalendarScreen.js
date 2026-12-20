import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import Icon from '../components/Icon';
import { Calendar } from 'react-native-calendars';
import api from '../api/client';
import Screen from '../components/Screen';
import Card from '../components/Card';
import Thumb from '../components/Thumb';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import { SkeletonList } from '../components/Skeleton';
import { useTheme } from '../context/ThemeContext';
import useFocusedFetch from '../hooks/useFocusedFetch';
import { mix } from '../utils/color';
import { localDateStr, parseLocalDate, deviceTimeZone } from '../utils/dates';
import InsightsSwitch from '../components/InsightsSwitch';
import ActionSheet from '../components/ActionSheet';
import Button from '../components/Button';
import { useToast } from '../context/ToastContext';
import { useT } from '../i18n';
import { schedulePlanReminder, cancelPlanReminder } from '../utils/notifications';
import { haptic } from '../utils/haptics';

const lastDayOf = (month) => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};

// What is planned for one day: the outfit's pieces (or loose pieces).
function PlanCard({ plan, onChange, onRemove, theme, t }) {
  const pieces = (plan.outfit?.items || plan.items || []).filter(Boolean);
  return (
    <Card style={{ marginBottom: 12, borderColor: theme.colors.accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
        <Icon fa="calendar-check" size={16} color={theme.colors.accent} />
        <Text style={[theme.typography.label, { marginLeft: 6, flex: 1 }]} numberOfLines={1}>
          {t('PLANNED')}{plan.outfit?.name ? ` · ${plan.outfit.name}` : ''}
        </Text>
        <TouchableOpacity onPress={onChange} hitSlop={theme.hitSlop} style={{ marginRight: 14 }}><Text style={[theme.typography.small, { color: theme.colors.accent, fontWeight: '700' }]}>{t('Change')}</Text></TouchableOpacity>
        <TouchableOpacity onPress={onRemove} hitSlop={theme.hitSlop}><Icon name="trash-outline" size={16} color={theme.colors.danger} /></TouchableOpacity>
      </View>
      {pieces.map((it) => <WornRow key={it._id} item={it} theme={theme} />)}
      {!pieces.length ? <Text style={theme.typography.caption}>{t('The planned pieces were removed from your closet.')}</Text> : null}
    </Card>
  );
}

// Heatmap shading: soft accent for one wear, a mid tint for two, full accent
// for three or more. Derived from the active theme, so it works on all ten.
const getHeatColors = (theme) => ({
  1: theme.colors.accentSoft,
  2: mix(theme.colors.accentSoft, theme.colors.accent, 0.5),
  3: theme.colors.accent,
});
const heatBucket = (count) => (count >= 3 ? 3 : count);

function WornRow({ item, theme }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
      <Thumb uri={item.imageUrl} category={item.category} size={46} style={{ marginRight: 12 }} />
      <View style={{ flex: 1 }}>
        <Text style={theme.typography.h4} numberOfLines={1}>{item.name}</Text>
        <Text style={[theme.typography.caption, { textTransform: 'capitalize' }]}>{item.category}</Text>
      </View>
    </View>
  );
}

// One WearLog entry: either a single item, or an outfit (rendered as its pieces).
function LogEntry({ log, theme }) {
  const styles = makeStyles(theme);
  if (log.outfit) {
    return (
      <Card style={{ marginBottom: 12 }}>
        <View style={styles.entryHeader}>
          <Icon name="albums-outline" size={16} color={theme.colors.accent} />
          <Text style={[theme.typography.label, { marginLeft: 6 }]}>OUTFIT · {log.outfit.name}</Text>
        </View>
        {(log.outfit.items || []).filter(Boolean).map((it) => <WornRow key={it._id} item={it} theme={theme} />)}
      </Card>
    );
  }
  if (log.item) {
    return (
      <Card style={{ marginBottom: 12 }}>
        <View style={styles.entryHeader}>
          <Icon name="shirt-outline" size={16} color={theme.colors.accent} />
          <Text style={[theme.typography.label, { marginLeft: 6 }]}>ITEM</Text>
        </View>
        <WornRow item={log.item} theme={theme} />
      </Card>
    );
  }
  return null;
}

export default function CalendarScreen() {
  const theme = useTheme();
  const styles = makeStyles(theme);
  const toast = useToast();
  const t = useT();
  const [picking, setPicking] = useState(false);
  const [outfits, setOutfits] = useState([]);
  const today = localDateStr();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const tz = deviceTimeZone();
  const HEAT = getHeatColors(theme);

  // Month heat data refetches only when the month changes; the day's logs only
  // when the selected date changes. No more double requests per tap.
  const calendar = useFocusedFetch(
    () => api.get('/stats/wear-calendar', { params: { month, tz } }).then((r) => r.data.days || []),
    [month]
  );
  // Outfits planned for this month (future days get a ring on the calendar).
  const plans = useFocusedFetch(
    () => api.get('/plans', { params: { from: `${month}-01`, to: lastDayOf(month) } }).then((r) => r.data.plans || []).catch(() => []),
    [month]
  );
  const planFor = (plans.data || []).find((p) => p.date === selectedDate);

  const openPicker = async () => {
    haptic.select();
    try {
      const { data } = await api.get('/outfits', { params: { limit: 50 } });
      const list = (data.outfits || []).filter((o) => (o.items || []).filter(Boolean).length);
      if (!list.length) { toast(t('Create an outfit first, then plan it here.'), 'info'); return; }
      setOutfits(list);
      setPicking(true);
    } catch (err) { toast(err.message, 'error'); }
  };

  const savePlan = async (outfit) => {
    try {
      await api.put(`/plans/${selectedDate}`, { outfitId: outfit._id });
      haptic.success();
      const reminded = await schedulePlanReminder(selectedDate, outfit.name).catch(() => false);
      toast(reminded ? t('Planned! We will remind you at 8 am that day.') : t('Outfit planned'));
      plans.refresh();
    } catch (err) { toast(err.message, 'error'); }
  };

  const removePlan = () => {
    Alert.alert(t('Remove this plan?'), '', [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Remove'), style: 'destructive', onPress: async () => {
          try {
            await api.delete(`/plans/${selectedDate}`);
            cancelPlanReminder(selectedDate);
            plans.refresh();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const logs = useFocusedFetch(
    () => api.get('/stats/wear-on-date', { params: { date: selectedDate, tz } }).then((r) => r.data.logs || []),
    [selectedDate]
  );

  const markedDates = useMemo(() => {
    const marks = {};
    (calendar.data || []).forEach((d) => {
      const bucket = heatBucket(d.count);
      marks[d.date] = {
        customStyles: {
          container: { backgroundColor: HEAT[bucket], borderRadius: 8 },
          text: { color: bucket === 3 ? theme.colors.onAccent : theme.colors.text, fontWeight: '700' },
        },
      };
    });
    (plans.data || []).forEach((p) => {
      if (marks[p.date]) return; // a day with wears keeps its heat colour
      marks[p.date] = {
        customStyles: {
          container: { borderRadius: 8, borderWidth: 1.5, borderColor: theme.colors.accent, borderStyle: 'dashed' },
          text: { color: theme.colors.accent, fontWeight: '800' },
        },
      };
    });
    const existing = marks[selectedDate]?.customStyles;
    marks[selectedDate] = {
      customStyles: {
        container: { backgroundColor: existing?.container?.backgroundColor || theme.colors.accent, borderRadius: 8, borderWidth: 2, borderColor: theme.colors.text },
        text: existing?.text || { color: theme.colors.onAccent, fontWeight: '700' },
      },
    };
    return marks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendar.data, plans.data, selectedDate, theme]);

  const isToday = selectedDate === today;
  const isFuture = selectedDate > today;
  const selectedLabel = parseLocalDate(selectedDate).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const totalThisMonth = (calendar.data || []).reduce((s, d) => s + d.count, 0);

  return (
    <Screen
      title={t('Insights')}
      subtitle={calendar.status === 'ready' ? t('{n} wears logged this month', { n: totalThisMonth }) : undefined}
      right={<InsightsSwitch active="Calendar" />}
      scroll
      refreshing={calendar.refreshing || logs.refreshing}
      onRefresh={() => Promise.all([calendar.refresh(), logs.refresh(), plans.refresh()])}
    >
      <Card style={{ padding: 6 }}>
        <Calendar
          current={`${month}-01`}
          onDayPress={(day) => setSelectedDate(day.dateString)}
          onMonthChange={(m) => setMonth(`${m.year}-${String(m.month).padStart(2, '0')}`)}
          markedDates={markedDates}
          markingType="custom"
          displayLoadingIndicator={calendar.status === 'loading'}
          theme={{
            backgroundColor: theme.colors.surface,
            calendarBackground: theme.colors.surface,
            textSectionTitleColor: theme.colors.textMuted,
            selectedDayBackgroundColor: theme.colors.accent,
            selectedDayTextColor: theme.colors.onAccent,
            todayTextColor: theme.colors.accent,
            dayTextColor: theme.colors.text,
            textDisabledColor: theme.colors.textFaint,
            dotColor: theme.colors.accent,
            selectedDotColor: theme.colors.onAccent,
            arrowColor: theme.colors.accent,
            indicatorColor: theme.colors.accent,
            monthTextColor: theme.colors.text,
            textMonthFontWeight: '700',
            textDayFontWeight: '500',
          }}
        />
      </Card>

      <View style={styles.legendRow}>
        <Text style={theme.typography.small}>FEWER</Text>
        <View style={[styles.legendDot, { backgroundColor: HEAT[1] }]} />
        <View style={[styles.legendDot, { backgroundColor: HEAT[2] }]} />
        <View style={[styles.legendDot, { backgroundColor: HEAT[3] }]} />
        <Text style={theme.typography.small}>MORE WEARS</Text>
        <View style={[styles.legendDot, { borderColor: theme.colors.accent, borderStyle: 'dashed', borderWidth: 1.5, marginLeft: 10 }]} />
        <Text style={theme.typography.small}>{t('PLANNED')}</Text>
      </View>

      {calendar.status === 'error' && <ErrorState message={calendar.error} onRetry={calendar.reload} />}

      <Text style={[theme.typography.h2, { marginTop: theme.spacing(6), marginBottom: 12 }]}>
        {isToday ? 'Today' : selectedLabel}
      </Text>

      {planFor ? (
        <PlanCard plan={planFor} onChange={openPicker} onRemove={removePlan} theme={theme} t={t} />
      ) : selectedDate >= today ? (
        <Button title={isToday ? t('Plan an outfit for today') : t('Plan an outfit for this day')} icon="calendar-outline" variant="outline" onPress={openPicker} style={{ marginBottom: 14 }} />
      ) : null}

      {isFuture ? null : logs.status === 'loading' && <SkeletonList count={2} thumb={46} />}
      {logs.status === 'error' && <ErrorState message={logs.error} onRetry={logs.reload} />}
      {!isFuture && logs.status === 'ready' && logs.data.length === 0 && (
        <EmptyState
          compact
          icon="calendar-outline"
          title="Nothing logged"
          subtitle={isToday ? 'Log a wear from an item or outfit and it shows up here.' : 'No items or outfits were marked as worn on this date.'}
        />
      )}
      {!isFuture && logs.status === 'ready' && logs.data.map((log) => <LogEntry key={log._id} log={log} theme={theme} />)}

      <ActionSheet
        visible={picking}
        title={t('Pick an outfit')}
        subtitle={selectedLabel}
        onClose={() => setPicking(false)}
        actions={outfits.map((o) => ({
          label: o.name,
          subtitle: `${(o.items || []).filter(Boolean).length} ${t('pieces')}`,
          icon: 'albums-outline',
          onPress: () => savePlan(o),
        }))}
      />
    </Screen>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  legendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, gap: 6 },
  legendDot: { width: 14, height: 14, borderRadius: 4, marginHorizontal: 2, borderWidth: 1, borderColor: theme.colors.border },
  entryHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
});
