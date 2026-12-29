const D = require('./data');
const { cloud } = require('./cloud');
const { createTableAccess } = require('./workbuddy-data-access');

function err(message, code) {
  return { data: null, error: { code: code || 'CLOUD_ERROR', message } };
}

async function requireSession() {
  try {
    const res = await cloud.auth.getSession();
    if (res.error) return err(res.error.message || '登录状态获取失败，请重新登录', 'AUTH_ERROR');
    if (!res.data) return err('请先登录后再使用', 'SIGN_IN_REQUIRED');
    return { data: res.data, error: null };
  } catch (e) {
    return err((e && e.message) || '网络异常，请稍后重试', 'NETWORK_ERROR');
  }
}

function fail(e, fallback) {
  if (e && e.error) return { data: null, error: e.error };
  return err((e && e.message) || fallback || '云服务暂时不可用');
}

function normalizeError(e, fallback) {
  if (e && e.error) return e.error;
  return { code: 'CLOUD_ERROR', message: (e && e.message) || fallback || '云服务暂时不可用' };
}

const ordersTable = createTableAccess(cloud, {
  table: 'pz_orders',
  columns: ['id', 'payload', 'status', 'created_at'],
  fromRow: r => r.payload,
  toRow: p => ({ id: p.id, payload: p, status: p.status || 'pending' }),
  orderBy: { column: 'created_at', ascending: false },
});

const patientsTable = createTableAccess(cloud, {
  table: 'pz_patients',
  columns: ['id', 'payload', 'created_at'],
  fromRow: r => r.payload,
  toRow: p => ({ id: p.id, payload: p }),
  orderBy: { column: 'created_at', ascending: true },
});

const reportsTable = createTableAccess(cloud, {
  table: 'pz_reports',
  columns: ['id', 'payload', 'created_at'],
  fromRow: r => r.payload,
  toRow: p => ({ id: p.id, payload: p }),
  orderBy: { column: 'created_at', ascending: false },
});

const registrationsTable = createTableAccess(cloud, {
  table: 'pz_registrations',
  columns: ['id', 'payload', 'status', 'phone', 'created_at'],
  fromRow: r => r.payload,
  toRow: p => ({ id: p.id, payload: p, status: p.status, phone: p.phone }),
  orderBy: { column: 'created_at', ascending: false },
});

const companionsTable = createTableAccess(cloud, {
  table: 'pz_companions',
  columns: ['id', 'payload', 'status', 'created_at'],
  fromRow: r => r.payload,
  toRow: p => ({ id: p.id, payload: p, status: p.status || 'published' }),
  orderBy: { column: 'created_at', ascending: false },
});

async function isAdmin() {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.from('pz_admins').select('owner_id').eq('owner_id', auth.data.user.id).maybeSingle();
    if (res.error) return { data: false, error: res.error };
    return { data: !!res.data, error: null };
  } catch (e) {
    return fail(e, '管理员身份校验失败');
  }
}

async function claimAdmin(code) {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.rpc('claim_pz_admin', { p_code: String(code || '').trim() });
    if (res.error) return { data: null, error: normalizeError(res, '激活失败') };
    return { data: true, error: null };
  } catch (e) {
    return fail(e, '激活失败');
  }
}

async function getHiddenCompanionIds() {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.from('pz_hidden_companions').select('id');
    if (res.error) return { data: [], error: res.error };
    return { data: (res.data || []).map(r => r.id), error: null };
  } catch (e) {
    return fail(e, '陪诊师列表读取失败');
  }
}

async function getCustomCompanions() {
  const auth = await requireSession();
  if (auth.error) return auth;
  return companionsTable.list();
}

async function getCompanions(options) {
  const includeHidden = options && options.includeHidden === true;
  const custom = await getCustomCompanions();
  if (custom.error) return custom;
  const hidden = includeHidden ? { data: [] } : await getHiddenCompanionIds();
  if (hidden.error) return hidden;
  const blocked = hidden.data || [];
  const all = D.COMPANIONS.concat(custom.data || []);
  return { data: includeHidden ? all : all.filter(c => blocked.indexOf(c.id) < 0), error: null };
}

