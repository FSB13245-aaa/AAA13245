const S = require('../../utils/store');
const D = require('../../utils/data');

const SORTS = [
  { key: 'recommend', label: '综合推荐' },
  { key: 'rating', label: '评分最高' },
  { key: 'price', label: '价格最低' },
  { key: 'visits', label: '服务最多' },
];

function messageOf(error) {
  return (error && error.message) || '云服务暂时不可用，请稍后重试';
}

Page({
  data: {
    depts: ['全部'].concat(D.DEPARTMENTS.slice(0, 7)),
    services: ['全部'].concat(D.SERVICE_TYPES.map(s => s.name)),
    keyword: '',
    filter: { dept: '全部', service: '全部', favoritesOnly: false, sort: 'recommend' },
    sortLabel: '综合推荐',
    list: [],
  },

  async onShow() {
    try {
      if (wx.getStorageSync('pz_fav_only') === true) {
        const filter = Object.assign({}, this.data.filter, { favoritesOnly: true });
        this.setData({ filter });
        wx.removeStorageSync('pz_fav_only');
      }
    } catch (_) {}
    await this.load();
  },

  async onSearch(event) {
    this.setData({ keyword: event.detail.value });
    await this.load();
  },

  async pickFilter(event) {
    const field = event.currentTarget.dataset.field;
    const filter = Object.assign({}, this.data.filter);
    filter[field] = event.currentTarget.dataset.value;
    this.setData({ filter });
    await this.load();
  },

  async toggleSort() {
    const filter = Object.assign({}, this.data.filter);
    const idx = SORTS.findIndex(s => s.key === filter.sort);
    const next = SORTS[(idx + 1) % SORTS.length];
    filter.sort = next.key;
    this.setData({ filter, sortLabel: next.label });
    await this.load();
  },

  async toggleFavFilter() {
    const filter = Object.assign({}, this.data.filter);
    filter.favoritesOnly = !filter.favoritesOnly;
    this.setData({ filter });
    await this.load();
  },

  async load() {
    const f = this.data.filter;
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    const favRes = await S.getFavorites();
    if (favRes.error) {
      wx.showToast({ title: messageOf(favRes.error), icon: 'none' });
      return;
    }
    const compRes = await S.getCompanions();
    if (compRes.error) {
      wx.showToast({ title: messageOf(compRes.error), icon: 'none' });
      return;
    }
    const fav = favRes.data || [];
    let list = (compRes.data || []).slice();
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

  async toggleFav(event) {
    const res = await S.toggleFavorite(event.currentTarget.dataset.id);
    if (res.error) {
      wx.showToast({ title: messageOf(res.error), icon: 'none' });
      return;
    }
    await this.load();
  },

  goRegister() {
    wx.navigateTo({ url: '/pages/companion-register/companion-register' });
  },
});
