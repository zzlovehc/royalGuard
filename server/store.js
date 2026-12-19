import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { categories, places, guides, initialUsers, initialBookings, initialReviews, initialPointLogs, initialUserReviews, initialCoupons } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'db.json');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [salt, hash] = stored.split(':');
    const computed = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(computed, 'hex'));
  } catch {
    return false;
  }
}

export const defaultPromo = () => ({
  enabled: true,
  // 弹出频率：always 每次访问 / daily 每天一次 / weekly 每周一次 / once 仅一次
  frequency: 'daily',
  videoUrl: '/promo.mp4',
  eyebrow: { zh: 'SEOUL · YOUR EVENING STARTS HERE', ko: '서울 · 당신의 저녁은 여기서 시작됩니다', ja: 'ソウル · あなたの夜はここから始まる' },
  title: { zh: '跟着优丽，走进首尔', ko: '유리와 함께, 서울을 만나다', ja: 'ユリと一緒に、ソウルへ' },
  caption: { zh: '来首尔，跟我这样玩！', ko: '서울에서 이렇게 즐겨요!', ja: 'ソウルで、こう遊ぶ！' },
  skip: { zh: '跳过视频', ko: '영상 건너뛰기', ja: '動画をスキップ' },
  play: { zh: '播放视频', ko: '영상 재생', ja: '動画を再生' },
  pause: { zh: '暂停视频', ko: '영상 일시정지', ja: '動画を一時停止' },
  soundOn: { zh: '开启声音', ko: '소리 켜기', ja: '音声をオン' },
  soundOff: { zh: '关闭声音', ko: '소리 끄기', ja: '音声をオフ' },
  enter: { zh: '进入首页', ko: '홈으로 가기', ja: 'ホームへ' },
});

// APP 下载配置：三语文案 + 下载渠道（链接/二维码）+ 功能亮点
export const defaultAppDownload = () => ({
  enabled: true,
  eyebrow: { zh: 'ROYAL GARDEN APP', ko: '로얄가든 APP', ja: 'ロイヤルガーデン APP' },
  title: { zh: '下载皇家花园 APP', ko: '로얄가든 APP 다운로드', ja: 'ロイヤルガーデン APP ダウンロード' },
  subtitle: { zh: '随时随地发现陪玩、预约服务、领取福利。', ko: '언제 어디서나 동반자를 찾고, 예약하고, 혜택을 받으세요.', ja: 'いつでもどこでも仲間を探し、予約し、特典を受け取れます。' },
  note: { zh: '扫码下载，或在应用商店搜索「皇家花园」。', ko: 'QR 코드로 다운로드하거나 앱 스토어에서 "로얄가든"을 검색하세요.', ja: 'QRコードでダウンロード、またはアプリストアで「ロイヤルガーデン」を検索。' },
  links: [
    { id: 'ios', platform: 'ios', label: { zh: 'App Store 下载', ko: 'App Store 다운로드', ja: 'App Store ダウンロード' }, url: '', qr: '', visible: true },
    { id: 'android', platform: 'android', label: { zh: 'Android 下载', ko: 'Android 다운로드', ja: 'Android ダウンロード' }, url: '', qr: '', visible: true },
  ],
});

// 首页大图轮播配置：三语文案 + 可选陪玩师/自定义图片 + 显示设置
export const defaultHomeBanner = () => {
  const ctaText = { zh: '开始发现', ko: '둘러보기 시작', ja: '探してみる' };
  const eyebrow = { zh: 'ROYAL GARDEN', ko: 'ROYAL GARDEN', ja: 'ROYAL GARDEN' };
  const slide = (id, title, subtitle) => ({
    id,
    visible: true,
    placeId: '',
    imageUrl: '',
    imageSettings: { fit: 'cover', x: 50, y: 50 },
    eyebrow: { ...eyebrow },
    title: { ...title },
    subtitle: { ...subtitle },
    ctaText: { ...ctaText },
    ctaLink: '/places',
  });
  return {
    enabled: true,
    interval: 4500,
    slides: [
      slide(
        'banner-1',
        { zh: '开黑搭子，随时就位', ko: '함께할 팀원, 언제든 준비', ja: '相棒とすぐ、ゲーム開始' },
        { zh: '在线语音陪玩，想玩就约', ko: '온라인 음성 동반, 원할 때 바로 매칭', ja: 'オンライン音声で、遊びたいときにすぐ' },
      ),
      slide(
        'banner-2',
        { zh: '高手陪练，快速上分', ko: '고수와 함께, 빠른 실력 향상', ja: '上級者と練習、ランクアップ' },
        { zh: '段位与费用公开，先听语音再决定', ko: '티어와 비용 공개, 음성 먼저 확인하세요', ja: 'ランクと料金公開、まず音声で確認' },
      ),
      slide(
        'banner-3',
        { zh: '夜间也在，陪你到最后', ko: '밤에도 함께, 끝까지', ja: '夜も一緒に、最後まで' },
        { zh: '多款热门游戏，夜间也能约', ko: '다양한 인기 게임, 야간에도 예약 가능', ja: '人気ゲーム多数、夜間も予約可能' },
      ),
    ],
  };
};