async function getCompanion(id) {
  const res = await getCompanions();
  if (res.error) return res;
  const item = (res.data || []).find(c => c.id === id) || null;
  return { data: item, error: item ? null : { code: 'NOT_FOUND', message: '未找到陪诊师' } };
}

async function getOrders() {
  const auth = await requireSession();
  if (auth.error) return auth;
  return ordersTable.list();
}

async function getOrder(id) {
  const res = await getOrders();
  if (res.error) return res;
  const item = (res.data || []).find(o => o.id === id) || null;
  return { data: item, error: item ? null : { code: 'NOT_FOUND', message: '未找到该订单' } };
}

function calcPrice(companion, serviceKey) {
  const svc = D.SERVICE_TYPES.find(s => s.key === serviceKey) || D.SERVICE_TYPES[0];
  return Math.max(39, companion.price + svc.extra);
}

function nowText() {
  const d = new Date();
  return D.dateStr(0) + ' ' + D.pad(d.getHours()) + ':' + D.pad(d.getMinutes());
}

async function createOrder(payload) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const companionRes = await getCompanion(payload.companionId);
  if (companionRes.error) return companionRes;
  const companion = companionRes.data;
  const svc = D.SERVICE_TYPES.find(s => s.key === payload.serviceKey) || D.SERVICE_TYPES[0];

  const order = {
    id: 'OZ' + D.dateStr(0).replace(/-/g, '') + D.pad(Date.now() % 1000) + (Date.now() % 10),
    companionId: companion.id,
    companionName: companion.name,
    companionAvatar: companion.avatar,
    companionColor: companion.color,
    serviceKey: svc.key,
    serviceName: svc.name,
    hospital: payload.hospital,
    department: payload.department,
    date: payload.date,
    slot: payload.slot,
    patientName: payload.patientName,
    note: payload.note || '',
    price: calcPrice(companion, svc.key),
    status: 'pending',
    createdAt: nowText(),
    timeline: [
      { time: nowText(), text: '预约已提交，等待陪诊师确认', done: true },
      { time: '', text: '陪诊师已接单', done: false },
      { time: '', text: '到院陪同就诊', done: false },
      { time: '', text: '服务完成，报告已回传', done: false },
    ],
  };
  return ordersTable.create(order);
}

async function setOrderStatus(id, status) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const res = await getOrder(id);
  if (res.error) return res;
  const order = Object.assign({}, res.data);
  const now = nowText();
  const targetStep = { pending: 1, active: 2, done: 3, cancelled: -1 }[status];
  if (targetStep === undefined) return err('未知状态', 'INVALID_STATUS');

  order.status = status;
  if (status === 'cancelled') {
    order.timeline = order.timeline.map((t, i) => (i === 0 ? t : { time: '', text: t.text, done: false }));
    order.cancelReason = '用户主动取消';
  } else {
    order.timeline = order.timeline.map((t, i) => {
      if (t.done) return t;
      if (i <= targetStep) return { time: now, text: t.text, done: true };
      return t;
    });
  }
  return ordersTable.update(id, { payload: order, status });
}

async function getPatients() {
  const auth = await requireSession();
  if (auth.error) return auth;
  return patientsTable.list();
}

async function addPatient(patient) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const item = {
    id: 'p' + Date.now(),
    name: String(patient.name || '').trim(),
    gender: patient.gender,
    age: Number(patient.age) || 0,
    phone: patient.phone ? String(patient.phone).trim() : '',
    history: patient.history ? String(patient.history).trim() : '无',
    allergy: patient.allergy ? String(patient.allergy).trim() : '无',
    relation: patient.relation || '家人',
  };
  return patientsTable.create(item);
}

async function getReports() {
  const auth = await requireSession();
  if (auth.error) return auth;
  return reportsTable.list();
}

async function addReport(report) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const item = {
    id: 'r' + Date.now(),
    title: String(report.title || '').trim(),
    patient: report.patient,
    hospital: report.hospital,
    date: D.dateStr(0),
    note: report.note ? String(report.note).trim() : '',
  };
  return reportsTable.create(item);
}

const DEFAULT_PROFILE = { nickname: '安心用户', member: '健康守护会员', phone: '' };

