import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking, Switch, Alert, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import api from '../api/client';
import Button from '../components/Button';
import { useT, useLanguage, LANGUAGES } from '../i18n';
import { laundryReminderOn, setLaundryReminderOn } from '../utils/closetCache';
import { updateLaundryReminder } from '../utils/notifications';
import { checkForUpdateNow, restartApp, updateLabel } from '../utils/appUpdates';

import Icon from '../components/Icon';
import Screen from '../components/Screen';
import Card from '../components/Card';
import IconButton from '../components/IconButton';
import PillBadge from '../components/PillBadge';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { haptic } from '../utils/haptics';

// Where "Report a problem" emails go — change to your real support inbox.
const SUPPORT_EMAIL = 'support@prahladsingh.in';
const APP_VERSION = Constants.expoConfig?.version || '1.0.0';

function Row({ icon, label, hint, onPress, right, theme, last }) {
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.colors.border }}>
      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: theme.colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
        <Icon name={icon} size={15} color={theme.colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[theme.typography.body, { fontWeight: '600' }]}>{label}</Text>
        {hint ? <Text style={theme.typography.caption}>{hint}</Text> : null}
      </View>
      {right !== undefined ? right : <Icon name="chevron-forward" size={14} color={theme.colors.textFaint} />}
    </View>
  );
  return onPress ? <TouchableOpacity onPress={() => { haptic.select(); onPress(); }} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label}>{body}</TouchableOpacity> : body;
}

