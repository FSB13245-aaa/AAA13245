const D = (typeof module === 'object' && module.exports) ? require('./data') : window.PZData;

const KEYS = {
  orders: 'pz_orders_v1',
  patients: 'pz_patients_v1',
  reports: 'pz_reports_v1',
  profile: 'pz_profile_v1',
  favorites: 'pz_favorites_v1',
  registrations: 'pz_companion_registrations_v1',
  customCompanions: 'pz_companions_custom_v1',
  admin: 'pz_admin_v1',
  hiddenCompanions: 'pz_hidden_companions_v1',
};

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === '') return fallback;
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { data: value, error: null };
  } catch (_) {
    return { data: null, error: '本地存储写入失败' };
  }
}

function getCustomCompanions() {
  const list = read(KEYS.customCompanions, []);
  return Array.isArray(list) ? list : [];
}

function isAdmin() {
  return read(KEYS.admin, false) === true;
}

function claimAdmin(code) {
  if (String(code || '').trim().toUpperCase() !== D.ADMIN_CODE) {
    return { data: null, error: '管理员激活码不正确' };
  }
  const res = write(KEYS.admin, true);
  return res.error ? res : { data: true, error: null };
}

function getHiddenCompanionIds() {
  return read(KEYS.hiddenCompanions, []) || [];
}

function getCompanions(options) {
  const all = D.COMPANIONS.concat(getCustomCompanions());
  if (options && options.includeHidden) return { data: all, error: null };
  const hidden = getHiddenCompanionIds();
  return { data: all.filter(c => hidden.indexOf(c.id) < 0), error: null };
}

function getCompanion(id) {
  const res = getCompanions();
  const item = res.data.find(c => c.id === id) || null;
  return { data: item, error: item ? null : '未找到陪诊师' };
}

function getOrders() {
  const list = read(KEYS.orders, null);
  if (list === null) {
    const seed = D.defaultOrders();
    write(KEYS.orders, seed);
    return { data: seed, error: null };
  }
  return { data: Array.isArray(list) ? list : [], error: null };
}

function getOrder(id) {
  const res = getOrders();
  const item = (res.data || []).find(o => o.id === id) || null;
  return { data: item, error: item ? null : '未找到该订单' };
}

function calcPrice(companion, serviceKey) {
  const svc = D.SERVICE_TYPES.find(s => s.key === serviceKey) || D.SERVICE_TYPES[0];
  return Math.max(39, companion.price + svc.extra);
}

function nowText() {
  const d = new Date();
  return D.dateStr(0) + ' ' + D.pad(d.getHours()) + ':' + D.pad(d.getMinutes());
}

function createOrder(payload) {
  const companionRes = getCompanion(payload.companionId);
  if (companionRes.error) return { data: null, error: companionRes.error };
  const companion = companionRes.data;
  const svc = D.SERVICE_TYPES.find(s => s.key === payload.serviceKey) || D.SERVICE_TYPES[0];
  const ordersRes = getOrders();
  if (ordersRes.error) return { data: null, error: ordersRes.error };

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

  const next = [order].concat(ordersRes.data || []);
  const saved = write(KEYS.orders, next);
  return saved.error ? saved : { data: order, error: null };
}

function setOrderStatus(id, status) {
  const res = getOrders();
  if (res.error) return { data: null, error: res.error };
  const list = res.data || [];
  const idx = list.findIndex(o => o.id === id);
  if (idx < 0) return { data: null, error: '订单不存在' };

  const order = list[idx];
  const now = nowText();
  const targetStep = { pending: 1, active: 2, done: 3, cancelled: -1 }[status];
  if (targetStep === undefined) return { data: null, error: '未知状态' };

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

  const saved = write(KEYS.orders, list);
  return saved.error ? saved : { data: order, error: null };
}

function getPatients() {
  const list = read(KEYS.patients, null);
  if (list === null) {
    write(KEYS.patients, D.DEFAULT_PATIENTS);
    return { data: D.DEFAULT_PATIENTS, error: null };
  }
  return { data: Array.isArray(list) ? list : [], error: null };
}

