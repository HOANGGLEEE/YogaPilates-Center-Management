import { Palette } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';

interface AiChatFabProps {
  style?: StyleProp<ViewStyle>;
}

export default function AiChatFab({ style }: AiChatFabProps) {
  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={() => router.push('/ai-chat')}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel="Trò chuyện với Lotus AI"
      accessibilityHint="Mở màn hình trợ lý AI để hỏi đáp và nhận tư vấn"
    >
      <View style={styles.buttonCircle}>
        <Ionicons name="sparkles" size={26} color={Palette.white} />
        <View style={styles.badge}>
          <Text style={styles.badgeText}>🪷</Text>
        </View>
      </View>
      <Text style={styles.label}>Lotus AI</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    zIndex: 10,
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.surface,
    elevation: 6,
    shadowColor: Palette.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  buttonCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.sageInk,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Palette.sageInk,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
  },
  badge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
  },
  label: {
    color: Palette.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
