/* 安心陪诊 H5 · 云端数据层（异步，返回 { data, error }，error 为字符串消息） */
(function () {
  var D = (typeof module === 'object' && module.exports) ? require('./data') : window.PZData;
  var cloud = (typeof module === 'object' && module.exports) ? null : window.PZCloud;

  function msg(e, fallback) {
    if (!e) return fallback || '云服务暂时不可用';
    if (typeof e === 'string') return e;
    return e.message || e.msg || fallback || '云服务暂时不可用';
  }
  function err(message) { return { data: null, error: message }; }
  function fail(e, fallback) { return { data: null, error: msg(e, fallback) }; }

  async function requireSession() {
    if (!cloud) return err('云服务 SDK 未加载，请刷新页面');
    try {
      var res = await cloud.auth.getSession();
      if (res.error) return err(msg(res.error, '登录状态获取失败，请重新登录'));
      if (!res.data) return err('请先登录后再使用');
      return { data: res.data, error: null };
    } catch (e) {
      return fail(e, '网络异常，请稍后重试');
    }
  }

  /* 轻量表访问层：业务对象存于 payload(jsonb)，读回直接是业务对象 */
  function createTableAccess(table, opts) {
    var cols = opts.columns.join(',');
    return {
      async list() {
        try {
          var q = cloud.database.from(table).select(cols);
          if (opts.orderBy) q = q.order(opts.orderBy.column, { ascending: opts.orderBy.ascending });
          var res = await q;
          if (res.error) return { data: [], error: msg(res.error, '数据读取失败') };
          return { data: (res.data || []).map(opts.fromRow), error: null };
        } catch (e) { return { data: [], error: msg(e, '数据读取失败') }; }
      },
      async create(payload) {
        try {
          var res = await cloud.database.from(table).insert(opts.toRow(payload)).select(cols);
          if (res.error) return fail(res.error, '数据保存失败');
          return { data: payload, error: null };
        } catch (e) { return fail(e, '数据保存失败'); }
      },
      async update(id, patch) {
        try {
          var res = await cloud.database.from(table).update(patch).eq('id', id).select('id');
          if (res.error) return fail(res.error, '数据更新失败');
          if (!res.data || !res.data.length) return err('记录不存在或无权修改');
          return { data: true, error: null };
        } catch (e) { return fail(e, '数据更新失败'); }
      },
    };
  }

  var ordersTable = createTableAccess('pz_orders', {
    columns: ['id', 'payload', 'status', 'created_at'],
    fromRow: function (r) { return r.payload; },
    toRow: function (p) { return { id: p.id, payload: p, status: p.status || 'pending' }; },
    orderBy: { column: 'created_at', ascending: false },
  });
  var patientsTable = createTableAccess('pz_patients', {
    columns: ['id', 'payload', 'created_at'],
    fromRow: function (r) { return r.payload; },
    toRow: function (p) { return { id: p.id, payload: p }; },
    orderBy: { column: 'created_at', ascending: true },
  });
  var reportsTable = createTableAccess('pz_reports', {
    columns: ['id', 'payload', 'created_at'],
    fromRow: function (r) { return r.payload; },
    toRow: function (p) { return { id: p.id, payload: p }; },
    orderBy: { column: 'created_at', ascending: false },
  });
  var registrationsTable = createTableAccess('pz_registrations', {
    columns: ['id', 'payload', 'status', 'phone', 'created_at'],
    fromRow: function (r) { return r.payload; },
    toRow: function (p) { return { id: p.id, payload: p, status: p.status, phone: p.phone }; },
    orderBy: { column: 'created_at', ascending: false },
  });
  var companionsTable = createTableAccess('pz_companions', {
    columns: ['id', 'payload', 'status', 'created_at'],
    fromRow: function (r) { return r.payload; },
    toRow: function (p) { return { id: p.id, payload: p, status: p.status || 'published' }; },
    orderBy: { column: 'created_at', ascending: false },
  });

  async function isAdmin() {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.from('pz_admins').select('owner_id').eq('owner_id', auth.data.user.id).maybeSingle();
      if (res.error) return { data: false, error: msg(res.error, '管理员身份校验失败') };
      return { data: !!res.data, error: null };
    } catch (e) { return { data: false, error: msg(e, '管理员身份校验失败') }; }
  }

  async function claimAdmin(code) {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.rpc('claim_pz_admin', { p_code: String(code || '').trim() });
      if (res.error) return fail(res.error, '激活失败');
      return { data: true, error: null };
    } catch (e) { return fail(e, '激活失败'); }
  }

  async function getHiddenCompanionIds() {
    var auth = await requireSession();
    if (auth.error) return { data: [], error: auth.error };
    try {
      var res = await cloud.database.from('pz_hidden_companions').select('id');
      if (res.error) return { data: [], error: msg(res.error, '陪诊师列表读取失败') };
      return { data: (res.data || []).map(function (r) { return r.id; }), error: null };
    } catch (e) { return { data: [], error: msg(e, '陪诊师列表读取失败') }; }
  }

  async function getCustomCompanions() {
    var auth = await requireSession();
    if (auth.error) return auth;
    return companionsTable.list();
  }

  async function getCompanions(options) {
    var includeHidden = options && options.includeHidden === true;
    var custom = await getCustomCompanions();
    if (custom.error) return custom;
    var hidden = includeHidden ? { data: [] } : await getHiddenCompanionIds();
    if (hidden.error) return hidden;
    var blocked = hidden.data || [];
    var all = D.COMPANIONS.concat(custom.data || []);
    return { data: includeHidden ? all : all.filter(function (c) { return blocked.indexOf(c.id) < 0; }), error: null };
  }

  async function getCompanion(id) {
    var res = await getCompanions();
    if (res.error) return res;
    var item = (res.data || []).find(function (c) { return c.id === id; }) || null;
    return item ? { data: item, error: null } : err('未找到陪诊师');
  }

  async function getOrders() {
    var auth = await requireSession();
    if (auth.error) return auth;
    return ordersTable.list();
  }

  async function getOrder(id) {
    var res = await getOrders();
    if (res.error) return res;
    var item = (res.data || []).find(function (o) { return o.id === id; }) || null;
    return item ? { data: item, error: null } : err('未找到该订单');
  }

  function calcPrice(companion, serviceKey) {
    var svc = D.SERVICE_TYPES.find(function (s) { return s.key === serviceKey; }) || D.SERVICE_TYPES[0];
    return Math.max(39, companion.price + svc.extra);
  }

  function nowText() {
    var d = new Date();
    return D.dateStr(0) + ' ' + D.pad(d.getHours()) + ':' + D.pad(d.getMinutes());
  }

  async function createOrder(payload) {
    var auth = await requireSession();
    if (auth.error) return auth;
    var companionRes = await getCompanion(payload.companionId);
    if (companionRes.error) return companionRes;
    var companion = companionRes.data;
    var svc = D.SERVICE_TYPES.find(function (s) { return s.key === payload.serviceKey; }) || D.SERVICE_TYPES[0];
    var order = {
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
    var auth = await requireSession();
    if (auth.error) return auth;
    var res = await getOrder(id);
    if (res.error) return res;
    var order = Object.assign({}, res.data);
    var now = nowText();
    var targetStep = { pending: 1, active: 2, done: 3, cancelled: -1 }[status];
    if (targetStep === undefined) return err('未知状态');
    order.status = status;
    if (status === 'cancelled') {
      order.timeline = order.timeline.map(function (t, i) {
        return i === 0 ? t : { time: '', text: t.text, done: false };
      });
      order.cancelReason = '用户主动取消';
    } else {
      order.timeline = order.timeline.map(function (t, i) {
        if (t.done) return t;
        if (i <= targetStep) return { time: now, text: t.text, done: true };
        return t;
      });
    }
    return ordersTable.update(id, { payload: order, status: status });
  }

  async function getPatients() {
    var auth = await requireSession();
    if (auth.error) return auth;
    return patientsTable.list();
  }

  async function addPatient(patient) {
    var auth = await requireSession();
    if (auth.error) return auth;
    var item = {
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
    var auth = await requireSession();
    if (auth.error) return auth;
    return reportsTable.list();
  }

  async function addReport(report) {
    var auth = await requireSession();
    if (auth.error) return auth;
    var item = {
      id: 'r' + Date.now(),
      title: String(report.title || '').trim(),
      patient: report.patient,
      hospital: report.hospital,
      date: D.dateStr(0),
      note: report.note ? String(report.note).trim() : '',
    };
    return reportsTable.create(item);
  }

  var DEFAULT_PROFILE = { nickname: '安心用户', member: '健康守护会员', phone: '' };

  async function getProfile() {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.from('pz_profile').select('payload').maybeSingle();
      if (res.error) return fail(res.error, '资料读取失败');
      return { data: (res.data && res.data.payload) || DEFAULT_PROFILE, error: null };
    } catch (e) { return fail(e, '资料读取失败'); }
  }

  async function setProfile(profile) {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.from('pz_profile')
        .upsert({ payload: profile, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' })
        .select('payload');
      if (res.error) return fail(res.error, '资料保存失败');
      return { data: profile, error: null };
    } catch (e) { return fail(e, '资料保存失败'); }
  }

  async function getFavorites() {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.from('pz_favorites').select('companion_id');
      if (res.error) return { data: [], error: msg(res.error, '收藏读取失败') };
      return { data: (res.data || []).map(function (r) { return r.companion_id; }), error: null };
    } catch (e) { return { data: [], error: msg(e, '收藏读取失败') }; }
  }

  async function toggleFavorite(id) {
    var auth = await requireSession();
    if (auth.error) return auth;
    var res = await getFavorites();
    if (res.error) return res;
    var list = res.data || [];
    var exists = list.indexOf(id) >= 0;
    try {
      if (exists) {
        var removed = await cloud.database.from('pz_favorites').delete().eq('companion_id', id).select();
        if (removed.error) return fail(removed.error, '收藏操作失败');
        return { data: list.filter(function (x) { return x !== id; }), error: null };
      }
      var added = await cloud.database.from('pz_favorites').insert({ companion_id: id }).select();
      if (added.error) return fail(added.error, '收藏操作失败');
      return { data: list.concat(id), error: null };
    } catch (e) { return fail(e, '收藏操作失败'); }
  }

  function normalizeList(value) {
    if (Array.isArray(value)) return value.map(function (x) { return String(x).trim(); }).filter(Boolean);
    if (typeof value === 'string') return value.split(/[,，/]/).map(function (x) { return x.trim(); }).filter(Boolean);
    return [];
  }

  async function getRegistrations() {
    var auth = await requireSession();
    if (auth.error) return auth;
    return registrationsTable.list();
  }

  async function getMyRegistrations() {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.from('pz_registrations')
        .select('id, payload, status, phone, created_at')
        .eq('owner_id', auth.data.user.id)
        .order('created_at', { ascending: false });
      if (res.error) return { data: [], error: msg(res.error, '申请记录读取失败') };
      return { data: (res.data || []).map(function (r) { return r.payload; }), error: null };
    } catch (e) { return { data: [], error: msg(e, '申请记录读取失败') }; }
  }

  async function submitCompanionRegistration(payload) {
    var auth = await requireSession();
    if (auth.error) return auth;
    var p = payload || {};
    var name = String(p.name || '').trim();
    var phone = String(p.phone || '').trim();
    var idCard = String(p.idCard || '').trim().toUpperCase();
    var qualification = String(p.qualification || '').trim();
    var years = Number(p.years);
    var price = Number(p.price);
    var hospitals = normalizeList(p.hospitals);
    var depts = normalizeList(p.depts);
    var services = normalizeList(p.services);
    var intro = String(p.intro || '').trim();

    if (name.length < 2 || name.length > 20) return err('请填写 2-20 个字的真实姓名');
    if (!D.validatePhone(phone)) return err('请输入正确的 11 位手机号');
    if (!D.validateIdCard(idCard)) return err('请输入正确的 18 位身份证号');
    if (D.REGISTER_QUALIFICATIONS.indexOf(qualification) < 0) return err('请选择资质背景');
    if (!Number.isInteger(years) || years < 0 || years > 50) return err('从业年限须为 0-50 的整数');
    if (!Number.isFinite(price) || price < 39 || price > 999) return err('服务起步价须在 39-999 元之间');
    if (!hospitals.length) return err('请至少选择一家服务医院');
    if (!depts.length) return err('请至少选择一个擅长科室');
    if (!services.length) return err('请至少选择一项可提供服务');
    if (intro.length < 10 || intro.length > 200) return err('服务介绍请填写 10-200 个字');
    if (!p.agreement) return err('请先阅读并同意入驻服务承诺');

    var res = await getRegistrations();
    if (res.error) return res;
    var active = (res.data || []).filter(function (r) { return r.status === 'pending' || r.status === 'approved'; });
    if (active.some(function (r) { return r.phone === phone; })) return err('该手机号已提交入驻申请，请勿重复注册');

    var item = {
      id: 'CR' + D.dateStr(0).replace(/-/g, '') + D.pad(Date.now() % 1000) + (Date.now() % 10),
      name: name,
      phone: phone,
      maskedPhone: phone.slice(0, 3) + '****' + phone.slice(7),
      idCardMasked: idCard.slice(0, 6) + '********' + idCard.slice(14),
      qualification: qualification,
      years: years,
      price: price,
      hospitals: hospitals,
      depts: depts,
      services: services,
      intro: intro,
      agreement: true,
      status: 'pending',
      createdAt: nowText(),
      reviewedAt: '',
    };
    return registrationsTable.create(item);
  }

  async function withdrawRegistration(id) {
    var auth = await requireSession();
    if (auth.error) return auth;
    var res = await getRegistrations();
    if (res.error) return res;
    var item = (res.data || []).find(function (r) { return r.id === id; });
    if (!item) return err('申请记录不存在');
    if (item.status !== 'pending') return err('仅待审核的申请可撤回');
    item.status = 'withdrawn';
    item.reviewedAt = nowText();
    return registrationsTable.update(id, { payload: item, status: item.status, phone: item.phone });
  }

  async function rpc(name, args, fallback) {
    var auth = await requireSession();
    if (auth.error) return auth;
    try {
      var res = await cloud.database.rpc(name, args);
      if (res.error) return fail(res.error, fallback);
      return { data: res.data, error: null };
    } catch (e) { return fail(e, fallback); }
  }

  function approveRegistration(id) { return rpc('admin_approve_registration', { p_id: id }, '审核失败'); }
  function rejectRegistration(id, reason) {
    return rpc('admin_reject_registration', { p_id: id, p_reason: String(reason || '').trim() }, '驳回失败');
  }
  function deleteCompanion(id) { return rpc('admin_delete_companion', { p_id: id }, '删除失败'); }
  function restoreCompanion(id) { return rpc('admin_restore_companion', { p_id: id }, '恢复失败'); }

  async function resetDemo() {
    var auth = await requireSession();
    if (auth.error) return auth;
    var uid = auth.data && auth.data.user && auth.data.user.id;
    var tables = ['pz_orders', 'pz_patients', 'pz_reports', 'pz_favorites', 'pz_registrations', 'pz_companions'];
    for (var i = 0; i < tables.length; i++) {
      var q = cloud.database.from(tables[i]).delete();
      if (uid) q = q.eq('owner_id', uid);
      var res = await q;
      if (res.error) return fail(res.error, '重置失败');
    }
    var profileRes = await cloud.database.from('pz_profile').delete();
    if (profileRes.error) return fail(profileRes, '重置失败');
    return { data: true, error: null };
  }

  function dateOptions(days) {
    var week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    var out = [];
    for (var i = 0; i < days; i++) {
      var d = new Date();
      d.setDate(d.getDate() + i);
      var value = d.getFullYear() + '-' + D.pad(d.getMonth() + 1) + '-' + D.pad(d.getDate());
      var label = (i === 0 ? '今天' : i === 1 ? '明天' : i === 2 ? '后天' : week[d.getDay()])
        + ' ' + (d.getMonth() + 1) + '/' + d.getDate();
      out.push({ value: value, label: label });
    }
    return out;
  }

  var PZStore = {
    requireSession: requireSession,
    isAdmin: isAdmin,
    claimAdmin: claimAdmin,
    getHiddenCompanionIds: getHiddenCompanionIds,
    getCompanions: getCompanions,
    getCompanion: getCompanion,
    getOrders: getOrders,
    getOrder: getOrder,
    calcPrice: calcPrice,
    createOrder: createOrder,
    setOrderStatus: setOrderStatus,
    getPatients: getPatients,
    addPatient: addPatient,
    getReports: getReports,
    addReport: addReport,
    getProfile: getProfile,
    setProfile: setProfile,
    getFavorites: getFavorites,
    toggleFavorite: toggleFavorite,
    getRegistrations: getRegistrations,
    getMyRegistrations: getMyRegistrations,
    submitCompanionRegistration: submitCompanionRegistration,
    withdrawRegistration: withdrawRegistration,
    approveRegistration: approveRegistration,
    rejectRegistration: rejectRegistration,
    deleteCompanion: deleteCompanion,
    restoreCompanion: restoreCompanion,
    resetDemo: resetDemo,
    dateOptions: dateOptions,
  };
  if (typeof module === 'object' && module.exports) module.exports = PZStore;
  else if (typeof window !== 'undefined') window.PZStore = PZStore;
})();
