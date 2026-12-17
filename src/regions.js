// 韩国一级行政区（城市 / 道）地区常量
// 存储值统一为「韩国--城市名」，展示时按当前语言取 label
export const REGION_COUNTRY = '韩国';

export const ALL_REGION = ''; // 全韩国：空值表示不按地区筛选

export const KOREA_REGIONS = [
  { value: '韩国--首尔', label: { zh: '首尔', ko: '서울', ja: 'ソウル' } },
  { value: '韩国--釜山', label: { zh: '釜山', ko: '부산', ja: 'プサン' } },
  { value: '韩国--大邱', label: { zh: '大邱', ko: '대구', ja: 'テグ' } },
  { value: '韩国--仁川', label: { zh: '仁川', ko: '인천', ja: 'インチョン' } },
  { value: '韩国--光州', label: { zh: '光州', ko: '광주', ja: 'クァンジュ' } },
  { value: '韩国--大田', label: { zh: '大田', ko: '대전', ja: 'テジョン' } },
  { value: '韩国--蔚山', label: { zh: '蔚山', ko: '울산', ja: 'ウルサン' } },
  { value: '韩国--世宗', label: { zh: '世宗', ko: '세종', ja: 'セジョン' } },
  { value: '韩国--京畿道', label: { zh: '京畿道', ko: '경기도', ja: '京畿道' } },
  { value: '韩国--江原道', label: { zh: '江原道', ko: '강원도', ja: '江原道' } },
  { value: '韩国--忠清北道', label: { zh: '忠清北道', ko: '충청북도', ja: '忠清北道' } },
  { value: '韩国--忠清南道', label: { zh: '忠清南道', ko: '충청남도', ja: '忠清南道' } },
  { value: '韩国--全罗北道', label: { zh: '全罗北道', ko: '전라북도', ja: '全羅北道' } },
  { value: '韩国--全罗南道', label: { zh: '全罗南道', ko: '전라남도', ja: '全羅南道' } },
  { value: '韩国--庆尚北道', label: { zh: '庆尚北道', ko: '경상북도', ja: '慶尚北道' } },
  { value: '韩国--庆尚南道', label: { zh: '庆尚南道', ko: '경상남도', ja: '慶尚南道' } },
  { value: '韩国--济州道', label: { zh: '济州道', ko: '제주도', ja: '済州道' } },
];

// 按地区存储值取当前语言的展示文案（用 i18n 的 lx）
export function regionLabel(value, lx, locale = 'zh') {
  if (!value) return '';
  const item = KOREA_REGIONS.find((r) => r.value === value);
  if (!item) return value;
  return lx(item.label, item.label[locale] || item.label.zh);
}

// 后台下拉选项：{ value, label } —— label 为多语对象
export const REGION_OPTIONS = KOREA_REGIONS;
