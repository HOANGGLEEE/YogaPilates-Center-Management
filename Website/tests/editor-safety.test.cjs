const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };

function runtime(file, modules, globals = {}) {
  const state = [], effects = [], refs = [];
  let cursor = 0, effectCursor = 0, refCursor = 0;
  const react = {
    useState(initial) { const i = cursor++; if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial; return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; },
    useRef(initial) { return refs[refCursor++] ||= { current: initial }; },
    useEffect(fn, deps) {
      const i = effectCursor++, old = effects[i];
      if (!old || deps.some((value, index) => !Object.is(value, old.deps[index]))) effects[i] = { fn, deps, cleanup: old?.cleanup, pending: true };
    },
  };
  const jsx = (type, props) => ({ type, props });
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, AbortController, Date, Error, Promise, FormData, window: { setInterval() {}, clearInterval() {} },
    require: key => key === 'react' ? react : key === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : modules[key] || {},
    ...globals,
  });
  return {
    render(fn) { cursor = effectCursor = refCursor = 0; return fn(exports); },
    effects() { for (const effect of effects) if (effect.pending) { effect.cleanup?.(); effect.cleanup = effect.fn(); effect.pending = false; } },
    unmount() { for (const effect of effects) effect.cleanup?.(); },
  };
}
function nodes(tree) {
  if (!tree || typeof tree !== 'object') return [];
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return [tree, ...nodes(tree.props?.children)];
}

test('trainer editor blocks save until private profile loads, rejects stale responses and supports retry', async () => {
  const requests = [], saves = [];
  const r = runtime('src/services/useTrainerPage.ts', {
    './catalog': { searchText: value => value },
    './members': { useMemberData: () => ({ data: { trainers: [], shifts: [], bookings: [], members: [] }, reload() {} }) },
    './trainers': { dateKey: value => value, loadTrainerProfile: id => { const d = deferred(); requests.push({ id, ...d }); return d.promise; }, saveTrainer: async (...args) => saves.push(args) },
  });
  const render = () => r.render(e => e.useTrainerPage('trainers'));
  let page = render(); r.effects();
  page.open({ kind: 'trainer', row: { PTID: 1 } }); page = render(); r.effects();
  assert.equal(page.profileReady, false);
  await page.submit(); assert.equal(saves.length, 0);
  page.open({ kind: 'trainer', row: { PTID: 2 } }); page = render(); r.effects();
  requests[0].resolve({ PTID: 1, CCCD: 'old' }); await tick();
  assert.equal(render().profileReady, false);
  requests[1].reject(new Error('Profile unavailable')); await tick(); page = render();
  assert.equal(page.profileReady, false); assert.equal(page.formError, 'Profile unavailable');
  page.open({ ...page.editor }); page = render(); r.effects();
  requests[2].resolve({ PTID: 2, CCCD: 'fixture', ChungChiNganhNghe: '/uploads/pt/certificates/demo.pdf' });
  await tick(); page = render();
  assert.equal(page.profileReady, true); assert.equal(page.currentTrainer.CCCD, 'fixture');
  page.open({ kind: 'trainer' }); assert.equal(render().profileReady, true);
});

test('employee editor waits for the matching private dossier and supports retry', async () => {
  const requests = [], saves = [];
  const employees = [1, 2].map(id => ({ NhanVienID: id, TaiKhoanID: id + 10, HoTen: `Employee ${id}`, TrangThai: 'ACTIVE', VaiTro: 'STAFF', TrangThaiTaiKhoan: 'ACTIVE' }));
  const r = runtime('src/pages/Employees.tsx', {
    '../components/AdminLayout': { Modal: 'Modal' },
    '../components/EmployeeDossier': { __esModule: true, default: 'EmployeeDossier' },
    '../components/MemberUi': { Pagination: 'Pagination' },
    '../services/catalog': { searchText: value => value },
    '../services/members': { formatDate: value => value, useMemberData: () => ({ data: employees, reload() {} }) },
    '../services/employees': {
      employeeSession: () => ({ account: { TaiKhoanID: 99 } }), employeeStatus: value => value,
      employeeRequest: async (...args) => saves.push(args),
      loadEmployeeProfile: id => { const d = deferred(); requests.push({ id, ...d }); return d.promise; },
    },
  });
  const render = () => r.render(e => e.default());
  const edit = id => {
    const row = nodes(render()).find(n => n.type === 'tr' && nodes(n).some(child => child.type === 'strong' && child.props.children === `Employee ${id}`));
    nodes(row).find(n => n.type === 'button' && n.props.children === 'Hồ sơ / Sửa').props.onClick();
    render(); r.effects();
  };
  edit(1);
  let tree = render();
  assert(!nodes(tree).some(n => n.type === 'EmployeeDossier'));
  assert(nodes(tree).find(n => n.type === 'button' && n.props.className === 'catalog-primary' && n.props.children === 'Lưu thay đổi').props.disabled);
  const form = nodes(tree).find(n => n.type === 'form');
  await form.props.onSubmit({ preventDefault() {} });
  assert.equal(saves.length, 0);
  edit(2);
  requests[0].resolve({ ...employees[0], CCCD: 'old dossier', documents: [] });
  await tick();
  assert(!nodes(render()).some(n => n.type === 'EmployeeDossier'));
  requests[1].reject(new Error('Dossier unavailable'));
  await tick();
  tree = render();
  assert(nodes(tree).some(n => n.props?.children === 'Dossier unavailable'));
  nodes(tree).find(n => n.type === 'button' && n.props.children === 'Thử lại').props.onClick();
  render(); r.effects();
  requests[2].resolve({ ...employees[1], CCCD: 'new dossier', documents: [] });
  await tick();
  tree = render();
  assert.equal(nodes(tree).find(n => n.type === 'EmployeeDossier').props.profile.NhanVienID, 2);
  nodes(tree).find(n => n.type === 'EmployeeDossier').props.onBusyChange(true);
  assert(nodes(render()).find(n => n.type === 'button' && n.props.children === 'Lưu thay đổi').props.disabled);
});

