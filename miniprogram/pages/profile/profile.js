const S = require('../../utils/store');
const { cloud } = require('../../utils/cloud');

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: {
    profile: { nickname: '安心用户', member: '健康守护会员', phone: '' },
    avatarText: '安',
    isAdmin: false,
    stats: { orders: 0, favorites: 0, patients: 0 },
    showEdit: false,
    nickInput: '',
    menuGroups: [
      {
        key: 'service',
        items: [
          { key: 'orders', text: '我的订单', icon: '📋', path: '/pages/orders/orders', tab: true },
          { key: 'patients', text: '就诊人与就诊资料', icon: '👥', path: '/pages/patients/patients' },
          { key: 'favorites', text: '我的收藏', icon: '❤️', path: '/pages/companions/companions', tab: true },
          { key: 'register', text: '陪诊师入驻注册', icon: '🧑‍⚕️', path: '/pages/companion-register/companion-register' },
          { key: 'admin', text: '管理员中心', icon: '🛡️', path: '/pages/admin/admin' },
        ],
      },
      {
        key: 'system',
        items: [
          { key: 'guarantee', text: '服务保障与说明', icon: '🛡️', path: '' },
          { key: 'signout', text: '退出登录', icon: '🚪', path: '' },
        ],
      },
    ],
  },

  async onShow() {
    await this.load();
  },

  async load() {
    const pRes = await S.getProfile();
    if (pRes.error) {
      wx.showToast({ title: messageOf(pRes.error), icon: 'none' });
      return;
    }
    const oRes = await S.getOrders();
    const ptRes = await S.getPatients();
    const fRes = await S.getFavorites();
    const rRes = await S.getMyRegistrations();
    const aRes = await S.isAdmin();
    if (oRes.error || ptRes.error || fRes.error || rRes.error) {
      wx.showToast({ title: messageOf(oRes.error || ptRes.error || fRes.error || rRes.error), icon: 'none' });
      return;
    }
    const profile = pRes.data || { nickname: '安心用户' };
    const orders = oRes.data || [];
    const patients = ptRes.data || [];
    const favorites = fRes.data || [];
    const registrations = rRes.data || [];
    const isAdmin = !aRes.error && !!aRes.data;
    const groups = this.data.menuGroups.map(g => ({
      key: g.key,
      items: g.items.map(i => Object.assign({}, i, {
        extra: i.key === 'orders' ? orders.length + ' 笔'
          : i.key === 'patients' ? patients.length + ' 人'
          : i.key === 'favorites' ? favorites.length + ' 位'
          : i.key === 'register' ? (registrations.length ? registrations.length + ' 条申请' : '申请入驻')
          : i.key === 'admin' ? (isAdmin ? '审核 / 下架' : '激活入口') : '',
      })),
    }));
    this.setData({
      profile,
      isAdmin,
      avatarText: Array.from(profile.nickname || '?')[0] || '?',
      stats: { orders: orders.length, favorites: favorites.length, patients: patients.length },
      menuGroups: groups,
    });
  },

  async handleMenuTap(event) {
    const key = event.currentTarget.dataset.key;
    const path = event.currentTarget.dataset.path;
    if (key === 'guarantee') {
      wx.showModal({
        title: '安心陪诊 · 服务保障',
        content: '陪诊师实名认证与健康资质核验；服务进度可追踪；医嘱与报告拍照回传；费用透明，演示版不产生真实扣款。',
        showCancel: false,
      });
      return;
    }
    if (key === 'signout') {
      const res = await cloud.auth.signOut();
      if (res.error) {
        wx.showToast({ title: messageOf(res.error), icon: 'none' });
        return;
      }
      getApp().resetSession();
      wx.reLaunch({ url: '/pages/login/login' });
      return;
    }
    if (!path) return;
    if (key === 'favorites') {
      wx.setStorageSync('pz_fav_only', true);
    }
    if (key === 'orders' || key === 'favorites') {
      wx.switchTab({ url: path, fail: () => wx.showToast({ title: '页面暂未开放', icon: 'none' }) });
      return;
    }
    wx.navigateTo({ url: path, fail: () => wx.showToast({ title: '页面暂未开放', icon: 'none' }) });
  },

  editProfile() {
    this.setData({ showEdit: true, nickInput: this.data.profile.nickname });
  },

  closeEdit() {
    this.setData({ showEdit: false });
  },

  noop() {},

  onNickInput(event) {
    this.setData({ nickInput: event.detail.value });
  },

  async saveProfile() {
    const name = (this.data.nickInput || '').trim();
    if (!name) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
      return;
    }
    const profile = Object.assign({}, this.data.profile, { nickname: name });
    const res = await S.setProfile(profile);
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    this.setData({ showEdit: false });
    wx.showToast({ title: '资料已更新', icon: 'success' });
    await this.load();
  },

  resetDemo() {
    wx.showModal({
      title: '重置我的云端数据',
      content: '将清空当前账号的云端订单、就诊人、报告、收藏与入驻申请记录，且不可恢复。',
      success: async res => {
        if (res.confirm) {
          const out = await S.resetDemo();
          if (out.error) {
            wx.showToast({ title: messageOf(out.error), icon: 'none' });
            return;
          }
          wx.showToast({ title: '已重置', icon: 'success' });
          await this.load();
        }
      },
    });
  },
});
