import React, { useCallback, useMemo, useRef, useState } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity, TextInput, RefreshControl, ActivityIndicator, Text, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from '../components/Icon';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';
import Screen from '../components/Screen';
import ItemCard from '../components/ItemCard';
import Chip from '../components/Chip';
import IconButton from '../components/IconButton';
import EmptyState from '../components/EmptyState';
import ErrorState from '../components/ErrorState';
import FilterSheet from '../components/FilterSheet';
import ActionSheet from '../components/ActionSheet';
import { SkeletonGrid } from '../components/Skeleton';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import useDebounce from '../hooks/useDebounce';
import { haptic } from '../utils/haptics';
import { DRESS_CODES } from '../constants/dressCodes';
import GettingStarted from '../components/GettingStarted';
import { useAuth } from '../context/AuthContext';
import { useT } from '../i18n';
import { saveCloset, loadCloset, laundryReminderOn } from '../utils/closetCache';
import { updateLaundryReminder } from '../utils/notifications';

const ONBOARD_HIDDEN = 'foldd_onboarding_hidden';

const CATEGORIES = ['all', 'top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory', 'bag'];
// Android's horizontal FlatList sometimes keeps a stale scroll offset after this screen
// re-renders (e.g. returning from Add Item), which clips the first chip(s) off-screen —
// resetting the offset on every focus fixes it.
const SEASONS = [{ key: 'all', label: 'Any season' }, { key: 'summer', label: 'Summer' }, { key: 'winter', label: 'Winter' }, { key: 'monsoon', label: 'Monsoon' }];
const STATUS = [{ key: 'any', label: 'Everything' }, { key: 'clean', label: 'Clean only' }, { key: 'laundry', label: 'In laundry' }, { key: 'favorite', label: 'Favorites' }];
const DRESS_CODE_FILTERS = [{ key: 'all', label: 'Any dress code' }, ...DRESS_CODES];
const PAGE_SIZE = 20;