test('employee attachments show document paths and text links without action buttons', async () => {
  const busy = [], opens = [];
  const profile = { NhanVienID: 7, HoTen: 'Test employee', CCCD: '001234567890', documents: [
    { TaiLieuID: 1, NhomHoSo: 'personal', TenTep: 'personal.pdf', LoaiTep: 'application/pdf' },
    { TaiLieuID: 2, NhomHoSo: 'qualification', TenTep: 'certificate.pdf', LoaiTep: 'application/pdf' },
  ] };
  const r = runtime('src/components/EmployeeDossier.tsx', {
    '../services/trainers': { dateKey: value => value },
    '../services/employees': {
      openEmployeeDocument: async (...args) => opens.push(args),
      employeeDocumentUrl: (id, file) => `/api/auth/admin/employees/${id}/documents/${file.TaiLieuID}`,
    },
  });
  const render = () => r.render(e => e.default({ profile, onBusyChange: value => busy.push(value) }));
  const tree = render();
  assert.equal(nodes(tree).filter(n => n.type === 'fieldset').length, 10);
  assert.equal(nodes(tree).filter(n => n.type === 'input' && n.props.type === 'file').length, 0);
  assert.equal(nodes(tree).filter(n => n.type === 'button').length, 0);
  assert.equal(nodes(tree).find(n => n.type === 'input' && n.props.name === 'CCCD').props.defaultValue, profile.CCCD);
  const paths = nodes(tree).filter(n => n.type === 'input' && n.props.readOnly);
  assert.equal(paths.length, 2);
  assert.equal(paths[0].props.value, '/api/auth/admin/employees/7/documents/1');
  const links = nodes(tree).filter(n => n.type === 'a');
  assert.equal(links.length, 2);
  assert.equal(links[1].props.children, 'Mở chứng chỉ');
  assert.equal(links[1].props.target, '_blank');
  let prevented = false;
  links[0].props.onClick({ preventDefault() { prevented = true; } });
  await tick();
  assert.equal(opens[0][0], 7);
  assert.equal(opens[0][1].TaiLieuID, 1);
  assert.equal(prevented, true);
  assert.deepEqual(busy, [true, false]);
  assert(!nodes(render()).some(n => n.type === 'iframe'));
});