// 活动与福利：进行中/已结束的活动，海报 + 三语详情 + 弹窗展示
export const defaultEvents = () => ([
  {
    id: 'event-christmas',
    status: 'ongoing',
    visible: true,
    order: 1,
    badge: { zh: '活动公告', ko: '이벤트 공지', ja: 'イベント公告' },
    tag: { zh: '即将开始', ko: '곧 시작', ja: 'まもなく開始' },
    eyebrow: { zh: 'ROYAL GARDEN · 圣诞相聚', ko: 'ROYAL GARDEN · 크리스마스 모임', ja: 'ROYAL GARDEN · クリスマス' },
    title: { zh: '圣诞开黑季 · 组队上分有礼', ko: '크리스마스 파티 · 팀원과 함께 상승', ja: 'クリスマス開黒祭 · チームでランクアップ' },
    dateText: { zh: '2026.12.20 — 12.26', ko: '2026.12.20 — 12.26', ja: '2026.12.20 — 12.26' },
    dateNote: { zh: '活动期间：2026年12月20日至12月26日', ko: '기간: 2026년 12월 20일 ~ 12월 26일', ja: '期間：2026年12月20日〜12月26日' },
    poster: '',
    summary: {
      zh: '计划圣诞节找人一起开黑？通过皇家花园查看热门游戏组队陪玩的预约方式。咨询时请说明上线日期、人数与想玩的段位，再确认服务内容与费用。',
      ko: '크리스마스에 함께 게임할 사람을 찾으세요? 로얄가든에서 인기 게임 팀원 예약 방법을 확인하세요. 문의 시 접속 날짜, 인원, 원하는 티어를 알려주세요.',
      ja: 'クリスマスに一緒に遊ぶ仲間を探しませんか？ロイヤルガーデンで人気ゲームのチーム予約方法をご確認ください。日時・人数・希望ランクをお知らせください。',
    },
    highlights: [
      { zh: '圣诞相聚 · 组队有礼', ko: '크리스마스 모임 · 팀 선물', ja: 'クリスマス · チーム特典' },
      { zh: '活动期间：2026年12月20日至12月26日', ko: '기간: 2026년 12월 20일 ~ 12월 26일', ja: '期間：2026年12月20日〜12月26日' },
      { zh: '全程线上语音，先听声音再确认预约', ko: '전 과정 온라인 음성, 먼저 확인 후 예약', ja: 'すべてオンライン音声、確認してから予約' },
    ],
    details: [
      { zh: '活动期间，在「发现陪玩」选择喜欢的陪玩师，查看段位、标签与公开费用。', ko: '기간 중 「동반 찾기」에서 마음에 드는 동반자를 선택해 티어, 태그, 공개 비용을 확인하세요.', ja: '期間中は「仲間を探す」で気になる仲間を選び、ランク・タグ・公開料金を確認してください。' },
      { zh: '提交预约时请写清上线日期、人数与想练习的位置，客服会与你确认最终安排与语音联系方式。', ko: '예약 시 접속 날짜, 인원, 연습할 포지션을 적어주세요. 고객센터가 최종 일정과 음성 연락처를 확인해 드립니다.', ja: '予約時に日時・人数・練習したいポジションを記入してください。サポートが最終日程と音声連絡先を確認します。' },
    ],
    ctaText: { zh: '去发现陪玩', ko: '동반 찾기', ja: '仲間を探す' },
    ctaLink: '/places',
    createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'event-newyear',
    status: 'ended',
    visible: true,
    order: 2,
    badge: { zh: '活动回顾', ko: '이벤트 회고', ja: 'イベント振り返り' },
    tag: { zh: '已结束', ko: '종료됨', ja: '終了' },
    eyebrow: { zh: 'ROYAL GARDEN · 迎接 2027', ko: 'ROYAL GARDEN · 2027 맞이', ja: 'ROYAL GARDEN · 2027へ' },
    title: { zh: '跨年集结 · 开黑迎新', ko: '송년集结 · 새해 맞이 파티', ja: '年越し集合 · 新年開黒' },
    dateText: { zh: '2026.12.30 — 2027.01.01', ko: '2026.12.30 — 2027.01.01', ja: '2026.12.30 — 2027.01.01' },
    dateNote: { zh: '活动期间：2026年12月30日至2027年1月1日', ko: '기간: 2026년 12월 30일 ~ 2027년 1월 1일', ja: '期間：2026年12月30日〜2027年1月1日' },
    poster: '',
    summary: {
      zh: '跨年假期和队友一起开黑迎接新年。活动已结束，感谢大家参与，更多福利敬请关注后续公告。',
      ko: '송년 연휴에 팀원과 함께 새해를 맞이했습니다. 종료된 이벤트이며, 참여해 주셔서 감사합니다.',
      ja: '年越し休暇に仲間と一緒に新年を迎えました。終了したイベントです。ご参加ありがとうございました。',
    },
    highlights: [
      { zh: '跨年组队 · 指定时段享优惠', ko: '송년 팀 구성 · 시간대 혜택', ja: '年越しチーム · 時間帯特典' },
      { zh: '活动已结束，更多福利敬请期待', ko: '종료된 이벤트, 다음 혜택 기대해 주세요', ja: '終了しました。次の特典をお楽しみに' },
    ],
    details: [
      { zh: '本次活动已于 2027年1月1日结束。你可以继续在「发现陪玩」挑选喜欢的陪玩师，随时开启线上语音游戏。',
        ko: '이 이벤트는 2027년 1월 1일에 종료되었습니다. 「동반 찾기」에서 언제든 동반자를 선택해 온라인 게임을 즐기세요.',
        ja: 'このイベントは2027年1月1日に終了しました。「仲間を探す」でいつでもオンラインゲームをお楽しみください。' },
    ],
    ctaText: { zh: '去发现陪玩', ko: '동반 찾기', ja: '仲間を探す' },
    ctaLink: '/places',
    createdAt: '2026-12-02T09:00:00.000Z',
  },
]);

