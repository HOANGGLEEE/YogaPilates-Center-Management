import { Palette } from '@/constants/theme';
import ClassPreview from '@/components/class-preview';
import { Image } from 'expo-image';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import Header from '@/app/Common/header';
import PendingPackageNotice from '@/components/pending-package-notice';
import GymCrowdingCard from '@/components/gym-crowding';
import AiChatFab from '@/components/ai-chat-fab';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <Header />
          <PendingPackageNotice />

          <View style={styles.greeting}>
            <Text style={styles.kicker}>Chào mừng</Text>
            <Text style={styles.greetingTitle}>Sẵn sàng tìm lại cân bằng?</Text>
            <Text style={styles.greetingCopy}>
              Hôm nay là một ngày tuyệt vời để chăm sóc cơ thể.
            </Text>
          </View>

          <ClassPreview />

          <View style={styles.heroCard}>
            <Image
              source={require('../../assets/packages/diamond/classes/power-yoga.jpg')}
              style={styles.heroImage}
              contentFit="cover"
            />
            <View style={styles.heroShade} />
            <View style={styles.heroCopy}>
              <View style={styles.pill}>
                <Text style={styles.pillText}>YOGA & PILATES STUDIO</Text>
              </View>
              <Text style={styles.heroTitle}>
                Chuyển động{`\n`}trong cân bằng
              </Text>
              <Text style={styles.heroDetail}>
                Dành thời gian cho hơi thở và tư thế của bạn
              </Text>
              <TouchableOpacity onPress={() => router.push('/classes')} style={styles.heroButton}>
                <Text style={styles.heroButtonText}>Khám phá lịch lớp →</Text>
              </TouchableOpacity>
            </View>
          </View>

          <GymCrowdingCard />
          <View style={styles.ctaCard}>
            <Ionicons name="leaf-outline" size={26} color={Palette.sageInk} />
            <Text style={styles.ctaKicker}>ĐỒNG HÀNH CÙNG BẠN</Text>
            <Text style={styles.ctaTitle}>Tìm người hướng dẫn</Text>
            <Text style={styles.ctaCopy}>
              Xem chuyên môn, kinh nghiệm và chọn lịch hướng dẫn riêng phù hợp với bạn.
            </Text>
            <TouchableOpacity onPress={() => router.push('/pt')} style={styles.ctaButton}>
              <Text style={styles.ctaButtonText}>Gặp hướng dẫn viên →</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.footerNote}>
            Yoga & Pilates · Chăm sóc cơ thể, nuôi dưỡng cân bằng
          </Text>
        </ScrollView>
      </SafeAreaView>
      <TouchableOpacity
        style={[styles.checkInShortcut, { bottom: Math.max(insets.bottom, 16) + 12 }]}
        onPress={() => router.push('/check-in-pass')}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Mở mã QR check-in"
        accessibilityHint="Mở màn hình mã QR để vào phòng tập"
      >
        <View style={styles.checkInBot}>
          <MaterialCommunityIcons name="qrcode-scan" size={30} color={Palette.text} />
          <View style={styles.checkInQrBadge}>
            <Ionicons name="qr-code" size={13} color={Palette.text} />
          </View>
        </View>
        <Text style={styles.checkInShortcutLabel}>QR check-in</Text>
      </TouchableOpacity>
      <AiChatFab
        style={{ left: 16, bottom: Math.max(insets.bottom, 16) + 12 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.background },
  safeArea: { flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 120 },
  checkInShortcut: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.accentInk,
    backgroundColor: Palette.surface,
    elevation: 6,
    shadowColor: Palette.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  checkInBot: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: Palette.accent,
  },
  checkInQrBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 21,
    height: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Palette.border,
    backgroundColor: Palette.accent,
  },
  checkInShortcutLabel: { color: Palette.muted, fontSize: 11, fontWeight: '700' },
  greeting: { marginBottom: 18 },
  kicker: {
    color: Palette.accentInk,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
  },
  greetingTitle: {
    color: Palette.accentInk,
    fontSize: 26,
    fontWeight: '600',
    marginTop: 6,
  },
  greetingCopy: { color: Palette.muted, fontSize: 13, marginTop: 6 },
  heroCard: {
    height: 240,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 26,
  },
  heroImage: { ...StyleSheet.absoluteFill },
  heroShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Palette.imageScrim,
  },
  heroCopy: { flex: 1, padding: 18, justifyContent: 'center' },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.accent,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 10,
  },
  pillText: { color: Palette.text, fontSize: 10, fontWeight: '600' },
  heroTitle: { color: Palette.white, fontSize: 27, fontWeight: '600', lineHeight: 34 },
  heroDetail: { color: Palette.white, fontSize: 12, marginTop: 7 },
  heroButton: {
    backgroundColor: Palette.accent,
    paddingHorizontal: 13,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    alignSelf: 'flex-start',
    marginTop: 13,
  },
  heroButtonText: { color: Palette.text, fontSize: 11, fontWeight: '600' },
  ctaCard: {
    backgroundColor: Palette.surface,
    borderRadius: 22,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  ctaKicker: {
    color: Palette.accentInk,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.1,
  },
  ctaTitle: {
    color: Palette.accentInk,
    textAlign: 'center',
    fontSize: 20,
    lineHeight: 23,
    fontWeight: '600',
    marginTop: 7,
  },
  ctaCopy: {
    color: Palette.muted,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 8,
  },
  ctaButton: {
    backgroundColor: Palette.accent,
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: 5,
    marginTop: 15,
  },
  ctaButtonText: { color: Palette.text, fontSize: 10, fontWeight: '600' },
  footerNote: {
    color: Palette.muted,
    fontSize: 9,
    textAlign: 'center',
    marginTop: 10,
  },
});
