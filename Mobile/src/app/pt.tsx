import { Palette, trainerPlaceholder } from '@/constants/theme';
import { FontAwesome } from '@expo/vector-icons';
import BackendImage from '@/components/backend-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Header from '@/app/Common/header';
import { getActivePTs, type ApiPT } from '@/lib/pt-api';

const fallback = trainerPlaceholder;
const money = (value: string | number) =>
  `${Number(value).toLocaleString('vi-VN')}đ`;

export default function PTScreen() {
  const [trainers, setTrainers] = useState<ApiPT[]>();
  const [filter, setFilter] = useState('Tất cả');
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getActivePTs()
        .then((rows) => {
          if (active) {
            setTrainers(rows);
            setError('');
          }
        })
        .catch((loadError) => {
          if (active) {
            setTrainers([]);
            setError(
              loadError instanceof Error
                ? loadError.message
                : 'Không tải được danh sách hướng dẫn viên.'
            );
          }
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const specialties = useMemo(
    () => [
      'Tất cả',
      ...new Set(
        (trainers ?? [])
          .map((trainer) => trainer.ChuyenMon?.trim())
          .filter((value): value is string => Boolean(value))
      ),
    ],
    [trainers]
  );
  const visible =
    filter === 'Tất cả'
      ? (trainers ?? [])
      : (trainers ?? []).filter((trainer) => trainer.ChuyenMon === filter);

  return (
    <View style={s.container}>
      <SafeAreaView style={s.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          <Header />
          <View style={s.heading}>
            <View>
              <Text style={s.kicker}>HƯỚNG DẪN VIÊN YOGA & PILATES</Text>
              <Text style={s.title}>Người đồng hành của bạn</Text>
            </View>
            <Pressable
              style={s.schedule}
              onPress={() => router.push('/pt-schedule')}
            >
              <FontAwesome name="calendar" size={12} color={Palette.text} />
              <Text style={s.scheduleText}>Lịch của tôi</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.filters}
          >
            {specialties.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === item }}
                onPress={() => setFilter(item)}
                style={[s.chip, filter === item && s.chipActive]}
              >
                <Text style={[s.chipText, filter === item && s.chipTextActive]}>
                  {item}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {trainers === undefined ? (
            <Text style={s.center}>Đang tải danh sách hướng dẫn viên...</Text>
          ) : null}
          {error ? <Text style={s.error}>{error}</Text> : null}
          {trainers !== undefined && !visible.length && !error ? (
            <Text style={s.center}>Chưa có hướng dẫn viên phù hợp. Vui lòng chọn chuyên môn khác hoặc quay lại sau.</Text>
          ) : null}

          {visible.map((trainer) => (
            <Pressable
              key={trainer.PTID}
              style={s.card}
              onPress={() =>
                router.push({
                  pathname: '/pt-detail',
                  params: { trainerId: String(trainer.PTID) },
                })
              }
            >
              <BackendImage
                value={trainer.AnhDaiDien}
                fallback={fallback}
                style={s.image}
                contentFit="cover"
              />
              <View style={s.copy}>
                <Text style={s.name}>{trainer.HoTen}</Text>
                <Text style={s.specialty}>
                  {trainer.ChuyenMon || 'Chưa cập nhật chuyên môn'}
                </Text>
                <Text style={s.experience} numberOfLines={2}>
                  {trainer.KinhNghiem || 'Chưa cập nhật kinh nghiệm'}
                </Text>
                <Text style={s.price}>{money(trainer.GiaThue)} / buổi</Text>
              </View>
              <FontAwesome name="chevron-right" size={13} color={Palette.accentInk} />
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  safe: { flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' },
  content: { paddingHorizontal: 14, paddingBottom: 30, gap: 12 },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 14,
  },
  kicker: { color: Palette.accentInk, fontSize: 12, fontWeight: '600' },
  title: { color: Palette.text, fontSize: 20, fontWeight: '600', marginTop: 3 },
  schedule: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: Palette.accent,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
  },
  scheduleText: { color: Palette.text, fontSize: 12, fontWeight: '600' },
  filters: { gap: 8 },
  chip: {
    backgroundColor: Palette.soft,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: Palette.accent },
  chipText: { color: Palette.muted, fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: Palette.text },
  center: { color: Palette.muted, textAlign: 'center', padding: 30 },
  error: { color: Palette.error, textAlign: 'center', padding: 15 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  image: { width: 88, height: 108, borderRadius: 14, backgroundColor: Palette.surface },
  copy: { flex: 1, gap: 5 },
  name: { color: Palette.text, fontSize: 16, fontWeight: '600' },
  specialty: { color: Palette.accentInk, fontSize: 12, fontWeight: '600' },
  experience: { color: Palette.muted, fontSize: 12, lineHeight: 14 },
  price: { color: Palette.accentInk, fontSize: 12, fontWeight: '600' },
});
