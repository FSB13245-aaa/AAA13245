const S = require('../../utils/store');
const D = require('../../utils/data');

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

const STATUS_FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待审核' },
  { key: 'approved', label: '已上架' },
  { key: 'rejected', label: '已驳回' },
  { key: 'withdrawn', label: '已撤回' },
  { key: 'removed', label: '已下架' },
];

Page({
  data: {
    checked: false,
    isAdmin: false,
    code: '',
    activating: false,
    tab: 'reviews',
    statusFilters: STATUS_FILTERS,
    statusFilter: 'all',
    registrations: [],
    companions: [],
    stats: { pending: 0, approved: 0, rejected: 0, removed: 0, visible: 0 },
  },

  async onShow() {
    await this.load();
  },

  async onPullDownRefresh() {
    await this.load();
    wx.stopPullDownRefresh();
  },

  async load() {
    const aRes = await S.isAdmin();
    if (aRes.error) {
      wx.showToast({ title: messageOf(aRes.error), icon: 'none' });
      this.setData({ checked: true, isAdmin: false });
      return;
    }
    if (!aRes.data) {
      this.setData({ checked: true, isAdmin: false, registrations: [], companions: [] });
      return;
    }
    const [rRes, allRes, visibleRes] = await Promise.all([
      S.getRegistrations(),
      S.getCompanions({ includeHidden: true }),
      S.getCompanions(),
    ]);
    const failed = rRes.error || allRes.error || visibleRes.error;
    if (failed) {
      wx.showToast({ title: messageOf(failed), icon: 'none' });
      this.setData({ checked: true, isAdmin: true });
      return;
    }
    const regs = rRes.data || [];
    const all = allRes.data || [];
    const visibleIds = (visibleRes.data || []).map(c => c.id);
    const hiddenIds = all.filter(c => visibleIds.indexOf(c.id) < 0).map(c => c.id);
    const companionById = {};
    all.forEach(c => { companionById[c.id] = c; });

    const registrations = regs.map(r => {
      const companion = r.id ? companionById['cr' + r.id.slice(2)] : null;
      return Object.assign({}, r, {
        avatarText: Array.from(r.name || '')[0] || '陪',
        statusText: D.REGISTER_STATUS[r.status] || r.status,
        hospitalText: (r.hospitals || []).join(' / '),
        deptText: (r.depts || []).join(' / '),
        serviceText: (r.services || []).join(' / '),
        companionId: companion ? companion.id : '',
        canApprove: r.status === 'pending',
        canReject: r.status === 'pending',
        reviewNote: r.reviewNote || '',
      });
    });

    const companions = all.map(c => ({
      id: c.id,
      name: c.name,
      avatar: c.avatar || Array.from(c.name || '')[0] || '陪',
      color: c.color || '#0d9488',
      title: c.title,
      city: c.city,
      price: c.price,
      source: c.registrationId ? '入驻认证' : '系统预置',
      registrationId: c.registrationId || '',
      hidden: hiddenIds.indexOf(c.id) >= 0,
      statusText: hiddenIds.indexOf(c.id) >= 0 ? '已下架' : '展示中',
    }));

    this.setData({
      checked: true,
      isAdmin: true,
      registrations,
      companions,
      stats: {
        pending: regs.filter(r => r.status === 'pending').length,
        approved: regs.filter(r => r.status === 'approved').length,
        rejected: regs.filter(r => r.status === 'rejected').length,
        removed: regs.filter(r => r.status === 'removed').length,
        visible: visibleIds.length,
      },
    });
  },

  onCodeInput(event) {
    this.setData({ code: event.detail.value });
  },

  async activate() {
    const code = (this.data.code || '').trim();
    if (!code) {
      wx.showToast({ title: '请输入管理员激活码', icon: 'none' });
      return;
    }
    this.setData({ activating: true });
    const res = await S.claimAdmin(code);
    this.setData({ activating: false });
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    this.setData({ code: '' });
    wx.showToast({ title: '管理员权限已激活', icon: 'success' });
    await this.load();
  },

  switchTab(event) {
    this.setData({ tab: event.currentTarget.dataset.tab });
  },

  pickStatus(event) {
    this.setData({ statusFilter: event.currentTarget.dataset.value });
  },

  approve(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '审核通过并上架',
      content: '通过后该陪诊师将立即上架至「找陪诊师」，可被用户检索与预约。',
      success: async res => {
        if (!res.confirm) return;
        const out = await S.approveRegistration(id);
        if (out.error) {
          wx.showToast({ title: messageOf(out.error), icon: 'none' });
          return;
        }
        wx.showToast({ title: '审核通过，已上架', icon: 'success' });
        await this.load();
      },
    });
  },

  reject(event) {
    const id = event.currentTarget.dataset.id;
    const canEdit = wx.canIUse('showModal.object.editable');
    wx.showModal({
      title: '驳回入驻申请',
      editable: canEdit,
      placeholderText: '填写驳回理由（选填）',
      content: canEdit ? '' : '确认驳回该陪诊师入驻申请？',
      success: async res => {
        if (!res.confirm) return;
        const out = await S.rejectRegistration(id, canEdit ? res.content : '');
        if (out.error) {
          wx.showToast({ title: messageOf(out.error), icon: 'none' });
          return;
        }
        wx.showToast({ title: '已驳回申请', icon: 'success' });
        await this.load();
      },
    });
  },

  deleteCompanion(event) {
    const id = event.currentTarget.dataset.id;
    const name = event.currentTarget.dataset.name || '该陪诊师';
    wx.showModal({
      title: '删除陪诊师',
      content: '确认从「找陪诊师」中移除「' + name + '」？入驻陪诊师将同步下架对应申请，系统预置陪诊师仅从展示中隐藏，可在下方恢复。',
      confirmColor: '#e11d48',
      success: async res => {
        if (!res.confirm) return;
        const out = await S.deleteCompanion(id);
        if (out.error) {
          wx.showToast({ title: messageOf(out.error), icon: 'none' });
          return;
        }
        wx.showToast({ title: '已删除陪诊师', icon: 'success' });
        await this.load();
      },
    });
  },

  restoreCompanion(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '恢复陪诊师',
      content: '确认重新上架该陪诊师？',
      success: async res => {
        if (!res.confirm) return;
        const out = await S.restoreCompanion(id);
        if (out.error) {
          wx.showToast({ title: messageOf(out.error), icon: 'none' });
          return;
        }
        wx.showToast({ title: '已恢复上架', icon: 'success' });
        await this.load();
      },
    });
  },

  viewCompanion(event) {
    wx.navigateTo({ url: '/pages/companion-detail/companion-detail?id=' + event.currentTarget.dataset.id });
  },
});
