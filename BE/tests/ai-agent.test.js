const { test } = require('node:test');
const assert = require('node:assert/strict');
let failQueries = false;
let prompt = '';
const queries = [];
const attempts = [];
const failures = [];
const dbPath = require.resolve('../common/db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
  promise: () => ({ query: async sql => {
    queries.push(sql);
    if (failQueries) throw new Error('Database unavailable');
    if (sql.includes('FROM pt ')) return [[{ HoTen: 'PT kiểm thử', GiaThue: 100, PTID: 1 }, { HoTen: 'PT chưa rõ giới tính', GiaThue: 100, PTID: 2, GioiTinh: null }]];
    if (sql.includes('currentCount')) return [[{ currentCount: 3 }]];
    return [[]];
  } }),
} };
const sdkPath = require.resolve('@google/generative-ai');
require.cache[sdkPath] = { id: sdkPath, filename: sdkPath, loaded: true, exports: {
  GoogleGenerativeAI: class {
    getGenerativeModel(options) {
      prompt = options.systemInstruction;
      return { startChat: ({ history }) => ({ sendMessage: async message => {
        attempts.push({ model: options.model, history: structuredClone(history), message });
        const failure = failures.shift();
        if (failure) throw failure;
        return { response: { text: () => 'Phản hồi kiểm thử' } };
      } }) };
    }
  },
} };
const agent = require('../services/ai-agent.service');
const { chatHandler } = require('../controllers/ai-agent.controller');

async function withKey(work) {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-only';
  attempts.length = 0;
  failures.length = 0;
  try { return await work(); }
  finally {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  }
}
const user = text => ({ role: 'user', parts: [{ text }] });
const model = text => ({ role: 'model', parts: [{ text }] });

test('AI context uses actual schema and does not turn failed queries into claims of absence', async () => {
  const context = await agent.fetchCenterContext(1);
  assert(context.includes('PT kiểm thử'));
  assert(context.includes('3 hội viên'));
  assert(!context.includes('Nữ'), 'unknown gender must not be reported as female');
  // Same visibility rules as the member class list: active type, room and trainer only.
  assert(queries.some(sql => sql.includes('JOIN loailop') && sql.includes('JOIN pt nv') && !sql.includes('LEFT JOIN pt')
    && sql.includes("nv.TrangThai = 'ACTIVE'") && sql.includes("p.TrangThai = 'ACTIVE'") && sql.includes("lh.TrangThai = 'ACTIVE'")));
  // Current membership must be unexpired and paid, like getCurrentMembershipByAccount.
  assert(queries.some(sql => sql.includes('JOIN goitapthoihan') && sql.includes('dk.NgayKetThuc >= CURDATE()')
    && sql.includes("tt.TrangThai = 'SUCCESS'")));
  failQueries = true;
  const missing = await agent.fetchCenterContext(1);
  assert(missing.includes('CHƯA XÁC MINH'));
  assert(missing.includes('Chưa xác minh được số người'));
  assert(!missing.includes('Đang có 0'));
  failQueries = false;
});

test('AI receives decision guidance, clarification rules, health limits and action limits', async () => {
  await withKey(async () => {
    const result = await agent.chat([null, { role: 'user', parts: [null, { text: 'Hôm nay có nên đi tập?' }] }], null);
    assert.equal(result.reply, 'Phản hồi kiểm thử');
    for (const text of ['giấc ngủ', 'Không hỏi lại', 'tập / tập nhẹ / nghỉ', 'Không chẩn đoán', 'đau ngực', 'Không tự đặt/hủy lớp', 'suy luận']) {
      assert(prompt.includes(text), text);
    }
  });
});

test('model fallback resends the same history instead of re-merging it', async () => {
  await withKey(async () => {
    failures.push(Object.assign(new Error('overloaded'), { status: 503 }));
    const messages = [user('A'), user('B'), model('M'), user('Q')];
    const result = await agent.chat(messages, null);
    assert.equal(result.reply, 'Phản hồi kiểm thử');
    assert.equal(attempts.length, 2);
    const expected = [{ role: 'user', parts: [{ text: 'A\nB' }] }, { role: 'model', parts: [{ text: 'M' }] }];
    assert.deepEqual(attempts[0].history, expected);
    assert.deepEqual(attempts[1].history, expected);
    assert.equal(attempts[1].message, 'Q');
    assert.equal(messages[0].parts[0].text, 'A', 'input messages must not be mutated');
  });
});

test('unanswered earlier questions are sent with the new one instead of being dropped', async () => {
  await withKey(async () => {
    await agent.chat([user('A'), model('B'), user('C'), user('D')], null);
    assert.equal(attempts[0].message, 'C\nD');
    assert.deepEqual(attempts[0].history.map(turn => turn.role), ['user', 'model']);
  });
});

test('non-retryable Gemini errors stop the fallback chain', async () => {
  await withKey(async () => {
    failures.push(Object.assign(new Error('API key not valid'), { status: 403 }));
    await assert.rejects(agent.chat([user('Xin chào')], null), /API key not valid/);
    assert.equal(attempts.length, 1);
  });
});

test('invalid or oversized conversations are rejected as client errors', async () => {
  await withKey(async () => {
    await assert.rejects(agent.chat([user('Hỏi'), model('Đáp')], null), error => error.status === 400 && error.expose === true);
    await assert.rejects(agent.chat([user('x'.repeat(2001))], null), error => error.status === 400 && error.expose === true);
    await assert.rejects(agent.chat([{ role: 'user', parts: [{ text: '   ' }] }], null), error => error.status === 400);
    assert.equal(attempts.length, 0);
  });
  const long = Array.from({ length: 200 }, (_, i) => (i % 2 ? model : user)('y'.repeat(3000)));
  const { history, message } = agent.buildConversation([...long, user('Câu hỏi mới')]);
  assert.equal(message, 'Câu hỏi mới');
  assert(history.length <= 20);
  assert.equal(history[0].role, 'user');
  assert(history.reduce((sum, turn) => sum + turn.text.length, 0) <= 16000);
});

test('chat endpoint rejects concurrent and excessive requests per account', async () => {
  const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } });
  await withKey(async () => {
    const request = { auth: { TaiKhoanID: 999 }, body: { message: 'Xin chào' } };
    const first = response();
    const pending = chatHandler(request, first);
    const concurrent = response();
    await chatHandler(request, concurrent);
    assert.equal(concurrent.code, 429);
    await pending;
    assert.equal(first.code, 200);
    for (let i = 1; i < 10; i++) {
      const ok = response();
      await chatHandler(request, ok);
      assert.equal(ok.code, 200, `request ${i + 1}`);
    }
    const limited = response();
    await chatHandler(request, limited);
    assert.equal(limited.code, 429);
    const invalid = response();
    await chatHandler({ auth: { TaiKhoanID: 1000 }, body: { messages: [model('Đáp')] } }, invalid);
    assert.equal(invalid.code, 400);
  });
});
