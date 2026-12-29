const COMPANIONS = [
  {
    id: 'c1', name: '林静', title: '资深陪诊师 · 前三甲护士',
    avatar: '林', color: '#0d9488', rating: 4.9, visits: 1268, price: 168,
    years: 8, city: '市第一人民医院 / 市中心医院',
    depts: ['内科', '妇产科', '心内科'],
    tags: ['三甲护理经验', '耐心细致', '代取报告'],
    intro: '8 年三甲医院临床护理经验，熟悉门诊流程与检查科室动线，擅长陪同老人、孕产妇就诊，做事细致稳妥。',
    services: ['全程陪诊', '半日陪诊', '代取报告', '代办入院'],
    reviews: [
      { user: '王女士', text: '提前到院帮忙取号，全程引导做检查，老人一个人去真不放心，非常靠谱。', date: '2026-12-18' },
      { user: '陈先生', text: '对医院流程特别熟，省了我们两个小时排队时间。', date: '2026-12-10' },
    ],
  },
  {
    id: 'c2', name: '陈志远', title: '骨科康复陪诊师',
    avatar: '陈', color: '#2563eb', rating: 4.8, visits: 936, price: 148,
    years: 6, city: '市中心医院 / 市中医院',
    depts: ['骨科', '外科', '康复科'],
    tags: ['行动辅助', '轮椅接送', '康复取药'],
    intro: '专注骨科与康复科陪诊，熟悉无障碍通道与影像检查安排，可协助行动不便患者安全转运。',
    services: ['全程陪诊', '半日陪诊', '送药上门'],
    reviews: [
      { user: '刘阿姨', text: '扶着我去拍片、拿报告，每一步都很小心，人特别实在。', date: '2026-12-15' },
    ],
  },
  {
    id: 'c3', name: '苏晓梅', title: '母婴产科专属陪诊',
    avatar: '苏', color: '#e8797a', rating: 4.9, visits: 842, price: 188,
    years: 7, city: '市妇幼保健院 / 市第一人民医院',
    depts: ['妇产科', '儿科'],
    tags: ['产检陪伴', '建档代办', '温柔细心'],
    intro: '7 年产科陪诊经验，熟悉产检建档、NT、糖耐等流程，为准妈妈与宝宝提供安静细致的陪伴。',
    services: ['全程陪诊', '半日陪诊', '代办入院'],
    reviews: [
      { user: '赵女士', text: '产检建档一次搞定，还帮我把注意事项都记下来，太省心了。', date: '2026-12-20' },
    ],
  },
  {
    id: 'c4', name: '周明', title: '老年慢病陪诊师',
    avatar: '周', color: '#d97706', rating: 4.9, visits: 1520, price: 158,
    years: 10, city: '全市三甲医院',
    depts: ['内科', '心内科', '内分泌科'],
    tags: ['长辈陪护', '慢病随访', '用药提醒'],
    intro: '服务超过 1500 位长者，擅长陪伴高血压、糖尿病等慢病老人复诊，帮忙记录医嘱、整理用药清单。',
    services: ['全程陪诊', '半日陪诊', '代取报告', '送药上门'],
    reviews: [
      { user: '孙先生', text: '每周陪我爸复诊，医嘱记录得清清楚楚，比家里人还耐心。', date: '2026-12-21' },
    ],
  },
  {
    id: 'c5', name: '何佳宁', title: '就医代办服务师',
    avatar: '何', color: '#7c3aed', rating: 4.7, visits: 610, price: 98,
    years: 4, city: '全市医院',
    depts: ['全科', '内科', '检验科'],
    tags: ['代取报告', '代排队', '送药上门'],
    intro: '高效代办门诊缴费、报告打印、取药送药，适合时间紧张或只需单项协助的用户。',
    services: ['代取报告', '送药上门', '半日陪诊'],
    reviews: [
      { user: '吴女士', text: '上午委托取报告，中午就送到了，速度很快。', date: '2026-12-12' },
    ],
  },
  {
    id: 'c6', name: '赵玉兰', title: '中医肿瘤陪诊师',
    avatar: '赵', color: '#0f766e', rating: 4.9, visits: 730, price: 178,
    years: 9, city: '市中医院 / 市肿瘤医院',
    depts: ['中医科', '肿瘤科'],
    tags: ['问诊记录', '调理陪同', '情绪安抚'],
    intro: '熟悉中医辨证与肿瘤复诊流程，帮助整理病史资料、记录专家医嘱，给予患者温和的陪伴与支持。',
    services: ['全程陪诊', '半日陪诊', '代取报告'],
    reviews: [
      { user: '郑女士', text: '陪我妈妈看中医，把医嘱和煎药方法都记下来了，很暖心。', date: '2026-12-16' },
    ],
  },
];

