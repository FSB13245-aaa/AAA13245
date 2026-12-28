const S = require('../../utils/store');

Page({
  data: {
    profile: { nickname: '安心用户', member: '健康守护会员', phone: '138****6612' },
    avatarText: '安',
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
        ],
      },
      {
        key: 'system',
        items: [
          { key: 'guarantee', text: '服务保障与说明', icon: '🛡️', path: '' },
        ],
      },
    ],
  },

  onShow() {
    this.load();
  },

  load() {
    const profile = S.getProfile();
    const orders = S.getOrders().data || [];
    const patients = S.getPatients().data || [];
    const favorites = S.getFavorites();
    const registrations = S.getRegistrations().data || [];
    const groups = this.data.menuGroups.map(g => ({
      key: g.key,
      items: g.items.map(i => Object.assign({}, i, {
        extra: i.key === 'orders' ? orders.length + ' 笔'
          : i.key === 'patients' ? patients.length + ' 人'
          : i.key === 'favorites' ? favorites.length + ' 位'
          : i.key === 'register' ? (registrations.length ? registrations.length + ' 条申请' : '申请入驻') : '',
      })),
    }));
    this.setData({
      profile,
      avatarText: Array.from(profile.nickname || '?')[0] || '?',
      stats: { orders: orders.length, favorites: favorites.length, patients: patients.length },
      menuGroups: groups,
    });
  },

  handleMenuTap(event) {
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

  saveProfile() {
    const name = (this.data.nickInput || '').trim();
    if (!name) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
      return;
    }
    const profile = Object.assign({}, this.data.profile, { nickname: name });
    S.setProfile(profile);
    this.setData({ showEdit: false });
    wx.showToast({ title: '资料已更新', icon: 'success' });
    this.load();
  },

  resetDemo() {
    wx.showModal({
      title: '重置演示数据',
      content: '将恢复初始订单、就诊人与资料记录，便于重新体验完整流程。',
      success: res => {
        if (res.confirm) {
          S.resetDemo();
          wx.showToast({ title: '已重置', icon: 'success' });
          this.load();
        }
      },
    });
  },
});