export default function WardrobeScreen({ navigation }) {
  const theme = useTheme();
  const styles = makeStyles(theme);
  const toast = useToast();
  const t = useT();
  const { user } = useAuth();
  const [total, setTotal] = useState(0);
  const [offline, setOffline] = useState(false);           // showing the copy saved on the phone
  const [selecting, setSelecting] = useState(false);       // multi-select mode
  const [picked, setPicked] = useState([]);                // selected item ids
  const [bulkBusy, setBulkBusy] = useState(false);
  const [outfitCount, setOutfitCount] = useState(null);
  const [onboardHidden, setOnboardHidden] = useState(true);

  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [category, setCategory] = useState('all');
  const [dressCode, setDressCode] = useState('all');
  const [season, setSeason] = useState('all');
  const [statusFilter, setStatusFilter] = useState('any');
  const [search, setSearch] = useState('');
  const query = useDebounce(search.trim(), 300);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actionItem, setActionItem] = useState(null);
  const requestId = useRef(0);
  const hasLoaded = useRef(false);
  const chipListRef = useRef(null);

  const params = useMemo(() => {
    const p = {};
    if (category !== 'all') p.category = category;
    if (dressCode !== 'all') p.occasion = dressCode;
    if (season !== 'all') p.season = season;
    if (statusFilter === 'clean') p.inLaundry = 'false';
    if (statusFilter === 'laundry') p.inLaundry = 'true';
    if (statusFilter === 'favorite') p.favorite = 'true';
    if (query) p.search = query;
    return p;
  }, [category, dressCode, season, statusFilter, query]);

  const activeFilterCount = (dressCode !== 'all') + (season !== 'all') + (statusFilter !== 'any');
  const anyFilter = activeFilterCount > 0 || category !== 'all' || !!query;

  const fetchItems = useCallback(async (targetPage = 1, append = false) => {
    const id = ++requestId.current;
    try {
      const { data } = await api.get('/items', { params: { ...params, page: targetPage, limit: PAGE_SIZE } });
      if (id !== requestId.current) return; // a newer request superseded this one
      hasLoaded.current = true;
      setItems((prev) => (append ? [...prev, ...data.items] : data.items));
      setHasMore(!!data.pagination?.hasMore);
      setPage(targetPage);
      setError(null);
      setOffline(false);
      setStatus('ready');
      // The unfiltered first page is the closet: keep a copy for offline use.
      if (!append && !Object.keys(params).length) {
        setTotal(data.pagination?.total || data.items.length);
        saveCloset(data.items, data.pagination?.total || data.items.length);
      }
    } catch (err) {
      if (id !== requestId.current) return;
      if (err.offline && !append && !hasLoaded.current) {
        const cached = await loadCloset();
        if (cached?.items?.length) {
          setItems(cached.items); setTotal(cached.total || cached.items.length);
          setHasMore(false); setOffline(true); setStatus('ready');
          return;
        }
      }
      if (hasLoaded.current) toast(err.message, 'error');
      else { setError(err.message); setStatus('error'); }
    }
  }, [params, toast]);

  // Small checks for the getting-started card and the laundry reminder.
  const refreshSideInfo = useCallback(async () => {
    try {
      const [laundry, outfits, hidden] = await Promise.all([
        api.get('/items', { params: { inLaundry: 'true', limit: 1 } }),
        api.get('/outfits', { params: { limit: 1 } }),
        AsyncStorage.getItem(ONBOARD_HIDDEN),
      ]);
      setOutfitCount(outfits.data.pagination?.total ?? (outfits.data.outfits || []).length);
      setOnboardHidden(hidden === '1');
      updateLaundryReminder(laundry.data.pagination?.total || 0, await laundryReminderOn()).catch(() => {});
    } catch { /* offline: leave as is */ }
  }, []);
  useFocusEffect(useCallback(() => { refreshSideInfo(); }, [refreshSideInfo]));

  const togglePick = (id) => setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const exitSelect = () => { setSelecting(false); setPicked([]); };

  // One action for all selected pieces.
  const bulk = async (action) => {
    if (!picked.length) return;
    if (action === 'outfit') {
      navigation.navigate('OutfitsTab', { screen: 'CreateOutfit', params: { preset: { items: picked } }, initial: false });
      exitSelect();
      return;
    }
    setBulkBusy(true);
    try {
      const { data } = await api.post('/items/bulk', { ids: picked, action });
      const byId = Object.fromEntries((data.items || []).map((i) => [i._id, i]));
      setItems((prev) => prev.map((i) => (byId[i._id] ? { ...i, ...byId[i._id] } : i)));
      haptic.success();
      toast(data.message || t('Done'));
      exitSelect();
      refreshSideInfo();
    } catch (err) {
      haptic.error(); toast(err.message, 'error');
    } finally { setBulkBusy(false); }
  };

  useFocusEffect(useCallback(() => { fetchItems(1, false); }, [fetchItems]));

  // Fixes a real device issue: the category chip row could come back from a previous
  // scroll position when returning to this screen (e.g. after adding an item), clipping
  // the first chip(s) off the left edge. Snap it back to the start on every focus.
  useFocusEffect(useCallback(() => {
    chipListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchItems(1, false), refreshSideInfo()]);
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (!hasMore || loadingMore || status !== 'ready' || offline) return;
    setLoadingMore(true);
    await fetchItems(page + 1, true);
    setLoadingMore(false);
  };

  const clearFilters = () => {
    setCategory('all'); setDressCode('all'); setSeason('all'); setStatusFilter('any'); setSearch('');
  };

  const patchItem = (updated) => setItems((prev) => prev.map((i) => (i._id === updated._id ? { ...i, ...updated } : i)));

  const quickAction = async (kind) => {
    const it = actionItem;
    if (!it) return;
    try {
      if (kind === 'wear') {
        const { data } = await api.post(`/items/${it._id}/wear`);
        patchItem(data.item); haptic.success(); toast(`Logged a wear for ${it.name}`);
      } else if (kind === 'laundry') {
        const { data } = await api.patch(`/items/${it._id}/laundry`, { inLaundry: !it.inLaundry });
        patchItem(data.item); haptic.light(); toast(data.item.inLaundry ? 'Moved to laundry' : 'Marked clean');
      } else if (kind === 'favorite') {
        const { data } = await api.put(`/items/${it._id}`, { favorite: !it.favorite });
        patchItem(data.item); haptic.light(); toast(data.item.favorite ? 'Added to favorites' : 'Removed from favorites');
      }
    } catch (err) {
      haptic.error(); toast(err.message, 'error');
    }
  };

  const filterSections = [
    { key: 'dress', title: 'Dress code', value: dressCode, options: DRESS_CODE_FILTERS, onChange: setDressCode },
    { key: 'season', title: 'Season', value: season, options: SEASONS, onChange: setSeason },
    { key: 'status', title: 'Status', value: statusFilter, options: STATUS, onChange: setStatusFilter },
  ];

  const showOnboarding = !onboardHidden && !anyFilter && !offline && status === 'ready' && outfitCount !== null
    && (total < 5 || outfitCount === 0 || !user?.homeCity);
  const steps = [
    { key: 'items', label: t('Add 5 pieces to your closet'), done: total >= 5, progress: `${Math.min(total, 5)}/5`, onPress: () => navigation.navigate('AddItem') },
    { key: 'outfit', label: t('Create your first outfit'), done: (outfitCount || 0) > 0, onPress: () => navigation.navigate('OutfitsTab', { screen: 'CreateOutfit', initial: false }) },
    { key: 'city', label: t('Set your home city for weather'), done: !!user?.homeCity, onPress: () => navigation.navigate('Profile') },
  ];
  const hideOnboarding = () => { setOnboardHidden(true); AsyncStorage.setItem(ONBOARD_HIDDEN, '1').catch(() => {}); };

  const listHeader = (
    <>
      {offline ? (
        <View style={styles.offline}>
          <Icon fa="wifi" size={14} color={theme.colors.text} />
          <Text style={[theme.typography.small, { flex: 1, marginLeft: 8 }]}>{t('Offline — showing your saved closet.')}</Text>
          <TouchableOpacity onPress={() => fetchItems(1, false)} hitSlop={theme.hitSlop}>
            <Text style={[theme.typography.small, { color: theme.colors.accent, fontWeight: '700' }]}>{t('Retry')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {showOnboarding ? <GettingStarted steps={steps} onDismiss={hideOnboarding} /> : null}
    </>
  );

  const renderEmpty = () => {
    if (status === 'loading') return <SkeletonGrid count={6} style={{ paddingHorizontal: 16 }} />;
    if (status === 'error') return <ErrorState message={error} onRetry={() => { setStatus('loading'); fetchItems(1, false); }} />;
    if (anyFilter) {
      return (
        <EmptyState
          icon="search-outline"
          title="No matches"
          subtitle="Nothing in your closet fits these filters."
          action={{ label: 'Clear filters', onPress: clearFilters }}
        />
      );
    }
    return (
      <EmptyState
        icon="shirt-outline"
        title="Your closet is empty"
        subtitle="Add a few pieces and FoldD will start suggesting outfits."
        action={{ label: 'Add your first item', onPress: () => navigation.navigate('AddItem') }}
      />
    );
  };

  return (
    <Screen
      title={selecting ? t('{n} selected', { n: picked.length }) : t('My Closet')}
      subtitle={!selecting && status === 'ready' && total ? t('{n} pieces', { n: total }) : undefined}
      padded={false}
      right={selecting ? (
        <IconButton name="close" label={t('Cancel selection')} onPress={exitSelect} />
      ) : (
        <>
          <IconButton name="checkbox" label={t('Select items')} onPress={() => { haptic.select(); setSelecting(true); }} disabled={!items.length || offline} />
          <IconButton name="recycle-outline" label={t('Declutter')} onPress={() => navigation.navigate('Declutter')} />
          <IconButton name="bag-handle-outline" label={t('Wishlist')} onPress={() => navigation.navigate('Wishlist')} />
          <IconButton name="build-outline" label={t('Repair tracker')} onPress={() => navigation.navigate('RepairTracker')} />
        </>
      )}
    >
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Icon name="search-outline" size={18} color={theme.colors.textFaint} />
          <TextInput
            style={styles.searchInput}
            placeholder={t('Search your closet…')}
            placeholderTextColor={theme.colors.textFaint}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            accessibilityLabel="Search your closet"
            clearButtonMode="while-editing"
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')} hitSlop={theme.hitSlop} accessibilityRole="button" accessibilityLabel="Clear search">
              <Icon name="close-circle" size={18} color={theme.colors.textFaint} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          style={[styles.filterBtn, activeFilterCount > 0 && styles.filterBtnActive]}
          onPress={() => { haptic.select(); setFiltersOpen(true); }}
          accessibilityRole="button"
          accessibilityLabel={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
        >
          <Icon name="options-outline" size={20} color={activeFilterCount > 0 ? theme.colors.onAccent : theme.colors.text} />
          {activeFilterCount > 0 && (
            <View style={styles.filterCount}><Text style={styles.filterCountText}>{activeFilterCount}</Text></View>
          )}
        </TouchableOpacity>
      </View>

      <FlatList
        ref={chipListRef}
        data={CATEGORIES}
        horizontal
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(c) => c}
        style={styles.chipRow}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        renderItem={({ item: c }) => <Chip label={c} small active={category === c} onPress={() => setCategory(c)} />}
      />

      <FlatList
        style={{ flex: 1 }}
        data={status === 'ready' ? items : []}
        keyExtractor={(i) => i._id}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: 'space-between', paddingHorizontal: 16 }}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: theme.layout.tabBarInset, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} colors={[theme.colors.accent]} />}
        onEndReachedThreshold={0.4}
        onEndReached={loadMore}
        initialNumToRender={8}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <ItemCard
            item={item}
            selected={selecting && picked.includes(item._id)}
            onToggleSelect={selecting ? () => { haptic.select(); togglePick(item._id); } : undefined}
            onPress={() => navigation.navigate('ItemDetail', { id: item._id })}
            onLongPress={selecting || offline ? undefined : setActionItem}
          />
        )}
        ListHeaderComponent={listHeader}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={theme.colors.accent} style={{ marginVertical: 16 }} /> : null}
        ListEmptyComponent={renderEmpty()}
      />

      {selecting ? (
        <View style={styles.bulkBar}>
          {[
            ['soap', t('Laundry'), 'laundry'],
            ['shirt', t('Clean'), 'clean'],
            ['check-double', t('Wore'), 'wear'],
            ['heart', t('Favorite'), 'favorite'],
            ['layer-group', t('Outfit'), 'outfit'],
          ].map(([fa, label, action]) => (
            <TouchableOpacity key={action} disabled={!picked.length || bulkBusy} onPress={() => bulk(action)} accessibilityRole="button" accessibilityLabel={label}
              style={[styles.bulkBtn, (!picked.length || bulkBusy) && { opacity: 0.4 }]}>
              <Icon fa={fa} size={18} color={theme.colors.text} />
              <Text style={[theme.typography.small, { marginTop: 3, color: theme.colors.text }]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <FilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        sections={filterSections}
        activeCount={activeFilterCount}
        onClear={() => { setDressCode('all'); setSeason('all'); setStatusFilter('any'); }}
      />

      <ActionSheet
        visible={!!actionItem}
        title={actionItem?.name}
        subtitle="Quick actions"
        onClose={() => setActionItem(null)}
        actions={actionItem ? [
          { label: 'Log a wear today', icon: 'checkmark-done-outline', onPress: () => quickAction('wear') },
          { label: actionItem.inLaundry ? 'Mark as clean' : 'Move to laundry', icon: 'water-outline', onPress: () => quickAction('laundry') },
          { label: actionItem.favorite ? 'Remove from favorites' : 'Add to favorites', icon: actionItem.favorite ? 'heart-dislike-outline' : 'heart-outline', onPress: () => quickAction('favorite') },
          { label: 'Open details', icon: 'open-outline', onPress: () => navigation.navigate('ItemDetail', { id: actionItem._id }) },
          { label: 'Select more…', icon: 'checkbox', onPress: () => { setSelecting(true); setPicked([actionItem._id]); } },
        ] : []}
      />
    </Screen>
  );
}

const makeStyles = (theme) => StyleSheet.create({
  searchRow: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 10, gap: 10 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 14,
    borderWidth: theme.border.width,
    borderColor: theme.colors.text,
    minHeight: 44,
  },
  searchInput: { flex: 1, marginLeft: 8, paddingVertical: 8, fontSize: 14, color: theme.colors.text },
  filterBtn: {
    width: 44, height: 44, borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface, borderWidth: theme.border.width, borderColor: theme.colors.text,
    alignItems: 'center', justifyContent: 'center',
  },
  filterBtnActive: { backgroundColor: theme.colors.accent },
  filterCount: {
    position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
    backgroundColor: theme.colors.text, alignItems: 'center', justifyContent: 'center',
  },
  filterCountText: { color: theme.colors.bg, fontSize: 11, fontWeight: '800' },
  chipRow: { flexGrow: 0, flexShrink: 0, marginBottom: 10 },
  offline: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 12, padding: 10, borderRadius: theme.radius.md, backgroundColor: theme.colors.accentSoft },
  bulkBar: {
    // Leaves room on the right for the floating + button.
    position: 'absolute', left: 16, right: 84, bottom: theme.layout.tabBarHeight + 24, flexDirection: 'row',
    backgroundColor: theme.colors.surface, borderRadius: theme.radius.pill, borderWidth: theme.border.width, borderColor: theme.colors.text,
    paddingVertical: 6, paddingHorizontal: 4, ...theme.shadow.card,
  },
  bulkBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
});