const SERVICE_TYPES = [
  { key: 'half_day', name: '半日陪诊', desc: '陪同挂号、候诊、缴费与取药', extra: 0, icon: 'clock' },
  { key: 'full_day', name: '全程陪诊', desc: '全天陪同，含检查与午餐协助', extra: 70, icon: 'sun' },
  { key: 'report', name: '代取报告', desc: '代取纸质报告并拍照回传', extra: -60, icon: 'file' },
  { key: 'admit', name: '代办入院', desc: '协助办理住院手续与床位对接', extra: 30, icon: 'bed' },
  { key: 'medicine', name: '送药上门', desc: '代取药品并配送到家', extra: -80, icon: 'med' },
];

const HOSPITAL_GROUPS = [
  {
    city: '本地演示医院',
    hospitals: ['市第一人民医院', '市中心医院', '市妇幼保健院', '市中医院', '市肿瘤医院'],
  },
  {
    city: '重庆',
    hospitals: [
      '重庆医科大学附属第一医院',
      '重庆医科大学附属第二医院',
      '重庆医科大学附属儿童医院',
      '陆军军医大学第一附属医院（西南医院）',
      '陆军军医大学第二附属医院（新桥医院）',
      '重庆市人民医院',
      '重庆大学附属肿瘤医院',
      '重庆市妇幼保健院',
      '重庆市中医院',
    ],
  },
  {
    city: '广州',
    hospitals: [
      '中山大学附属第一医院',
      '中山大学孙逸仙纪念医院',
      '中山大学附属第三医院',
      '中山大学肿瘤防治中心',
      '广东省人民医院',
      '南方医科大学南方医院',
      '广州医科大学附属第一医院',
      '广州市第一人民医院',
      '广州市妇女儿童医疗中心',
      '广东省妇幼保健院',
    ],
  },
  {
    city: '成都',
    hospitals: [
      '四川大学华西医院',
      '四川大学华西第二医院',
      '四川大学华西口腔医院',
      '四川省人民医院',
      '西部战区总医院',
      '成都市第三人民医院',
      '成都市中西医结合医院',
      '成都市妇女儿童中心医院',
      '成都中医药大学附属医院',
    ],
  },
  {
    city: '贵州（贵阳 / 遵义）',
    hospitals: [
      '贵州省人民医院',
      '贵州医科大学附属医院',
      '贵州医科大学附属肿瘤医院',
      '遵义医科大学附属医院',
      '贵州中医药大学第一附属医院',
      '贵阳市第一人民医院',
      '贵州省妇幼保健院',
      '贵阳市妇幼保健院',
    ],
  },
];

const HOSPITALS = HOSPITAL_GROUPS.reduce((all, group) => all.concat(group.hospitals), []);
const DEPARTMENTS = ['内科', '心内科', '外科', '骨科', '妇产科', '儿科', '眼科', '中医科', '肿瘤科', '全科'];
const TIME_SLOTS = ['08:00-12:00 上午', '13:30-17:30 下午', '08:00-17:30 全天'];

const DEFAULT_PATIENTS = [
  { id: 'p1', name: '张桂芳', gender: '女', age: 68, phone: '138****6612', history: '高血压、2型糖尿病', allergy: '青霉素', relation: '母亲' },
  { id: 'p2', name: '李明', gender: '男', age: 35, phone: '139****2048', history: '无', allergy: '无', relation: '本人' },
];

