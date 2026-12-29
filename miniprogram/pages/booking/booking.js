const S = require('../../utils/store');
const D = require('../../utils/data');

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: {
    serviceTypes: D.SERVICE_TYPES,
    companions: [],
    hospitalCities: D.HOSPITAL_GROUPS.map(g => g.city),
    cityHospitals: D.HOSPITAL_GROUPS[0].hospitals,
    departments: D.DEPARTMENTS,
    slots: D.TIME_SLOTS,
    dates: S.dateOptions(7),
    patientLabels: [],
    chosenCompanion: null,
    basePrice: 158,
    extra: 0,
    extraText: '+0',
    price: 158,
    serviceName: '半日陪诊',
    error: '',
    form: {},
  },

  async onLoad(options) {
    const compRes = await S.getCompanions();
    if (compRes.error) {
      wx.showToast({ title: messageOf(compRes.error), icon: 'none' });
      return;
    }
    this.setData({ companions: compRes.data || [] });
    const patientsRes = await S.getPatients();
    if (patientsRes.error) {
      wx.showToast({ title: messageOf(patientsRes.error), icon: 'none' });
      return;
    }
    const patients = patientsRes.data || [];
    const patientIndex = 0;
    const serviceKey = options.serviceKey || 'half_day';
    const svc = D.SERVICE_TYPES.find(s => s.key === serviceKey) || D.SERVICE_TYPES[0];
    const companionId = options.companionId || '';
    const form = {
      serviceKey: svc.key,
      companionId,
      cityIndex: 0,
      hospital: D.HOSPITAL_GROUPS[0].hospitals[0],
      hospitalIndex: 0,
      department: D.DEPARTMENTS[0],
      departmentIndex: 0,
      date: D.dateStr(1),
      slot: D.TIME_SLOTS[0],
      patientName: patients[0] ? patients[0].name : '',
      patientIndex,
      note: '',
    };
    this.setData({
      form,
      patientLabels: patients.map(p => p.name + '（' + p.relation + ' · ' + p.age + '岁）'),
    });
    await this.recalc();
  },

  async pick(event) {
    const field = event.currentTarget.dataset.field;
    const value = event.currentTarget.dataset.value;
    const form = Object.assign({}, this.data.form);
    form[field] = value;
    this.setData({ form, error: '' });
    await this.recalc();
  },

  async onPicker(event) {
    const field = event.currentTarget.dataset.field;
    const idx = Number(event.detail.value);
    const form = Object.assign({}, this.data.form);
    if (field === 'city') {
      const list = D.HOSPITAL_GROUPS[idx] ? D.HOSPITAL_GROUPS[idx].hospitals : D.HOSPITAL_GROUPS[0].hospitals;
      form.cityIndex = idx;
      form.hospital = list[0];
      form.hospitalIndex = 0;
      this.setData({ cityHospitals: list });
    } else if (field === 'hospital') {
      form.hospital = this.data.cityHospitals[idx];
      form.hospitalIndex = idx;
    } else if (field === 'department') {
      form.department = D.DEPARTMENTS[idx];
      form.departmentIndex = idx;
    } else if (field === 'patient') {
      const patientsRes = await S.getPatients();
      if (patientsRes.error) {
        wx.showToast({ title: messageOf(patientsRes.error), icon: 'none' });
        return;
      }
      const patients = patientsRes.data || [];
      form.patientName = patients[idx] ? patients[idx].name : '';
      form.patientIndex = idx;
    }
    this.setData({ form, error: '' });
  },

  onInput(event) {
    const form = Object.assign({}, this.data.form);
    form[event.currentTarget.dataset.field] = event.detail.value;
    this.setData({ form });
  },

  async recalc() {
    const form = this.data.form;
    const c = (this.data.companions || []).find(x => x.id === form.companionId) || null;
    const svc = D.SERVICE_TYPES.find(s => s.key === form.serviceKey) || D.SERVICE_TYPES[0];
    const basePrice = c ? c.price : 158;
    const price = Math.max(39, basePrice + svc.extra);
    this.setData({
      chosenCompanion: c,
      serviceName: svc.name,
      basePrice,
      extra: svc.extra,
      extraText: (svc.extra >= 0 ? '+' : '') + svc.extra,
      price,
    });
  },

  async submit() {
    const form = this.data.form;
    if (!form.hospital || !form.department || !form.date || !form.slot || !form.patientName) {
      this.setData({ error: '请完整选择就诊信息后再提交' });
      return;
    }
    const res = await S.createOrder(form);
    if (res.error) {
      this.setData({ error: messageOf(res.error) });
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    wx.showToast({ title: '预约成功', icon: 'success' });
    wx.redirectTo({ url: '/pages/order-detail/order-detail?id=' + res.data.id });
  },
});
