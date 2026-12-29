const S = require('../../utils/store');

const STATUS = {
  pending: { label: '待服务', cls: 'status-pending' },
  active: { label: '服务中', cls: 'status-active' },
  done: { label: '已完成', cls: 'status-done' },
  cancelled: { label: '已取消', cls: 'status-cancelled' },
};
const TABS = [
  { key: 'all', text: '全部' },
  { key: 'pending', text: '待服务' },
  { key: 'active', text: '服务中' },
  { key: 'done', text: '已完成' },
  { key: 'cancelled', text: '已取消' },
];

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: { tabs: TABS, activeTab: 'all', list: [] },

  async onShow() {
    await this.load();
  },

  async switchTab(event) {
    this.setData({ activeTab: event.currentTarget.dataset.value });
    await this.load();
  },

  async load() {
    const res = await S.getOrders();
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    const all = res.data || [];
    const tabs = TABS.map(t => Object.assign({}, t, {
      count: t.key === 'all' ? all.length : all.filter(o => o.status === t.key).length,
    }));
    const key = this.data.activeTab;
    const list = (key === 'all' ? all : all.filter(o => o.status === key)).map(o => {
      const st = STATUS[o.status] || STATUS.pending;
      return Object.assign({}, o, { statusLabel: st.label, statusClass: st.cls });
    });
    this.setData({ tabs, list });
  },

  goDetail(event) {
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + event.currentTarget.dataset.id });
  },

  goCompanions() {
    wx.switchTab({ url: '/pages/companions/companions' });
  },

  async advance(event) {
    const id = event.currentTarget.dataset.id;
    const res = await S.getOrder(id);
    if (res.error || !res.data) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    const o = res.data;
    const next = o.status === 'pending' ? 'active' : o.status === 'active' ? 'done' : null;
    if (!next) return;
    const updated = await S.setOrderStatus(id, next);
    if (updated.error) {
      wx.showToast({ title: messageOf(updated.error), icon: 'none' });
      return;
    }
    wx.showToast({ title: next === 'active' ? '已开始服务' : '服务已完成', icon: 'success' });
    await this.load();
  },

  confirmCancel(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认取消订单',
      content: '取消后本次预约将失效。',
      success: async res => {
        if (res.confirm) {
          const out = await S.setOrderStatus(id, 'cancelled');
          if (out.error) {
            wx.showToast({ title: messageOf(out.error), icon: 'none' });
            return;
          }
          wx.showToast({ title: '订单已取消', icon: 'none' });
          await this.load();
        }
      },
    });
  },
});
