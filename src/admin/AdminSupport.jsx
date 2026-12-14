import { useCallback, useEffect, useState } from 'react';
import {
  Search, Send, Save, Check, X, RotateCcw, Headphones, Clock3, CircleAlert, MessageSquare,
} from 'lucide-react';
import { adminApi } from '../adminApi.js';
import { useI18n } from '../i18n.jsx';

const TOPIC_KEYS = {
  general: 'support.topic.general',
  schedule: 'support.topic.schedule',
  package: 'support.topic.package',
  skill: 'support.topic.skill',
};

const FOLLOW_STATES = [
  { id: 'pending', key: 'admin.followPending' },
  { id: 'following', key: 'admin.followFollowing' },
  { id: 'done', key: 'admin.followDone' },
];

function messageText(value, locale, t) {
  if (value === 'support.started') return t('support.started');
  if (value && typeof value === 'object') return value[locale] || value.zh || '';
  return String(value || '');
}

function shortTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function AdminSupport({ stats, notify }) {
  const { t, locale } = useI18n();
  const [draft, setDraft] = useState({ q: '', status: '', followUp: '' });
  const [filters, setFilters] = useState({ q: '', status: '', followUp: '' });
  const [list, setList] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [follow, setFollow] = useState({ followUp: 'pending', assignedTo: '', note: '', autoReply: true });
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(() => {
    adminApi.supportConversations(filters).then((result) => {
      setList(result.items);
      setActiveId((current) =>
        current && result.items.some((c) => c.id === current) ? current : result.items[0]?.id || null
      );
    }).catch((e) => notify(e.message));
  }, [filters, notify]);

  useEffect(() => { loadList(); }, [loadList]);

  const loadDetail = useCallback((id) => {
    if (!id) { setDetail(null); setMessages([]); return; }
    Promise.all([adminApi.supportConversation(id), adminApi.supportMessages(id)])
      .then(([conversation, msgs]) => {
        setDetail(conversation);
        setMessages(msgs);
      })
      .catch((e) => notify(e.message));
  }, [notify]);

  useEffect(() => { loadDetail(activeId); }, [activeId, loadDetail]);

  useEffect(() => {
    if (!detail) return;
    setFollow({
      followUp: detail.followUp || 'pending',
      assignedTo: detail.assignedTo || '',
      note: detail.note || '',
      autoReply: detail.autoReply !== false,
    });
  }, [detail?.id]);

  const applyFilters = (event) => {
    event.preventDefault();
    setFilters({ ...draft });
  };

  const reload = async () => {
    await loadDetail(activeId);
    loadList();
  };

  const reply = async () => {
    const text = input.trim();
    if (!text || !activeId || busy) return;
    setBusy(true);
    try {
      const updated = await adminApi.replySupport(activeId, text);
      setMessages(updated);
      setInput('');
      await reload();
      notify(t('admin.supportReplied'));
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  };

  const saveFollow = async () => {
    if (!activeId) return;
    try {
      await adminApi.updateConversation(activeId, follow);
      notify(t('common.save'));
      await reload();
    } catch (e) {
      notify(e.message);
    }
  };

  const toggleConversation = async () => {
    if (!activeId || !detail) return;
    const next = detail.status === 'active' ? 'closed' : 'active';
    try {
      await adminApi.updateConversation(activeId, { status: next });
      notify(t('common.save'));
      await reload();
    } catch (e) {
      notify(e.message);
    }
  };

  const followLabel = (id) => t(FOLLOW_STATES.find((s) => s.id === id)?.key || 'admin.followPending');

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card"><span>{t('admin.supportTotal')}</span><strong className="accent">{stats?.conversations ?? 0}</strong></div>
        <div className="stat-card"><span>{t('admin.supportOpen')}</span><strong>{stats?.supportOpen ?? 0}</strong></div>
        <div className="stat-card"><span>{t('admin.followPending')}</span><strong>{list ? list.filter((c) => c.followUp === 'pending').length : '—'}</strong></div>
        <div className="stat-card"><span>{t('admin.supportUnread')}</span><strong>{stats?.supportUnread ?? 0}</strong></div>
      </div>

      <div className="panel">
        <form className="admin-filter" onSubmit={applyFilters}>
          <div className="admin-filter-field">
            <Search size={15} />
            <input
              className="input"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              placeholder={t('admin.supportSearchPlaceholder')}
            />
          </div>
          <select className="select-input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
            <option value="">{t('admin.allStatuses')}</option>
            <option value="active">{t('admin.supportActive')}</option>
            <option value="closed">{t('admin.supportClosed')}</option>
          </select>
          <select className="select-input" value={draft.followUp} onChange={(e) => setDraft({ ...draft, followUp: e.target.value })}>
            <option value="">{t('admin.allFollows')}</option>
            {FOLLOW_STATES.map((s) => <option key={s.id} value={s.id}>{t(s.key)}</option>)}
          </select>
          <button type="submit" className="btn btn-primary btn-sm"><Search size={14} /> {t('places.search')}</button>
        </form>

        {list === null ? (
          <div className="empty-state">{t('common.loading')}</div>
        ) : list.length === 0 ? (
          <div className="empty-state">{t('admin.supportEmpty')}</div>
        ) : (
          <div className="cs-layout">
            <aside className="cs-list">
              {list.map((conversation) => (
                <button
                  key={conversation.id}
                  className={`cs-list-item${activeId === conversation.id ? ' active' : ''}`}
                  onClick={() => setActiveId(conversation.id)}
                >
                  <div className="cs-list-top">
                    <strong>{conversation.customer?.name || '—'}</strong>
                    <small>{shortTime(conversation.updatedAt)}</small>
                  </div>
                  <div className="cs-list-sub">
                    {conversation.placeName} · {t(TOPIC_KEYS[conversation.topic] || TOPIC_KEYS.general)}
                  </div>
                  <div className="cs-list-last">{conversation.lastMessage || '—'}</div>
                  <div className="cs-list-tags">
                    <span className={`cs-tag cs-follow-${conversation.followUp}`}>{followLabel(conversation.followUp)}</span>
                    <span className={`status status-${conversation.status === 'active' ? 'confirmed' : 'cancelled'}`}>
                      {conversation.status === 'active' ? t('admin.supportActive') : t('admin.supportClosed')}
                    </span>
                    {conversation.unread > 0 && <span className="cs-unread">{conversation.unread}</span>}
                  </div>
                </button>
              ))}
            </aside>

            <section className="cs-detail">
              {!detail ? (
                <div className="empty-state">{t('admin.supportSelectTip')}</div>
              ) : (
                <>
                  <div className="cs-head">
                    <div>
                      <h3>{detail.customer?.name || '—'} <small>@{detail.customer?.username || '—'}</small></h3>
                      <p>
                        {detail.placeName} · {t(TOPIC_KEYS[detail.topic] || TOPIC_KEYS.general)} · {detail.id}
                        {detail.customer?.type === 'visitor' && ` · ${t('admin.guestUser')}`}
                      </p>
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={toggleConversation}>
                      {detail.status === 'active' ? <X size={13} /> : <RotateCcw size={13} />}
                      {detail.status === 'active' ? t('support.endChat') : t('admin.supportReopen')}
                    </button>
                  </div>

                  <div className="cs-follow-panel">
                    <div className="cs-follow-grid">
                      <label>{t('admin.followStatus')}
                        <select className="select-input" value={follow.followUp} onChange={(e) => setFollow({ ...follow, followUp: e.target.value })}>
                          {FOLLOW_STATES.map((s) => <option key={s.id} value={s.id}>{t(s.key)}</option>)}
                        </select>
                      </label>
                      <label>{t('admin.supportAssigned')}
                        <input className="input" value={follow.assignedTo} onChange={(e) => setFollow({ ...follow, assignedTo: e.target.value })} placeholder={t('admin.supportAssignedPlaceholder')} />
                      </label>
                      <label className="cs-auto">
                        <input type="checkbox" checked={follow.autoReply} onChange={(e) => setFollow({ ...follow, autoReply: e.target.checked })} />
                        {t('admin.supportAutoReply')}
                      </label>
                    </div>
                    <label className="cs-note-label">{t('admin.supportNote')}
                      <textarea className="textarea" rows={2} value={follow.note} onChange={(e) => setFollow({ ...follow, note: e.target.value })} placeholder={t('admin.supportNotePlaceholder')} />
                    </label>
                    <div className="cs-follow-actions">
                      <button className="btn btn-primary btn-sm" onClick={saveFollow}><Save size={13} /> {t('admin.saveFollow')}</button>
                    </div>
                  </div>

                  <div className="cs-thread">
                    {messages.map((m) => {
                      const mine = m.role === 'agent';
                      return (
                        <div key={m.id} className={`cs-msg${mine ? ' mine' : ''}${m.role === 'system' ? ' system' : ''}`}>
                          {mine && <span className="cs-avatar"><Headphones size={12} /></span>}
                          <div>
                            <div className="cs-bubble">{messageText(m.text, locale, t)}</div>
                            <small className="cs-meta">
                              {mine ? (m.source === 'admin' ? t('admin.replyManual') : t('admin.replyAuto')) : (m.role === 'system' ? '—' : detail.customer?.name)}
                              {' · '}{shortTime(m.at)}
                            </small>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="cs-compose">
                    <textarea
                      className="textarea"
                      rows={2}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); reply(); }
                      }}
                      placeholder={detail.status === 'active' ? t('admin.supportReplyPlaceholder') : t('admin.supportClosedHint')}
                      disabled={detail.status !== 'active'}
                    />
                    <button className="btn btn-primary" onClick={reply} disabled={busy || !input.trim() || detail.status !== 'active'}>
                      <Send size={14} /> {t('admin.supportReply')}
                    </button>
                  </div>
                  <div className="cs-compose-tip">
                    <span><Check size={12} /> {t('admin.replyManual')} · <Clock3 size={12} /> {t('admin.supportEnterTip')}</span>
                    <span><CircleAlert size={12} /> {t('admin.supportAutoHint')}</span>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