function addPatient(patient) {
  const res = getPatients();
  const item = {
    id: 'p' + Date.now(),
    name: patient.name.trim(),
    gender: patient.gender,
    age: Number(patient.age) || 0,
    phone: patient.phone ? patient.phone.trim() : '',
    history: patient.history ? patient.history.trim() : '无',
    allergy: patient.allergy ? patient.allergy.trim() : '无',
    relation: patient.relation || '家人',
  };
  const next = (res.data || []).concat(item);
  const saved = write(KEYS.patients, next);
  return saved.error ? saved : { data: item, error: null };
}

function getReports() {
  const list = read(KEYS.reports, null);
  if (list === null) {
    write(KEYS.reports, D.DEFAULT_REPORTS);
    return { data: D.DEFAULT_REPORTS, error: null };
  }
  return { data: Array.isArray(list) ? list : [], error: null };
}

function addReport(report) {
  const res = getReports();
  const item = {
    id: 'r' + Date.now(),
    title: report.title.trim(),
    patient: report.patient,
    hospital: report.hospital,
    date: D.dateStr(0),
    note: report.note ? report.note.trim() : '',
  };
  const saved = write(KEYS.reports, [item].concat(res.data || []));
  return saved.error ? saved : { data: item, error: null };
}

function getProfile() {
  return read(KEYS.profile, { nickname: '安心用户', member: '健康守护会员', phone: '138****6612' });
}

function setProfile(profile) {
  return write(KEYS.profile, profile);
}

function getFavorites() {
  return read(KEYS.favorites, ['c1', 'c4']);
}

function toggleFavorite(id) {
  const list = getFavorites();
  const next = list.indexOf(id) >= 0 ? list.filter(x => x !== id) : list.concat(id);
  const saved = write(KEYS.favorites, next);
  return saved.error ? saved : { data: next, error: null };
}

