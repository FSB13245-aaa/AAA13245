const S = require('../../utils/store');
const D = require('../../utils/data');

Page({
  data: { c: null },

  onLoad(options) {
    this.id = options.id;
  },

  onShow() {
    const res = S.getCompanion(this.id);
    if (res.error) {
      wx.showToast({ title: res.error, icon: 'none' });
      return;
    }
    const c = Object.assign({}, res.data);
    c.fav = S.getFavorites().indexOf(c.id) >= 0;
    c.deptText = c.depts.join(' / ');
    c.serviceList = c.services.map(name => {
      const svc = D.SERVICE_TYPES.find(s => s.name === name);
      return { name, price: svc ? S.calcPrice(c, svc.key) : c.price };
    });
    this.setData({ c });
  },

  toggleFav() {
    S.toggleFavorite(this.id);
    this.onShow();
  },

  goBooking(event) {
    wx.navigateTo({ url: '/pages/booking/booking?companionId=' + event.currentTarget.dataset.id });
  },
});
