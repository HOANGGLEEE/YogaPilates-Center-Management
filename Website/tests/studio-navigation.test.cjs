const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const read = path => readFileSync(new URL(path, `file://${__filename.replaceAll('\\', '/')}`), 'utf8');

test('studio navigation keeps every admin module and both mobile tab orders', () => {
  const navigation = read('../src/components/Navigation.tsx');
  for (const label of ['Dashboard', 'Lớp học', 'Hướng dẫn viên', 'Gói tập', 'Hội viên', 'Check-In', 'Sản phẩm', 'Danh mục', 'Đơn hàng', 'Kho hàng', 'Thanh toán', 'Khuyến mãi', 'Báo cáo thống kê', 'Nhân viên']) {
    assert.ok(navigation.includes(`label: '${label}'`), label);
  }
  for (const file of ['app-tabs.tsx', 'app-tabs.web.tsx']) {
    const source = read(`../../Mobile/src/components/${file}`);
    const labels = ['Trang chủ', 'Lớp học', 'Hướng dẫn', 'Gói tập', 'Cá nhân'];
    const positions = labels.map(label => source.indexOf(`>${label}<`));
    assert.ok(positions.every((position, index) => position >= 0 && (!index || position > positions[index - 1])), file);
  }
  assert.match(read('../../Mobile/src/app/Common/header.tsx'), /router.push\('\/product'\)/);
  assert.match(read('../../Mobile/src/app/(tabs)/classes.tsx'), /from '..\/classes'/);
  assert.doesNotMatch(read('../src/pages/PackagesPage.tsx'), /ĐÃ ĐỒNG BỘ 4 CLB|VIP Jacuzzi/);
  assert.doesNotMatch(read('../../Mobile/src/app/package-detail.tsx'), /diamondPackage|selectedClass/);
});

test('dashboard shows only published future classes in time order and opens the real class module', async () => {
  const now = Date.now();
  const row = (id, offset, status = 'PUBLISHED') => ({ BuoiHocID: id, TenBuoi: `Class ${id}`, BatDau: new Date(now + offset).toISOString(), TenPhong: 'Room', HoTenPT: 'Teacher', DaDangKy: 2, SucChua: 8, TrangThai: status });
  const rows = [row(3, 10800000), row(1, -3600000), row(4, 14400000, 'DRAFT'), row(2, 7200000)];
  const state = []; let cursor = 0; const effects = []; const requests = []; const navigated = [];
  const jsx = (type, props) => ({ type, props });
  const exports = {};
  const source = ts.transpileModule(read('../src/pages/DashboardPage.tsx') + '\nexport { StudioSchedule };', { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, AbortController, Date, require: name => {
    if (name === 'react') return { useState: initial => { const index = cursor++; if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial; return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }]; }, useEffect: effect => effects.push(effect) };
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === '../services/catalog') return { catalogRequest: (path, options) => { requests.push({ path, options }); return Promise.resolve(rows); } };
    if (name === '../data/dashboard') return { dashboardTimestamp: value => new Date(value).getTime(), dashboardDate: value => value.slice(0, 10), dashboardTimeZone: 'Asia/Ho_Chi_Minh' };
    return {};
  } });
  const render = () => { cursor = 0; return exports.StudioSchedule({ onNavigate: page => navigated.push(page), updatedAt: '' }); };
  render();
  const cleanup = effects[0]();
  await Promise.resolve();
  const tree = render();
  const buttons = [];
  function visit(node) { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) return node.forEach(visit); if (node.type === 'button') buttons.push(node); visit(node.props?.children); }
  visit(tree);
  assert.equal(requests[0].path, 'classes?upcoming=1');
  const cards = buttons.filter(button => button.props.className === 'studio-session');
  assert.equal(cards.length, 2);
  assert.equal(cards[0].props.children[1].props.children, 'Class 2');
  assert.equal(cards[1].props.children[1].props.children, 'Class 3');
  cards[0].props.onClick();
  assert.deepEqual(navigated, ['Lớp học']);
  cleanup();
  assert.equal(requests[0].options.signal.aborted, true);
});
