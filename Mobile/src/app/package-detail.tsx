import { Palette, AuthColors as C } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ClassPreview from '@/components/class-preview';
import { type GymPackage } from '@/lib/packages';
import {
  getActivePackageDetail,
  packageFromApiDetail,
} from '@/lib/package-api';
import { useAuth } from '@/context/AuthContext';

import { formatVND, periodLabel } from '@/lib/package-logic';
import { getFavorite, setFavorite } from '@/lib/membership';
import { getStudentVerification } from '@/lib/student-verification';

function Icon({
  name,
  color = C.lime,
  size = 19,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color?: string;
  size?: number;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}
function SectionHeading({ title, badge }: { title: string; badge?: string }) {
  return (
    <View style={s.sectionHeading}>
      <Text style={s.sectionTitle}>{title}</Text>
      {badge ? <Text style={s.sectionBadge}>{badge}</Text> : null}
    </View>
  );
}
function Action({
  title,
  onPress,
  muted = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  muted?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[s.action, muted && s.actionMuted, disabled && { opacity: 0.55 }]}
    >
      <Text style={[s.actionText, muted && { color: C.text }]}>{title}</Text>
      <Icon name="arrow-forward" color={muted ? C.text : Palette.text} size={19} />
    </Pressable>
  );
}

export default function PackageDetailScreen() {
  const { id, duration, renewal } = useLocalSearchParams<{
    id?: string;
    duration?: string;
    renewal?: string;
  }>();
  const { user } = useAuth();
  const packageId = Number(id);
  const validPackageId = Number.isInteger(packageId) && packageId > 0;
  const [loadedItem, setItem] = useState<GymPackage | null>(null);
  const [detailError, setDetailError] = useState('');
  const item = loadedItem?.apiId === packageId ? loadedItem : null;
  const visibleDetailError = validPackageId
    ? detailError
    : 'Mã gói tập không hợp lệ.';

  useEffect(() => {
    if (!validPackageId) return;

    let active = true;
    getActivePackageDetail(packageId)
      .then((apiPackage) => {
        if (active) {
          setItem(packageFromApiDetail(apiPackage));
          setDetailError('');
        }
      })
      .catch((error) => {
        if (!active) return;
        setDetailError(
          error instanceof Error
            ? error.message
            : 'Không tải được chi tiết gói tập từ API.'
        );
      });

    return () => {
      active = false;
    };
  }, [packageId, validPackageId]);
  const [selectedDurationId, setSelectedDurationId] = useState<number | null>(null);
  const [favorite, setFavoriteState] = useState(false);
  const [studentVerified, setStudentVerified] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const favoriteId = item ? String(item.apiId) : '';
  useEffect(() => {
    if (!favoriteId || !user) return;
    let active = true;
    getFavorite(user.email, favoriteId)
      .then((value) => {
        if (active) setFavoriteState(value);
      })
      .catch(() => {
        if (active) setToast('Không thể tải mục yêu thích.');
      });
    return () => {
      active = false;
    };
  }, [favoriteId, user]);
  useEffect(() => {
    if (!user || !item?.requiresStudentVerification) return;
    let active = true;
    getStudentVerification(user.email).then((value) => {
      if (active)
        setStudentVerified(
          value?.status === 'verified' &&
            value.expiryDate >= new Date().toISOString().slice(0, 10)
        );
    });
    return () => {
      active = false;
    };
  }, [item?.requiresStudentVerification, user]);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2500);
  }, []);
  const back = () =>
    router.canGoBack() ? router.back() : router.replace('/packages');
  if (!item)
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.header}>
          <Pressable onPress={back}>
            <Icon name="arrow-back" color={C.text} />
          </Pressable>
          <Text style={s.headerTitle}>CHI TIẾT GÓI TẬP</Text>
        </View>
        <View style={s.notFound}>
          <Text style={s.title}>
            {visibleDetailError || 'Đang tải gói tập...'}
          </Text>
          <Action
            title="VỀ GÓI TẬP"
            onPress={() => router.replace('/packages')}
          />
        </View>
      </SafeAreaView>
    );
  const option =
    item.durations.find((x) => x.durationId === selectedDurationId) ??
    item.durations.find((row) => row.months === Number(duration)) ??
    item.durations[0];
  async function toggleFavorite() {
    const next = !favorite;
    try {
      if (!user) return showToast('Vui lòng đăng nhập.');
      await setFavorite(user.email, String(item!.apiId), next);
      setFavoriteState(next);
      showToast(next ? 'Đã lưu gói yêu thích.' : 'Đã bỏ lưu gói tập.');
    } catch {
      showToast('Không thể lưu mục yêu thích.');
    }
  }
  async function sharePackage() {
    if (!option) return showToast('Gói tập chưa cấu hình thời hạn đăng ký.');
    try {
      await Share.share({
        title: `${item!.name} | Yoga & Pilates`,
        message: `${item!.name} | Yoga & Pilates\n${option.months} tháng${option.bonusMonths ? ` + ${option.bonusMonths} tháng tặng` : ''}\n${formatVND(option.monthlyPrice)}/tháng\nTổng ${formatVND(option.totalPrice)}`,
      });
    } catch {
      showToast('Không thể mở chia sẻ trên thiết bị này.');
    }
  }
  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.header}>
        <Pressable
          onPress={back}
          accessibilityLabel="Quay lại Gói tập"
          hitSlop={12}
        >
          <Icon name="arrow-back" color={C.text} size={22} />
        </Pressable>
        <Text style={s.headerTitle}>Chi tiết gói tập</Text>
        <View style={s.headerRight}>
          <Pressable
            accessibilityLabel="Trợ giúp"
            onPress={() => showToast('Lễ tân Yoga & Pilates: 1900 8899')}
          >
            <Icon name="help-circle-outline" color={C.muted} size={19} />
          </Pressable>
          <Pressable
            accessibilityLabel="Hồ sơ"
            onPress={() => router.push('/profile')}
            style={s.avatar}
          >
            <Icon name="person-outline" color={Palette.text} size={17} />
          </Pressable>
        </View>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        <View style={s.micro}>
          <View style={s.microLeft}>
            <View style={s.dot} />
            <Text style={s.microText}>{item.tier}</Text>
          </View>
          <View style={s.microActions}>
            <Pressable
              onPress={toggleFavorite}
              accessibilityLabel="Yêu thích"
              accessibilityState={{ selected: favorite }}
              style={s.roundIcon}
            >
              <Icon
                name={favorite ? 'heart' : 'heart-outline'}
                color={favorite ? Palette.accentInk : C.text}
                size={20}
              />
            </Pressable>
            <Pressable
              onPress={sharePackage}
              accessibilityLabel="Chia sẻ"
              style={s.roundIcon}
            >
              <Icon name="share-social-outline" color={C.text} size={19} />
            </Pressable>
          </View>
        </View>
        {visibleDetailError ? (
          <Text
            style={{
              color: C.error,
              fontSize: 12,
              lineHeight: 15,
              marginBottom: 10,
            }}
          >
            {visibleDetailError}
          </Text>
        ) : null}
        <View style={s.heroCard}>
          <View style={s.heroTop}>
            <View style={s.bestBadge}>
              <Icon name="star-outline" color={Palette.text} size={12} />
              <Text style={s.bestText}>
                {item.popular ? 'PHỔ BIẾN NHẤT' : item.tier}
              </Text>
            </View>
            <View style={s.diamondIcon}>
              <Icon name="leaf-outline" color={Palette.accentInk} />
            </View>
          </View>
          <Text style={s.heroKicker}>{item.tier}</Text>
          <Text style={s.heroTitle}>{item.name}</Text>
          <Text style={s.heroDescription}>{item.description}</Text>
          <View style={s.heroImageWrap}>
            <Image source={item.hero} style={s.heroImage} resizeMode="cover" />
            <View style={s.imageShade} />
            <View style={s.imageBadges}>
              <Text style={s.imagePill}>
                {item.accessHours
                  ? `${item.accessHours.from} - ${item.accessHours.to}`
                  : '24/7'}
              </Text>
            </View>
          </View>
          {option ? (
            <View style={s.priceBox}>
              <View style={s.priceRow}>
                <Text style={s.price}>{formatVND(option.monthlyPrice)}</Text>
                <Text style={s.perMonth}>/ THÁNG</Text>
              </View>
              <View style={s.priceMeta}>
                <Text style={s.original}>
                  {formatVND(option.baseAmount)}
                </Text>
                <Text style={s.discount}>{option.discountLabel}</Text>
              </View>
            </View>
          ) : null}
          <View style={s.durationHead}>
            <Text style={s.tinyLabel}>THỜI HẠN HỘI VIÊN</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.durationRow}
          >
            {item.durations.map((row) => (
              <Pressable
                key={row.durationId}
                accessibilityRole="button"
                accessibilityState={{ selected: option?.durationId === row.durationId }}
                onPress={() => setSelectedDurationId(row.durationId ?? null)}
                style={[
                  s.duration,
                  option?.durationId === row.durationId && s.durationActive,
                ]}
              >
                <Text
                  style={[
                    s.durationTitle,
                    option?.durationId === row.durationId && s.durationTextActive,
                  ]}
                >
                  {row.months} Tháng
                </Text>
                <Text
                  style={[
                    s.durationSubtitle,
                    option?.durationId === row.durationId && s.durationTextActive,
                  ]}
                >
                  {row.subtitle}
                </Text>
                {row.badge ? <Text style={s.hotDeal}>{row.badge}</Text> : null}
              </Pressable>
            ))}
          </ScrollView>
          {!item.durations.length ? (
            <Text style={s.sectionCopy}>Chưa cấu hình thời hạn đăng ký.</Text>
          ) : null}
        </View>
        <SectionHeading
          title={`ĐẶC QUYỀN ${item.tier}`}
          badge={`${item.privileges.length} quyền lợi`}
        />
        <Text style={s.sectionCopy}>{item.description}</Text>
        {item.privileges.map((privilege) => (
          <View style={s.privilege} key={privilege.id}>
            <View style={s.privilegeIcon}>
              <Icon
                name={privilege.icon as keyof typeof Ionicons.glyphMap}
                color={
                  privilege.accent === 'cyan'
                    ? C.cyan
                    : privilege.accent === 'mint'
                      ? C.mint
                      : Palette.accentInk
                }
              />
            </View>
            <View style={s.privilegeBody}>
              <View style={s.privilegeTitleRow}>
                <Text style={s.privilegeTitle}>{privilege.title}</Text>
                <Text style={s.privilegeBadge}>{privilege.badge}</Text>
              </View>
              <Text style={s.privilegeCopy}>{privilege.description}</Text>
            </View>
          </View>
        ))}
        {!item.privileges.length ? (
          <Text style={s.sectionCopy}>Chưa có quyền lợi được cấu hình.</Text>
        ) : null}
        <ClassPreview />
        <View style={s.policyCard}>
          <Text style={s.policyTitle}>Trước khi đăng ký</Text>
          <Text style={s.policyCopy}>Kiểm tra thời hạn và quyền lợi của gói bạn chọn. Lịch lớp đang công bố được cập nhật trong mục Lớp học. Liên hệ lễ tân để được tư vấn điều kiện bảo lưu và chuyển nhượng.</Text>
        </View>
      </ScrollView>
      {toast ? (
        <View style={s.toast}>
          <Text style={s.toastText}>{toast}</Text>
        </View>
      ) : null}
      <View style={s.checkout}>
        <View style={s.checkoutInfo}>
          <Text style={s.checkoutLabel}>TỔNG ƯỚC TÍNH</Text>
          <Text style={s.checkoutPrice}>
            {option ? formatVND(option.totalPrice) : 'Chưa có thời hạn'}
          </Text>
          {option ? (
            <Text style={s.checkoutPeriod}>{periodLabel(option)}</Text>
          ) : null}
        </View>
        <Pressable
          disabled={item.availability !== 'active' || !option}
          style={[
            s.checkoutButton,
            (item.availability !== 'active' || !option) && { opacity: 0.4 },
          ]}
          onPress={() => {
            if (!option) return;
            if (item.requiresStudentVerification && !studentVerified) {
              router.push({
                pathname: '/student-verification' as never,
                params: {
                  packageId: String(item.apiId),
                  durationId: String(option.durationId),
                  duration: String(option.months),
                },
              });
              return;
            }
            router.push({
              pathname: '/package-enrollment',
              params: {
                packageId: String(item.apiId),
                durationId: String(option.durationId),
                renewal,
              },
            });
          }}
        >
          <Text style={s.checkoutButtonText}>
            {!option
              ? 'CHƯA CÓ THỜI HẠN'
              : item.availability !== 'active'
                ? 'CHƯA MỞ BÁN'
                : item.requiresStudentVerification && !studentVerified
                  ? 'XÁC MINH HSSV'
                  : 'ĐĂNG KÝ NGAY'}
          </Text>
          <Icon name="arrow-forward" color={Palette.text} size={17} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.background },
  header: {
    minHeight: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.surfaceLow,
  },
  headerTitle: { color: C.text, fontSize: 14, fontWeight: '600', flex: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: {
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: C.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  micro: {
    height: 62,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  microLeft: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.lime },
  microText: {
    color: Palette.accentInk,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  microActions: { flexDirection: 'row', gap: 8 },
  roundIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: Palette.surface,
    borderRadius: 16,
    padding: 15,
    marginBottom: 25,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bestBadge: {
    backgroundColor: C.lime,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  bestText: {
    color: Palette.text,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  diamondIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surfaceHigh,
  },
  heroKicker: {
    color: C.muted,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 15,
  },
  heroTitle: {
    color: C.text,
    fontSize: 27,
    lineHeight: 31,
    fontWeight: '600',
    marginTop: 3,
  },
  heroDescription: {
    color: C.muted,
    fontSize: 14,
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 15,
  },
  heroImageWrap: {
    height: 160,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: C.surfaceLowest,
  },
  heroImage: { width: '100%', height: '100%' },
  imageShade: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 48,
    backgroundColor: Palette.imageScrim,
  },
  imageBadges: {
    position: 'absolute',
    bottom: 8,
    left: 9,
    flexDirection: 'row',
    gap: 6,
  },
  imagePill: {
    color: Palette.accentInk,
    backgroundColor: Palette.soft,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  priceBox: {
    backgroundColor: C.surfaceLowest,
    borderRadius: 11,
    padding: 13,
    marginTop: 15,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 5,
  },
  price: {
    color: Palette.accentInk,
    fontSize: 32,
    lineHeight: 37,
    fontWeight: '600',
    letterSpacing: -1,
  },
  perMonth: { color: C.muted, fontSize: 12, fontWeight: '600' },
  priceMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  original: {
    color: Palette.muted,
    fontSize: 13,
    textDecorationLine: 'line-through',
  },
  discount: {
    color: Palette.accentInk,
    backgroundColor: Palette.surface,
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 12,
    fontWeight: '700',
  },
  durationHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 7,
    gap: 6,
  },
  tinyLabel: { color: C.muted, fontSize: 12, fontWeight: '600' },
  durationRow: { flexDirection: 'row', gap: 7 },
  duration: {
    width: 110,
    backgroundColor: C.surface,
    borderRadius: 14,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  durationActive: { backgroundColor: C.lime },
  durationTitle: { color: C.text, fontSize: 15, fontWeight: '600' },
  durationSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 3,
    textAlign: 'center',
  },
  durationTextActive: { color: Palette.text },
  hotDeal: {
    position: 'absolute',
    top: 2,
    right: 2,
    color: Palette.accentInk,
    backgroundColor: Palette.surface,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
    overflow: 'hidden',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
    gap: 8,
  },
  sectionTitle: {
    color: C.text,
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
  },
  sectionBadge: { color: Palette.accentInk, fontSize: 12, fontWeight: '600' },
  sectionCopy: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 17,
    marginTop: 6,
    marginBottom: 12,
  },
  privilege: {
    flexDirection: 'row',
    gap: 11,
    padding: 11,
    backgroundColor: C.surface,
    borderRadius: 14,
    marginBottom: 8,
  },
  privilegeIcon: {
    width: 33,
    height: 33,
    borderRadius: 14,
    backgroundColor: C.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  privilegeBody: { flex: 1 },
  privilegeTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 5,
  },
  privilegeTitle: { color: C.text, fontSize: 13, fontWeight: '600', flex: 1 },
  privilegeBadge: {
    color: Palette.accentInk,
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 88,
    textAlign: 'right',
  },
  privilegeCopy: { color: C.muted, fontSize: 12, lineHeight: 15, marginTop: 4 },
  policyCard: {
    backgroundColor: C.surfaceLow,
    borderRadius: 12,
    padding: 13,
    marginTop: 8,
  },
  policyHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 11,
  },
  policyTitle: { color: C.text, fontSize: 14, fontWeight: '600' },
  policy: { flexDirection: 'row', gap: 10, marginBottom: 11 },
  policyName: { color: C.text, fontSize: 12, fontWeight: '600' },
  policyCopy: { color: C.muted, fontSize: 12, lineHeight: 15, marginTop: 3 },
  checkout: {
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: C.surfaceHigh,
    paddingHorizontal: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  checkoutInfo: { flex: 1 },
  checkoutLabel: { color: C.muted, fontSize: 12, fontWeight: '600' },
  checkoutPrice: { color: Palette.accentInk, fontSize: 20, fontWeight: '600' },
  checkoutPeriod: { color: C.muted, fontSize: 12, marginTop: 2 },
  checkoutButton: {
    backgroundColor: C.lime,
    borderRadius: 14,
    minHeight: 47,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  checkoutButtonText: { color: Palette.text, fontSize: 12, fontWeight: '600' },
  toast: {
    position: 'absolute',
    bottom: 92,
    alignSelf: 'center',
    maxWidth: '90%',
    backgroundColor: C.surfaceHigh,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 12,
    zIndex: 5,
  },
  toastText: { color: C.text, fontSize: 13, textAlign: 'center' },
  action: {
    backgroundColor: C.lime,
    borderRadius: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 19,
  },
  actionMuted: { backgroundColor: C.surfaceHigh },
  actionText: { color: Palette.text, fontSize: 13, fontWeight: '600' },
  notFound: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { color: C.text, fontSize: 23, fontWeight: '600' },
});
