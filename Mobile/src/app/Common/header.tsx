import { Palette } from '@/constants/theme';
import { FontAwesome, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCallback, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getNotifications } from '@/lib/notification-api';

export default function Header() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!user?.accountId) return;
      let live = true;
      const refresh = () => {
        getNotifications(user.accountId!)
          .then((rows) => {
            if (live) setUnread(rows.filter((row) => !row.NgayDoc).length);
          })
          .catch(() => {
            if (live) setUnread(0);
          });
      };
      refresh();
      return () => {
        live = false;
      };
    }, [user])
  );
  return (
    <View style={styles.header}>
      <View style={styles.brandBlock}>
        <Text style={styles.brand}>
          <MaterialCommunityIcons name="yoga" size={24} color={Palette.text} />
          YOGA & PILATES<Text style={styles.brandDot}>.</Text>
        </Text>
        <Text style={styles.location}>
          <FontAwesome name="map-marker" size={12} color={Palette.muted} /> Khoái
          Châu, Hưng Yên
        </Text>
      </View>
      <View style={styles.headerActions}>
        <Pressable style={styles.shoppingCart} onPress={() => router.push('/product')} accessibilityRole="button" accessibilityLabel="Mở cửa hàng studio"><FontAwesome name="shopping-bag" size={18} color={Palette.accentInk}/></Pressable>
        <Pressable
          style={styles.bell}
          onPress={() => router.push('/notifications' as never)}
          accessibilityRole="button"
          accessibilityLabel={`Thông báo, ${user ? unread : 0} chưa đọc`}
        >
          <FontAwesome name="bell" size={22} color={Palette.muted} />
          {user && unread > 0 ? (
            <Text style={styles.badge}>{unread > 9 ? '9+' : unread}</Text>
          ) : null}
        </Pressable>
        <Pressable
          style={styles.shoppingCart}
          onPress={() => router.push('/cart')}
          accessibilityLabel="Mở giỏ hàng"
        >
          <FontAwesome name="shopping-cart" size={24} color={Palette.accentInk} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 24,
  },
  brandBlock: { flex: 1, paddingRight: 4 },
  brand: {
    color: Palette.text,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 1.2,
  },
  brandDot: { color: Palette.accentInk },
  location: { color: Palette.muted, fontSize: 11, marginTop: 5 },
  headerActions: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  shoppingCart: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bell: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: Palette.accent,
    color: Palette.text,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
});
