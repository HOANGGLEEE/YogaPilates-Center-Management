import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Palette } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { ChatMessage, sendChatMessage } from '@/lib/ai-agent-api';

const QUICK_CHIPS = [
  'Hôm nay tôi có nên đi tập không?',
  'Tôi mệt, nên tập nhẹ hay nghỉ?',
  'Gói tập nào phù hợp?',
  'Lịch lớp hôm nay',
  'Giới thiệu PT',
  'Phòng tập có đông không?',
];

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Hiệu ứng 3 chấm nảy nhịp nhàng cho trạng thái chờ phản hồi của Lotus AI
 */
function TypingDots() {
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createBounce = (val: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: -5,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.delay(Math.max(0, 450 - delay)),
        ])
      );
    };

    const anim1 = createBounce(dot1, 0);
    const anim2 = createBounce(dot2, 150);
    const anim3 = createBounce(dot3, 300);

    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.dotsRow}>
      <Animated.View style={[styles.dot, { transform: [{ translateY: dot1 }] }]} />
      <Animated.View style={[styles.dot, { transform: [{ translateY: dot2 }] }]} />
      <Animated.View style={[styles.dot, { transform: [{ translateY: dot3 }] }]} />
    </View>
  );
}

export default function AiChatScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      role: 'user',
      text,
      timestamp: Date.now(),
    };

    const currentHistory = [...messages];
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const reply = await sendChatMessage(text, currentHistory);
      const aiMsg: ChatMessage = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        role: 'model',
        text: reply,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      const errorMsg: ChatMessage = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        role: 'model',
        text:
          error instanceof Error
            ? error.message
            : 'Trợ lý AI đang bận. Vui lòng thử lại sau ít phút.',
        timestamp: Date.now(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const renderMessageItem = useCallback(
    ({ item }: { item: ChatMessage }) => {
      const isUser = item.role === 'user';

      if (isUser) {
        return (
          <View style={styles.userMessageContainer}>
            <View style={styles.userBubble}>
              <Text style={styles.userMessageText}>{item.text}</Text>
            </View>
            <Text style={styles.userTimestamp}>{formatTime(item.timestamp)}</Text>
          </View>
        );
      }

      return (
        <View style={styles.aiMessageContainer}>
          <View style={styles.aiAvatar}>
            <Text style={styles.avatarEmoji}>🪷</Text>
          </View>
          <View style={styles.aiBubbleWrapper}>
            <View style={styles.aiBubble}>
              <Text style={styles.aiMessageText} selectable>
                {item.text}
              </Text>
            </View>
            <Text style={styles.aiTimestamp}>{formatTime(item.timestamp)}</Text>
          </View>
        </View>
      );
    },
    []
  );

  const renderTypingIndicator = useCallback(() => {
    if (!loading) return null;
    return (
      <View style={styles.aiMessageContainer}>
        <View style={styles.aiAvatar}>
          <Text style={styles.avatarEmoji}>🪷</Text>
        </View>
        <View style={styles.aiBubbleWrapper}>
          <View style={[styles.aiBubble, styles.typingBubble]}>
            <Text style={styles.typingText}>Lotus đang suy nghĩ</Text>
            <TypingDots />
          </View>
        </View>
      </View>
    );
  }, [loading]);

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      {/* 1. Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
          style={styles.backButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
        >
          <Ionicons name="chevron-back" size={26} color={Palette.accentInk} />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Lotus 🪷</Text>
          <Text style={styles.headerSubtitle}>Trợ lý AI</Text>
        </View>

        <View style={styles.headerRightAction}>
          {messages.length > 0 && (
            <TouchableOpacity
              onPress={() => setMessages([])}
              disabled={loading}
              style={[styles.resetButton, loading && styles.sendButtonDisabled]}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Xóa cuộc trò chuyện"
              accessibilityState={{ disabled: loading }}
            >
              <Ionicons name="refresh-outline" size={20} color={Palette.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* KeyboardAvoidingView cho nội dung trò chuyện */}
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* 2 & 3. Nội dung tin nhắn hoặc Màn hình chào mừng */}
        {messages.length === 0 ? (
          <ScrollView
            contentContainerStyle={styles.welcomeScrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.welcomeCard}>
              <View style={styles.welcomeAvatarCircle}>
                <Text style={styles.welcomeLotusEmoji}>🪷</Text>
              </View>
              <Text style={styles.welcomeTitle}>
                Xin chào{user?.name ? `, ${user.name}` : ''}! Tôi là Lotus 🪷
              </Text>
              <Text style={styles.welcomeSubtitle}>
                Trợ lý AI của trung tâm Yoga & Pilates
              </Text>
              <Text style={styles.welcomeDescription}>
                Cùng cân nhắc hôm nay nên tập, tập nhẹ hay nghỉ dựa trên cảm nhận,
                giấc ngủ và mục tiêu của bạn. Tôi cũng giúp bạn chọn lớp và PT phù hợp.
              </Text>

              <View style={styles.chipsSection}>
                <Text style={styles.chipsSectionTitle}>Gợi ý câu hỏi:</Text>
                <View style={styles.chipsGrid}>
                  {QUICK_CHIPS.map((chip, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.chipButton}
                      onPress={() => handleSend(chip)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityLabel={chip}
                    >
                      <Ionicons
                        name="sparkles-outline"
                        size={15}
                        color={Palette.accentInk}
                        style={styles.chipIcon}
                      />
                      <Text style={styles.chipText}>{chip}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          </ScrollView>
        ) : (
          <FlatList
            ref={flatListRef}
            data={[...messages].reverse()}
            keyExtractor={(item) => item.id}
            renderItem={renderMessageItem}
            inverted
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={renderTypingIndicator}
          />
        )}

        {/* 4. Khung nhập tin nhắn */}
        <View
          style={[
            styles.inputContainer,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={styles.inputInnerWrapper}>
            <TextInput
              style={styles.textInput}
              value={input}
              onChangeText={setInput}
              placeholder="Hỏi Lotus bất kỳ điều gì..."
              placeholderTextColor={Palette.muted}
              multiline
              maxLength={600}
              editable={!loading}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                (!input.trim() || loading) && styles.sendButtonDisabled,
              ]}
              onPress={() => handleSend()}
              disabled={!input.trim() || loading}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Gửi tin nhắn"
            >
              {loading ? (
                <ActivityIndicator size="small" color={Palette.accentInk} />
              ) : (
                <Ionicons
                  name="send"
                  size={18}
                  color={Palette.accentInk}
                  style={styles.sendIcon}
                />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  keyboardView: {
    flex: 1,
  },

  /* Header */
  header: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: Palette.surface,
    borderBottomWidth: 1,
    borderColor: Palette.border,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  headerTitleContainer: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Palette.accentInk,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.accentInk,
    marginTop: 1,
  },
  headerRightAction: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: Palette.soft,
  },

  /* Welcome Screen */
  welcomeScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  welcomeCard: {
    backgroundColor: Palette.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    shadowColor: Palette.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  welcomeAvatarCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Palette.sageSurface,
    borderWidth: 2,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  welcomeLotusEmoji: {
    fontSize: 40,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Palette.accentInk,
    textAlign: 'center',
    marginBottom: 6,
  },
  welcomeSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.muted,
    textAlign: 'center',
    marginBottom: 14,
  },
  welcomeDescription: {
    fontSize: 13,
    lineHeight: 19,
    color: Palette.text,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  chipsSection: {
    width: '100%',
    borderTopWidth: 1,
    borderColor: Palette.border,
    paddingTop: 18,
  },
  chipsSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.accentInk,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  chipsGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.sageSurface,
    borderWidth: 1,
    borderColor: Palette.sage,
    borderRadius: 16,
    paddingVertical: 9,
    paddingHorizontal: 13,
  },
  chipIcon: {
    marginRight: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.sageInk,
  },

  /* Message List */
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },

  /* User Message */
  userMessageContainer: {
    alignSelf: 'flex-end',
    maxWidth: '82%',
    marginBottom: 14,
    alignItems: 'flex-end',
  },
  userBubble: {
    backgroundColor: Palette.accent,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomRightRadius: 4,
  },
  userMessageText: {
    color: Palette.text,
    fontSize: 14,
    lineHeight: 20,
  },
  userTimestamp: {
    color: Palette.muted,
    fontSize: 10,
    marginTop: 4,
    marginRight: 4,
  },

  /* AI Message */
  aiMessageContainer: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    maxWidth: '86%',
    marginBottom: 14,
    alignItems: 'flex-end',
  },
  aiAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.sageSurface,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 16,
  },
  avatarEmoji: {
    fontSize: 16,
  },
  aiBubbleWrapper: {
    flexShrink: 1,
    alignItems: 'flex-start',
  },
  aiBubble: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    shadowColor: Palette.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 1,
  },
  aiMessageText: {
    color: Palette.text,
    fontSize: 14,
    lineHeight: 21,
  },
  aiTimestamp: {
    color: Palette.muted,
    fontSize: 10,
    marginTop: 4,
    marginLeft: 4,
  },

  /* Typing indicator */
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  typingText: {
    color: Palette.muted,
    fontSize: 13,
    fontStyle: 'italic',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Palette.accentInk,
  },

  /* Input Bar */
  inputContainer: {
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  inputInnerWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 22,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 4,
    minHeight: 46,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: Palette.text,
    maxHeight: 80,
    minHeight: 38,
    paddingTop: 8,
    paddingBottom: 8,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
  sendIcon: {
    marginLeft: 2,
  },
});
