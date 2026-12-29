Page({
  async onLoad() {
    const app = getApp();
    const res = await app.ensureSession();
    if (!res.error && res.data) {
      wx.switchTab({ url: '/pages/index/index' });
    }
  },

  async onSignedIn() {
    getApp().resetSession();
    wx.switchTab({ url: '/pages/index/index' });
  },
});
