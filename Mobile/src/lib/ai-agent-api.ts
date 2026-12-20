import { authenticatedFetch, baseUrl } from '@/lib/account-api';

export type ChatMessage = {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  /** Bong bóng báo lỗi hiển thị cho người dùng; không phải câu trả lời của AI nên không gửi lại làm lịch sử. */
  isError?: boolean;
};

export async function sendChatMessage(
  message: string,
  history: ChatMessage[]
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000); // AI needs more time
  try {
    const messages = history
      .filter((m) => !m.isError && (m.role === 'user' || m.role === 'model'))
      .map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
    messages.push({ role: 'user', parts: [{ text: message }] });

    const response = await authenticatedFetch(`${baseUrl}/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(
        data?.message || 'Trợ lý AI đang bận. Vui lòng thử lại.'
      );
    return data?.reply || 'Xin lỗi, tôi không hiểu. Bạn có thể hỏi lại không?';
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'AbortError' || error instanceof TypeError)
    )
      throw new Error(
        'Không kết nối được trợ lý AI. Vui lòng kiểm tra mạng và thử lại.'
      );
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