const DEFAULT_REPORTS = [
  { id: 'r1', title: '血压与血糖复诊记录', patient: '张桂芳', hospital: '市第一人民医院', date: '2026-12-08', note: '血压 132/82，空腹血糖 6.4，医嘱继续原方案。' },
  { id: 'r2', title: '血常规检验报告', patient: '李明', hospital: '市中心医院', date: '2026-11-22', note: '各项指标正常。' },
];

function pad(n) {
  return n < 10 ? '0' + n : String(n);
}

function dateStr(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

function defaultOrders() {
  return [
    {
      id: 'OZ' + dateStr(0).replace(/-/g, '') + '01',
      companionId: 'c1', companionName: '林静', companionAvatar: '林', companionColor: '#0d9488',
      serviceKey: 'full_day', serviceName: '全程陪诊',
      hospital: '市第一人民医院', department: '心内科',
      date: dateStr(1), slot: '08:00-12:00 上午',
      patientName: '张桂芳', note: '需要协助取号与心电图检查',
      price: 238, status: 'pending', createdAt: dateStr(0) + ' 09:20',
      timeline: [
        { time: dateStr(0) + ' 09:20', text: '预约已提交，等待陪诊师确认', done: true },
        { time: '', text: '陪诊师已接单', done: false },
        { time: '', text: '到院陪同就诊', done: false },
        { time: '', text: '服务完成，报告已回传', done: false },
      ],
    },
    {
      id: 'OZ' + dateStr(-6).replace(/-/g, '') + '02',
      companionId: 'c4', companionName: '周明', companionAvatar: '周', companionColor: '#d97706',
      serviceKey: 'half_day', serviceName: '半日陪诊',
      hospital: '市中心医院', department: '内分泌科',
      date: dateStr(-6), slot: '08:00-12:00 上午',
      patientName: '李明', note: '复诊并整理用药清单',
      price: 158, status: 'done', createdAt: dateStr(-7) + ' 15:40',
      timeline: [
        { time: dateStr(-7) + ' 15:40', text: '预约已提交，等待陪诊师确认', done: true },
        { time: dateStr(-7) + ' 16:05', text: '陪诊师已接单', done: true },
        { time: dateStr(-6) + ' 08:30', text: '到院陪同就诊', done: true },
        { time: dateStr(-6) + ' 11:45', text: '服务完成，报告已回传', done: true },
      ],
    },
  ];
}

const REGISTER_QUALIFICATIONS = [
  '三甲医院护理经验',
  '护理 / 康复专业背景',
  '医疗陪护从业经验',
  '其他相关服务经验',
];

const REGISTER_STATUS = {
  pending: '待审核',
  approved: '已上架',
  withdrawn: '已撤回',
  rejected: '已驳回',
  removed: '已下架',
};

const ADMIN_CODE = 'ANXIN-ADMIN-2026';

const REGISTER_COLORS = ['#0d9488', '#2563eb', '#e8797a', '#d97706', '#7c3aed', '#0f766e'];

function validatePhone(phone) {
  return /^1[3-9]\d{9}$/.test(String(phone || '').trim());
}

function validateIdCard(id) {
  const s = String(id || '').trim().toUpperCase();
  if (!/^\d{17}[\dX]$/.test(s)) return false;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const codes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(s.charAt(i)) * weights[i];
  return codes[sum % 11] === s.charAt(17);
}

var PZData = {
  COMPANIONS,
  SERVICE_TYPES,
  HOSPITAL_GROUPS,
  HOSPITALS,
  DEPARTMENTS,
  TIME_SLOTS,
  DEFAULT_PATIENTS,
  DEFAULT_REPORTS,
  REGISTER_QUALIFICATIONS,
  REGISTER_STATUS,
  REGISTER_COLORS,
  ADMIN_CODE,
  validatePhone,
  validateIdCard,
  defaultOrders,
  dateStr,
  pad,
};
if (typeof module === 'object' && module.exports) {
  module.exports = PZData;
} else if (typeof window !== 'undefined') {
  window.PZData = PZData;
}
