const S = require('../../utils/store');
const D = require('../../utils/data');

Page({
  data: {
    patients: [],
    reports: [],
    hospitals: D.HOSPITALS,
    genders: ['女', '男'],
    patientNames: [],
    showAddPatient: false,
    showAddReport: false,
    pForm: { name: '', gender: '女', genderIndex: 0, age: '', relation: '家人', history: '无', allergy: '无' },
    rForm: { title: '', patient: '', patientIndex: 0, hospital: D.HOSPITALS[0], hospitalIndex: 0, note: '' },
  },

  onShow() {
    this.load();
  },

  load() {
    const patients = (S.getPatients().data || []).map(p =>
      Object.assign({}, p, { firstChar: p.name.charAt(0) })
    );
    this.setData({
      patients,
      reports: S.getReports().data || [],
      patientNames: patients.map(p => p.name),
    });
  },

  openAddPatient() {
    this.setData({ showAddPatient: true });
  },

  openAddReport() {
    const names = this.data.patientNames;
    const rForm = Object.assign({}, this.data.rForm, {
      patient: names[0] || '', patientIndex: 0,
      hospital: D.HOSPITALS[0], hospitalIndex: 0,
    });
    this.setData({ showAddReport: true, rForm });
  },

  closeModal() {
    this.setData({ showAddPatient: false, showAddReport: false });
  },

  noop() {},

  onInput(event) {
    const form = Object.assign({}, this.data[event.currentTarget.dataset.form]);
    form[event.currentTarget.dataset.field] = event.detail.value;
    const update = {};
    update[event.currentTarget.dataset.form] = form;
    this.setData(update);
  },

  onPicker(event) {
    const key = event.currentTarget.dataset.form;
    const field = event.currentTarget.dataset.field;
    const idx = Number(event.detail.value);
    const form = Object.assign({}, this.data[key]);
    if (key === 'pForm' && field === 'gender') {
      form.gender = this.data.genders[idx];
      form.genderIndex = idx;
    } else if (key === 'rForm' && field === 'patient') {
      form.patient = this.data.patientNames[idx];
      form.patientIndex = idx;
    } else if (key === 'rForm' && field === 'hospital') {
      form.hospital = D.HOSPITALS[idx];
      form.hospitalIndex = idx;
    }
    const update = {};
    update[key] = form;
    this.setData(update);
  },

  savePatient() {
    const f = this.data.pForm;
    if (!f.name.trim()) {
      wx.showToast({ title: '请输入就诊人姓名', icon: 'none' });
      return;
    }
    const res = S.addPatient(f);
    if (res.error) {
      wx.showToast({ title: res.error, icon: 'none' });
      return;
    }
    this.setData({ showAddPatient: false, pForm: { name: '', gender: '女', genderIndex: 0, age: '', relation: '家人', history: '无', allergy: '无' } });
    wx.showToast({ title: '就诊人已添加', icon: 'success' });
    this.load();
  },

  saveReport() {
    const f = this.data.rForm;
    if (!f.title.trim()) {
      wx.showToast({ title: '请输入资料标题', icon: 'none' });
      return;
    }
    const res = S.addReport(f);
    if (res.error) {
      wx.showToast({ title: res.error, icon: 'none' });
      return;
    }
    this.setData({ showAddReport: false, rForm: Object.assign({}, this.data.rForm, { title: '', note: '' }) });
    wx.showToast({ title: '资料已保存', icon: 'success' });
    this.load();
  },
});
