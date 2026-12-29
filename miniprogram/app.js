const { cloud } = require('./utils/cloud');

try {
  require('@tencent-ai/workbuddy-analytics').init({ applicationId: 'wbapp_7kY9U6NH8j8yvL3hZgRd5l' });
} catch (_) {}

App({
  globalData: {
    appName: '安心陪诊',
  },

  ensureSession() {
    if (!this.sessionPromise) {
      this.sessionPromise = cloud.auth.getSession();
    }
    return this.sessionPromise;
  },

  resetSession() {
    this.sessionPromise = null;
  },

  async onShow() {
    const pages = getCurrentPages();
    const current = pages[pages.length - 1];
    if (current && current.route === 'pages/login/login') return;
    const res = await this.ensureSession();
    if (res.error || !res.data) {
      this.resetSession();
      wx.reLaunch({ url: '/pages/login/login' });
    }
  },
});