async function getProfile() {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.from('pz_profile').select('payload').maybeSingle();
    if (res.error) return { data: null, error: res.error };
    return { data: (res.data && res.data.payload) || DEFAULT_PROFILE, error: null };
  } catch (e) {
    return fail(e, '资料读取失败');
  }
}

async function setProfile(profile) {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.from('pz_profile')
      .upsert({ payload: profile, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' })
      .select('payload');
    if (res.error) return { data: null, error: res.error };
    return { data: profile, error: null };
  } catch (e) {
    return fail(e, '资料保存失败');
  }
}

async function getFavorites() {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.from('pz_favorites').select('companion_id');
    if (res.error) return { data: [], error: res.error };
    return { data: (res.data || []).map(r => r.companion_id), error: null };
  } catch (e) {
    return fail(e, '收藏读取失败');
  }
}

async function toggleFavorite(id) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const res = await getFavorites();
  if (res.error) return res;
  const list = res.data || [];
  const exists = list.indexOf(id) >= 0;
  try {
    if (exists) {
      const removed = await cloud.database.from('pz_favorites').delete().eq('companion_id', id).select();
      if (removed.error) return { data: null, error: removed.error };
      return { data: list.filter(x => x !== id), error: null };
    }
    const added = await cloud.database.from('pz_favorites').insert({ companion_id: id }).select();
    if (added.error) return { data: null, error: added.error };
    return { data: list.concat(id), error: null };
  } catch (e) {
    return fail(e, '收藏操作失败');
  }
}

function normalizeList(value) {
  if (Array.isArray(value)) return value.map(x => String(x).trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(/[,，/]/).map(x => x.trim()).filter(Boolean);
  return [];
}

async function getRegistrations() {
  const auth = await requireSession();
  if (auth.error) return auth;
  return registrationsTable.list();
}

async function getMyRegistrations() {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.from('pz_registrations')
      .select('id, payload, status, phone, created_at')
      .eq('owner_id', auth.data.user.id)
      .order('created_at', { ascending: false });
    if (res.error) return { data: [], error: res.error };
    return { data: (res.data || []).map(r => r.payload), error: null };
  } catch (e) {
    return fail(e, '申请记录读取失败');
  }
}

async function submitCompanionRegistration(payload) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const p = payload || {};
  const name = String(p.name || '').trim();
  const phone = String(p.phone || '').trim();
  const idCard = String(p.idCard || '').trim().toUpperCase();
  const qualification = String(p.qualification || '').trim();
  const years = Number(p.years);
  const price = Number(p.price);
  const hospitals = normalizeList(p.hospitals);
  const depts = normalizeList(p.depts);
  const services = normalizeList(p.services);
  const intro = String(p.intro || '').trim();

  if (name.length < 2 || name.length > 20) return err('请填写 2-20 个字的真实姓名', 'VALIDATION');
  if (!D.validatePhone(phone)) return err('请输入正确的 11 位手机号', 'VALIDATION');
  if (!D.validateIdCard(idCard)) return err('请输入正确的 18 位身份证号', 'VALIDATION');
  if (D.REGISTER_QUALIFICATIONS.indexOf(qualification) < 0) return err('请选择资质背景', 'VALIDATION');
  if (!Number.isInteger(years) || years < 0 || years > 50) return err('从业年限须为 0-50 的整数', 'VALIDATION');
  if (!Number.isFinite(price) || price < 39 || price > 999) return err('服务起步价须在 39-999 元之间', 'VALIDATION');
  if (!hospitals.length) return err('请至少选择一家服务医院', 'VALIDATION');
  if (!depts.length) return err('请至少选择一个擅长科室', 'VALIDATION');
  if (!services.length) return err('请至少选择一项可提供服务', 'VALIDATION');
  if (intro.length < 10 || intro.length > 200) return err('服务介绍请填写 10-200 个字', 'VALIDATION');
  if (!p.agreement) return err('请先阅读并同意入驻服务承诺', 'VALIDATION');

  const res = await getRegistrations();
  if (res.error) return res;
  const active = (res.data || []).filter(r => r.status === 'pending' || r.status === 'approved');
  if (active.some(r => r.phone === phone)) return err('该手机号已提交入驻申请，请勿重复注册', 'DUPLICATE');

  const item = {
    id: 'CR' + D.dateStr(0).replace(/-/g, '') + D.pad(Date.now() % 1000) + (Date.now() % 10),
    name,
    phone,
    maskedPhone: phone.slice(0, 3) + '****' + phone.slice(7),
    idCardMasked: idCard.slice(0, 6) + '********' + idCard.slice(14),
    qualification,
    years,
    price,
    hospitals,
    depts,
    services,
    intro,
    agreement: true,
    status: 'pending',
    createdAt: nowText(),
    reviewedAt: '',
  };
  return registrationsTable.create(item);
}

