import { useI18n } from '../i18n.jsx';

// 满屏斜向平铺水印：参照参考图样式（皇冠 + 品牌文字，半透明白色，斜向重复）
export default function ImageWatermark() {
  const { t } = useI18n();
  const text = `♛  ROYAL GARDEN  ${t('common.brand')}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="250" height="120" viewBox="0 0 250 120">`
    + `<text x="125" y="60" fill="#ffffff" fill-opacity="0.26" font-size="14" font-family="Arial,Helvetica,sans-serif" font-weight="700" letter-spacing="1" text-anchor="middle" dominant-baseline="middle" transform="rotate(-30 125 60)">${text}</text>`
    + `</svg>`;
  const bg = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  return <span className="img-watermark-tile" style={{ backgroundImage: bg }} aria-hidden="true" />;
}
