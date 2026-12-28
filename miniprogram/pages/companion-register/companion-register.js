const S = require('../../utils/store');
const D = require('../../utils/data');

function toOptions(items) {
  return items.map(name => ({ name, selected: false }));
}

Page({
  data: {
    tab: 'form',
    qualifications: D.REGISTER_QUALIFICATIONS,
    hospitals: toOptions(D.HOSPITALS),
    depts: toOptions(D.DEPARTMENTS),
    services: toOptions(D.SERVICE_TYPES.map(s => s.name)),
    form: {
      name: '',
      phone: '',
      idCard: '',
      qualification: '',
      qualificationIndex: 0,
      years: '',
      price: '',
      intro: '',
      agreement: false,
    },
    error: '',
    registrations: [],
  },

  onShow() {
    this.load();
  },

  load() {
    const regs = S.getRegistrations().data || [];
    const companions = S.getCompanions().data || [];
    const list = regs.map(r => {
      const companion = companions.find(c => c.registrationId === r.id) || null;
      return Object.assign({}, r, {
        avatarText: Array.from(r.name)[0] || '陪',
        statusText: D.REGISTER_STATUS[r.status] || r.status,
        canWithdraw: r.status === 'pending',
        canApprove: r.status === 'pending',
        companionId: companion ? companion.id : '',
        hospitalText: r.hospitals.join(' / '),
        deptText: r.depts.join(' / '),
        serviceText: r.services.join(' / '),
      });
    });
    this.setData({ registrations: list });
  },

  switchTab(event) {
    this.setData({ tab: event.currentTarget.dataset.tab, error: '' });
    this.load();
  },

  onInput(event) {
    const field = event.currentTarget.dataset.field;
    const form = Object.assign({}, this.data.form, { [field]: event.detail.value });
    this.setData({ form, error: '' });
  },

  onQualificationPicker(event) {
    const idx = Number(event.detail.value);
    const form = Object.assign({}, this.data.form, {
      qualificationIndex: idx,
      qualification: D.REGISTER_QUALIFICATIONS[idx] || '',
    });
    this.setData({ form, error: '' });
  },

  toggleOption(event) {
    const group = event.currentTarget.dataset.group;
    const idx = Number(event.currentTarget.dataset.index);
    const list = this.data[group].map((item, i) => (i === idx ? Object.assign({}, item, { selected: !item.selected }) : item));
    this.setData({ [group]: list, error: '' });
  },

  toggleAgreement() {
    const form = Object.assign({}, this.data.form, { agreement: !this.data.form.agreement });
    this.setData({ form, error: '' });
  },

  submit() {
    const f = this.data.form;
    const payload = {
      name: f.name,
      phone: f.phone,
      idCard: f.idCard,
      qualification: f.qualification,
      years: f.years,
      price: f.price,
      intro: f.intro,
      agreement: f.agreement,
      hospitals: this.data.hospitals.filter(x => x.selected).map(x => x.name),
      depts: this.data.depts.filter(x => x.selected).map(x => x.name),
      services: this.data.services.filter(x => x.selected).map(x => x.name),
    };
    const res = S.submitCompanionRegistration(payload);
    if (res.error) {
      this.setData({ error: res.error });
      wx.showToast({ title: res.error, icon: 'none' });
      return;
    }
    wx.showToast({ title: '申请已提交，等待审核', icon: 'success' });
    this.setData({
      tab: 'mine',
      error: '',
      form: {
        name: '', phone: '', idCard: '', qualification: '', qualificationIndex: 0,
        years: '', price: '', intro: '', agreement: false,
      },
      hospitals: toOptions(D.HOSPITALS),
      depts: toOptions(D.DEPARTMENTS),
      services: toOptions(D.SERVICE_TYPES.map(s => s.name)),
    });
    this.load();
  },

  withdraw(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '撤回入驻申请',
      content: '撤回后本次申请将失效，可重新填写资料提交。',
      success: res => {
        if (!res.confirm) return;
        const out = S.withdrawRegistration(id);
        if (out.error) {
          wx.showToast({ title: out.error, icon: 'none' });
          return;
        }
        wx.showToast({ title: '已撤回申请', icon: 'success' });
        this.load();
      },
    });
  },

  approve(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '模拟审核通过',
      content: '演示版可模拟平台资质审核：通过后该陪诊师将上架至「找陪诊师」，并支持被预约。',
      success: res => {
        if (!res.confirm) return;
        const out = S.approveRegistration(id);
        if (out.error) {
          wx.showToast({ title: out.error, icon: 'none' });
          return;
        }
        wx.showToast({ title: '审核通过并已上架', icon: 'success' });
        this.load();
      },
    });
  },

  viewCompanion(event) {
    wx.navigateTo({ url: '/pages/companion-detail/companion-detail?id=' + event.currentTarget.dataset.id });
  },

  goCompanions() {
    wx.switchTab({ url: '/pages/companions/companions' });
  },
});