function normalizeList(value) {
  if (Array.isArray(value)) return value.map(x => String(x).trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(/[,，/]/).map(x => x.trim()).filter(Boolean);
  return [];
}

function getRegistrations() {
  const list = read(KEYS.registrations, []);
  return { data: Array.isArray(list) ? list : [], error: null };
}

function submitCompanionRegistration(payload) {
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

  if (name.length < 2 || name.length > 20) return { data: null, error: '请填写 2-20 个字的真实姓名' };
  if (!D.validatePhone(phone)) return { data: null, error: '请输入正确的 11 位手机号' };
  if (!D.validateIdCard(idCard)) return { data: null, error: '请输入正确的 18 位身份证号' };
  if (D.REGISTER_QUALIFICATIONS.indexOf(qualification) < 0) return { data: null, error: '请选择资质背景' };
  if (!Number.isInteger(years) || years < 0 || years > 50) return { data: null, error: '从业年限须为 0-50 的整数' };
  if (!Number.isFinite(price) || price < 39 || price > 999) return { data: null, error: '服务起步价须在 39-999 元之间' };
  if (!hospitals.length) return { data: null, error: '请至少选择一家服务医院' };
  if (!depts.length) return { data: null, error: '请至少选择一个擅长科室' };
  if (!services.length) return { data: null, error: '请至少选择一项可提供服务' };
  if (intro.length < 10 || intro.length > 200) return { data: null, error: '服务介绍请填写 10-200 个字' };
  if (!p.agreement) return { data: null, error: '请先阅读并同意入驻服务承诺' };

  const res = getRegistrations();
  if (res.error) return res;
  const active = (res.data || []).filter(r => r.status === 'pending' || r.status === 'approved');
  if (active.some(r => r.phone === phone)) return { data: null, error: '该手机号已提交入驻申请，请勿重复注册' };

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
  const saved = write(KEYS.registrations, [item].concat(res.data || []));
  return saved.error ? saved : { data: item, error: null };
}

function withdrawRegistration(id) {
  const res = getRegistrations();
  if (res.error) return res;
  const list = res.data || [];
  const idx = list.findIndex(r => r.id === id);
  if (idx < 0) return { data: null, error: '申请记录不存在' };
  if (list[idx].status !== 'pending') return { data: null, error: '仅待审核的申请可撤回' };
  list[idx].status = 'withdrawn';
  list[idx].reviewedAt = nowText();
  const saved = write(KEYS.registrations, list);
  return saved.error ? saved : { data: list[idx], error: null };
}

function approveRegistration(id) {
  if (!isAdmin()) return { data: null, error: '仅管理员可审核入驻申请' };
  const res = getRegistrations();
  if (res.error) return res;
  const list = res.data || [];
  const idx = list.findIndex(r => r.id === id);
  if (idx < 0) return { data: null, error: '申请记录不存在' };
  if (list[idx].status !== 'pending') return { data: null, error: '仅待审核的申请可审核通过' };
  const reg = list[idx];
  reg.status = 'approved';
  reg.reviewedAt = nowText();

  const custom = getCustomCompanions();
  const companion = {
    id: 'cr' + reg.id.slice(2),
    name: reg.name,
    title: reg.qualification + ' · 认证陪诊师',
    avatar: Array.from(reg.name)[0] || '陪',
    color: D.REGISTER_COLORS[(D.COMPANIONS.length + custom.length) % D.REGISTER_COLORS.length],
    rating: 5.0,
    visits: 0,
    price: reg.price,
    years: reg.years,
    city: reg.hospitals.join(' / '),
    depts: reg.depts,
    tags: [reg.qualification, '新入驻认证', reg.services[0]],
    intro: reg.intro,
    services: reg.services,
    reviews: [],
    registrationId: reg.id,
    verified: true,
  };
  const savedReg = write(KEYS.registrations, list);
  if (savedReg.error) return savedReg;
  const savedComp = write(KEYS.customCompanions, [companion].concat(custom));
  if (savedComp.error) return savedComp;
  return { data: companion, error: null };
}

function rejectRegistration(id, reason) {
  if (!isAdmin()) return { data: null, error: '仅管理员可驳回入驻申请' };
  const res = getRegistrations();
  if (res.error) return res;
  const list = res.data || [];
  const idx = list.findIndex(r => r.id === id);
  if (idx < 0) return { data: null, error: '申请记录不存在' };
  if (list[idx].status !== 'pending') return { data: null, error: '仅待审核的申请可驳回' };
  list[idx].status = 'rejected';
  list[idx].reviewedAt = nowText();
  list[idx].reviewNote = String(reason || '').trim();
  const saved = write(KEYS.registrations, list);
  return saved.error ? saved : { data: list[idx], error: null };
}

function deleteCompanion(id) {
  if (!isAdmin()) return { data: null, error: '仅管理员可删除陪诊师' };
  const custom = getCustomCompanions();
  const target = custom.find(c => c.id === id);
  if (target) {
    const savedComp = write(KEYS.customCompanions, custom.filter(c => c.id !== id));
    if (savedComp.error) return savedComp;
    if (target.registrationId) {
      const rRes = getRegistrations();
      const list = (rRes.data || []).map(r => r.id === target.registrationId
        ? Object.assign({}, r, { status: 'removed', reviewedAt: nowText() }) : r);
      const savedReg = write(KEYS.registrations, list);
      if (savedReg.error) return savedReg;
    }
    return { data: true, error: null };
  }
  const hidden = getHiddenCompanionIds();
  if (hidden.indexOf(id) < 0) hidden.push(id);
  return write(KEYS.hiddenCompanions, hidden);
}

function restoreCompanion(id) {
  if (!isAdmin()) return { data: null, error: '仅管理员可恢复陪诊师' };
  const hidden = getHiddenCompanionIds().filter(x => x !== id);
  return write(KEYS.hiddenCompanions, hidden);
}

function resetDemo() {
  [KEYS.orders, KEYS.patients, KEYS.reports, KEYS.profile, KEYS.favorites,
    KEYS.registrations, KEYS.customCompanions, KEYS.hiddenCompanions].forEach(k => {
    try { window.localStorage.removeItem(k); } catch (_) {}
  });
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

var PZStore = {
  KEYS,
  isAdmin,
  claimAdmin,
  getHiddenCompanionIds,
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
  submitCompanionRegistration,
  withdrawRegistration,
  approveRegistration,
  rejectRegistration,
  deleteCompanion,
  restoreCompanion,
  resetDemo,
  dateOptions,
};
if (typeof module === 'object' && module.exports) {
  module.exports = PZStore;
} else if (typeof window !== 'undefined') {
  window.PZStore = PZStore;
}