// 首页活动弹窗规则：开关、触发人群、频率、轮播文案
export const defaultEventPopup = () => ({
  enabled: true,
  trigger: 'all',
  frequency: 'daily',
  delay: 1200,
  interval: 5000,
  title: { zh: '惊喜活动提醒', ko: '깜짝 이벤트 알림', ja: 'サプライズイベント' },
  subtitle: { zh: '进行中的活动', ko: '진행 중인 이벤트', ja: '開催中のイベント' },
  viewText: { zh: '查看活动', ko: '이벤트 보기', ja: 'イベントを見る' },
  eventIds: [],
});

export const defaultSiteMenus = () => ({
  nav: [
    { id: 'places', path: '/places', label: { zh: '发现陪玩', ko: '동반 찾기', ja: 'ゲーム仲間' }, icon: 'compass', visible: true },
    { id: 'events', path: '/events', label: { zh: '活动与福利', ko: '이벤트와 혜택', ja: 'イベント・特典' }, icon: 'gift', visible: true },
    { id: 'guides', path: '/guides', label: { zh: '使用指南', ko: '이용 가이드', ja: '利用ガイド' }, icon: 'book', visible: true },
    { id: 'my-bookings', path: '/my-bookings', label: { zh: '我的预约', ko: '내 예약', ja: '予約一覧' }, icon: 'calendar', visible: true },
  ],
  categories: [
    { id: 'lol', label: { zh: '英雄联盟', ko: '리그 오브 레전드', ja: 'League of Legends' }, short: { zh: 'LOL', ko: '롤', ja: 'LOL' }, icon: 'shield', visible: true },
    { id: 'king', label: { zh: '王者荣耀', ko: '왕자영요', ja: '王者栄耀' }, short: { zh: '王者', ko: '왕자', ja: '王者' }, icon: 'crown', visible: true },
    { id: 'pubg', label: { zh: '绝地求生', ko: '배틀그라운드', ja: 'PUBG' }, short: { zh: 'PUBG', ko: '배그', ja: 'PUBG' }, icon: 'target', visible: true },
    { id: 'genshin', label: { zh: '原神', ko: '원신', ja: '原神' }, short: { zh: '原神', ko: '원신', ja: '原神' }, icon: 'sparkles', visible: true },
    { id: 'valorant', label: { zh: '无畏契约', ko: '발로란트', ja: 'VALORANT' }, short: { zh: '无畏', ko: '발로', ja: 'ヴァロ' }, icon: 'crosshair', visible: true },
    { id: 'overwatch', label: { zh: '守望先锋', ko: '오버워치', ja: 'Overwatch' }, short: { zh: '守望', ko: '오버', ja: 'OW' }, icon: 'gamepad', visible: true },
  ],
  guides: [
    { id: 'start', label: { zh: '新手入门指南', ko: '초보 가이드', ja: '初心者ガイド' }, desc: { zh: '从注册到第一次预约，三步开始你的陪玩体验。', ko: '가입부터 첫 예약까지, 세 단계로 시작하세요.', ja: '登録から最初の予約まで、3ステップで始めましょう。' }, tag: { zh: '入门必读', ko: '입문 필독', ja: '入門必読' }, read: 5, icon: 'globe', visible: true },
    { id: 'choose', label: { zh: '如何挑选陪玩师', ko: '동반자 고르는 법', ja: '仲間の選び方' }, desc: { zh: '看段位、看标签、看评价，找到最合适的队友。', ko: '티어, 태그, 후기를 보고 가장 맞는 팀원을 찾으세요.', ja: 'ランク、タグ、評価を見て、一番合うチームメイトを。' }, tag: { zh: '挑选技巧', ko: '선택 팁', ja: '選択のコツ' }, read: 6, icon: 'map', visible: true },
    { id: 'rank', label: { zh: '段位与价格说明', ko: '티어와 가격 안내', ja: 'ランクと料金の説明' }, desc: { zh: '不同游戏、不同时长如何计费，费用包含什么。', ko: '게임과 시간대별 요금, 포함 항목을 설명합니다.', ja: 'ゲームと時間ごとの料金、含まれる内容を解説。' }, tag: { zh: '价格', ko: '가격', ja: '料金' }, read: 7, icon: 'building', visible: true },
    { id: 'safe', label: { zh: '安全与文明游戏', ko: '안전과 매너', ja: '安全とマナー' }, desc: { zh: '账号安全、语音礼仪与违规处理，玩得安心。', ko: '계정 안전, 음성 예절, 위반 처리로 안심하고 즐기세요.', ja: 'アカウント安全、音声マナー、違反対応で安心して遊ぶ。' }, tag: { zh: '安全', ko: '안전', ja: '安全' }, read: 5, icon: 'shield', visible: true },
    { id: 'voice', label: { zh: '语音与设备建议', ko: '음성과 기기 추천', ja: '音声と機器のヒント' }, desc: { zh: '推荐的语音软件与网络环境，让沟通更顺畅。', ko: '추천 음성 소프트웨어와 네트워크로 원활한 소통을.', ja: 'おすすめの音声ツールとネットワークで会話を快適に。' }, tag: { zh: '设备', ko: '기기', ja: '機器' }, read: 4, icon: 'mic', visible: true },
  ],
  sections: [
    { id: 'chips', label: { zh: '分类筛选栏', ko: '카테고리 필터', ja: 'カテゴリ筛选' }, visible: true },
    { id: 'featured', label: { zh: '精选推荐', ko: '추천 플레이어', ja: 'おすすめ' }, visible: true },
    { id: 'popular', label: { zh: '人气陪玩师', ko: '인기 동반자', ja: '人気プレイヤー' }, visible: true },
    { id: 'categoryBlocks', label: { zh: '分类专区', ko: '카테고리별', ja: 'カテゴリ別' }, visible: true },
    { id: 'late', label: { zh: '夜间可约', ko: '야간 예약 가능', ja: '夜間予約可能' }, visible: true },
    { id: 'guides', label: { zh: '使用指南', ko: '이용 가이드', ja: '利用ガイド' }, visible: true },
    { id: 'cta', label: { zh: '底部行动横幅', ko: '하단 배너', ja: '下部バナー' }, visible: true },
  ],
});

