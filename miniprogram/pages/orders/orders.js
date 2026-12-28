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

Page({
  data: { tabs: TABS, activeTab: 'all', list: [] },

  onShow() {
    this.load();
  },

  switchTab(event) {
    this.setData({ activeTab: event.currentTarget.dataset.value });
    this.load();
  },

  load() {
    const all = S.getOrders().data || [];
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

  advance(event) {
    const id = event.currentTarget.dataset.id;
    const o = S.getOrder(id).data;
    if (!o) return;
    const next = o.status === 'pending' ? 'active' : o.status === 'active' ? 'done' : null;
    if (!next) return;
    S.setOrderStatus(id, next);
    wx.showToast({ title: next === 'active' ? '已开始服务' : '服务已完成', icon: 'success' });
    this.load();
  },

  confirmCancel(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '确认取消订单',
      content: '取消后本次预约将失效，演示数据可在「我的」中重置。',
      success: res => {
        if (res.confirm) {
          S.setOrderStatus(id, 'cancelled');
          wx.showToast({ title: '订单已取消', icon: 'none' });
          this.load();
        }
      },
    });
  },
});
