const S = require('../../utils/store');
const D = require('../../utils/data');

function toOptions(items) {
  return items.map(name => ({ name, selected: false }));
}

function buildHospitalGroups() {
  return D.HOSPITAL_GROUPS.map(g => ({ city: g.city, items: toOptions(g.hospitals) }));
}

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: {
    tab: 'form',
    qualifications: D.REGISTER_QUALIFICATIONS,
    hospitalCities: D.HOSPITAL_GROUPS.map(g => g.city),
    hospitalCityIndex: 0,
    hospitalGroups: buildHospitalGroups(),
    hospitals: toOptions(D.HOSPITAL_GROUPS[0].hospitals),
    selectedHospitalCount: 0,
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

  async onShow() {
    await this.load();
  },

  async load() {
    const rRes = await S.getMyRegistrations();
    if (rRes.error) {
      wx.showToast({ title: messageOf(rRes.error), icon: 'none' });
      return;
    }
    const cRes = await S.getCompanions();
    if (cRes.error) {
      wx.showToast({ title: messageOf(cRes.error), icon: 'none' });
      return;
    }
    const regs = rRes.data || [];
    const companions = cRes.data || [];
    const list = regs.map(r => {
      const companion = companions.find(c => c.registrationId === r.id) || null;
      return Object.assign({}, r, {
        avatarText: Array.from(r.name)[0] || '陪',
        statusText: D.REGISTER_STATUS[r.status] || r.status,
        canWithdraw: r.status === 'pending',
        companionId: companion ? companion.id : '',
        hospitalText: r.hospitals.join(' / '),
        deptText: r.depts.join(' / '),
        serviceText: r.services.join(' / '),
        reviewNote: r.reviewNote || '',
      });
    });
    this.setData({ registrations: list });
  },

  async switchTab(event) {
    this.setData({ tab: event.currentTarget.dataset.tab, error: '' });
    await this.load();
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

  onHospitalCityPicker(event) {
    const idx = Number(event.detail.value);
    const groups = this.data.hospitalGroups;
    this.setData({
      hospitalCityIndex: idx,
      hospitals: groups[idx] ? groups[idx].items : [],
      error: '',
    });
  },

  toggleOption(event) {
    const group = event.currentTarget.dataset.group;
    if (group === 'hospitals') {
      const idx = Number(event.currentTarget.dataset.index);
      const groups = this.data.hospitalGroups.map((g, gi) => gi === this.data.hospitalCityIndex
        ? Object.assign({}, g, {
          items: g.items.map((item, i) => (i === idx ? Object.assign({}, item, { selected: !item.selected }) : item)),
        })
        : g);
      const selectedHospitalCount = groups.reduce((sum, g) => sum + g.items.filter(x => x.selected).length, 0);
      this.setData({
        hospitalGroups: groups,
        hospitals: groups[this.data.hospitalCityIndex].items,
        selectedHospitalCount,
        error: '',
      });
      return;
    }
    const idx = Number(event.currentTarget.dataset.index);
    const list = this.data[group].map((item, i) => (i === idx ? Object.assign({}, item, { selected: !item.selected }) : item));
    this.setData({ [group]: list, error: '' });
  },

  toggleAgreement() {
    const form = Object.assign({}, this.data.form, { agreement: !this.data.form.agreement });
    this.setData({ form, error: '' });
  },

  async submit() {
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
      hospitals: this.data.hospitalGroups.reduce((all, g) => all.concat(g.items), [])
        .filter(x => x.selected).map(x => x.name),
      depts: this.data.depts.filter(x => x.selected).map(x => x.name),
      services: this.data.services.filter(x => x.selected).map(x => x.name),
    };
    const res = await S.submitCompanionRegistration(payload);
    if (res.error) {
      const msg = messageOf(res.error);
      this.setData({ error: msg });
      wx.showToast({ title: msg, icon: 'none' });
      return;
    }
    wx.showToast({ title: '申请已提交，等待管理员审核', icon: 'success' });
    this.setData({
      tab: 'mine',
      error: '',
      form: {
        name: '', phone: '', idCard: '', qualification: '', qualificationIndex: 0,
        years: '', price: '', intro: '', agreement: false,
      },
      hospitalCityIndex: 0,
      hospitalGroups: buildHospitalGroups(),
      hospitals: toOptions(D.HOSPITAL_GROUPS[0].hospitals),
      selectedHospitalCount: 0,
      depts: toOptions(D.DEPARTMENTS),
      services: toOptions(D.SERVICE_TYPES.map(s => s.name)),
    });
    await this.load();
  },

  withdraw(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({
      title: '撤回入驻申请',
      content: '撤回后本次申请将失效，可重新填写资料提交。',
      success: async res => {
        if (!res.confirm) return;
        const out = await S.withdrawRegistration(id);
        if (out.error) {
          wx.showToast({ title: messageOf(out.error), icon: 'none' });
          return;
        }
        wx.showToast({ title: '已撤回申请', icon: 'success' });
        await this.load();
      },
    });
  },

  viewCompanion(event) {
    wx.navigateTo({ url: '/pages/companion-detail/companion-detail?id=' + event.currentTarget.dataset.id });
  },

  goAdmin() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },

  goCompanions() {
    wx.switchTab({ url: '/pages/companions/companions' });
  },
});