async function withdrawRegistration(id) {
  const auth = await requireSession();
  if (auth.error) return auth;
  const res = await getRegistrations();
  if (res.error) return res;
  const item = (res.data || []).find(r => r.id === id);
  if (!item) return err('申请记录不存在', 'NOT_FOUND');
  if (item.status !== 'pending') return err('仅待审核的申请可撤回', 'INVALID_STATUS');
  item.status = 'withdrawn';
  item.reviewedAt = nowText();
  return registrationsTable.update(id, { payload: item, status: item.status, phone: item.phone });
}

async function approveRegistration(id) {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.rpc('admin_approve_registration', { p_id: id });
    if (res.error) return { data: null, error: normalizeError(res, '审核失败') };
    return { data: res.data, error: null };
  } catch (e) {
    return fail(e, '审核失败');
  }
}

async function rejectRegistration(id, reason) {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.rpc('admin_reject_registration', {
      p_id: id,
      p_reason: String(reason || '').trim(),
    });
    if (res.error) return { data: null, error: normalizeError(res, '驳回失败') };
    return { data: res.data, error: null };
  } catch (e) {
    return fail(e, '驳回失败');
  }
}

async function deleteCompanion(id) {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.rpc('admin_delete_companion', { p_id: id });
    if (res.error) return { data: null, error: normalizeError(res, '删除失败') };
    return { data: res.data, error: null };
  } catch (e) {
    return fail(e, '删除失败');
  }
}

async function restoreCompanion(id) {
  const auth = await requireSession();
  if (auth.error) return auth;
  try {
    const res = await cloud.database.rpc('admin_restore_companion', { p_id: id });
    if (res.error) return { data: null, error: normalizeError(res, '恢复失败') };
    return { data: res.data, error: null };
  } catch (e) {
    return fail(e, '恢复失败');
  }
}

async function resetDemo() {
  const auth = await requireSession();
  if (auth.error) return auth;
  const uid = auth.data && auth.data.user && auth.data.user.id;
  const tables = ['pz_orders', 'pz_patients', 'pz_reports', 'pz_favorites', 'pz_registrations', 'pz_companions'];
  for (const table of tables) {
    let query = cloud.database.from(table).delete();
    if (uid) query = query.eq('owner_id', uid);
    const res = await query;
    if (res.error) return { data: null, error: normalizeError(res, '重置失败') };
  }
  const profileRes = await cloud.database.from('pz_profile').delete();
  if (profileRes.error) return { data: null, error: normalizeError(profileRes, '重置失败') };
  return { data: true, error: null };
}

function dateOptions(days) {
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const value = d.getFullYear() + '-' + D.pad(d.getMonth() + 1) + '-' + D.pad(d.getDate());
    const label = (i === 0 ? '今天' : i === 1 ? '明天' : i === 2 ? '后天' : week[d.getDay()])
      + ' ' + (d.getMonth() + 1) + '/' + d.getDate();
    out.push({ value, label });
  }
  return out;
}

module.exports = {
  requireSession,
  isAdmin,
  claimAdmin,
  getCompanions,
  getCompanion,
  getOrders,
  getOrder,
  calcPrice,
  createOrder,
  setOrderStatus,
  getPatients,
  addPatient,
  getReports,
  addReport,
  getProfile,
  setProfile,
  getFavorites,
  toggleFavorite,
  getRegistrations,
  getMyRegistrations,
  submitCompanionRegistration,
  withdrawRegistration,
  approveRegistration,
  rejectRegistration,
  deleteCompanion,
  restoreCompanion,
  resetDemo,
  dateOptions,
};
