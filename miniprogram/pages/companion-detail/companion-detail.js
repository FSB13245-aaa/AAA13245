const S = require('../../utils/store');
const D = require('../../utils/data');

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: { c: null },

  onLoad(options) {
    this.id = options.id;
  },

  async onShow() {
    await this.load();
  },

  async load() {
    const res = await S.getCompanion(this.id);
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    const favRes = await S.getFavorites();
    if (favRes.error) {
      wx.showToast({ title: messageOf(favRes.error), icon: 'none' });
      return;
    }
    const c = Object.assign({}, res.data);
    c.fav = (favRes.data || []).indexOf(c.id) >= 0;
    c.deptText = c.depts.join(' / ');
    c.serviceList = c.services.map(name => {
      const svc = D.SERVICE_TYPES.find(s => s.name === name);
      return { name, price: svc ? S.calcPrice(c, svc.key) : c.price };
    });
    this.setData({ c });
  },

  async toggleFav() {
    const res = await S.toggleFavorite(this.id);
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    await this.load();
  },

  goBooking(event) {
    wx.navigateTo({ url: '/pages/booking/booking?companionId=' + event.currentTarget.dataset.id });
  },
});