test('employee document loading uses authenticated API and rejects unsupported preview content', async () => {
  const requests = [];
  let response = new Response(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
  const exports = {};
  const source = fs.readFileSync('src/services/employees.ts', 'utf8').replaceAll('import.meta.env.VITE_API_BASE_URL', "'http://localhost:3000'");
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, AbortSignal, FormData,
    require: key => key === './auth' ? { adminFetch: async (...args) => { requests.push(args); return response; } } : {},
  });
  const file = { TaiLieuID: 9, TenTep: 'certificate.pdf' };
  assert.equal((await exports.loadEmployeeDocument(7, file)).type, 'application/pdf');
  assert.equal(requests[0][0], 'http://localhost:3000/auth/admin/employees/7/documents/9');
  response = new Response('<html>unsupported</html>', { headers: { 'Content-Type': 'text/html' } });
  await assert.rejects(exports.loadEmployeeDocument(7, file), /không hỗ trợ/);
  response = new Response(JSON.stringify({ message: 'Access denied' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  await assert.rejects(exports.loadEmployeeDocument(7, file), /Access denied/);
});

test('employee certificates open in a new tab and clean up on close or failed authentication', async () => {
  const events = [], revoked = [];
  let response = new Response(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
  let timerCallback;
  let tab;
  let blocked = false;
  const exports = {};
  const source = fs.readFileSync('src/services/employees.ts', 'utf8').replaceAll('import.meta.env.VITE_API_BASE_URL', "'http://localhost:3000'");
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, AbortSignal, FormData,
    URL: { createObjectURL: () => 'blob:certificate', revokeObjectURL: url => revoked.push(url) },
    window: {
      open(url, target) {
        events.push({ action: 'open', url, target });
        if (blocked) return null;
        tab = { opener: {}, closed: false, location: { replace: url => events.push({ action: 'navigate', url }) }, close() { this.closed = true; } };
        return tab;
      },
      setInterval(callback) { timerCallback = callback; return 1; },
      clearInterval() { events.push({ action: 'clearTimer' }); },
    },
    require: key => key === './auth' ? { adminFetch: async () => { events.push({ action: 'authenticatedFetch' }); return response.clone(); } } : {},
  });
  const file = { TaiLieuID: 9, TenTep: 'certificate.pdf' };
  const opened = exports.openEmployeeDocument(7, file);
  assert.deepEqual(events[0], { action: 'open', url: '', target: '_blank' });
  assert.equal(tab.opener, null);
  await opened;
  assert.deepEqual(events.map(row => row.action), ['open', 'authenticatedFetch', 'navigate']);
  assert.equal(events[2].url, 'blob:certificate');
  tab.closed = true;
  timerCallback();
  assert.deepEqual(revoked, ['blob:certificate']);
  response = new Response(JSON.stringify({ message: 'Access denied' }), { status: 403 });
  await assert.rejects(exports.openEmployeeDocument(7, file), /Access denied/);
  assert.equal(tab.closed, true);
  blocked = true;
  const fetches = events.filter(row => row.action === 'authenticatedFetch').length;
  await assert.rejects(exports.openEmployeeDocument(7, file), /chặn tab mới/);
  assert.equal(events.filter(row => row.action === 'authenticatedFetch').length, fetches);
});

test('class operations lock double clicks and report saved data separately from refresh failure', async () => {
  let failLoad = false, writes = 0;
  const write = deferred();
  const r = runtime('src/pages/ClassesPage.tsx', {
    '../components/AdminLayout': { Modal: 'Modal' },
    '../services/catalog': { catalogRequest: async (path, options) => {
      if (options?.method) { writes++; return write.promise; }
      if (failLoad) throw new Error('Refresh unavailable');
      return path === 'classes/resources' ? { rooms: [], types: [], trainers: [] } : [{ BuoiHocID: 1, TenBuoi: 'Fixture', BatDau: '2026-01-01 07:00:00', KetThuc: '2026-01-01 08:00:00', TrangThai: 'PUBLISHED' }];
    } },
  });
  const render = () => r.render(e => e.default());
  render(); r.effects(); await tick();
  const button = nodes(render()).find(n => n.type === 'button' && n.props.children === 'Hoàn thành');
  button.props.onClick(); button.props.onClick(); assert.equal(writes, 1);
  failLoad = true; write.resolve({}); await tick();
  const tree = render();
  assert.ok(nodes(tree).some(n => n.props?.role === 'status' && String(n.props.children).includes('Đã lưu thay đổi, nhưng')));
  assert.ok(nodes(tree).some(n => n.props?.role === 'alert' && n.props.children === 'Refresh unavailable'));
});

test('initial class load failure does not claim that the database has no sessions', async () => {
  const r = runtime('src/pages/ClassesPage.tsx', { '../services/catalog': { catalogRequest: async () => { throw new Error('Offline'); } } });
  const render = () => r.render(e => e.default());
  render(); r.effects(); await tick();
  const tree = nodes(render());
  assert.ok(tree.some(n => n.props?.role === 'alert' && n.props.children === 'Offline'));
  assert.equal(tree.some(n => n.type === 'table'), false);
});

test('certificate links use the backend origin and reject unsafe URLs', () => {
  const exports = {};
  const source = fs.readFileSync('src/services/images.ts', 'utf8').replaceAll('import.meta.env.VITE_API_BASE_URL', "'http://localhost:3000/api'");
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, URL, window: { location: { origin: 'http://localhost:5173' } }, require: () => ({}),
  });
  assert.equal(exports.resolveCertificateUrl('/uploads/pt/certificates/demo.pdf#page=2'), 'http://localhost:3000/uploads/pt/certificates/demo.pdf#page=2');
  assert.equal(exports.resolveCertificateUrl('https://example.com/cert.pdf'), 'https://example.com/cert.pdf');
  for (const url of ['javascript:alert(1)', '//example.com/demo.pdf', '/uploads/pt/certificates/../secret.pdf']) assert.equal(exports.resolveCertificateUrl(url), undefined);
});
