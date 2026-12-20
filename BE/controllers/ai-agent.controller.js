/**
 * Controller xử lý các yêu cầu hội thoại với AI Agent Lotus
 */

const aiAgent = require('../services/ai-agent.service');

// Giới hạn tần suất theo tài khoản để một token không thể đốt quota Gemini của cả trung tâm.
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;
const recentRequests = new Map(); // TaiKhoanID -> thời điểm các request trong cửa sổ hiện tại
const inFlight = new Set();       // TaiKhoanID đang chờ câu trả lời

function takeSlot(accountId, now = Date.now()) {
  const recent = (recentRequests.get(accountId) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    recentRequests.set(accountId, recent);
    return false;
  }
  recent.push(now);
  recentRequests.set(accountId, recent);
  return true;
}

/**
 * Xử lý yêu cầu gửi tin nhắn chat đến AI Agent
 * Hỗ trợ cả 2 chế độ:
 * 1. Truyền mảng `messages`: [{ role: 'user'|'model', parts: [{ text: '...' }] }]
 * 2. Truyền chuỗi đơn giản `message`: "Nội dung câu hỏi"
 */
async function chatHandler(req, res) {
  const accountId = req.auth?.TaiKhoanID || null;
  const limitKey = accountId ?? req.ip;
  let acquired = false;
  try {
    let { messages, message } = req.body || {};

    // Nếu người dùng gửi theo dạng đơn giản (single string message)
    if (message && typeof message === 'string' && message.trim()) {
      const userMessageObj = {
        role: 'user',
        parts: [{ text: message.trim() }]
      };

      if (Array.isArray(messages)) {
        messages = [...messages, userMessageObj];
      } else {
        messages = [userMessageObj];
      }
    }

    // Kiểm tra tính hợp lệ của danh sách tin nhắn
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        message: 'Dữ liệu không hợp lệ. Vui lòng cung cấp mảng tin nhắn (messages) hoặc nội dung tin nhắn (message).'
      });
    }

    if (inFlight.has(limitKey)) {
      return res.status(429).json({ message: 'Lotus đang trả lời câu hỏi trước của bạn. Vui lòng chờ trong giây lát.' });
    }
    if (!takeSlot(limitKey)) {
      return res.status(429).json({ message: 'Bạn đã gửi quá nhiều câu hỏi. Vui lòng thử lại sau ít phút.' });
    }
    inFlight.add(limitKey);
    acquired = true;

    // Gọi service AI Agent
    const result = await aiAgent.chat(messages, accountId);

    // Trả về kết quả câu trả lời
    return res.json({
      reply: result.reply
    });
  } catch (error) {
    // Lỗi dữ liệu đầu vào do service đánh dấu: trả 400 kèm thông điệp dành cho người dùng.
    if (error.expose) return res.status(error.status || 400).json({ message: error.message });
    console.error('❌ Lỗi xử lý chatbot AI Agent:', error);
    return res.status(500).json({
      message: error.message || 'Đã xảy ra lỗi khi trao đổi với AI Agent.'
    });
  } finally {
    if (acquired) inFlight.delete(limitKey);
  }
}

module.exports = {
  chatHandler
};
