const S = require('../../utils/store');
const D = require('../../utils/data');

const STATUS = {
  pending: { label: '待服务', cls: 'status-pending' },
  active: { label: '服务中', cls: 'status-active' },
  done: { label: '已完成', cls: 'status-done' },
  cancelled: { label: '已取消', cls: 'status-cancelled' },
};

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: {
    quick: [
      { key: 'half_day', name: '全程陪诊', icon: '⏰', cls: '' },
      { key: 'report', name: '代取报告', icon: '📄', cls: 'blue' },
      { key: 'admit', name: '代办入院', icon: '🛏️', cls: 'warm' },
      { key: 'medicine', name: '送药上门', icon: '💊', cls: 'purple' },
    ],
    nextOrder: null,
    picks: [],
  },

  async onShow() {
    await this.load();
  },

  async load() {
    const ordersRes = await S.getOrders();
    if (ordersRes.error) {
      wx.showToast({ title: messageOf(ordersRes.error), icon: 'none' });
      return;
    }
    const favRes = await S.getFavorites();
    if (favRes.error) {
      wx.showToast({ title: messageOf(favRes.error), icon: 'none' });
      return;
    }
    const orders = (ordersRes.data || []).map(o => {
      const st = STATUS[o.status] || STATUS.pending;
      return Object.assign({}, o, { statusLabel: st.label, statusClass: st.cls });
    });
    const upcoming = orders.filter(o => o.status === 'pending' || o.status === 'active')
      .sort((a, b) => a.date.localeCompare(b.date));
    const fav = favRes.data || [];
    const picks = D.COMPANIONS.slice(0, 3).map(c =>
      Object.assign({}, c, { fav: fav.indexOf(c.id) >= 0 })
    );
    this.setData({ nextOrder: upcoming[0] || null, picks });
  },

  goBooking(event) {
    wx.navigateTo({ url: '/pages/booking/booking?serviceKey=' + event.currentTarget.dataset.service });
  },

  goTab(event) {
    wx.switchTab({ url: '/pages/' + event.currentTarget.dataset.tab + '/' + event.currentTarget.dataset.tab });
  },

  goCompanion(event) {
    wx.navigateTo({ url: '/pages/companion-detail/companion-detail?id=' + event.currentTarget.dataset.id });
  },

  goOrder(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id });
  },

  async toggleFav(event) {
    const res = await S.toggleFavorite(event.currentTarget.dataset.id);
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    await this.load();
  },
});
