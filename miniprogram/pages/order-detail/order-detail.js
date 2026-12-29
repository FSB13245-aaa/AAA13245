const S = require('../../utils/store');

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
  data: { order: null, info: [] },

  onLoad(options) {
    this.id = options.id;
  },

  async onShow() {
    await this.load();
  },

  async load() {
    const res = await S.getOrder(this.id);
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    const o = res.data;
    const st = STATUS[o.status] || STATUS.pending;
    this.setData({
      order: Object.assign({}, o, { statusLabel: st.label, statusClass: st.cls }),
      info: [
        { label: '服务类型', value: o.serviceName },
        { label: '就诊医院', value: o.hospital },
        { label: '就诊科室', value: o.department },
        { label: '就诊日期', value: o.date },
        { label: '服务时段', value: o.slot },
        { label: '就诊人', value: o.patientName },
        { label: '备注', value: o.note || '无' },
        { label: '下单时间', value: o.createdAt },
      ],
    });
  },

  async advance() {
    const res = await S.getOrder(this.id);
    if (res.error || !res.data) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    const o = res.data;
    const next = o.status === 'pending' ? 'active' : o.status === 'active' ? 'done' : null;
    if (!next) return;
    const updated = await S.setOrderStatus(this.id, next);
    if (updated.error) {
      wx.showToast({ title: messageOf(updated.error), icon: 'none' });
      return;
    }
    wx.showToast({ title: next === 'active' ? '已开始服务' : '服务已完成', icon: 'success' });
    await this.load();
  },

  confirmCancel() {
    wx.showModal({
      title: '确认取消订单',
      content: '取消后本次预约将失效。',
      success: async res => {
        if (res.confirm) {
          const out = await S.setOrderStatus(this.id, 'cancelled');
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

  contact() {
    wx.showToast({ title: '已通知陪诊师联系您', icon: 'none' });
  },
});
