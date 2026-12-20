import { Palette, AuthColors as C } from '@/constants/theme';
import { useCallback, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Header from '@/app/Common/header';
import PendingPackageNotice from '@/components/pending-package-notice';

import { useAuth } from '@/context/AuthContext';
import {
  getActiveMembership,
  getFavorite,
  setFavorite,
  type MembershipEnrollment,
} from '@/lib/membership';
import {
  getActivePackageDetail,
  getActivePackages,
  packageFromApi,
  packageFromApiDetail,
} from '@/lib/package-api';
import { formatVND } from '@/lib/package-logic';
import { type GymPackage, type PrivilegeCode } from '@/lib/packages';

const comparison: { label: string; code?: PrivilegeCode; hours?: true }[] = [
  { label: 'Khung giờ tập', hours: true },
  { label: 'Yoga', code: 'YOGA' },
  { label: 'Pilates nhóm', code: 'GROUP_X' },
  { label: 'Sauna', code: 'SAUNA' },
  { label: 'PT 1-1', code: 'PT_SESSION' },
  { label: 'Lounge & Detox', code: 'DETOX' },
  { label: 'InBody', code: 'INBODY' },
  { label: 'Guest pass', code: 'GUEST_PASS' },
  { label: 'Smart Locker', code: 'SMART_LOCKER' },
];
export default function PackagesScreen() {
  const { user } = useAuth();
  const [selectedDuration, setSelectedDuration] = useState(0);
  const [displayPackages, setDisplayPackages] = useState<readonly GymPackage[]>(
    []
  );
  const [favorites, setFavorites] = useState<string[]>([]);
  const [membership, setMembership] = useState<MembershipEnrollment | null>(
    null
  );
  const [error, setError] = useState('');

  const [apiError, setApiError] = useState('');
  const months = [...new Set(displayPackages.flatMap((item) => item.durations.map((row) => row.months)))].sort((a, b) => a - b);
  const visiblePackages = displayPackages.filter((item) =>
    item.durations.some((row) => row.months === selectedDuration)
  );
  const comparePackages = visiblePackages.filter((item) =>
    [1, 2, 3].includes(item.apiId)
  );

  useFocusEffect(
    useCallback(() => {
      let live = true;

      getActivePackages()
        .then(async (rows) => {
          const details = await Promise.allSettled(
            rows.map((row) => getActivePackageDetail(row.GoiTapID))
          );
          if (!live) return;

          const packagesFromApi = rows.map((row, index) => {
            const detail = details[index];
            return detail.status === 'fulfilled'
              ? packageFromApiDetail(detail.value)
              : { ...packageFromApi(row), durations: [], privileges: [] };
          });
          setDisplayPackages(packagesFromApi);
          const availableMonths = [...new Set(packagesFromApi.flatMap((item) => item.durations.map((row) => row.months)))].sort((a, b) => a - b);
          setSelectedDuration((current) => availableMonths.includes(current) ? current : (availableMonths[0] ?? 0));
          setApiError(
            !packagesFromApi.length
              ? 'Hiện chưa có gói tập đang mở.'
              : details.some((detail) => detail.status === 'rejected')
                ? 'Một số gói chưa tải được thời hạn. Vui lòng mở lại màn hình.'
                : ''
          );
        })
        .catch((apiError) => {
          if (!live) return;

          setDisplayPackages([]);
          setApiError(
            `${
              apiError instanceof Error
                ? apiError.message
                : 'Không kết nối được API gói tập'
            }.`
          );
        });

      return () => {
        live = false;
      };
    }, [])
  );
  useFocusEffect(
    useCallback(() => {
      let live = true;
      if (!user) {
        setFavorites([]);
        setMembership(null);
        return;
      }
      Promise.all([
        getActiveMembership(user.email),
        Promise.all(
          displayPackages.map(async (item) =>
            (await getFavorite(user.email, String(item.apiId)))
              ? String(item.apiId)
              : null
          )
        ),
      ])
        .then(([active, ids]) => {
          if (live) {
            setMembership(active);
            setFavorites(ids.filter((id): id is string => !!id));
          }
        })
        .catch(() => {
          if (live) setError('Không thể tải thông tin hội viên.');
        });
      return () => {
        live = false;
      };
    }, [user, displayPackages])
  );
  const open = (item: GymPackage) =>
    item.availability === 'active' &&
    router.push({
      pathname: '/package-detail',
      params: { id: String(item.apiId), duration: String(selectedDuration) },
    });
  async function toggle(item: GymPackage) {
    if (!user) return router.push('/login');
    const favoriteId = String(item.apiId);
    const next = !favorites.includes(favoriteId);
    try {
      await setFavorite(user.email, favoriteId, next);
      setFavorites((current) =>
        next
          ? [...current, favoriteId]
          : current.filter((id) => id !== favoriteId)
      );
    } catch {
      setError('Không thể lưu yêu thích.');
    }
  }
  return (
    <View style={s.background}>
      <SafeAreaView edges={['top']} style={s.safe}>
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          <Header />
          <PendingPackageNotice />
          <View style={s.intro}>
            <Text style={s.eyebrow}>GÓI HỘI VIÊN STUDIO</Text>
            <Text style={s.title}>Gói tập dành cho bạn{'\n'}Yoga & Pilates</Text>
            <Text style={s.subtitle}>
              Lựa chọn gói tập phù hợp với mục tiêu của bạn
            </Text>
          </View>
          <View style={s.durationBar}>
            {months.map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedDuration === value }}
                onPress={() => setSelectedDuration(value)}
                style={[s.duration, selectedDuration === value && s.selected]}
              >
                <Text
                  style={[
                    s.durationText,
                    selectedDuration === value && s.selectedText,
                  ]}
                >
                  {value} Tháng
                </Text>
              </Pressable>
            ))}
          </View>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {apiError ? <Text style={s.error}>{apiError}</Text> : null}
          {visiblePackages.map((item) => {
            const option = item.durations.find(
              (row) => row.months === selectedDuration
            );
            const visiblePrivileges = item.privileges.slice(0, 4);
            const remainingPrivileges =
              item.privileges.length - visiblePrivileges.length;
            const owned = membership?.packageId === item.id;
            return (
              <Pressable
                key={item.apiId}
                style={s.card}
                onPress={() =>
                  owned ? router.push('/membership-detail') : open(item)
                }
                accessibilityRole="button"
              >
                <View style={s.cardTop}>
                  <Text style={s.tag}>YOGA & PILATES</Text>
                  <Pressable
                    hitSlop={12}
                    onPress={(event) => {
                      event.stopPropagation();
                      void toggle(item);
                    }}
                    accessibilityLabel={`Yêu thích ${item.name}`}
                  >
                    <Text style={s.star}>
                      {favorites.includes(String(item.apiId)) ? '★' : '☆'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={s.name}>{item.name}</Text>
                {option ? (
                  <>
                    <View style={s.priceRow}>
                      <Text style={s.price}>
                        {formatVND(option.monthlyPrice)}
                      </Text>
                      <Text style={s.perMonth}>/tháng</Text>
                    </View>
                    <View style={s.priceSummary}>
                      <View style={s.priceSummaryRow}>
                        <View style={s.priceTotal}>
                          <Text style={s.priceMetaLabel}>TỔNG THANH TOÁN</Text>
                          <Text style={s.priceMetaValue} numberOfLines={1}>
                            {formatVND(option.totalPrice)}
                          </Text>
                        </View>
                        <Text style={s.durationPill}>
                          {option.months} THÁNG
                        </Text>
                      </View>
                      {option.packagePromotion > 0 || option.bonusMonths > 0 ? (
                        <View style={s.offerRow}>
                          {option.packagePromotion > 0 ? (
                            <Text style={s.savingPill}>
                              TIẾT KIỆM {formatVND(option.packagePromotion)}
                            </Text>
                          ) : null}
                          {option.bonusMonths > 0 ? (
                            <Text style={s.bonusPill}>
                              + TẶNG {option.bonusMonths} THÁNG
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  </>
                ) : (
                  <View style={s.unavailableDuration}>
                    <Text style={s.unavailableDurationText}>
                      Chưa có gói {selectedDuration} tháng
                    </Text>
                  </View>
                )}
                {visiblePrivileges.length ? (
                  <View style={s.benefits}>
                    {visiblePrivileges.map((privilege) => (
                      <View style={s.benefit} key={privilege.id}>
                        <Ionicons
                          name={
                            privilege.icon as keyof typeof Ionicons.glyphMap
                          }
                          color={
                            privilege.accent === 'cyan'
                              ? C.cyan
                              : privilege.accent === 'mint'
                                ? C.mint
                                : Palette.accentInk
                          }
                          size={15}
                        />
                        <Text style={s.benefitText} numberOfLines={2}>
                          {privilege.title}
                        </Text>
                      </View>
                    ))}
                    {remainingPrivileges > 0 ? (
                      <Text style={s.moreBenefits}>
                        + {remainingPrivileges} quyền lợi khác
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {item.requiresStudentVerification ? (
                  <Text style={s.restriction}>
                    Cần xác minh thẻ HSSV còn hiệu lực
                  </Text>
                ) : null}
                <View style={s.button}>
                  <Text style={s.buttonText}>
                    {owned
                      ? 'XEM GÓI ĐANG DÙNG'
                      : item.availability !== 'active'
                        ? 'CHƯA MỞ BÁN'
                        : 'XEM CHI TIẾT GÓI'}
                  </Text>
                  <Text style={s.arrow}>↗</Text>
                </View>
              </Pressable>
            );
          })}
          <Text style={s.tableKicker}>MINH BẠCH & RÕ RÀNG</Text>
          <Text style={s.tableTitle}>So sánh quyền lợi</Text>
          <View style={s.table}>
            <View style={s.row}>
              <Text style={[s.cell, s.label]}>Đặc quyền</Text>
              {comparePackages.map((item) => (
                <Pressable
                  key={item.apiId}
                  style={s.cell}
                  onPress={() => open(item)}
                >
                  <Text style={s.headingCell}>{item.tier}</Text>
                </Pressable>
              ))}
            </View>
            {comparison.map((row) => (
              <View style={s.row} key={row.label}>
                <Text style={[s.cell, s.label]}>{row.label}</Text>
                {comparePackages.map((item) => (
                  <Text style={s.cell} key={item.apiId}>
                    {row.hours
                      ? item.accessHours
                        ? `${item.accessHours.from}–${item.accessHours.to}`
                        : '24/7'
                      : item.privileges.some((p) => p.code === row.code)
                        ? '✓'
                        : '—'}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
const s = StyleSheet.create({
  background: { flex: 1, backgroundColor: Palette.background },
  safe: { flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  intro: { alignItems: 'center', paddingTop: 22, paddingBottom: 17 },
  eyebrow: {
    color: Palette.accentInk,
    backgroundColor: Palette.surface,
    borderRadius: 14,
    padding: 6,
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    color: Palette.text,
    textAlign: 'center',
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '600',
    marginTop: 10,
  },
  subtitle: {
    color: Palette.muted,
    textAlign: 'center',
    fontSize: 12,
    marginTop: 8,
  },
  durationBar: {
    flexDirection: 'row',
    backgroundColor: Palette.surface,
    borderRadius: 14,
    padding: 3,
    marginBottom: 18,
  },
  duration: {
    flex: 1,
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
  },
  selected: { backgroundColor: Palette.accent },
  durationText: { color: Palette.muted, fontSize: 12, fontWeight: '600' },
  selectedText: { color: Palette.text },
  error: { color: Palette.error, marginBottom: 10 },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 22,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tag: {
    color: Palette.text,
    backgroundColor: Palette.accent,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 14,
    overflow: 'hidden',
  },
  star: { color: Palette.accentInk, fontSize: 26 },
  name: { color: Palette.text, fontSize: 15, fontWeight: '600', marginTop: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  price: { color: Palette.text, fontSize: 28, fontWeight: '600' },
  perMonth: { color: Palette.muted, fontSize: 12, marginLeft: 3 },
  priceSummary: {
    backgroundColor: C.surfaceLowest,
    borderRadius: 14,
    padding: 10,
    marginTop: 9,
    gap: 8,
  },
  priceSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  priceTotal: { flex: 1, minWidth: 0 },
  priceMetaLabel: { color: C.muted, fontSize: 12, fontWeight: '600' },
  priceMetaValue: {
    color: C.text,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
    flexShrink: 1,
  },
  durationPill: {
    color: Palette.accentInk,
    backgroundColor: C.surfaceHigh,
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    fontWeight: '600',
  },
  offerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  savingPill: {
    color: C.text,
    backgroundColor: C.lime,
    borderRadius: 14,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '600',
  },
  bonusPill: {
    color: C.mint,
    backgroundColor: C.surfaceHigh,
    borderRadius: 14,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '600',
  },
  unavailableDuration: {
    backgroundColor: C.surfaceLowest,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 13,
    marginTop: 9,
  },
  unavailableDurationText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  benefits: { marginTop: 8, gap: 5 },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.surfaceLowest,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  benefitText: {
    color: C.text,
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 15,
  },
  moreBenefits: {
    color: Palette.accentInk,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 3,
    paddingTop: 2,
  },
  restriction: { color: Palette.muted, fontSize: 12, marginTop: 9 },
  button: {
    backgroundColor: Palette.accent,
    minHeight: 48,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    flexDirection: 'row',
  },
  buttonText: { color: Palette.text, fontSize: 12, fontWeight: '600' },
  arrow: { color: Palette.text, marginLeft: 6 },
  tableKicker: {
    color: Palette.accentInk,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 10,
  },
  tableTitle: {
    color: Palette.text,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 9,
  },
  table: { backgroundColor: Palette.surface, borderRadius: 14, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    minHeight: 46,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  cell: { color: Palette.accentInk, fontSize: 12, flex: 1, textAlign: 'center' },
  label: { color: Palette.muted, textAlign: 'left', paddingLeft: 6, flex: 1.3 },
  headingCell: {
    color: Palette.accentInk,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