function ThemeSwatch({ option, active, onPress, theme }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${option.name} theme`}
      style={{ alignItems: 'center', width: 74, minHeight: 44 }}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 18,
          backgroundColor: option.bg,
          borderWidth: active ? theme.border.width : 1.5,
          borderColor: active ? theme.colors.text : theme.colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 6,
        }}
      >
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: option.accent }} />
        {active && (
          <View style={{ position: 'absolute', top: -5, right: -5, backgroundColor: option.accent, borderRadius: 10, padding: 2, borderWidth: 1.5, borderColor: theme.colors.text }}>
            <Icon name="checkmark" size={11} color={option.onAccent} />
          </View>
        )}
      </View>
      <Text numberOfLines={1} style={[theme.typography.small, active && { color: theme.colors.text }]}>{option.name}</Text>
    </TouchableOpacity>
  );
}

// Reachable from Profile -> Appearance & Settings, and from the Login screen's gear icon.
export default function SettingsScreen() {
  const theme = useTheme();
  const styles = makeStyles(theme);
  const toast = useToast();
  const { user, updateProfile } = useAuth();
  const t = useT();
  const { lang, setLang } = useLanguage();
  const [rotationDays, setRotationDays] = useState(user?.rotationDays ?? 5);
  const [savingRotation, setSavingRotation] = useState(false);
  const [laundryOn, setLaundryOn] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => { laundryReminderOn().then(setLaundryOn); }, []);

  const toggleLaundry = async (on) => {
    setLaundryOn(on);
    await setLaundryReminderOn(on);
    if (!on) updateLaundryReminder(0, false).catch(() => {});
    toast(on ? t('We will remind you when 5+ pieces are in the laundry.') : t('Laundry reminder off'));
  };

  // The whole closet as a CSV file (opens in Excel / Google Sheets).
  const exportCloset = async () => {
    setExporting(true);
    try {
      const { data } = await api.get('/items/export.csv', { responseType: 'text', transformResponse: (r) => r });
      const file = new File(Paths.cache, `foldd-closet-${new Date().toISOString().slice(0, 10)}.csv`);
      if (file.exists) file.delete();
      file.write(typeof data === 'string' ? data : String(data));
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: t('Export my closet'), UTI: 'public.comma-separated-values-text' });
      } else toast(t('Sharing is not available on this device.'), 'error');
    } catch (err) {
      toast(err.message || t('Export failed.'), 'error');
    } finally { setExporting(false); }
  };

  const checkUpdates = async () => {
    setChecking(true);
    const r = await checkForUpdateNow();
    setChecking(false);
    if (r === 'ready') {
      Alert.alert(t('Update ready'), t('Restart FoldD to use the newest version?'), [
        { text: t('Later'), style: 'cancel' }, { text: t('Restart'), onPress: restartApp },
      ]);
    } else if (r === 'none') toast(t('You have the newest version.'));
    else if (r === 'unavailable') toast(t('Updates are checked in the store build only.'), 'info');
    else toast(t('Could not check for updates.'), 'error');
  };

  const reportProblem = () => {
    const info = [`FoldD ${APP_VERSION} (${updateLabel()})`, `${Platform.OS} ${Platform.Version}`, user?.email ? `Account ${user.email}` : 'Not signed in'].join(' · ');
    const subject = encodeURIComponent('FoldD — problem / feedback');
    const body = encodeURIComponent(`\n\n\nWhat happened? What did you expect?\n\n---\n${info}`);
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`).catch(() => toast(t('No email app found. Write to {email}', { email: SUPPORT_EMAIL }), 'error'));
  };

  const adjustRotation = async (delta) => {
    const prev = rotationDays;
    const next = Math.max(0, Math.min(30, rotationDays + delta));
    if (next === prev) return;
    setRotationDays(next);
    setSavingRotation(true);
    try {
      await updateProfile({ rotationDays: next });
      haptic.select();
    } catch (err) {
      setRotationDays(prev); // roll back the optimistic change
      haptic.error();
      toast(err.message, 'error');
    } finally {
      setSavingRotation(false);
    }
  };

  return (
    <Screen safeTop={false} tabInset={false} scroll>
      <Text style={[theme.typography.h2, { marginBottom: 2 }]}>{t('Language')}</Text>
      <Text style={[theme.typography.bodyMuted, { marginBottom: 14 }]}>{t('The language of the app.')}</Text>
      <Card style={{ marginBottom: 28, flexDirection: 'row' }}>
        {LANGUAGES.map((l, i) => (
          <Button key={l.id} title={l.native} icon={lang === l.id ? 'checkmark' : undefined} size="sm" variant={lang === l.id ? 'primary' : 'outline'}
            style={{ flex: 1, marginLeft: i ? 10 : 0 }} onPress={() => { haptic.select(); setLang(l.id); }} />
        ))}
      </Card>

      <Text style={[theme.typography.h2, { marginBottom: 2 }]}>{t('Appearance')}</Text>
      <Text style={[theme.typography.bodyMuted, { marginBottom: 14 }]}>{t('Pick a look. It applies everywhere, instantly.')}</Text>

      <Card style={{ marginBottom: 28 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-start' }} accessibilityRole="radiogroup">
          {theme.themeList.map((option) => (
            <ThemeSwatch
              key={option.id}
              option={option}
              active={option.id === theme.themeId}
              onPress={() => { haptic.select(); theme.setTheme(option.id); }}
              theme={theme}
            />
          ))}
        </View>
      </Card>

      {user && (
        <>
          <Text style={[theme.typography.h2, { marginBottom: 2 }]}>{t('Outfit rotation')}</Text>
          <Text style={[theme.typography.bodyMuted, { marginBottom: 14 }]}>
            Today and Surprise Me avoid re-offering anything you wore within this many days, when possible.
          </Text>
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton name="remove" label="Fewer rest days" variant="soft" color={theme.colors.text} onPress={() => adjustRotation(-1)} disabled={savingRotation || rotationDays <= 0} />
            <View style={{ alignItems: 'center' }}>
              <Text style={theme.typography.h1}>{rotationDays === 0 ? 'Off' : rotationDays}</Text>
              <Text style={theme.typography.label}>{rotationDays === 0 ? 'NO ROTATION' : rotationDays === 1 ? 'DAY REST' : 'DAYS REST'}</Text>
              {savingRotation ? <PillBadge label="Saving…" tone="neutral" style={{ marginTop: 6 }} /> : null}
            </View>
            <IconButton name="add" label="More rest days" variant="soft" color={theme.colors.text} onPress={() => adjustRotation(1)} disabled={savingRotation || rotationDays >= 30} />
          </Card>
        </>
      )}

      <Text style={[theme.typography.h2, { marginBottom: 2, marginTop: 28 }]}>{t('App')}</Text>
      <Text style={[theme.typography.bodyMuted, { marginBottom: 14 }]}>{t('Reminders, your data and help.')}</Text>
      <Card style={{ marginBottom: 28, paddingVertical: 2 }}>
        {user ? (
          <>
            <Row theme={theme} icon="water-outline" label={t('Laundry reminder')} hint={t('When 5 or more pieces wait in the laundry')}
              right={<Switch value={laundryOn} onValueChange={toggleLaundry} trackColor={{ true: theme.colors.accent, false: theme.colors.border }} thumbColor="#fff" />} />
            <Row theme={theme} icon="download-outline" label={exporting ? t('Preparing…') : t('Export my closet')} hint={t('A spreadsheet (CSV) of everything you own')} onPress={exporting ? undefined : exportCloset} />
          </>
        ) : null}
        <Row theme={theme} icon="refresh-outline" label={checking ? t('Checking…') : t('Check for updates')} hint={`${t('Version')} ${APP_VERSION} · ${updateLabel()}`} onPress={checking ? undefined : checkUpdates} />
        <Row theme={theme} icon="bug-outline" label={t('Report a problem')} hint={t('Send feedback to the FoldD team')} onPress={reportProblem} />
        <Row theme={theme} icon="lock-closed-outline" label={t('Privacy Policy')} onPress={() => Linking.openURL('https://prahladsingh.in/wardrobe-manager/privacy-policy/')} right={<Icon name="open-outline" size={14} color={theme.colors.textFaint} />} last />
      </Card>
    </Screen>
  );
}

const makeStyles = () => StyleSheet.create({});