// 陪玩师卡片角标标签库：三语名称 + 色调 + 显隐 + 排序
export const defaultPlaceBadges = () => ([
  { id: 'hot', label: { zh: '人气陪玩', ko: '인기 동반자', ja: '人気プレイヤー' }, tone: 'hot', visible: true, order: 1 },
  { id: 'late', label: { zh: '夜间可约', ko: '야간 예약 가능', ja: '夜間予約可能' }, tone: 'late', visible: true, order: 2 },
  { id: 'new', label: { zh: '新人推荐', ko: '신인 추천', ja: '新人おすすめ' }, tone: 'new', visible: true, order: 3 },
  { id: 'star', label: { zh: '高分大神', ko: '고티어 달인', ja: 'ハイランカー' }, tone: 'star', visible: true, order: 4 },
]);

// 兼容历史数据：未设置 badges 时按 featured/lateNight 推导默认角标
export function withDefaultBadges(place) {
  if (Array.isArray(place.badges)) return place;
  const badges = [];
  if (place.featured) badges.push('hot');
  else if (place.lateNight) badges.push('late');
  return { ...place, badges };
}

export const defaultSupportChannels = () => ({
  wechatMain: {
    label: { zh: '微信 · 主号', ko: '위챗 · 대표', ja: 'WeChat · メイン' },
    note: { zh: '该渠道暂未配置，请继续使用在线咨询。', ko: '이 채널은 아직 설정되지 않았습니다. 온라인 상담을 이용해 주세요.', ja: 'このチャネルは未設定です。オンライン相談をご利用ください。' },
    configured: false,
  },
  wechatAlt: {
    label: { zh: '微信 · 备用号', ko: '위챗 · 보조', ja: 'WeChat · サブ' },
    note: { zh: '该渠道暂未配置，请继续使用在线咨询。', ko: '이 채널은 아직 설정되지 않았습니다. 온라인 상담을 이용해 주세요.', ja: 'このチャネルは未設定です。オンライン相談をご利用ください。' },
    configured: false,
  },
  line: {
    label: { zh: 'LINE', ko: 'LINE', ja: 'LINE' },
    note: { zh: '该渠道暂未配置，请继续使用在线咨询。', ko: '이 채널은 아직 설정되지 않았습니다. 온라인 상담을 이용해 주세요.', ja: 'このチャネルは未設定です。オンライン相談をご利用ください。' },
    configured: false,
  },
  telegram: {
    label: { zh: 'Telegram', ko: 'Telegram', ja: 'Telegram' },
    note: { zh: '该渠道暂未配置，请继续使用在线咨询。', ko: '이 채널은 아직 설정되지 않았습니다. 온라인 상담을 이용해 주세요.', ja: 'このチャネルは未設定です。オンライン相談をご利用ください。' },
    configured: false,
  },
  kakao: {
    label: { zh: 'KakaoTalk', ko: '카카오톡', ja: 'KakaoTalk' },
    note: { zh: '该渠道暂未配置，请继续使用在线咨询。', ko: '이 채널은 아직 설정되지 않았습니다. 온라인 상담을 이용해 주세요.', ja: 'このチャネルは未設定です。オンライン相談をご利用ください。' },
    configured: false,
  },
});

// 运营活动：会员等级配置
// 等级按「成长值 growth」判定（累计获取，只增不减），花掉积分不会降级；
// minPoints 为历史字段，保留兼容，缺省时回退使用。
// 币种配置：内部价格统一以韩元(KRW)为基准，rate 表示 1 KRW 可兑换的目标币种数量
export const defaultCurrency = () => ({
  base: 'KRW',
  enabled: true,
  default: 'KRW',
  currencies: [
    { code: 'KRW', symbol: '₩', name: { zh: '韩元', ko: '원', ja: 'ウォン' }, rate: 1, decimals: 0, visible: true },
    { code: 'CNY', symbol: '¥', name: { zh: '人民币', ko: '위안', ja: '人民元' }, rate: 0.0052, decimals: 2, visible: true },
    { code: 'USD', symbol: '$', name: { zh: '美元', ko: '달러', ja: 'ドル' }, rate: 0.00074, decimals: 2, visible: true },
  ],
});

export const defaultMemberLevels = () => [
  { id: 'lv-normal', name: '普通会员', minGrowth: 0, minPoints: 0, pointMultiplier: 1, maxDeductPercent: 20, color: '#9c96a8', benefit: '基础预约权益 · 积分倍率 1.0 · 抵扣上限 20%', order: 1, active: true },
  { id: 'lv-silver', name: '银卡会员', minGrowth: 2000, minPoints: 2000, pointMultiplier: 1.1, maxDeductPercent: 25, color: '#7f8fa6', benefit: '专属客服 · 预约优先确认 · 积分倍率 1.1 · 抵扣上限 25%', order: 2, active: true },
  { id: 'lv-gold', name: '金卡会员', minGrowth: 8000, minPoints: 8000, pointMultiplier: 1.2, maxDeductPercent: 30, color: '#d4a017', benefit: '优先预约 · 生日礼包 · 积分倍率 1.2 · 抵扣上限 30%', order: 3, active: true },
  { id: 'lv-diamond', name: '钻石会员', minGrowth: 25000, minPoints: 25000, pointMultiplier: 1.5, maxDeductPercent: 40, color: '#4b5ec9', benefit: '专属折扣 · VIP 客服 · 积分倍率 1.5 · 抵扣上限 40%', order: 4, active: true },
];

