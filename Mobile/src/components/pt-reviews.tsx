import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Palette as P } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { getPTReviews, savePTReview, type PTReviews } from '@/lib/pt-api';

export default function TrainerReviews({ ptId }: { ptId: number }) {
  const { user } = useAuth();
  const [data, setData] = useState<PTReviews | null>(null);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    setData(null); setMessage(''); setStars(0); setComment('');
    getPTReviews(ptId).then(result => {
      if (!active) return;
      setData(result); setStars(result.mine?.SoSao || 0); setComment(result.mine?.BinhLuan || '');
    }).catch(error => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, [ptId, user?.accountId]);

  async function save() {
    if (saving.current || !stars || !data?.canReview) return;
    saving.current = true; setBusy(true); setMessage('');
    try {
      await savePTReview(ptId, stars, comment);
      setData(await getPTReviews(ptId));
      setMessage('Đã lưu đánh giá của bạn.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không lưu được đánh giá.'); }
    finally { saving.current = false; setBusy(false); }
  }

  return <View style={s.card}>
    <Text style={s.title}>Đánh giá hướng dẫn viên</Text>
    {!data && !message ? <ActivityIndicator color={P.accentInk} /> : null}
    {data ? <>
      <Text style={s.body}>{data.total ? `★ ${data.average.toFixed(1)}/5 · ${data.total} đánh giá` : 'Chưa có đánh giá.'}</Text>
      {data.canReview ? <>
        <Text style={s.body}>{data.mine ? 'Cập nhật đánh giá của bạn' : 'Chia sẻ trải nghiệm đã học'}</Text>
        <View style={s.stars}>{[1, 2, 3, 4, 5].map(value => <Pressable key={value} disabled={busy}
          accessibilityRole="radio" accessibilityLabel={`${value} sao`} accessibilityState={{ checked: stars === value }}
          style={s.starButton} onPress={() => setStars(value)}>
          <Text style={s.star}>{value <= stars ? '★' : '☆'}</Text>
        </Pressable>)}</View>
        <TextInput accessibilityLabel="Bình luận về PT" placeholder="Trải nghiệm của bạn (không bắt buộc)"
          placeholderTextColor={P.muted} style={s.input} multiline maxLength={1000} editable={!busy}
          value={comment} onChangeText={setComment} />
        <Text style={s.muted}>{comment.length}/1000</Text>
        <Pressable accessibilityRole="button" disabled={busy || !stars} onPress={() => void save()}
          style={[s.button, (busy || !stars) && { opacity: 0.5 }]}>
          <Text style={s.body}>{busy ? 'Đang lưu…' : 'Lưu đánh giá'}</Text>
        </Pressable>
      </> : <Text style={s.muted}>Bạn cần hoàn thành buổi 1–1 hoặc điểm danh lớp đã kết thúc với PT này để đánh giá.</Text>}
      {data.reviews.map(review => <View key={review.DanhGiaPTID} style={s.review}>
        <Text style={s.body}>{review.HoTen} · {'★'.repeat(review.SoSao)}</Text>
        {review.BinhLuan ? <Text style={s.body}>{review.BinhLuan}</Text> : null}
      </View>)}
    </> : null}
    {message ? <Text accessibilityRole="alert" style={s.body}>{message}</Text> : null}
  </View>;
}

const s = StyleSheet.create({
  card: { padding: 20, gap: 12, backgroundColor: P.surface, borderRadius: 22, borderWidth: 1, borderColor: P.border },
  title: { fontSize: 17, fontWeight: '600', color: P.text }, body: { fontSize: 14, lineHeight: 22, color: P.text },
  muted: { color: P.muted, fontSize: 12, lineHeight: 20 }, stars: { flexDirection: 'row', flexWrap: 'wrap' },
  starButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  star: { fontSize: 30, color: P.accentInk }, input: { borderWidth: 1, borderColor: P.border, borderRadius: 12, padding: 12, minHeight: 90, color: P.text, textAlignVertical: 'top' },
  button: { backgroundColor: P.accent, padding: 12, borderRadius: 12, alignItems: 'center' },
  review: { borderTopWidth: 1, borderTopColor: P.border, paddingTop: 12, gap: 6 },
});
