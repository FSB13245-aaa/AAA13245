const S = require('../../utils/store');
const D = require('../../utils/data');

const SORTS = [
  { key: 'recommend', label: '综合推荐' },
  { key: 'rating', label: '评分最高' },
  { key: 'price', label: '价格最低' },
  { key: 'visits', label: '服务最多' },
];

Page({
  data: {
    depts: ['全部'].concat(D.DEPARTMENTS.slice(0, 7)),
    services: ['全部'].concat(D.SERVICE_TYPES.map(s => s.name)),
    keyword: '',
    filter: { dept: '全部', service: '全部', favoritesOnly: false, sort: 'recommend' },
    sortLabel: '综合推荐',
    list: [],
  },

  onShow() {
    try {
      if (wx.getStorageSync('pz_fav_only') === true) {
        const filter = Object.assign({}, this.data.filter, { favoritesOnly: true });
        this.setData({ filter });
        wx.removeStorageSync('pz_fav_only');
      }
    } catch (_) {}
    this.load();
  },

  onSearch(event) {
    this.setData({ keyword: event.detail.value });
    this.load();
  },

  pickFilter(event) {
    const field = event.currentTarget.dataset.field;
    const filter = Object.assign({}, this.data.filter);
    filter[field] = event.currentTarget.dataset.value;
    this.setData({ filter });
    this.load();
  },

  toggleSort() {
    const filter = Object.assign({}, this.data.filter);
    const idx = SORTS.findIndex(s => s.key === filter.sort);
    const next = SORTS[(idx + 1) % SORTS.length];
    filter.sort = next.key;
    this.setData({ filter, sortLabel: next.label });
    this.load();
  },

  toggleFavFilter() {
    const filter = Object.assign({}, this.data.filter);
    filter.favoritesOnly = !filter.favoritesOnly;
    this.setData({ filter });
    this.load();
  },

  load() {
    const f = this.data.filter;
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    const fav = S.getFavorites();
    let list = S.getCompanions().data.slice();
    if (f.dept !== '全部') list = list.filter(c => c.depts.indexOf(f.dept) >= 0);
    if (f.service !== '全部') list = list.filter(c => c.services.indexOf(f.service) >= 0);
    if (keyword) {
      list = list.filter(c => (c.name + c.title + c.intro + c.tags.join('') + c.city).toLowerCase().indexOf(keyword) >= 0);
    }
    if (f.favoritesOnly) list = list.filter(c => fav.indexOf(c.id) >= 0);
    if (f.sort === 'rating') list.sort((a, b) => b.rating - a.rating || b.visits - a.visits);
    if (f.sort === 'price') list.sort((a, b) => a.price - b.price);
    if (f.sort === 'visits') list.sort((a, b) => b.visits - a.visits);
    this.setData({
      list: list.map(c => Object.assign({}, c, { fav: fav.indexOf(c.id) >= 0 })),
    });
  },

  goDetail(event) {
    wx.navigateTo({ url: '/pages/companion-detail/companion-detail?id=' + event.currentTarget.dataset.id });
  },

  toggleFav(event) {
    S.toggleFavorite(event.currentTarget.dataset.id);
    this.load();
  },

  goRegister() {
    wx.navigateTo({ url: '/pages/companion-register/companion-register' });
  },
});