// 运营活动：积分规则（获取 / 上限 / 有效期 / 消耗）
// 价值锚点：1 积分 ≈ ₩1（与积分商城定价一致）
export const defaultPointRules = () => ({
  enabled: true,
  // —— 获取 ——
  signIn: 5,                 // 每日签到
  signInStreakDays: 7,       // 连续签到天数
  signInStreakBonus: 20,     // 连续签到达标额外奖励
  review: 15,                // 订单评价
  reviewWithImage: 15,       // 带图评价额外奖励
  reviewRequireOrder: true,  // 评价奖励必须关联已完成订单
  booking: 0,                // 预约完成固定分（0 表示只按比例）
  bookingRate: 2,            // 预约完成按实付金额百分比发放
  bookingMinPoints: 0,       // 单笔预约积分下限
  firstBooking: 200,         // 首次预约奖励
  profileComplete: 50,       // 完善个人资料（一次性）
  invite: 300,               // 邀请好友，双方各得
  inviteMinOrderAmount: 20000, // 被邀请人首单实付门槛
  birthday: 200,             // 生日礼包（每年一次）
  memberDayDouble: true,     // 会员日消费双倍积分
  memberDay: 1,              // 每月会员日
  // —— 上限 ——
  monthlyCap: 5000,          // 单用户每月获取上限
  dailyReviewThreshold: 2000, // 单日获取超过该值触发人工审核
  // —— 有效期 ——
  expireMode: 'yearEnd',     // yearEnd=当年获取次年12月31日过期；days=按天数
  expireDays: 365,
  activityExpireDays: 90,    // 活动赠送积分有效期
  expireNotifyDays: [30, 7, 1],
  revivePercent: 50,         // 过期复活比例
  reviveLimit: 1,            // 每账号复活次数
  // —— 消耗 ——
  deductEnabled: true,       // 预约直接抵扣
  deductRate: 100,           // 100 积分 = ₩100
  maxDeductPercent: 40,      // 抵扣上限硬顶（实际取 min(等级上限, 该值)）
  couponExchangeEnabled: true, // 积分兑换优惠券
  note: '完成签到、评价或预约完成后自动发放积分；积分按成长值累计判定等级，可在下单时直接抵扣或兑换优惠券/商城商品。',
});

// 运营活动：优惠券模板（pointsPrice>0 表示可用积分兑换）
export const defaultCouponTemplates = () => [
  { id: 'ct-welcome', title: '新客见面礼', amount: 5000, condition: '满 ₩30,000 可用', validDays: 30, note: '仅限首次预约使用', pointsPrice: 0, active: true },
  { id: 'ct-weekend', title: '周末开黑券', amount: 3000, condition: '满 ₩20,000 可用', validDays: 14, note: '周末时段可用', pointsPrice: 300, active: true },
  { id: 'ct-points-5000', title: '积分兑换券', amount: 5000, condition: '满 ₩30,000 可用', validDays: 30, note: '积分兑换专属', pointsPrice: 500, active: true },
];

