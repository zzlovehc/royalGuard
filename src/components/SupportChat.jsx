import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  MessageCircle, X, Plus, ChevronDown, ChevronRight, CalendarCheck,
  Smile, Image as ImageIcon, Send, ExternalLink, Headphones,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';

const CHANNEL_KEYS = ['wechatMain', 'wechatAlt', 'line', 'telegram', 'kakao'];

function pickText(text, locale, t) {
  if (text === 'support.started') return t('support.started');
  if (text && typeof text === 'object') return text[locale] || text.zh || '';
  return String(text || '');
}

export default function SupportChat({ embedded = false }) {
  const { t, locale } = useI18n();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(embedded);
  const [channelsOpen, setChannelsOpen] = useState(false);
  const [places, setPlaces] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [channels, setChannels] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [placeId, setPlaceId] = useState('');
  const [topic, setTopic] = useState('general');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(CHANNEL_KEYS[0]);
  const [toast, setToast] = useState('');
  const [mobileTab, setMobileTab] = useState('start');
  const bottomRef = useRef(null);

  const flash = useCallback((msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  }, []);

  const loadConversations = useCallback(() => {
    api.supportConversations().then((list) => {
      setConversations(list);
      setActiveId((cur) => (cur && list.some((c) => c.id === cur) ? cur : list[0]?.id || null));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!open) return;
    api.places({ sort: 'recommend' }).then((r) => setPlaces(r.items || [])).catch(() => {});
    api.supportChannels().then(setChannels).catch(() => {});
    loadConversations();
    // 定期同步会话列表，及时反映客服关闭会话等状态变化
    const timer = window.setInterval(loadConversations, 5000);
    return () => window.clearInterval(timer);
  }, [open, loadConversations]);

  const active = conversations.find((c) => c.id === activeId) || null;

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    let cancelled = false;
    const sync = () => api.supportMessages(activeId).then((list) => {
      if (cancelled) return;
      // 仅在消息真正变化时更新，避免轮询导致重复滚动
      setMessages((prev) => (
        prev.length === list.length && prev[prev.length - 1]?.id === list[list.length - 1]?.id
          ? prev
          : list
      ));
    }).catch(() => {});
    sync();
    // 轮询接收客服在后台发出的人工回复
    const timer = window.setInterval(sync, 3000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [activeId]);

  useEffect(() => {
    const el = bottomRef.current;
    if (!el) return;
    // 只滚动消息容器本身，避免 scrollIntoView 连带把整页滚走（移动端会把面板顶出视口）
    const scroller = el.closest('.sp-thread');
    if (scroller) {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages]);

  const startChat = async () => {
    if (!placeId) { flash(t('support.choosePlace')); return; }
    setBusy(true);
    try {
      const conversation = await api.startConversation({ placeId, topic });
      setConversations((prev) => [conversation, ...prev.filter((c) => c.id !== conversation.id)]);
      setActiveId(conversation.id);
      setInput('');
      setMobileTab('chats');
    } catch (e) {
      flash(e.message);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || !activeId || busy) return;
    setBusy(true);
    try {
      const list = await api.sendSupportMessage(activeId, text);
      setMessages(list);
      setInput('');
      setEmojiOpen(false);
    } catch (e) {
      flash(e.message);
    } finally {
      setBusy(false);
    }
  };

  const closeChat = async () => {
    if (!activeId) return;
    try {
      const updated = await api.closeConversation(activeId);
      setConversations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (e) { flash(e.message); }
  };

  const removeChat = async (id, e) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(id);
      const rest = conversations.filter((c) => c.id !== id);
      setConversations(rest);
      if (activeId === id) setActiveId(rest[0]?.id || null);
    } catch (err) { flash(err.message); }
  };

  // 独立咨询页由 SupportPage 渲染 embedded 版本，全局悬浮入口在该页面隐藏
  const hideFab = !embedded && location.pathname === '/support';

  const go = (path) => { setOpen(false); navigate(path); };

  // 悬浮入口：未登录先去登录，登录成功后回到咨询页面
  const toggleFab = () => {
    if (open) { setOpen(false); return; }
    if (!user) { navigate('/login?next=/support'); return; }
    setOpen(true);
  };

  // 咨询页关闭：返回首页
  const closePanel = () => {
    if (embedded) navigate('/');
    else setOpen(false);
  };

  const currentChannel = channels?.[selectedChannel];
  const channelLabel = currentChannel?.label?.[locale] || currentChannel?.label?.zh || selectedChannel;
  const channelNote = currentChannel?.configured
    ? (currentChannel.value || '')
    : (currentChannel?.note?.[locale] || currentChannel?.note?.zh || t('support.channelNote'));

  return (
    <>
      {!embedded && !hideFab && (
        <button
          className={`support-fab${open ? ' is-open' : ''}`}
          onClick={toggleFab}
          aria-label={open ? t('support.fabOpen') : t('support.fab')}
        >
          {open ? <X /> : <MessageCircle />}
          <span>{open ? t('support.fabOpen') : t('support.fab')}</span>
        </button>
      )}

      {(embedded || (open && !hideFab)) && (
        <div className={`support-panel mobile-view-${mobileTab}${embedded ? ' embedded' : ''}`} role="dialog" aria-label={t('support.title')}>
          <header className="sp-head">
            <h3>{t('support.title')}</h3>
            <div className="sp-head-actions">
              <button className="sp-ghost-btn" onClick={() => setChannelsOpen(true)} aria-label={t('support.addChannel')}><Plus /> <span className="sp-btn-label">{t('support.addChannel')}</span></button>
              <button className="sp-icon-btn" onClick={closePanel} aria-label={t('common.close')}><X /></button>
            </div>
          </header>

          <div className="sp-mobile-tabs">
            <button className={mobileTab === 'start' ? 'active' : ''} onClick={() => setMobileTab('start')}>{t('support.tabStart')}</button>
            <button className={mobileTab === 'chats' ? 'active' : ''} onClick={() => setMobileTab('chats')}>
              {t('support.tabChats')}
              {conversations.length > 0 && <span className="sp-tab-count">{conversations.length}</span>}
            </button>
          </div>

          <div className="sp-body">
            <aside className="sp-sidebar">
              <div className="sp-side-title">{t('support.myConversations')}</div>
              <label className="sp-label">{t('support.selectPlace')}</label>
              <div className="sp-select-wrap">
                <select className="sp-select" value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
                  <option value="">—</option>
                  {places.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.district}</option>)}
                </select>
                <ChevronDown />
              </div>
              <label className="sp-label">{t('support.selectTopic')}</label>
              <div className="sp-select-wrap">
                <select className="sp-select" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  {['general', 'schedule', 'package', 'skill'].map((k) => (
                    <option key={k} value={k}>{t(`support.topic.${k}`)}</option>
                  ))}
                </select>
                <ChevronDown />
              </div>
              <button className="sp-primary-btn" onClick={startChat} disabled={busy}>{t('support.startChat')}</button>
              <div className="sp-conv-list">
                {conversations.length === 0 && <p className="sp-empty">{t('support.noConversations')}</p>}
                {conversations.map((c) => (
                  <button
                    key={c.id}
                    className={`sp-conv${activeId === c.id ? ' active' : ''}`}
                    onClick={() => { setActiveId(c.id); setMobileTab('chats'); }}
                  >
                    <span className="sp-conv-main">
                      <strong>{c.placeName}</strong>
                      <small>{t(`support.topic.${c.topic}`)}</small>
                    </span>
                    <X className="sp-conv-x" onClick={(e) => removeChat(c.id, e)} />
                  </button>
                ))}
              </div>
              <p className="sp-login-tip">{t('support.needLoginTip')}</p>
            </aside>

            <section className="sp-main">
              {!active ? (
                <div className="sp-placeholder"><Headphones /><p>{t('support.noConversations')}</p></div>
              ) : (
                <>
                  <div className="sp-chat-head">
                    <div>
                      <strong>{active.placeName}</strong>
                      <small>{active.status === 'active' ? t('support.waiting') : t('support.closed')}</small>
                    </div>
                    <div className="sp-chat-head-actions">
                      <button className="sp-outline-btn" onClick={() => go('/my-bookings')} aria-label={t('support.viewBooking')}><CalendarCheck /> <span className="sp-btn-label">{t('support.viewBooking')}</span></button>
                      <button className="sp-outline-btn" onClick={closeChat} disabled={active.status !== 'active'} aria-label={t('support.endChat')}><span className="sp-btn-label">{t('support.endChat')}</span><X /></button>
                    </div>
                  </div>

                  <div className="sp-place-card">
                    <img src={active.placeImage} alt="" />
                    <div className="sp-place-info">
                      <strong>{active.placeName}</strong>
                      <small>{(active.placeTags || []).join(' · ')}</small>
                      <div>
                        <button className="sp-mini-btn" onClick={() => go(`/places/${active.placeId}`)}>{t('support.viewDetail')}</button>
                        <button className="sp-mini-btn sp-mini-primary" onClick={() => go(`/book/${active.placeId}`)}>{t('support.goBook')}</button>
                      </div>
                    </div>
                  </div>

                  <div className="sp-thread">
                    <div className="sp-reply-hint" onClick={() => setReplyOpen((v) => !v)}>
                      <ChevronRight className={replyOpen ? 'rot' : ''} /> {t('support.replyHint')}
                    </div>
                    {replyOpen && <div className="sp-reply-desc">{t('support.replyDesc')}</div>}
                    {messages.map((m) => (
                      <div key={m.id} className={`sp-msg sp-msg-${m.role}`}>
                        {m.role !== 'user' && m.role !== 'system' && <span className="sp-avatar">CS</span>}
                        <div className="sp-bubble">{pickText(m.text, locale, t)}</div>
                      </div>
                    ))}
                    <div ref={bottomRef} />
                  </div>

                  <div className="sp-compose">
                    <div className="sp-tools">
                      <button onClick={() => setEmojiOpen((v) => !v)} title="Emoji"><Smile /></button>
                      <button onClick={() => flash(t('support.replyDesc'))} title="Image"><ImageIcon /></button>
                      {emojiOpen && (
                        <div className="sp-emoji-box">
                          {['😀', '😂', '👍', '🎮', '🔥', '🙏', '💜', '🎧'].map((e) => (
                            <button key={e} onClick={() => setInput((v) => v + e)}>{e}</button>
                          ))}
                        </div>
                      )}
                    </div>
                    <textarea
                      className="sp-input"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
                      }}
                      placeholder={t('support.inputPlaceholder')}
                      disabled={active.status !== 'active'}
                      rows={1}
                    />
                    <button className="sp-send" onClick={send} disabled={busy || !input.trim() || active.status !== 'active'} aria-label={t('support.send')}><Send /> <span className="sp-btn-label">{t('support.send')}</span></button>
                  </div>
                  <div className="sp-enter-tip">{t('support.enterTip')}</div>
                </>
              )}
            </section>
          </div>

          {toast && <div className="sp-toast">{toast}</div>}

          {channelsOpen && (
            <div className="sp-modal-mask" onClick={() => setChannelsOpen(false)}>
              <div className="sp-modal" onClick={(e) => e.stopPropagation()}>
                <div className="sp-modal-head">
                  <h4>{t('support.channelTitle')}</h4>
                  <button className="sp-icon-btn" onClick={() => setChannelsOpen(false)}><X /></button>
                </div>
                <p className="sp-modal-desc">{t('support.channelDesc')}</p>
                <div className="sp-channel-tabs">
                  {CHANNEL_KEYS.map((k) => (
                    <button key={k} className={selectedChannel === k ? 'active' : ''} onClick={() => setSelectedChannel(k)}>
                      {channels?.[k]?.label?.[locale] || channels?.[k]?.label?.zh || k}
                    </button>
                  ))}
                </div>
                <div className="sp-channel-card">
                  <strong>{channelLabel}</strong>
                  <p>{channelNote}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
