(function () {
  const D = window.PZData;
  const S = window.PZStore;
  const L = window.PZLogin;
  const content = document.getElementById('content');
  const appbar = document.getElementById('appbar');
  const tabbar = document.getElementById('tabbar');
  const toastEl = document.getElementById('toast');
  const modalEl = document.getElementById('modal');

  const ICON = {
    back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/></svg>',
    companion: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2"/><path d="M18 9v6M15 12h6"/></svg>',
    order: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v2"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 16h4"/></svg>',
    bed: '<svg viewBox="0 0 24 24"><path d="M3 18V7M3 13h18v5M21 18v-6a3 3 0 0 0-3-3H3"/><circle cx="7" cy="10" r="1.5"/></svg>',
    med: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M12 10v7M8.5 13.5h7"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M20.8 8.6c0 4.5-8.8 10.3-8.8 10.3S3.2 13.1 3.2 8.6a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="13" height="13"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" fill="currentColor" stroke="none"/><circle cx="12" cy="10" r="2.5" fill="#fff" stroke="none"/></svg>',
    arrow: '<span class="arrow">›</span>',
  };

  const state = {
    route: 'home',
    params: {},
    filter: { dept: '全部', service: '全部', keyword: '', favoritesOnly: false, sort: 'recommend' },
    ordersTab: 'all',
    booking: null,
    regTab: 'form',
    registration: null,
    regFrom: 'profile',
    regCity: 0,
    adminTab: 'reviews',
    adminStatus: 'all',
    adminCode: '',
    cache: {
      companions: [], allCompanions: [], orders: [], patients: [], reports: [],
      favorites: [], profile: { nickname: '安心用户', member: '健康守护会员', phone: '' },
      registrations: [], myRegistrations: [], hiddenIds: [], admin: false,
    },
    ready: false,
  };

  function storeError(e) {
    if (!e) return '云服务暂时不可用';
    return typeof e === 'string' ? e : (e.message || '云服务暂时不可用');
  }

  function applyCache(key, res) {
    if (res && !res.error && res.data != null) state.cache[key] = res.data;
    return res;
  }

  async function refreshCache() {
    const results = await Promise.all([
      S.getCompanions(), S.getCompanions({ includeHidden: true }), S.getOrders(),
      S.getPatients(), S.getReports(), state.cache.favorites, state.cache.profile,
      S.getRegistrations(), S.getMyRegistrations(), state.cache.hiddenIds, state.cache.admin,
    ]);
    const keys = ['companions', 'allCompanions', 'orders', 'patients', 'reports',
      'favorites', 'profile', 'registrations', 'myRegistrations', 'hiddenIds', 'admin'];
    let firstError = '';
    results.forEach((r, i) => {
      applyCache(keys[i], r);
      if (r && r.error && !firstError) firstError = storeError(r.error);
    });
    return firstError;
  }

  async function reload(message) {
    const err = await refreshCache();
    if (message) toast(message);
    else if (err) toast(err);
    render();
  }

  async function boot() {
    // OAuth 回调必须先在同 tab 完成交换，再走登录门禁
    const restored = await L.restoreAuth();
    if (restored.handled && !restored.session) return;
    const session = restored.session || await L.ensureSession();
    if (!session) return;
    state.ready = true;
    const err = await refreshCache();
    if (err) toast(err);
    render();
  }
  L.onSignedIn = boot;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function showModal(html) {
    modalEl.innerHTML = '<div class="modal-box">' + html + '</div>';
    modalEl.hidden = false;
  }
  function hideModal() { modalEl.hidden = true; modalEl.innerHTML = ''; }

  function go(route, params) {
    state.route = route;
    state.params = params || {};
    if (route === 'booking') initBooking(state.params);
    if (route === 'companion-register') initRegistration(state.params);
    render();
    content.scrollTop = 0;
  }

  const TABS = [
    { key: 'home', text: '首页', icon: ICON.home },
    { key: 'companions', text: '找陪诊', icon: ICON.companion },
    { key: 'orders', text: '订单', icon: ICON.order },
    { key: 'profile', text: '我的', icon: ICON.profile },
  ];
  const TAB_ROUTES = ['home', 'companions', 'orders', 'profile'];

  function renderAppbar() {
    const r = state.route;
    let left = '', title = '', right = '';
    if (r === 'home') {
      left = '<div class="bar-left"><b style="font-size:16px;color:var(--ink)">安心陪诊</b><span class="loc">' + ICON.pin + '多城服务</span></div>';
      right = '<button class="icon-btn" data-action="notice" aria-label="消息">' + ICON.bell + '</button>';
    } else if (TAB_ROUTES.indexOf(r) >= 0) {
      title = { companions: '找陪诊师', orders: '我的订单', profile: '个人中心' }[r];
      if (r === 'profile') right = '<button class="icon-btn" data-action="edit-profile" aria-label="设置">✎</button>';
    } else {
      left = '<button class="icon-btn" data-action="back" aria-label="返回">' + ICON.back + '</button>';
      title = {
        'companion-detail': '陪诊师详情', booking: '预约陪诊',
        'order-detail': '服务详情', patients: '就诊档案',
        'companion-register': '陪诊师入驻', admin: '管理员中心',
      }[r] || '安心陪诊';
    }
    appbar.innerHTML = '<div class="bar-left">' + left + '</div><div class="bar-title">' + title + '</div><div class="bar-right">' + right + '</div>';
  }

  function renderTabbar() {
    const active = TAB_ROUTES.indexOf(state.route) >= 0 ? state.route : '';
    tabbar.innerHTML = TABS.map(t =>
      '<button class="tab-item ' + (active === t.key ? 'active' : '') + '" data-action="tab" data-tab="' + t.key + '">' + t.icon + '<span>' + t.text + '</span></button>'
    ).join('');
  }

  /* ---------- helpers ---------- */
  function allCompanions() { return state.cache.companions; }
  function companionById(id) { return allCompanions().find(c => c.id === id); }
  function hospitalOptionsHtml(selected) {
    return D.HOSPITAL_GROUPS.map(g =>
      '<optgroup label="' + esc(g.city) + '">' + g.hospitals.map(h =>
        '<option ' + (selected === h ? 'selected' : '') + '>' + esc(h) + '</option>'
      ).join('') + '</optgroup>'
    ).join('');
  }
  function statusText(s) { return { pending: '待服务', active: '服务中', done: '已完成', cancelled: '已取消' }[s] || s; }
  function statusClass(s) { return 'status-' + (s || 'pending'); }
  function star(n) { return '★ ' + n.toFixed(1); }

  function compCard(c, favorites) {
    const fav = favorites.indexOf(c.id) >= 0;
    return '<div class="card comp-card mt12" data-action="comp-detail" data-id="' + c.id + '">' +
      '<div class="between">' +
        '<div class="row gap12">' +
          '<div class="avatar" style="background:' + c.color + '">' + esc(c.avatar) + '</div>' +
          '<div><div class="strong" style="font-size:15px">' + esc(c.name) + ' <span class="tag" style="margin-left:4px">' + c.years + '年经验</span></div>' +
          '<div class="muted" style="margin-top:3px">' + esc(c.title) + '</div></div>' +
        '</div>' +
        '<button class="fav-btn ' + (fav ? 'on' : '') + '" data-action="fav" data-id="' + c.id + '" aria-label="收藏">' + ICON.heart + '</button>' +
      '</div>' +
      '<div class="tags">' + c.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</div>' +
      '<div class="between">' +
        '<div class="comp-meta"><span class="stars">' + star(c.rating) + '</span><span>已服务 ' + c.visits + ' 次</span></div>' +
        '<div class="price"><small>¥</small>' + c.price + '<small> 起</small></div>' +
      '</div>' +
    '</div>';
  }

  function orderCard(o) {
    let actions = '<button class="btn sm line" data-action="order-detail" data-id="' + o.id + '">查看详情</button>';
    if (o.status === 'pending') {
      actions = '<button class="btn sm warn" data-action="cancel-order" data-id="' + o.id + '">取消</button>' +
                '<button class="btn sm" data-action="advance-order" data-id="' + o.id + '">模拟开始服务</button>';
    } else if (o.status === 'active') {
      actions = '<button class="btn sm" data-action="advance-order" data-id="' + o.id + '">确认服务完成</button>';
    }
    return '<div class="card order-card mt12" data-action="order-detail" data-id="' + o.id + '">' +
      '<div class="order-top"><span>订单号 ' + esc(o.id) + '</span><span class="status-pill ' + statusClass(o.status) + '">' + statusText(o.status) + '</span></div>' +
      '<div class="order-body">' +
        '<div class="avatar" style="background:' + esc(o.companionColor) + ';width:40px;height:40px;font-size:16px">' + esc(o.companionAvatar) + '</div>' +
        '<div style="flex:1"><div class="order-title">' + esc(o.serviceName) + ' · ' + esc(o.companionName) + '</div>' +
        '<div class="order-sub">' + esc(o.hospital) + ' ' + esc(o.department) + '</div>' +
        '<div class="order-sub">' + esc(o.date) + ' · ' + esc(o.slot) + '</div></div>' +
      '</div>' +
      '<div class="order-foot"><div><span class="muted">就诊人：</span><b>' + esc(o.patientName) + '</b>' +
        '<div style="margin-top:3px" class="price"><small>¥</small>' + o.price + '</div></div>' +
        '<div class="row gap8">' + actions + '</div></div>' +
    '</div>';
  }

  /* ---------- pages ---------- */
  function renderHome() {
    const orders = state.cache.orders;
    const next = orders.filter(o => o.status === 'pending' || o.status === 'active').sort((a, b) => a.date.localeCompare(b.date))[0];
    const fav = state.cache.favorites;
    const picks = allCompanions().slice(0, 3);

    const quick = [
      { key: 'half_day', name: '全程陪诊', icon: ICON.clock, cls: '' },
      { key: 'report', name: '代取报告', icon: ICON.file, cls: 'blue' },
      { key: 'admit', name: '代办入院', icon: ICON.bed, cls: 'warm' },
      { key: 'medicine', name: '送药上门', icon: ICON.med, cls: 'purple' },
    ];

    return '' +
      '<div class="hero">' +
        '<div class="hero-kicker">专业就医陪伴 · 让家人放心</div>' +
        '<h1>有人陪同，<br/>就医更安心</h1>' +
        '<p>三甲经验的陪诊师，陪同挂号、排队、检查、取药与记录医嘱</p>' +
        '<button class="hero-cta" data-action="book-quick">立即预约陪诊 →</button>' +
        '<div class="hero-stats"><div><b>1500+</b>服务人次</div><div><b>4.9★</b>用户评分</div><div><b>5 家</b>覆盖医院</div></div>' +
      '</div>' +
      '<div class="quick-grid">' + quick.map(q =>
        '<button class="quick-item" data-action="book-quick" data-service="' + q.key + '">' +
          '<span class="quick-icon ' + q.cls + '">' + q.icon + '</span><span>' + q.name + '</span>' +
        '</button>').join('') + '</div>' +
      (next ? '<div class="section-head"><h2>即将到来的服务</h2><button class="more" data-action="tab" data-tab="orders">全部订单 ›</button></div>' + orderCard(next) : '') +
      '<div class="section-head"><h2>甄选陪诊师</h2><button class="more" data-action="tab" data-tab="companions">查看更多 ›</button></div>' +
      picks.map(c => compCard(c, fav)).join('') +
      '<div class="section-head"><h2>服务保障</h2></div>' +
      '<div class="card row gap12" style="justify-content:space-between;text-align:center;padding:16px 8px">' +
        '<div style="flex:1"><div style="font-size:18px">🛡️</div><div class="strong" style="font-size:12px;margin-top:4px">实名认证</div><div class="muted">背景核验</div></div>' +
        '<div style="flex:1"><div style="font-size:18px">📋</div><div class="strong" style="font-size:12px;margin-top:4px">医嘱记录</div><div class="muted">报告回传</div></div>' +
        '<div style="flex:1"><div style="font-size:18px">💬</div><div class="strong" style="font-size:12px;margin-top:4px">全程可联</div><div class="muted">进度同步</div></div>' +
      '</div>' +
      '<div class="card mt12" style="background:#fff9f3;border:1px solid #ffeadb">' +
        '<div class="strong" style="font-size:13px;color:#b45309">就诊小贴士</div>' +
        '<div class="muted" style="margin-top:6px;line-height:1.7">初诊建议提前 20 分钟到院，携带身份证、医保卡与既往病历；如需空腹检查，请提前确认预约时段。</div>' +
      '</div>';
  }

  function filteredCompanions() {
    const f = state.filter;
    let list = allCompanions().slice();
    if (f.dept !== '全部') list = list.filter(c => c.depts.indexOf(f.dept) >= 0);
    if (f.service !== '全部') list = list.filter(c => c.services.indexOf(f.service) >= 0);
    if (f.keyword) {
      const k = f.keyword.toLowerCase();
      list = list.filter(c => (c.name + c.title + c.intro + c.tags.join('') + c.city).toLowerCase().indexOf(k) >= 0);
    }
    if (f.favoritesOnly) list = list.filter(c => state.cache.favorites.indexOf(c.id) >= 0);
    if (f.sort === 'rating') list.sort((a, b) => b.rating - a.rating || b.visits - a.visits);
    if (f.sort === 'price') list.sort((a, b) => a.price - b.price);
    if (f.sort === 'visits') list.sort((a, b) => b.visits - a.visits);
    return list;
  }

  function renderCompanionList() {
    const list = filteredCompanions();
    const fav = state.cache.favorites;
    if (!list.length) return '<div class="empty"><span class="emoji">🔍</span>没有符合条件的陪诊师<br/><span class="muted">试试调整筛选条件</span></div>';
    return list.map(c => compCard(c, fav)).join('');
  }

  function renderCompanions() {
    const f = state.filter;
    const depts = ['全部'].concat(D.DEPARTMENTS.slice(0, 7));
    const services = ['全部'].concat(D.SERVICE_TYPES.map(s => s.name));
    return '' +
      '<div class="searchbar">' + ICON.search +
        '<input id="comp-search" type="search" placeholder="搜索姓名、医院或擅长科室" value="' + esc(f.keyword) + '" />' +
      '</div>' +
      '<div class="reg-banner" data-action="go-register"><div><b>有医院陪护经验？加入安心陪诊</b><span>实名认证 · 自主定价 · 申请成为陪诊师</span></div><span class="reg-banner-cta">去入驻 ›</span></div>' +
      '<div class="section-head" style="margin-bottom:6px"><h2>按科室</h2></div>' +
      '<div class="chips">' + depts.map(d => '<button class="chip ' + (f.dept === d ? 'active' : '') + '" data-action="filter" data-field="dept" data-value="' + d + '">' + d + '</button>').join('') + '</div>' +
      '<div class="section-head" style="margin-bottom:6px"><h2>按服务</h2></div>' +
      '<div class="chips">' + services.map(s => '<button class="chip ' + (f.service === s ? 'active' : '') + '" data-action="filter" data-field="service" data-value="' + s + '">' + s + '</button>').join('') + '</div>' +
      '<div class="between" style="margin-top:12px">' +
        '<span class="muted">共 ' + filteredCompanions().length + ' 位陪诊师</span>' +
        '<div class="row gap8">' +
          (f.favoritesOnly ? '<button class="btn sm ghost" data-action="clear-fav-filter">仅看收藏 ×</button>' : '') +
          '<button class="btn sm line" data-action="sort">' + ({ recommend: '综合推荐', rating: '评分最高', price: '价格最低', visits: '服务最多' }[f.sort]) + ' ▾</button>' +
        '</div>' +
      '</div>' +
      '<div id="comp-list">' + renderCompanionList() + '</div>';
  }

  function renderCompanionDetail() {
    const c = companionById(state.params.id);
    if (!c) return '<div class="empty">陪诊师不存在</div>';
    const fav = state.cache.favorites.indexOf(c.id) >= 0;
    return '' +
      '<div class="card">' +
        '<div class="row gap12">' +
          '<div class="avatar" style="width:64px;height:64px;font-size:26px;background:' + c.color + '">' + esc(c.avatar) + '</div>' +
          '<div style="flex:1"><div class="strong" style="font-size:19px">' + esc(c.name) + '</div>' +
          '<div class="muted" style="margin-top:3px">' + esc(c.title) + '</div>' +
          '<div class="row gap12" style="margin-top:8px"><span class="stars">' + star(c.rating) + '</span><span class="muted">服务 ' + c.visits + ' 次</span></div></div>' +
          '<button class="fav-btn ' + (fav ? 'on' : '') + '" data-action="fav" data-id="' + c.id + '">' + ICON.heart + '</button>' +
        '</div>' +
        '<div class="tags" style="margin-top:14px">' + c.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</div>' +
        '<div class="divider"></div>' +
        '<div class="strong" style="font-size:14px">服务介绍</div>' +
        '<div class="muted" style="margin-top:6px;line-height:1.8">' + esc(c.intro) + '</div>' +
        '<div class="row between mt12"><span class="muted">服务医院</span><span style="font-size:12px">' + esc(c.city) + '</span></div>' +
        '<div class="row between mt12"><span class="muted">擅长科室</span><span style="font-size:12px">' + c.depts.map(esc).join(' / ') + '</span></div>' +
      '</div>' +
      '<div class="section-head"><h2>可提供服务</h2></div>' +
      '<div class="card">' + c.services.map(s =>
        '<div class="between" style="padding:8px 0;border-bottom:1px solid #f2f6f6"><span>' + esc(s) + '</span><span class="price">¥' + S.calcPrice(c, (D.SERVICE_TYPES.find(x => x.name === s) || {}).key) + ' 起</span></div>'
      ).join('') + '</div>' +
      '<div class="section-head"><h2>用户评价</h2></div>' +
      c.reviews.map(r => '<div class="card mt12">' +
        '<div class="between"><span class="strong" style="font-size:13px">' + esc(r.user) + '</span><span class="muted">' + esc(r.date) + '</span></div>' +
        '<div class="muted" style="color:#4b6468;margin-top:6px;line-height:1.7">' + esc(r.text) + '</div>' +
      '</div>').join('') +
      '<div style="height:74px"></div>' +
      '<div class="card" style="position:sticky;bottom:0;margin:12px -16px -28px;border-radius:16px 16px 0 0;display:flex;align-items:center;justify-content:space-between">' +
        '<div><div class="price" style="font-size:20px"><small>¥</small>' + c.price + '<small> 起</small></div><div class="muted">透明计价，无额外加价</div></div>' +
        '<button class="btn gradient" data-action="book-with" data-id="' + c.id + '">立即预约</button>' +
      '</div>';
  }

  function initBooking(params) {
    const preset = state.booking || {};
    const companionId = params.companionId || preset.companionId || '';
    const serviceKey = params.serviceKey || preset.serviceKey || 'half_day';
    const patients = state.cache.patients;
    state.booking = {
      companionId: companionId,
      serviceKey: serviceKey,
      date: preset.date || D.dateStr(1),
      slot: preset.slot || D.TIME_SLOTS[0],
      hospital: preset.hospital || D.HOSPITALS[0],
      department: preset.department || D.DEPARTMENTS[0],
      patientName: preset.patientName || (patients[0] ? patients[0].name : ''),
      note: preset.note || '',
      error: '',
    };
  }

  function renderBooking() {
    const b = state.booking;
    const c = companionById(b.companionId);
    const svc = D.SERVICE_TYPES.find(s => s.key === b.serviceKey) || D.SERVICE_TYPES[0];
    const patients = state.cache.patients;
    const dates = S.dateOptions(7);
    const price = c ? S.calcPrice(c, b.serviceKey) : 0;

    return '' +
      (b.error ? '<div class="form-error">' + esc(b.error) + '</div>' : '') +
      '<div class="card">' +
        '<div class="strong" style="font-size:14px">1. 选择服务类型</div>' +
        '<div class="option-grid mt12">' + D.SERVICE_TYPES.map(s =>
          '<button class="option-tile ' + (b.serviceKey === s.key ? 'active' : '') + '" data-action="book-set" data-field="serviceKey" data-value="' + s.key + '">' +
          '<b>' + esc(s.name) + '</b><span>' + esc(s.desc) + '</span></button>'
        ).join('') + '</div>' +

        '<div class="strong" style="font-size:14px;margin-top:20px">2. 选择陪诊师</div>' +
        '<div class="chips mt12">' +
          '<button class="chip ' + (!b.companionId ? 'active' : '') + '" data-action="book-set" data-field="companionId" data-value="">系统推荐</button>' +
          allCompanions().map(x => '<button class="chip ' + (b.companionId === x.id ? 'active' : '') + '" data-action="book-set" data-field="companionId" data-value="' + x.id + '">' + esc(x.name) + ' · ¥' + x.price + '</button>').join('') +
        '</div>' +
        (c ? '<div class="row gap12 mt12" style="background:#f0faf8;border-radius:12px;padding:10px"><div class="avatar" style="width:36px;height:36px;font-size:15px;background:' + c.color + '">' + esc(c.avatar) + '</div><div class="muted">' + esc(c.name) + ' · ' + esc(c.title) + '<br/>' + esc(c.city) + '</div></div>' : '<div class="muted mt12">提交后由平台为您智能匹配合适陪诊师</div>') +

        '<div class="strong" style="font-size:14px;margin-top:20px">3. 就诊信息</div>' +
        '<label class="form-label">就诊医院 <span class="req">*</span></label>' +
        '<select class="select" data-book-field="hospital">' + hospitalOptionsHtml(b.hospital) + '</select>' +
        '<label class="form-label">就诊科室 <span class="req">*</span></label>' +
        '<select class="select" data-book-field="department">' + D.DEPARTMENTS.map(d => '<option ' + (b.department === d ? 'selected' : '') + '>' + esc(d) + '</option>').join('') + '</select>' +
        '<label class="form-label">就诊日期 <span class="req">*</span></label>' +
        '<div class="date-strip">' + dates.map(d => '<button class="date-pill ' + (b.date === d.value ? 'active' : '') + '" data-action="book-set" data-field="date" data-value="' + d.value + '">' + d.label + '</button>').join('') + '</div>' +
        '<label class="form-label">服务时段 <span class="req">*</span></label>' +
        '<div class="chips">' + D.TIME_SLOTS.map(t => '<button class="chip ' + (b.slot === t ? 'active' : '') + '" data-action="book-set" data-field="slot" data-value="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
        '<label class="form-label">就诊人 <span class="req">*</span></label>' +
        '<select class="select" data-book-field="patientName">' + patients.map(p => '<option ' + (b.patientName === p.name ? 'selected' : '') + '>' + esc(p.name) + '（' + esc(p.relation) + ' · ' + p.age + '岁）</option>').join('') + '</select>' +
        '<label class="form-label">备注说明</label>' +
        '<textarea class="textarea" data-book-field="note" placeholder="如：需要轮椅协助、代为记录医嘱、指定取号时间等">' + esc(b.note) + '</textarea>' +
      '</div>' +

      '<div class="card mt12">' +
        '<div class="strong" style="font-size:14px">费用明细</div>' +
        '<div class="between mt12"><span class="muted">' + esc(svc.name) + '服务费</span><span>¥' + (c ? c.price : 158) + '</span></div>' +
        '<div class="between mt12"><span class="muted">服务加项 / 减免</span><span>' + (svc.extra >= 0 ? '+' : '') + svc.extra + ' 元</span></div>' +
        '<div class="divider"></div>' +
        '<div class="between"><span class="strong">预计费用</span><span class="price" id="price-val" style="font-size:20px"><small>¥</small>' + price + '</span></div>' +
        '<div class="muted" style="margin-top:8px">提交后生成云端订单，演示版不产生真实扣款。</div>' +
      '</div>' +
      '<button class="btn gradient block mt16" style="padding:14px" data-action="submit-booking">确认预约 · ¥' + price + '</button>';
  }

  function renderOrders() {
    const tabs = [
      { key: 'all', text: '全部' }, { key: 'pending', text: '待服务' },
      { key: 'active', text: '服务中' }, { key: 'done', text: '已完成' }, { key: 'cancelled', text: '已取消' },
    ];
    const all = state.cache.orders;
    const list = state.ordersTab === 'all' ? all : all.filter(o => o.status === state.ordersTab);
    return '' +
      '<div class="chips" style="margin-bottom:4px">' + tabs.map(t => {
        const n = t.key === 'all' ? all.length : all.filter(o => o.status === t.key).length;
        return '<button class="chip ' + (state.ordersTab === t.key ? 'active' : '') + '" data-action="orders-tab" data-value="' + t.key + '">' + t.text + ' ' + n + '</button>';
      }).join('') + '</div>' +
      (list.length ? list.map(orderCard).join('') :
        '<div class="empty"><span class="emoji">📋</span>暂无相关订单<br/><button class="btn sm ghost mt12" data-action="tab" data-tab="companions">去找陪诊师</button></div>');
  }

  function renderOrderDetail() {
    const o = state.cache.orders.find(o => o.id === state.params.id);
    if (!o) return '<div class="empty">订单不存在</div>';
    let actions = '';
    if (o.status === 'pending') {
      actions = '<button class="btn warn" data-action="cancel-order" data-id="' + o.id + '">取消订单</button>' +
                '<button class="btn gradient" data-action="advance-order" data-id="' + o.id + '">模拟开始服务</button>';
    } else if (o.status === 'active') {
      actions = '<button class="btn gradient block" data-action="advance-order" data-id="' + o.id + '">确认服务完成</button>';
    }
    return '' +
      '<div class="card">' +
        '<div class="between"><span class="strong" style="font-size:16px">' + statusText(o.status) + '</span><span class="status-pill ' + statusClass(o.status) + '">' + esc(o.id) + '</span></div>' +
        '<div class="timeline">' + o.timeline.map(t =>
          '<div class="tl-item ' + (t.done ? 'done' : '') + '"><span class="tl-dot"></span><div class="tl-text">' + esc(t.text) + '</div>' + (t.time ? '<div class="tl-time">' + esc(t.time) + '</div>' : '') + '</div>'
        ).join('') + '</div>' +
        (o.cancelReason ? '<div class="form-error">' + esc(o.cancelReason) + '</div>' : '') +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="strong" style="font-size:14px">服务信息</div>' +
        [['服务类型', o.serviceName], ['就诊医院', o.hospital], ['就诊科室', o.department],
         ['就诊日期', o.date], ['服务时段', o.slot], ['就诊人', o.patientName],
         ['备注', o.note || '无'], ['下单时间', o.createdAt]].map(x =>
          '<div class="between" style="padding:8px 0;border-bottom:1px solid #f3f7f7"><span class="muted">' + x[0] + '</span><span style="font-size:13px;text-align:right;max-width:65%">' + esc(x[1]) + '</span></div>'
        ).join('') +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="row between gap12">' +
          '<div class="row gap12"><div class="avatar" style="background:' + esc(o.companionColor) + '">' + esc(o.companionAvatar) + '</div>' +
          '<div><div class="strong">' + esc(o.companionName) + '</div><div class="muted">专属陪诊师</div></div></div>' +
          '<button class="btn sm ghost" data-action="contact">联系陪诊师</button>' +
        '</div>' +
        '<div class="divider"></div>' +
        '<div class="between"><span class="muted">服务费用</span><span class="price" style="font-size:18px"><small>¥</small>' + o.price + '</span></div>' +
      '</div>' +
      (actions ? '<div class="row gap12 mt16">' + actions + '</div>' : '');
  }

  function renderPatients() {
    const patients = state.cache.patients;
    const reports = state.cache.reports;
    return '' +
      '<div class="section-head"><h2>就诊人档案</h2><button class="more" data-action="add-patient">+ 新增就诊人</button></div>' +
      (patients.length ? patients.map(p => '<div class="card mt12">' +
        '<div class="between"><div class="row gap12"><div class="avatar" style="background:#0d9488;width:40px;height:40px;font-size:16px">' + esc(p.name.charAt(0)) + '</div>' +
        '<div><div class="strong">' + esc(p.name) + ' <span class="tag" style="margin-left:4px">' + esc(p.relation) + '</span></div>' +
        '<div class="muted" style="margin-top:3px">' + esc(p.gender) + ' · ' + p.age + '岁 · ' + esc(p.phone || '未填手机') + '</div></div></div></div>' +
        '<div class="divider"></div>' +
        '<div class="muted">既往病史：' + esc(p.history) + '</div>' +
        '<div class="muted" style="margin-top:4px">药物过敏：' + esc(p.allergy) + '</div>' +
      '</div>').join('') : '<div class="empty">暂无就诊人</div>') +
      '<div class="section-head"><h2>病历与检查资料</h2><button class="more" data-action="add-report">+ 记录资料</button></div>' +
      (reports.length ? reports.map(r => '<div class="card mt12">' +
        '<div class="between"><span class="strong" style="font-size:14px">' + esc(r.title) + '</span><span class="muted">' + esc(r.date) + '</span></div>' +
        '<div class="muted" style="margin-top:6px">' + esc(r.patient) + ' · ' + esc(r.hospital) + '</div>' +
        (r.note ? '<div class="muted" style="color:#4b6468;margin-top:6px;line-height:1.6">' + esc(r.note) + '</div>' : '') +
      '</div>').join('') : '<div class="empty">暂无资料记录</div>');
  }

  function initRegistration(params) {
    state.regFrom = (params && params.from) || 'profile';
    state.regTab = 'form';
    state.registration = {
      name: '', phone: '', idCard: '', qualification: '',
      years: '', price: '', intro: '', agreement: false,
      hospitals: [], depts: [], services: [], error: '',
    };
  }

  function multiChips(group, items, selected) {
    return '<div class="multi-wrap">' + items.map(item =>
      '<button class="multi-chip ' + (selected.indexOf(item) >= 0 ? 'active' : '') +
      '" data-action="reg-toggle" data-group="' + group + '" data-value="' + esc(item) + '">' + esc(item) + '</button>'
    ).join('') + '</div>';
  }

  function renderCompanionRegister() {
    const r = state.registration;
    const regs = state.cache.myRegistrations;
    const companions = allCompanions();
    const tabs = '<div class="reg-tabs">' +
      '<button class="reg-tab ' + (state.regTab === 'form' ? 'active' : '') + '" data-action="reg-tab" data-value="form">入驻申请</button>' +
      '<button class="reg-tab ' + (state.regTab === 'mine' ? 'active' : '') + '" data-action="reg-tab" data-value="mine">我的申请 (' + regs.length + ')</button>' +
      '</div>';

    if (state.regTab === 'mine') {
      return tabs +
        '<div class="card mt12" style="background:#f0faf8;border:1px solid #d9f0ec">' +
          '<div class="strong">我的入驻申请</div>' +
          '<div class="muted" style="margin-top:6px;line-height:1.7">待审核申请可撤回；审核由平台管理员在「管理员中心」完成，通过后可在「找陪诊师」中查看并被预约。</div>' +
        '</div>' +
        (regs.length ? regs.map(reg => {
          const comp = companions.find(c => c.registrationId === reg.id);
          const statusTextMap = D.REGISTER_STATUS || {};
          return '<div class="card mt12">' +
            '<div class="between">' +
              '<div class="row gap12"><div class="avatar" style="background:#0d9488">' + esc(Array.from(reg.name)[0] || '陪') + '</div>' +
                '<div><div class="strong">' + esc(reg.name) + '</div><div class="muted" style="margin-top:3px">' + esc(reg.maskedPhone) + ' · ' + esc(reg.createdAt) + '</div></div></div>' +
              '<span class="status-pill status-' + esc(reg.status) + '">' + esc(statusTextMap[reg.status] || reg.status) + '</span>' +
            '</div>' +
            '<div class="divider"></div>' +
            '<div class="muted">申请编号：' + esc(reg.id) + '</div>' +
            '<div class="muted" style="margin-top:5px">资质：' + esc(reg.qualification) + ' · ' + reg.years + '年经验 · ¥' + reg.price + ' 起</div>' +
            '<div class="muted" style="margin-top:5px">服务医院：' + esc(reg.hospitals.join(' / ')) + '</div>' +
            '<div class="muted" style="margin-top:5px">擅长科室：' + esc(reg.depts.join(' / ')) + '</div>' +
            '<div class="muted" style="margin-top:5px">可提供服务：' + esc(reg.services.join(' / ')) + '</div>' +
            '<div class="muted" style="margin-top:5px">证件核验：' + esc(reg.idCardMasked) + '</div>' +
            (reg.reviewNote ? '<div class="muted" style="margin-top:5px;color:var(--warn)">审核意见：' + esc(reg.reviewNote) + '</div>' : '') +
            '<div class="row gap8" style="margin-top:12px">' +
              (reg.status === 'pending' ? '<button class="btn sm warn" data-action="reg-withdraw" data-id="' + esc(reg.id) + '">撤回申请</button>' : '') +
              (comp ? '<button class="btn sm line" data-action="comp-detail" data-id="' + esc(comp.id) + '">查看陪诊主页</button>' : '') +
            '</div>' +
          '</div>';
        }).join('') : '<div class="empty"><span class="emoji">📝</span>暂无入驻申请<br/><button class="btn sm gradient mt12" data-action="reg-tab" data-value="form">去填写申请</button></div>') +
        '<button class="btn line block mt16" data-action="go-admin">管理员中心（审核 / 下架）</button>' +
        (regs.length ? '<button class="btn line block mt16" data-action="tab" data-tab="companions">前往找陪诊师</button>' : '');
    }

    return tabs +
      '<div class="card mt12" style="background:#f0faf8;border:1px solid #d9f0ec">' +
        '<div class="strong">申请成为安心陪诊师</div>' +
        '<div class="muted" style="margin-top:6px;line-height:1.7">填写实名资料与服务范围，提交后由平台管理员审核；通过后自动上架到「找陪诊师」并接受预约。</div>' +
      '</div>' +
      (r.error ? '<div class="form-error">' + esc(r.error) + '</div>' : '') +
      '<div class="card mt12">' +
        '<div class="strong" style="font-size:14px">1. 实名信息</div>' +
        '<label class="form-label">真实姓名 <span class="req">*</span></label>' +
        '<input class="input" data-reg-field="name" maxlength="20" placeholder="请输入身份证上的姓名" value="' + esc(r.name) + '" />' +
        '<label class="form-label">联系手机号 <span class="req">*</span></label>' +
        '<input class="input" data-reg-field="phone" maxlength="11" placeholder="用于服务联系与身份核验" value="' + esc(r.phone) + '" />' +
        '<label class="form-label">身份证号 <span class="req">*</span></label>' +
        '<input class="input" data-reg-field="idCard" maxlength="18" placeholder="18 位身份证号，仅保存脱敏值" value="' + esc(r.idCard) + '" />' +
        '<label class="form-label">资质背景 <span class="req">*</span></label>' +
        '<select class="select" data-reg-field="qualification"><option value="">请选择资质背景</option>' +
          D.REGISTER_QUALIFICATIONS.map(q => '<option ' + (r.qualification === q ? 'selected' : '') + '>' + esc(q) + '</option>').join('') + '</select>' +
        '<div class="row gap8"><div style="flex:1">' +
          '<label class="form-label">从业年限 <span class="req">*</span></label>' +
          '<input class="input" data-reg-field="years" type="number" min="0" max="50" placeholder="0-50" value="' + esc(r.years) + '" />' +
        '</div><div style="flex:1">' +
          '<label class="form-label">服务起步价(元) <span class="req">*</span></label>' +
          '<input class="input" data-reg-field="price" type="number" min="39" max="999" placeholder="39-999" value="' + esc(r.price) + '" />' +
        '</div></div>' +
      '</div>' +
      '<div class="card mt12">' +
        '<div class="strong" style="font-size:14px">2. 服务范围</div>' +
        '<label class="form-label">医院所在城市</label>' +
        '<select class="select" id="reg-city">' + D.HOSPITAL_GROUPS.map((g, i) =>
          '<option value="' + i + '" ' + (state.regCity === i ? 'selected' : '') + '>' + esc(g.city) + '</option>'
        ).join('') + '</select>' +
        '<label class="form-label">服务医院（可多选，已选 ' + r.hospitals.length + ' 家）<span class="req">*</span></label>' +
        multiChips('hospitals', (D.HOSPITAL_GROUPS[state.regCity] || D.HOSPITAL_GROUPS[0]).hospitals, r.hospitals) +
        '<label class="form-label">擅长科室（可多选）<span class="req">*</span></label>' +
        multiChips('depts', D.DEPARTMENTS, r.depts) +
        '<label class="form-label">可提供服务（可多选）<span class="req">*</span></label>' +
        multiChips('services', D.SERVICE_TYPES.map(s => s.name), r.services) +
        '<label class="form-label">服务介绍（10-200 字）<span class="req">*</span></label>' +
        '<textarea class="textarea" data-reg-field="intro" maxlength="200" placeholder="介绍您的医院流程经验、擅长人群与服务特色">' + esc(r.intro) + '</textarea>' +
      '</div>' +
      '<div class="card mt12 check-row" data-action="reg-agreement">' +
        '<span class="checkbox ' + (r.agreement ? 'checked' : '') + '">' + (r.agreement ? '✓' : '') + '</span>' +
        '<span class="muted" style="line-height:1.7">我已阅读并同意《陪诊师入驻服务承诺》：实名信息真实有效、不从事医疗诊断、保护就诊人隐私，并遵守平台服务规范。</span>' +
      '</div>' +
      '<button class="btn gradient block mt16" style="padding:14px" data-action="reg-submit">提交入驻申请</button>' +
      '<div class="muted" style="text-align:center;margin-top:14px">实名资料脱敏后保存在云端，仅您与管理员可见</div>';
  }

  function renderProfile() {
    const p = state.cache.profile;
    const orders = state.cache.orders;
    const patients = state.cache.patients;
    const fav = state.cache.favorites;
    const regs = state.cache.myRegistrations;
    const menu = [
      { icon: '📋', text: '我的订单', action: 'tab', arg: 'orders', extra: orders.length + ' 笔' },
      { icon: '👥', text: '就诊人与就诊资料', action: 'patients', extra: patients.length + ' 人' },
      { icon: '❤️', text: '我的收藏', action: 'my-fav', extra: fav.length + ' 位' },
      { icon: '🧑‍⚕️', text: '陪诊师入驻注册', action: 'go-register', extra: regs.length ? regs.length + ' 条申请' : '申请入驻' },
      { icon: '🛡️', text: '管理员中心', action: 'go-admin', extra: state.cache.admin ? '审核 / 下架' : '激活入口' },
      { icon: '📄', text: '服务保障与说明', action: 'guarantee', extra: '' },
      { icon: '↩️', text: '退出登录', action: 'sign-out', extra: '' },
    ];
    return '' +
      '<div class="profile-head">' +
        '<div class="p-avatar">' + esc(p.nickname.charAt(0)) + '</div>' +
        '<div style="flex:1"><b>' + esc(p.nickname) + (state.cache.admin ? ' <span class="tag" style="background:rgba(255,255,255,.22);color:#fff">管理员</span>' : '') + '</b><p>' + esc(p.member) + ' · ' + esc(p.phone) + '</p></div>' +
        '<button class="btn sm" style="background:rgba(255,255,255,.22)" data-action="edit-profile">编辑</button>' +
      '</div>' +
      '<div class="card mt12" style="display:grid;grid-template-columns:repeat(3,1fr);text-align:center">' +
        '<div><div class="strong" style="font-size:20px">' + orders.length + '</div><div class="muted">全部订单</div></div>' +
        '<div><div class="strong" style="font-size:20px">' + fav.length + '</div><div class="muted">收藏陪诊</div></div>' +
        '<div><div class="strong" style="font-size:20px">' + patients.length + '</div><div class="muted">就诊人</div></div>' +
      '</div>' +
      '<div class="menu-group">' + menu.map(m =>
        '<button class="menu-item" data-action="' + m.action + '"' + (m.arg ? ' data-tab="' + m.arg + '"' : '') + '>' +
        '<span class="m-icon">' + m.icon + '</span><span>' + m.text + '</span>' +
        '<span class="muted" style="margin-left:auto;margin-right:6px">' + m.extra + '</span>' + ICON.arrow + '</button>'
      ).join('') + '</div>' +
      '<button class="btn line block mt16" data-action="reset-demo">重置我的云端数据</button>' +
      '<div class="muted" style="text-align:center;margin-top:14px">安心陪诊 · H5 云端版 v1.4</div>';
  }

  function renderAdmin() {
    if (!state.cache.admin) {
      return '<div class="card mt12">' +
        '<div class="strong" style="font-size:15px">管理员权限激活</div>' +
        '<div class="muted" style="margin-top:8px;line-height:1.7">管理员拥有入驻申请审核（通过 / 驳回）与陪诊师删除、下架权限。激活码由云端校验并写入管理员名单，非管理员调用审核接口会被拒绝。</div>' +
        '<div class="divider"></div>' +
        '<label class="form-label">管理员激活码</label>' +
        '<input class="input" id="admin-code" placeholder="请输入管理员激活码" value="' + esc(state.adminCode) + '" />' +
        '<button class="btn gradient block mt16" style="padding:14px" data-action="admin-activate">激活管理员权限</button>' +
        '<div class="muted" style="margin-top:14px;line-height:1.7">激活码见《安心陪诊-发布说明.md》或项目 README。</div>' +
        '</div>';
    }
    const regs = state.cache.registrations;
    const all = state.cache.allCompanions;
    const visible = state.cache.companions;
    const hiddenIds = state.cache.hiddenIds;
    const visibleIds = visible.map(c => c.id);
    const byId = {};
    all.forEach(c => { byId[c.id] = c; });
    const filters = [
      { key: 'all', label: '全部' }, { key: 'pending', label: '待审核' },
      { key: 'approved', label: '已上架' }, { key: 'rejected', label: '已驳回' },
      { key: 'withdrawn', label: '已撤回' }, { key: 'removed', label: '已下架' },
    ];
    const statusMap = D.REGISTER_STATUS || {};
    const tabs = '<div class="reg-tabs">' +
      '<button class="reg-tab ' + (state.adminTab === 'reviews' ? 'active' : '') + '" data-action="admin-tab" data-value="reviews">入驻审核 (' + regs.length + ')</button>' +
      '<button class="reg-tab ' + (state.adminTab === 'companions' ? 'active' : '') + '" data-action="admin-tab" data-value="companions">陪诊师管理 (' + all.length + ')</button>' +
      '</div>';
    const hero = '<div class="card mt12" style="background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff">' +
      '<div class="between"><div><div class="muted" style="color:rgba(255,255,255,.82)">安心陪诊 · 平台管理</div>' +
      '<div class="strong" style="font-size:17px;color:#fff;margin-top:4px">管理员中心</div></div>' +
      '<span class="tag" style="background:rgba(255,255,255,.22);color:#fff">管理员</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px;text-align:center">' +
        '<div><b style="font-size:18px">' + regs.filter(r => r.status === 'pending').length + '</b><div class="muted" style="color:rgba(255,255,255,.82)">待审核</div></div>' +
        '<div><b style="font-size:18px">' + visibleIds.length + '</b><div class="muted" style="color:rgba(255,255,255,.82)">在架</div></div>' +
        '<div><b style="font-size:18px">' + regs.filter(r => r.status === 'approved').length + '</b><div class="muted" style="color:rgba(255,255,255,.82)">已通过</div></div>' +
        '<div><b style="font-size:18px">' + regs.filter(r => r.status === 'removed').length + '</b><div class="muted" style="color:rgba(255,255,255,.82)">已下架</div></div>' +
      '</div></div>';

    let body = '';
    if (state.adminTab === 'reviews') {
      body = '<div class="chips mt12">' + filters.map(f =>
        '<button class="chip ' + (state.adminStatus === f.key ? 'active' : '') + '" data-action="admin-status" data-value="' + f.key + '">' + f.label + '</button>'
      ).join('') + '</div>' +
      (regs.filter(r => state.adminStatus === 'all' || state.adminStatus === r.status).map(reg => {
        const comp = byId['cr' + reg.id.slice(2)];
        return '<div class="card mt12">' +
          '<div class="between"><div class="row gap12"><div class="avatar" style="background:#0d9488">' + esc(Array.from(reg.name)[0] || '陪') + '</div>' +
            '<div><div class="strong">' + esc(reg.name) + '</div><div class="muted" style="margin-top:3px">' + esc(reg.maskedPhone) + ' · ' + esc(reg.createdAt) + '</div></div></div>' +
            '<span class="status-pill status-' + esc(reg.status) + '">' + esc(statusMap[reg.status] || reg.status) + '</span></div>' +
          '<div class="divider"></div>' +
          '<div class="muted">编号：' + esc(reg.id) + '</div>' +
          '<div class="muted" style="margin-top:5px">资质：' + esc(reg.qualification) + ' · ' + reg.years + '年 · ¥' + reg.price + ' 起</div>' +
          '<div class="muted" style="margin-top:5px">服务医院：' + esc(reg.hospitals.join(' / ')) + '</div>' +
          '<div class="muted" style="margin-top:5px">擅长科室：' + esc(reg.depts.join(' / ')) + '</div>' +
          '<div class="muted" style="margin-top:5px">证件核验：' + esc(reg.idCardMasked) + '</div>' +
          '<div class="muted" style="margin-top:5px;line-height:1.6">介绍：' + esc(reg.intro) + '</div>' +
          (reg.reviewNote ? '<div class="muted" style="margin-top:5px;color:var(--warn)">审核意见：' + esc(reg.reviewNote) + '</div>' : '') +
          '<div class="row gap8" style="margin-top:12px;flex-wrap:wrap">' +
            (reg.status === 'pending' ? '<button class="btn sm gradient" data-action="admin-approve" data-id="' + esc(reg.id) + '">审核通过并上架</button>' +
              '<button class="btn sm warn" data-action="admin-reject" data-id="' + esc(reg.id) + '">驳回申请</button>' : '') +
            (comp ? '<button class="btn sm line" data-action="comp-detail" data-id="' + esc(comp.id) + '">查看主页</button>' +
              '<button class="btn sm warn" data-action="admin-delete" data-id="' + esc(comp.id) + '" data-name="' + esc(comp.name) + '">删除陪诊师</button>' : '') +
          '</div></div>';
      }).join('') || '<div class="empty">暂无符合条件的申请</div>');
    } else {
      body = all.map(c => {
        const hidden = hiddenIds.indexOf(c.id) >= 0;
        return '<div class="card mt12">' +
          '<div class="between"><div class="row gap12"><div class="avatar" style="background:' + esc(c.color || '#0d9488') + '">' + esc(c.avatar || Array.from(c.name)[0]) + '</div>' +
            '<div><div class="strong">' + esc(c.name) + ' <span class="muted" style="font-weight:400">· ¥' + c.price + '</span></div>' +
            '<div class="muted" style="margin-top:3px">' + esc(c.title) + '</div>' +
            '<div class="muted" style="margin-top:3px">' + esc(c.city) + '</div></div></div>' +
            '<span class="status-pill ' + (hidden ? 'status-cancelled' : 'status-done') + '">' + (hidden ? '已下架' : '展示中') + '</span></div>' +
          '<div class="divider"></div>' +
          '<div class="muted">来源：' + (c.registrationId ? '入驻认证' : '系统预置') + ' ｜ 编号：' + esc(c.id) + '</div>' +
          '<div class="row gap8" style="margin-top:12px">' +
            (!hidden ? '<button class="btn sm line" data-action="comp-detail" data-id="' + esc(c.id) + '">查看主页</button>' +
              '<button class="btn sm warn" data-action="admin-delete" data-id="' + esc(c.id) + '" data-name="' + esc(c.name) + '">删除 / 下架</button>'
              : '<button class="btn sm gradient" data-action="admin-restore" data-id="' + esc(c.id) + '">恢复上架</button>') +
          '</div></div>';
      }).join('');
    }
    return hero + tabs + body;
  }

  function render() {
    renderAppbar();
    renderTabbar();
    const fn = {
      home: renderHome, companions: renderCompanions, 'companion-detail': renderCompanionDetail,
      booking: renderBooking, orders: renderOrders, 'order-detail': renderOrderDetail,
      patients: renderPatients, profile: renderProfile,
      'companion-register': renderCompanionRegister,
      admin: renderAdmin,
    }[state.route];
    content.innerHTML = fn ? fn() : '<div class="empty">页面不存在</div>';
  }

  /* ---------- actions ---------- */
  const actions = {
    tab(el) { go(el.dataset.tab); },
    back() {
      if (state.route === 'booking') go('companions');
      else if (state.route === 'companion-detail') go('companions');
      else if (state.route === 'order-detail') go('orders');
      else if (state.route === 'companion-register') go(state.regFrom || 'profile');
      else if (state.route === 'admin') go('profile');
      else go('home');
    },
    notice() { toast('暂无新消息，服务进度会在这里提醒您'); },
    'book-quick'(el) { go('booking', { serviceKey: el.dataset.service || 'half_day' }); },
    'book-with'(el) { go('booking', { companionId: el.dataset.id }); },
    'comp-detail'(el) { go('companion-detail', { id: el.dataset.id }); },
    async fav(el) {
      const res = await S.toggleFavorite(el.dataset.id);
      if (res.error) { toast(storeError(res.error)); return; }
      await reload('已更新收藏');
    },
    filter(el) { state.filter[el.dataset.field] = el.dataset.value; render(); },
    sort() {
      const order = ['recommend', 'rating', 'price', 'visits'];
      state.filter.sort = order[(order.indexOf(state.filter.sort) + 1) % order.length];
      render();
    },
    'clear-fav-filter'() { state.filter.favoritesOnly = false; render(); },
    'book-set'(el) {
      state.booking[el.dataset.field] = el.dataset.value;
      state.booking.error = '';
      render();
    },
    'orders-tab'(el) { state.ordersTab = el.dataset.value; render(); },
    'order-detail'(el) { go('order-detail', { id: el.dataset.id }); },
    async 'advance-order'(el) {
      const o = state.cache.orders.find(x => x.id === el.dataset.id);
      if (!o) return;
      const next = o.status === 'pending' ? 'active' : o.status === 'active' ? 'done' : null;
      if (!next) return;
      const res = await S.setOrderStatus(o.id, next);
      if (res.error) { toast(storeError(res.error)); return; }
      await reload(next === 'active' ? '已开始服务，进度已更新' : '服务已完成，感谢使用');
    },
    'cancel-order'(el) {
      showModal('<h3>确认取消订单？</h3><div class="muted" style="line-height:1.7">取消后本次预约将失效，订单状态保存在云端。</div>' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">再想想</button>' +
        '<button class="btn warn" data-action="confirm-cancel" data-id="' + el.dataset.id + '">确认取消</button></div>');
    },
    async 'confirm-cancel'(el) {
      const res = await S.setOrderStatus(el.dataset.id, 'cancelled');
      if (res.error) { toast(storeError(res.error)); return; }
      hideModal();
      await reload('订单已取消');
    },
    contact() { toast('已为您接通在线客服，陪诊师将尽快联系您'); },
    async 'submit-booking'() {
      const b = state.booking;
      if (!b.hospital || !b.department || !b.date || !b.slot || !b.patientName) {
        b.error = '请完整选择就诊信息后再提交';
        render();
        return;
      }
      const res = await S.createOrder(b);
      if (res.error) { b.error = storeError(res.error); render(); return; }
      await refreshCache();
      state.booking = null;
      toast('预约成功，陪诊师即将确认');
      go('order-detail', { id: res.data.id });
    },
    patients() { go('patients'); },
    'my-fav'() {
      state.filter.favoritesOnly = true;
      state.filter.dept = '全部'; state.filter.service = '全部'; state.filter.keyword = '';
      go('companions');
    },
    guarantee() {
      showModal('<h3>安心陪诊 · 服务保障</h3>' +
        '<div class="muted" style="line-height:1.9">• 陪诊师实名认证与健康资质核验<br/>• 服务前确认就诊信息，全程进度可追踪<br/>• 医嘱与检查报告拍照回传，方便家人查阅<br/>• 服务费用透明，演示版不产生真实扣款</div>' +
        '<div class="modal-actions"><button class="btn gradient" data-action="close-modal">我知道了</button></div>');
    },
    'edit-profile'() {
      const p = state.cache.profile;
      showModal('<h3>编辑资料</h3><label class="form-label">昵称</label><input class="input" id="nick-input" maxlength="16" value="' + esc(p.nickname) + '" />' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">取消</button>' +
        '<button class="btn gradient" data-action="save-profile">保存</button></div>');
      setTimeout(() => { const i = document.getElementById('nick-input'); if (i) i.focus(); }, 20);
    },
    async 'save-profile'() {
      const i = document.getElementById('nick-input');
      const name = i ? i.value.trim() : '';
      if (!name) { toast('昵称不能为空'); return; }
      const p = Object.assign({}, state.cache.profile, { nickname: name });
      const res = await S.setProfile(p);
      if (res.error) { toast(storeError(res.error)); return; }
      hideModal(); await reload('资料已更新');
    },
    'add-patient'() {
      showModal('<h3>新增就诊人</h3>' +
        '<label class="form-label">姓名 <span class="req">*</span></label><input class="input" id="pt-name" placeholder="请输入姓名" />' +
        '<div class="row gap8"><div style="flex:1"><label class="form-label">性别</label><select class="select" id="pt-gender"><option>女</option><option>男</option></select></div>' +
        '<div style="flex:1"><label class="form-label">年龄</label><input class="input" id="pt-age" type="number" min="0" max="120" placeholder="年龄" /></div></div>' +
        '<label class="form-label">与本人关系</label><input class="input" id="pt-relation" placeholder="如：母亲 / 本人" value="家人" />' +
        '<label class="form-label">既往病史</label><input class="input" id="pt-history" placeholder="如：高血压，无则填「无」" value="无" />' +
        '<label class="form-label">药物过敏</label><input class="input" id="pt-allergy" placeholder="如：青霉素，无则填「无」" value="无" />' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">取消</button>' +
        '<button class="btn gradient" data-action="save-patient">保存</button></div>');
    },
    async 'save-patient'() {
      const name = (document.getElementById('pt-name') || {}).value || '';
      if (!name.trim()) { toast('请输入就诊人姓名'); return; }
      const res = await S.addPatient({
        name, gender: document.getElementById('pt-gender').value,
        age: document.getElementById('pt-age').value,
        relation: document.getElementById('pt-relation').value,
        history: document.getElementById('pt-history').value,
        allergy: document.getElementById('pt-allergy').value,
      });
      if (res.error) { toast(storeError(res.error)); return; }
      hideModal(); await reload('就诊人已添加');
    },
    'add-report'() {
      const patients = state.cache.patients;
      showModal('<h3>记录就诊资料</h3>' +
        '<label class="form-label">资料标题 <span class="req">*</span></label><input class="input" id="rp-title" placeholder="如：门诊病历 / 血常规报告" />' +
        '<label class="form-label">就诊人</label><select class="select" id="rp-patient">' + patients.map(p => '<option>' + esc(p.name) + '</option>').join('') + '</select>' +
        '<label class="form-label">医院</label><select class="select" id="rp-hospital">' + hospitalOptionsHtml('') + '</select>' +
        '<label class="form-label">医嘱 / 备注</label><textarea class="textarea" id="rp-note" placeholder="记录关键医嘱或指标"></textarea>' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">取消</button>' +
        '<button class="btn gradient" data-action="save-report">保存</button></div>');
    },
    async 'save-report'() {
      const title = (document.getElementById('rp-title') || {}).value || '';
      if (!title.trim()) { toast('请输入资料标题'); return; }
      const res = await S.addReport({
        title,
        patient: document.getElementById('rp-patient').value,
        hospital: document.getElementById('rp-hospital').value,
        note: document.getElementById('rp-note').value,
      });
      if (res.error) { toast(storeError(res.error)); return; }
      hideModal(); await reload('资料已保存');
    },
    'reset-demo'() {
      showModal('<h3>重置我的云端数据？</h3><div class="muted" style="line-height:1.7">将清空当前账号的云端订单、就诊人、资料、收藏与入驻申请；此操作不可恢复。</div>' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">取消</button>' +
        '<button class="btn warn" data-action="confirm-reset">确认重置</button></div>');
    },
    async 'confirm-reset'() {
      const res = await S.resetDemo();
      if (res.error) { toast(storeError(res.error)); return; }
      state.booking = null; state.registration = null; hideModal();
      await reload('云端数据已重置');
      go('home');
    },
    'close-modal'() { hideModal(); },
    'go-register'() { go('companion-register', { from: state.route }); },
    'reg-tab'(el) { state.regTab = el.dataset.value; render(); },
    'reg-toggle'(el) {
      const r = state.registration;
      const group = el.dataset.group;
      const value = el.dataset.value;
      const list = r[group] || [];
      r[group] = list.indexOf(value) >= 0 ? list.filter(x => x !== value) : list.concat(value);
      r.error = '';
      render();
    },
    'reg-agreement'() {
      state.registration.agreement = !state.registration.agreement;
      state.registration.error = '';
      render();
    },
    async 'reg-submit'() {
      const r = state.registration;
      const res = await S.submitCompanionRegistration(r);
      if (res.error) { r.error = storeError(res.error); render(); return; }
      initRegistration({ from: state.regFrom });
      state.regTab = 'mine';
      await reload('申请已提交，等待审核');
    },
    async 'reg-withdraw'(el) {
      const res = await S.withdrawRegistration(el.dataset.id);
      if (res.error) { toast(storeError(res.error)); return; }
      await reload('已撤回申请');
    },
    'go-admin'() { go('admin'); },
    'admin-tab'(el) { state.adminTab = el.dataset.value; render(); },
    'admin-status'(el) { state.adminStatus = el.dataset.value; render(); },
    async 'admin-activate'() {
      const res = await S.claimAdmin(state.adminCode);
      if (res.error) { toast(storeError(res.error)); return; }
      state.adminCode = '';
      await reload('管理员权限已激活');
    },
    async 'admin-approve'(el) {
      const res = await S.approveRegistration(el.dataset.id);
      if (res.error) { toast(storeError(res.error)); return; }
      await reload('审核通过，已上架到找陪诊师');
    },
    'admin-reject'(el) {
      showModal('<h3>驳回入驻申请</h3>' +
        '<input class="input" id="admin-reject-reason" placeholder="驳回理由（选填）" />' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">取消</button>' +
        '<button class="btn warn" data-action="confirm-reject" data-id="' + esc(el.dataset.id) + '">确认驳回</button></div>');
    },
    async 'confirm-reject'(el) {
      const reason = (document.getElementById('admin-reject-reason') || {}).value || '';
      const res = await S.rejectRegistration(el.dataset.id, reason);
      if (res.error) { toast(storeError(res.error)); return; }
      hideModal();
      await reload('已驳回申请');
    },
    'admin-delete'(el) {
      showModal('<h3>删除陪诊师</h3><div class="muted" style="line-height:1.7">确认从「找陪诊师」移除「' + esc(el.dataset.name || '该陪诊师') + '」？入驻陪诊师将同步下架对应申请，系统预置陪诊师可恢复。</div>' +
        '<div class="modal-actions"><button class="btn line" data-action="close-modal">取消</button>' +
        '<button class="btn warn" data-action="confirm-delete" data-id="' + esc(el.dataset.id) + '">确认删除</button></div>');
    },
    async 'confirm-delete'(el) {
      const res = await S.deleteCompanion(el.dataset.id);
      if (res.error) { toast(storeError(res.error)); return; }
      hideModal();
      await reload('已删除陪诊师');
    },
    async 'admin-restore'(el) {
      const res = await S.restoreCompanion(el.dataset.id);
      if (res.error) { toast(storeError(res.error)); return; }
      await reload('已恢复上架');
    },
    async 'sign-out'() {
      await L.signOut();
      state.cache = {
        companions: [], allCompanions: [], orders: [], patients: [], reports: [],
        favorites: [], profile: { nickname: '安心用户', member: '健康守护会员', phone: '' },
        registrations: [], myRegistrations: [], hiddenIds: [], admin: false,
      };
      state.ready = false;
      render();
    },
  };

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (e.target === modalEl) hideModal();
      return;
    }
    const fn = actions[el.dataset.action];
    if (!fn) return;
    // card-level action should not trigger when inner button handles itself
    if (el.dataset.action === 'comp-detail' && e.target.closest('[data-action="fav"]')) return;
    if (el.dataset.action === 'order-detail' && e.target.closest('[data-action="cancel-order"],[data-action="advance-order"]')) return;
    Promise.resolve(fn(el)).catch(e => toast(storeError(e)));
  });

  document.addEventListener('input', function (e) {
    const el = e.target;
    if (el.id === 'comp-search') {
      state.filter.keyword = el.value;
      document.getElementById('comp-list').innerHTML = renderCompanionList();
      return;
    }
    if (el.id === 'reg-city') {
      state.regCity = Number(el.value) || 0;
      render();
      return;
    }
    if (el.id === 'admin-code') {
      state.adminCode = el.value;
      return;
    }
    const field = el.dataset.bookField;
    if (field && state.booking) {
      state.booking[field] = el.value;
    }
    const regField = el.dataset.regField;
    if (regField && state.registration) {
      state.registration[regField] = el.value;
      state.registration.error = '';
    }
  });

  function updateClock() {
    const d = new Date();
    document.getElementById('clock').textContent = D.pad(d.getHours()) + ':' + D.pad(d.getMinutes());
  }
  updateClock();
  setInterval(updateClock, 30000);
  boot();
})();