// 积分商城商品：分类 featured(精选)/hot(爆品)/cash(积分+现金)/new(新品)
export const defaultMallProducts = () => ([
  {
    id: 'mall-coffee', category: 'hot', price: 890, stock: 200, sold: 126, image: '',
    badge: { zh: '爆品', ko: '인기', ja: '人気' },
    name: { zh: '易捷便利店指定品类组合券', ko: '이제트 편의점 지정 상품권', ja: 'イージーコンビニ商品券' },
    description: { zh: '1000万+评价 · 99%好评率', ko: '리뷰 1,000만+ · 만족도 99%', ja: '評価1000万+ · 満足度99%' },
    status: 'active', order: 1, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-market', category: 'hot', price: 1980, stock: 120, sold: 88, image: '',
    badge: { zh: '爆品', ko: '인기', ja: '人気' },
    name: { zh: '永辉超市购物券', ko: '용휘 슈퍼 쇼핑권', ja: 'ヨンフイスーパー商品券' },
    description: { zh: '100万+评价 · 99%好评率', ko: '리뷰 100만+ · 만족도 99%', ja: '評価100万+ · 満足度99%' },
    status: 'active', order: 2, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-tissue', category: 'cash', price: 1160, stock: 300, sold: 64, image: '',
    badge: { zh: '积分+现金', ko: '포인트+현금', ja: 'ポイント+現金' },
    name: { zh: '维达抽纸 3层130抽 经典系列', ko: '비다 3겹 130매 티슈', ja: 'ビーダ ティッシュ 3層130枚' },
    description: { zh: '70万+评价 · 99%好评率', ko: '리뷰 70만+ · 만족도 99%', ja: '評価70万+ · 満足度99%' },
    status: 'active', order: 3, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-rice', category: 'cash', price: 1250, stock: 180, sold: 51, image: '',
    badge: { zh: '积分+现金', ko: '포인트+현금', ja: 'ポイント+現金' },
    name: { zh: '北大荒 珍珠米 1kg', ko: '베이다황 진주쌀 1kg', ja: '北大荒 真珠米 1kg' },
    description: { zh: '50万+评价 · 99%好评率', ko: '리뷰 50만+ · 만족도 99%', ja: '評価50万+ · 満足度99%' },
    status: 'active', order: 4, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-kugou', category: 'hot', price: 1460, stock: 90, sold: 210, image: '',
    badge: { zh: '会员', ko: '멤버십', ja: '会員' },
    name: { zh: '酷狗音乐豪华VIP会员月卡', ko: '쿠구 뮤직 VIP 월정권', ja: 'クーゴー音楽VIP月額券' },
    description: { zh: '100万+评价 · 99%好评率', ko: '리뷰 100만+ · 만족도 99%', ja: '評価100万+ · 満足度99%' },
    status: 'active', order: 5, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-tissue-family', category: 'cash', price: 1090, stock: 240, sold: 39, image: '',
    badge: { zh: '积分+现金', ko: '포인트+현금', ja: 'ポイント+現金' },
    name: { zh: '维达抽纸家庭实惠装', ko: '비다 티슈 대용량 세트', ja: 'ビーダ ティッシュ お得用' },
    description: { zh: '20万+评价 · 99%好评率', ko: '리뷰 20만+ · 만족도 99%', ja: '評価20万+ · 満足度99%' },
    status: 'active', order: 6, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-detergent', category: 'cash', price: 2720, stock: 150, sold: 47, image: '',
    badge: { zh: '积分+现金', ko: '포인트+현금', ja: 'ポイント+現金' },
    name: { zh: '蓝月亮深层洁净护理洗衣液', ko: '블루문 세탁액 2kg', ja: 'ブルームーン 洗剤 2kg' },
    description: { zh: '30万+评价 · 99%好评率', ko: '리뷰 30만+ · 만족도 99%', ja: '評価30万+ · 満足度99%' },
    status: 'active', order: 7, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-bilibili', category: 'new', price: 1479, stock: 110, sold: 22, image: '',
    badge: { zh: '新品', ko: '신품', ja: '新商品' },
    name: { zh: '哔哩哔哩会员月卡', ko: '빌리빌리 멤버십 월권', ja: 'bilibili 会员月卡' },
    description: { zh: '9万+评价 · 99%好评率', ko: '리뷰 9만+ · 만족도 99%', ja: '評価9万+ · 満足度99%' },
    status: 'active', order: 8, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-youku', category: 'new', price: 839, stock: 130, sold: 34, image: '',
    badge: { zh: '新品', ko: '신품', ja: '新商品' },
    name: { zh: '优酷视频VIP会员周卡', ko: '유쿠 VIP 주간권', ja: 'Youku VIP 週間券' },
    description: { zh: '90万+评价 · 99%好评率', ko: '리뷰 90만+ · 만족도 99%', ja: '評価90万+ · 満足度99%' },
    status: 'active', order: 9, createdAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'mall-towel', category: 'new', price: 1190, stock: 160, sold: 18, image: '',
    badge: { zh: '新品', ko: '신품', ja: '新商品' },
    name: { zh: '软绵吸水浴巾 1条装', ko: '부드러운 수건 1매', ja: 'やわらかタオル 1枚' },
    description: { zh: '20万+评价 · 99%好评率', ko: '리뷰 20만+ · 만족도 99%', ja: '評価20万+ · 満足度99%' },
    status: 'active', order: 10, createdAt: '2026-12-01T09:00:00.000Z',
  },
]);

// 按「成长值」匹配启用的等级：成长值只增不减，花积分不会降级。
// 历史数据没有 growth 时回退到积分余额；等级未配置 minGrowth 时回退到 minPoints。
// 配置了 levelManual 的用户以手动指定为准。
function levelThreshold(level) {
  return Number(level.minGrowth ?? level.minPoints ?? 0) || 0;
}
function resolveUserLevel(user) {
  const levels = (db.memberLevels || [])
    .filter((l) => l.active !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0) || levelThreshold(a) - levelThreshold(b));
  const growth = Number(user.growth ?? user.points ?? 0) || 0;
  let matched = null;
  levels.forEach((l) => { if (growth >= levelThreshold(l)) matched = l; });
  const nextLevel = levels.find((l) => levelThreshold(l) > growth) || null;
  return {
    level: user.levelManual || matched?.name || user.level || '普通会员',
    levelId: matched?.id || '',
    growth,
    nextLevel,
    nextLevelGrowth: nextLevel ? levelThreshold(nextLevel) : 0,
    pointMultiplier: Number(matched?.pointMultiplier ?? 1) || 1,
    maxDeductPercent: Number(matched?.maxDeductPercent ?? 20) || 0,
    benefit: matched?.benefit || '',
  };
}

// 个人资料默认字段
export const defaultUserProfile = (user = {}) => ({
  nickname: user.name || '',
  avatar: '',
  gender: '',
  birthday: '',
  email: '',
  phone: '',
  address: '',
  points: user.id === 'u-demo' ? 70 : 0,
  vipTarget: 1000,
  level: '普通会员',
  memberSince: (user.createdAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
});

function seed() {
  return {
    categories,
    places: places.map((p) => ({ status: 'active', ...p })).map((p) => withDefaultBadges(p)),
    guides,
    siteMenus: defaultSiteMenus(),
    placeBadges: defaultPlaceBadges(),
    promo: defaultPromo(),
    homeBanner: defaultHomeBanner(),
    appDownload: defaultAppDownload(),
    events: defaultEvents(),
    eventPopup: defaultEventPopup(),
    supportChannels: defaultSupportChannels(),
    supportConversations: [],
    users: initialUsers.map((u) => ({ ...defaultUserProfile(u), ...u, password: hashPassword(u.password) })),
    bookings: initialBookings,
    reviews: initialReviews,
    pointLogs: initialPointLogs,
    userReviews: initialUserReviews,
    coupons: initialCoupons,
    memberLevels: defaultMemberLevels(),
    pointRules: defaultPointRules(),
    couponTemplates: defaultCouponTemplates(),
    mallProducts: defaultMallProducts(),
    mallRedemptions: [],
  };
}

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(dbPath)) {
  fs.writeFileSync(dbPath, JSON.stringify(seed(), null, 2), 'utf8');
}

