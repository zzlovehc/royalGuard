import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gift, Coins, PackageCheck, CheckCircle2, Loader2, ShoppingBag, Ticket } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';

const TABS = ['featured', 'hot', 'cash', 'new'];

export default function PointsMall() {
  const { t, lx } = useI18n();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [view, setView] = useState('products');
  const [tab, setTab] = useState('featured');
  const [data, setData] = useState(null);
  const [records, setRecords] = useState(null);
  const [coupons, setCoupons] = useState(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmProduct, setConfirmProduct] = useState(null);

  const loadProducts = useCallback(() => {
    api.mallProducts().then(setData).catch((e) => setNotice(e.message));
  }, []);
  const loadRecords = useCallback(() => {
    if (!user) { setRecords({ items: [], total: 0, points: 0 }); return; }
    api.myRedemptions().then(setRecords).catch((e) => setNotice(e.message));
  }, [user]);
  const loadCoupons = useCallback(() => {
    api.mallCoupons().then(setCoupons).catch((e) => setNotice(e.message));
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);
  useEffect(() => { if (view === 'records') loadRecords(); }, [view, loadRecords]);
  useEffect(() => { if (view === 'coupons') loadCoupons(); }, [view, loadCoupons]);

  const openConfirm = (product) => {
    if (!user) { navigate('/login?next=/points-mall'); return; }
    setNotice('');
    setConfirmProduct(product);
  };

  const redeem = async (product) => {
    setBusy(product.id); setNotice('');
    try {
      const result = await api.redeemProduct(product.id);
      await refreshUser();
      setConfirmProduct(null);
      setNotice(`${t('mall.redeemSuccess')} · ${result.redemption.id}`);
      loadProducts();
      loadRecords();
    } catch (e) { setNotice(e.message); setConfirmProduct(null); }
    finally { setBusy(''); }
  };

  // 积分兑换优惠券：复用同一确认弹窗，price 为所需积分
  const exchangeCoupon = async (coupon) => {
    setBusy(coupon.id); setNotice('');
    try {
      await api.exchangeCoupon(coupon.id);
      await refreshUser();
      setConfirmProduct(null);
      setNotice(t('mall.couponSuccess'));
      loadCoupons();
    } catch (e) { setNotice(e.message); setConfirmProduct(null); }
    finally { setBusy(''); }
  };
  const openCouponConfirm = (coupon) => {
    if (!user) { navigate('/login?next=/points-mall'); return; }
    setNotice('');
    setConfirmProduct({
      id: coupon.id,
      price: coupon.pointsPrice,
      isCoupon: true,
      name: { zh: coupon.title, ko: coupon.title, ja: coupon.title },
      description: { zh: `${coupon.condition || ''} · ${t('mall.couponValid', { n: coupon.validDays || 30 })}`, ko: '', ja: '' },
      image: '',
    });
  };

  const products = data?.items || [];
  const list = tab === 'featured' ? products : products.filter((p) => p.category === tab);
  const recordList = records?.items || [];
  const couponList = coupons?.items || [];

  return (
    <>
      <div className="page-head"><div className="container">
        <div className="breadcrumb">{t('common.home')} / {t('mall.breadcrumb')}</div>
        <h1>{t('mall.title')}</h1>
        <p>{t('mall.sub')}</p>
      </div></div>

      <div className="container section mall-page">
        <div className="mall-topbar">
          <div className="mall-points">
            <span className="mall-points-icon"><Coins size={20} /></span>
            <div><span>{t('mall.myPoints')}</span><strong>{user?.points ?? 0} <em>P</em></strong></div>
          </div>
          <div className="mall-view-switch">
            <button className={view === 'products' ? 'active' : ''} onClick={() => setView('products')}><ShoppingBag size={15} /> {t('mall.products')}</button>
            <button className={view === 'coupons' ? 'active' : ''} onClick={() => setView('coupons')}><Ticket size={15} /> {t('mall.coupons')}</button>
            <button className={view === 'records' ? 'active' : ''} onClick={() => setView('records')}><PackageCheck size={15} /> {t('mall.myRedemptions')}</button>
          </div>
        </div>
        {notice && <div className="mall-notice">{notice}</div>}

        {view === 'products' ? (
          <>
            <div className="mall-tabs">
              {TABS.map((key) => (
                <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{t(`mall.tab${key[0].toUpperCase()}${key.slice(1)}`)}</button>
              ))}
            </div>
            <p className="mall-note">{t('mall.exchangeNote')}</p>
            {!data && !notice && <div className="empty-state">{t('common.loading')}</div>}
            {data && !list.length && <div className="empty-state">{t('mall.noProducts')}</div>}
            <div className="mall-grid">
              {list.map((product) => {
                const soldOut = (product.stock || 0) <= 0;
                const notEnough = (user?.points ?? 0) < (product.price || 0);
                return (
                  <article className="mall-card" key={product.id}>
                    <div className="mall-thumb">
                      {product.image ? <img src={product.image} alt={lx(product.name, '')} /> : (
                        <div className="mall-thumb-fallback"><Gift size={38} /><span>{lx(product.badge, t('mall.products'))}</span></div>
                      )}
                    </div>
                    <div className="mall-card-body">
                      <div className="mall-price"><strong>{product.price || 0}</strong><span> P</span></div>
                      <div className="mall-tags">
                        {lx(product.badge) && <span className="mall-tag">{lx(product.badge)}</span>}
                        <span className={`mall-tag ${soldOut ? 'off' : ''}`}>{soldOut ? t('mall.soldOut') : `${t('mall.stock')} ${product.stock}`}</span>
                      </div>
                      <h3>{lx(product.name, '')}</h3>
                      <p>{lx(product.description, '')}</p>
                      <button
                        className="btn btn-primary btn-sm mall-redeem"
                        disabled={soldOut || !!busy}
                        onClick={() => openConfirm(product)}
                        title={!user ? t('mall.loginTip') : notEnough ? t('mall.insufficient') : ''}
                      >
                        {busy === product.id ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                        {soldOut ? t('mall.soldOut') : t('mall.redeem')}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : view === 'coupons' ? (
          <>
            <p className="mall-note">{t('mall.couponTip')}</p>
            {!coupons && !notice && <div className="empty-state">{t('common.loading')}</div>}
            {coupons && !coupons.enabled && <div className="empty-state">{t('mall.noCoupons')}</div>}
            {coupons && coupons.enabled && !couponList.length && <div className="empty-state">{t('mall.noCoupons')}</div>}
            <div className="mall-grid">
              {couponList.map((coupon) => {
                const notEnough = (user?.points ?? 0) < (coupon.pointsPrice || 0);
                return (
                  <article className="mall-card" key={coupon.id}>
                    <div className="mall-thumb">
                      <div className="mall-thumb-fallback"><Ticket size={38} /><span>₩{Number(coupon.amount || 0).toLocaleString()}</span></div>
                    </div>
                    <div className="mall-card-body">
                      <div className="mall-price"><strong>{coupon.pointsPrice || 0}</strong><span> P</span></div>
                      <div className="mall-tags">
                        <span className="mall-tag">{t('mall.couponAmount')} ₩{Number(coupon.amount || 0).toLocaleString()}</span>
                        <span className="mall-tag">{t('mall.couponValid', { n: coupon.validDays || 30 })}</span>
                      </div>
                      <h3>{coupon.title}</h3>
                      <p>{coupon.condition || ''}{coupon.note ? ` · ${coupon.note}` : ''}</p>
                      <button
                        className="btn btn-primary btn-sm mall-redeem"
                        disabled={!!busy}
                        onClick={() => openCouponConfirm(coupon)}
                        title={!user ? t('mall.loginTip') : notEnough ? t('mall.insufficient') : ''}
                      >
                        {busy === coupon.id ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                        {t('mall.couponExchange')}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {!user && <div className="empty-state">{t('mall.loginTip')} <button className="btn btn-primary btn-sm" onClick={() => navigate('/login?next=/points-mall')}>{t('common.login')}</button></div>}
            {user && !records && <div className="empty-state">{t('common.loading')}</div>}
            {user && records && !recordList.length && <div className="empty-state">{t('mall.noRedemptions')}</div>}
            {!!recordList.length && (
              <div className="mall-records">
                {recordList.map((r) => (
                  <div className="mall-record" key={r.id}>
                    <div className="mall-record-product">
                      <span className="mall-record-icon">{r.productImage ? <img src={r.productImage} alt="" /> : <Gift size={18} />}</span>
                      <div><strong>{lx(r.productName, '')}</strong><small>{r.id} · {r.createdAt?.slice(0, 16).replace('T', ' ')}</small></div>
                    </div>
                    <div className="mall-record-points">-{r.points} P</div>
                    <span className={`mall-status status-${r.status}`}>{t(`mall.status${r.status[0].toUpperCase()}${r.status.slice(1)}`)}</span>
                    {r.note && <p className="mall-record-note">{r.note}</p>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {confirmProduct && (
        <div className="modal-mall-mask" onClick={() => !busy && setConfirmProduct(null)}>
          <div className="modal-mall-confirm" onClick={(e) => e.stopPropagation()}>
            <button className="modal-mall-close" onClick={() => setConfirmProduct(null)} aria-label="close">×</button>
            <div className="modal-mall-icon"><Gift size={30} /></div>
            <h3>{t('mall.confirmTitle')}</h3>
            <p className="modal-mall-sub">{t('mall.confirmSub')}</p>
            <div className="modal-mall-product">
              <span className="modal-mall-thumb">
                {confirmProduct.image ? <img src={confirmProduct.image} alt="" /> : <Gift size={22} />}
              </span>
              <div className="modal-mall-product-info">
                <strong>{lx(confirmProduct.name, '')}</strong>
                <small>{lx(confirmProduct.description, '')}</small>
              </div>
            </div>
            <div className="modal-mall-points">
              <div><span>{t('mall.myPoints')}</span><strong>{user?.points ?? 0} P</strong></div>
              <div><span>{t('mall.confirmCost')}</span><strong className="modal-mall-cost">-{confirmProduct.price || 0} P</strong></div>
              <div className="modal-mall-remain"><span>{t('mall.confirmRemain')}</span><strong>{Math.max(0, (user?.points ?? 0) - (confirmProduct.price || 0))} P</strong></div>
            </div>
            {(user?.points ?? 0) < (confirmProduct.price || 0) && (
              <p className="modal-mall-warn">{t('mall.insufficient')}</p>
            )}
            <div className="modal-mall-actions">
              <button className="btn btn-ghost" onClick={() => setConfirmProduct(null)} disabled={!!busy}>{t('common.cancel')}</button>
              <button
                className="btn btn-primary"
                onClick={() => (confirmProduct.isCoupon ? exchangeCoupon(confirmProduct) : redeem(confirmProduct))}
                disabled={!!busy || (user?.points ?? 0) < (confirmProduct.price || 0) || (!confirmProduct.isCoupon && (confirmProduct.stock || 0) <= 0)}
              >
                {busy === confirmProduct.id ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                {confirmProduct.isCoupon ? t('mall.couponExchange') : t('mall.confirmRedeem')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
