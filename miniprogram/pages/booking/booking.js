const S = require('../../utils/store');
const D = require('../../utils/data');

Page({
  data: {
    serviceTypes: D.SERVICE_TYPES,
    companions: S.getCompanions().data,
    hospitals: D.HOSPITALS,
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

  onLoad(options) {
    this.setData({ companions: S.getCompanions().data });
    const patients = S.getPatients().data || [];
    const patientIndex = 0;
    const serviceKey = options.serviceKey || 'half_day';
    const svc = D.SERVICE_TYPES.find(s => s.key === serviceKey) || D.SERVICE_TYPES[0];
    const companionId = options.companionId || '';
    const form = {
      serviceKey: svc.key,
      companionId,
      hospital: D.HOSPITALS[0],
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
    this.recalc();
  },

  pick(event) {
    const field = event.currentTarget.dataset.field;
    const value = event.currentTarget.dataset.value;
    const form = Object.assign({}, this.data.form);
    form[field] = value;
    this.setData({ form, error: '' });
    this.recalc();
  },

  onPicker(event) {
    const field = event.currentTarget.dataset.field;
    const idx = Number(event.detail.value);
    const form = Object.assign({}, this.data.form);
    if (field === 'hospital') {
      form.hospital = D.HOSPITALS[idx];
      form.hospitalIndex = idx;
    } else if (field === 'department') {
      form.department = D.DEPARTMENTS[idx];
      form.departmentIndex = idx;
    } else if (field === 'patient') {
      const patients = S.getPatients().data || [];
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

  recalc() {
    const form = this.data.form;
    const c = S.getCompanions().data.find(x => x.id === form.companionId) || null;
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

  submit() {
    const form = this.data.form;
    if (!form.hospital || !form.department || !form.date || !form.slot || !form.patientName) {
      this.setData({ error: '请完整选择就诊信息后再提交' });
      return;
    }
    const res = S.createOrder(form);
    if (res.error) {
      this.setData({ error: res.error });
      return;
    }
    wx.showToast({ title: '预约成功', icon: 'success' });
    wx.redirectTo({ url: '/pages/order-detail/order-detail?id=' + res.data.id });
  },
});