let db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
let migrated = false;
if (!db.promo) { db.promo = defaultPromo(); migrated = true; }
if (db.promo && !db.promo.frequency) { db.promo.frequency = 'daily'; migrated = true; }
if (!db.homeBanner) { db.homeBanner = defaultHomeBanner(); migrated = true; }
if (!db.appDownload) { db.appDownload = defaultAppDownload(); migrated = true; }
if (!db.events) { db.events = defaultEvents(); migrated = true; }
if (!db.eventPopup) { db.eventPopup = defaultEventPopup(); migrated = true; }
// 兼容历史菜单：已有「活动与福利」空路径项，自动补上 /events
if (db.siteMenus && Array.isArray(db.siteMenus.nav)) {
  db.siteMenus.nav.forEach((n) => {
    const isEvents = (n.label?.zh || '').includes('活动') || n.id === 'events';
    if (isEvents) {
      if (!n.path || n.path === '/events') {
        if (n.path !== '/events') { n.path = '/events'; migrated = true; }
        if (n.label?.ko === '新项目' || !n.label?.ko) { n.label = { zh: '活动与福利', ko: '이벤트와 혜택', ja: 'イベント・特典' }; migrated = true; }
        if (!n.icon || n.icon === 'compass') { n.icon = 'gift'; migrated = true; }
      }
    }
  });
} 
if (!db.supportChannels) { db.supportChannels = defaultSupportChannels(); migrated = true; }
if (!db.supportConversations) { db.supportConversations = []; migrated = true; }
if (!db.siteMenus) { db.siteMenus = defaultSiteMenus(); migrated = true; }
if (!db.placeBadges) { db.placeBadges = defaultPlaceBadges(); migrated = true; }
if (Array.isArray(db.places)) {
  // 地区升级：按 id 给陪玩师补「韩国--城市名」所属地区（新数据由 applyPlaceFields 默认值处理）
  const regionById = {
    'luna-lol': '韩国--首尔', 'deer-king': '韩国--京畿道', 'mina-pubg': '韩国--釜山',
    'xingye-genshin': '韩国--仁川', 'yuki-valorant': '韩国--首尔', 'nai-ow': '韩国--大田',
    'ali-lol': '韩国--京畿道', 'mili-king': '韩国--光州',
  };
  db.places.forEach((p, i) => {
    if (!Array.isArray(p.badges)) { db.places[i] = withDefaultBadges(p); migrated = true; }
    if (!p.region) { p.region = regionById[p.id] || '韩国--首尔'; migrated = true; }
  });
}
if (!db.pointLogs) { db.pointLogs = initialPointLogs; migrated = true; }
if (!db.userReviews) { db.userReviews = initialUserReviews; migrated = true; }
if (!db.coupons) { db.coupons = initialCoupons; migrated = true; }
if (!db.memberLevels) { db.memberLevels = defaultMemberLevels(); migrated = true; }
if (!db.pointRules) { db.pointRules = defaultPointRules(); migrated = true; }
if (!db.couponTemplates) { db.couponTemplates = defaultCouponTemplates(); migrated = true; }
if (!db.mallProducts) { db.mallProducts = defaultMallProducts(); migrated = true; }
if (!db.mallRedemptions) { db.mallRedemptions = []; migrated = true; }
// 币种配置：初始化默认币种与汇率
if (!db.currency) { db.currency = defaultCurrency(); migrated = true; }
else {
  const curDefaults = defaultCurrency();
  Object.keys(curDefaults).forEach((k) => {
    if (db.currency[k] === undefined) { db.currency[k] = curDefaults[k]; migrated = true; }
  });
  if (!Array.isArray(db.currency.currencies) || !db.currency.currencies.length) {
    db.currency.currencies = curDefaults.currencies; migrated = true;
  } else {
    curDefaults.currencies.forEach((dc) => {
      if (!db.currency.currencies.find((c) => c.code === dc.code)) { db.currency.currencies.push({ ...dc }); migrated = true; }
    });
  }
}
// 陪玩师多币种价格：priceFromPrices / 套餐 prices 按当前汇率补初始值（KRW 基准不变）
if (Array.isArray(db.places)) {
  const cfg = db.currency;
  const rates = {};
  (cfg.currencies || []).forEach((c) => { rates[c.code] = Number(c.rate) || 0; });
  const multi = (krw) => {
    const out = { KRW: Number(krw) || 0 };
    Object.keys(rates).forEach((code) => {
      if (code !== 'KRW' && rates[code] > 0) out[code] = Math.round((Number(krw) || 0) * rates[code] * 100) / 100;
    });
    return out;
  };
  db.places.forEach((p) => {
    if (!p.priceFromPrices) { p.priceFromPrices = multi(p.priceFrom); migrated = true; }
    if (Array.isArray(p.packages)) {
      p.packages.forEach((pkg) => {
        if (!pkg.prices) { pkg.prices = multi(pkg.price); migrated = true; }
      });
    }
  });
}
// 积分体系升级：等级补成长值/积分倍率/抵扣上限，规则补齐新字段，券模板补积分兑换价，用户补成长值
if (Array.isArray(db.memberLevels)) {
  db.memberLevels.forEach((l) => {
    if (l.minGrowth === undefined) { l.minGrowth = Number(l.minPoints || 0); migrated = true; }
    if (l.pointMultiplier === undefined) { l.pointMultiplier = 1; migrated = true; }
    if (l.maxDeductPercent === undefined) { l.maxDeductPercent = 20; migrated = true; }
  });
}
if (db.pointRules) {
  const ruleDefaults = defaultPointRules();
  Object.keys(ruleDefaults).forEach((k) => {
    if (db.pointRules[k] === undefined) { db.pointRules[k] = ruleDefaults[k]; migrated = true; }
  });
}
if (Array.isArray(db.couponTemplates)) {
  db.couponTemplates.forEach((tpl) => {
    if (tpl.pointsPrice === undefined) { tpl.pointsPrice = 0; migrated = true; }
  });
}
if (Array.isArray(db.users)) {
  db.users.forEach((u) => {
    if (u.growth === undefined) {
      // 历史用户用「累计获取的积分流水」回算成长值，保证老用户等级不被清零
      u.growth = (db.pointLogs || [])
        .filter((l) => l.userId === u.id && Number(l.change) > 0)
        .reduce((sum, l) => sum + Number(l.change), 0);
      migrated = true;
    }
  });
}
// 兼容历史菜单：自动补上「积分商城」导航，放在活动与福利之后
if (Array.isArray(db.siteMenus?.nav) && !db.siteMenus.nav.some((n) => n.id === 'points-mall' || n.path === '/points-mall')) {
  const item = { id: 'points-mall', path: '/points-mall', label: { zh: '积分商城', ko: '포인트 상점', ja: 'ポイントショップ' }, icon: 'coins', visible: true };
  const eventIndex = db.siteMenus.nav.findIndex((n) => n.id === 'events' || n.path === '/events');
  db.siteMenus.nav.splice(eventIndex >= 0 ? eventIndex + 1 : db.siteMenus.nav.length, 0, item);
  migrated = true;
}
// 兼容历史菜单：后台新增的「APP下载」项 path 为空，自动补 /app-download 与三语文案；若缺失则补建
if (Array.isArray(db.siteMenus?.nav)) {
  let appNav = null;
  db.siteMenus.nav.forEach((n) => {
    const isApp = n.id === 'app-download' || (n.label?.zh || '').includes('APP下载') || (n.label?.zh || '').includes('APP 下载');
    if (!isApp) return;
    appNav = n;
    if (n.id !== 'app-download') { n.id = 'app-download'; migrated = true; }
    if (n.path !== '/app-download') { n.path = '/app-download'; migrated = true; }
    const label = n.label || {};
    if (!label.ko || label.ko === '新项目') { n.label = { zh: label.zh || 'APP下载', ko: 'APP 다운로드', ja: 'APP ダウンロード' }; migrated = true; }
    if (!n.icon || n.icon === 'compass') { n.icon = 'download'; migrated = true; }
  });
  if (!appNav) {
    const item = { id: 'app-download', path: '/app-download', label: { zh: 'APP下载', ko: 'APP 다운로드', ja: 'APP ダウンロード' }, icon: 'download', visible: true };
    const mallIndex = db.siteMenus.nav.findIndex((n) => n.id === 'points-mall' || n.path === '/points-mall');
    db.siteMenus.nav.splice(mallIndex >= 0 ? mallIndex + 1 : db.siteMenus.nav.length, 0, item);
    migrated = true;
  }
}
if (Array.isArray(db.users)) {
  db.users.forEach((u) => {
    if (!u.source) { u.source = u.provider || 'password'; migrated = true; }
    if (!u.status) { u.status = 'active'; migrated = true; }
    if (u.note === undefined) { u.note = ''; migrated = true; }
    if (u.lastLoginAt === undefined) { u.lastLoginAt = null; migrated = true; }
    const defaults = defaultUserProfile(u);
    Object.entries(defaults).forEach(([k, v]) => {
      if (u[k] === undefined) { u[k] = v; migrated = true; }
    });
  });
}
if (Array.isArray(db.supportConversations)) {
  db.supportConversations.forEach((c) => {
    if (!c.followUp) { c.followUp = 'pending'; migrated = true; }
    if (c.note === undefined) { c.note = ''; migrated = true; }
    if (c.assignedTo === undefined) { c.assignedTo = ''; migrated = true; }
    if (c.autoReply === undefined) { c.autoReply = true; migrated = true; }
    if (Array.isArray(c.messages)) {
      c.messages.forEach((m) => {
        if (m.readByAdmin === undefined) { m.readByAdmin = false; migrated = true; }
        if (m.readByCustomer === undefined) { m.readByCustomer = false; migrated = true; }
      });
    }
  });
}
if (migrated) fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');

function persist() {
  const temp = `${dbPath}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(temp, dbPath);
}

const SECRET = 'nightpass-local-demo-secret-2026';

function makeToken(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, role: user.role, exp: Date.now() + 7 * 864e5 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function parseToken(token) {
  if (!token) return null;
  try {
    const [payload, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
    if (sig !== expected) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function publicUser(user) {
  if (!user) return null;
  const { password, socialId, ...rest } = user;
  return rest;
}

export const store = {
  get db() { return db; },
  persist,
  defaultCurrency,
  hashPassword,
  verifyPassword,
  makeToken,
  parseToken,
  publicUser,
  resolveUserLevel,
  nextBookingId() {
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const count = db.bookings.filter((b) => b.id.startsWith(`NP${day}`)).length + 1;
    return `NP${day}${String(count).padStart(3, '0')}`;
  },
};
