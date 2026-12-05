import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import {
  Search, MessageSquare, Crown, RefreshCw,
  ExternalLink, ArrowLeft, Bell, BellOff, Send, AlertTriangle, CheckCircle2
} from 'lucide-react';
import { API_BASE, getSocketUrl, safeFetchJson } from '../../config';
import { KingdomChatBox } from './KingdomChatBox';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  isPushSupported,
  isIosNonStandalone,
  getExistingPushSubscription,
  subscribeToKingdomPush,
  unsubscribeFromKingdomPush,
  sendTestKingdomPush
} from '../../utils/pushNotifications';

export function KingdomAdminChatView({ token, initialSelectedMemberId = null }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlMemberId = searchParams.get('memberId');

  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState(
    urlMemberId || initialSelectedMemberId || null
  );

  // Estado Web Push Móvil
  const [pushSupported] = useState(() => isPushSupported());
  const [iosNeedsInstall] = useState(() => isIosNonStandalone());
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushTesting, setPushTesting] = useState(false);
  const [pushStatus, setPushStatus] = useState({ type: '', text: '' });
  const [notifPermission, setNotifPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const selectedMemberIdRef = useRef(selectedMemberId);
  useEffect(() => {
    selectedMemberIdRef.current = selectedMemberId;
  }, [selectedMemberId]);

  // Sincronizar selección automática desde prop o query param ?memberId=
  useEffect(() => {
    const targetId = urlMemberId || initialSelectedMemberId;
    if (targetId) {
      setSelectedMemberId(targetId);
    }
  }, [urlMemberId, initialSelectedMemberId]);

  // Comprobar estado inicial de suscripción Push
  useEffect(() => {
    let active = true;
    if (pushSupported) {
      getExistingPushSubscription().then((sub) => {
        if (active) {
          setPushSubscribed(Boolean(sub));
          if (typeof Notification !== 'undefined') {
            setNotifPermission(Notification.permission);
          }
        }
      });
    }
    return () => {
      active = false;
    };
  }, [pushSupported]);

  const fetchConversations = useCallback(async () => {
    if (!token) return;
    try {
      const data = await safeFetchJson(`${API_BASE}/api/kingdom/admin/chat/conversations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (Array.isArray(data)) {
        setConversations(data);
        setSelectedMemberId((prev) => {
          if (prev) return prev;
          if (urlMemberId) return urlMemberId;
          if (initialSelectedMemberId) return initialSelectedMemberId;
          if (data.length > 0 && window.innerWidth >= 768) {
            return data[0].memberId;
          }
          return null;
        });
      }
    } catch (err) {
      console.error('[Fetch Conversations Error]:', err);
    } finally {
      setLoading(false);
    }
  }, [token, urlMemberId, initialSelectedMemberId]);

  useEffect(() => {
    fetchConversations();
    const interval = setInterval(fetchConversations, 15000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  // Conexión Socket.io en vivo para actualizar conversaciones y contadores al instante
  useEffect(() => {
    if (!token) return;

    const socket = io(getSocketUrl(), {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500
    });

    const handleIncomingMessage = (payload) => {
      const msg = payload?.message || payload;
      const mId = payload?.memberId || msg?.memberId;
      if (!mId) {
        fetchConversations();
        return;
      }

      setConversations((prev) => {
        if (!prev.some((c) => c.memberId === mId)) return prev;
        const updated = prev.map((c) => {
          if (c.memberId !== mId) return c;
          const senderRole = msg?.senderRole || payload?.senderRole;
          const isCurrentlyOpen = selectedMemberIdRef.current === mId && !document.hidden;
          const nextUnread =
            typeof payload?.unreadCount === 'number'
              ? payload.unreadCount
              : senderRole === 'MEMBER' && !isCurrentlyOpen
              ? (c.unreadCount || 0) + 1
              : c.unreadCount || 0;

          return {
            ...c,
            lastMessage:
              msg?.content || msg?.mediaType
                ? {
                    ...(c.lastMessage || {}),
                    ...msg,
                    content:
                      msg.content ||
                      (msg.mediaType ? `[${msg.mediaType}]` : c.lastMessage?.content || ''),
                    createdAt: msg.createdAt || new Date().toISOString()
                  }
                : c.lastMessage,
            unreadCount: nextUnread
          };
        });

        return [...updated].sort((a, b) => {
          const da = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
          const db = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
          return db - da;
        });
      });

      fetchConversations();
    };

    socket.on('chat_notification', handleIncomingMessage);
    socket.on('new_message', handleIncomingMessage);

    socket.on('unread_count_updated', (data) => {
      if (data?.memberId !== undefined && typeof data?.unreadCount === 'number') {
        setConversations((prev) =>
          prev.map((c) =>
            c.memberId === data.memberId ? { ...c, unreadCount: data.unreadCount } : c
          )
        );
      } else {
        fetchConversations();
      }
    });

    socket.on('messages_read', ({ memberId: mId, readerRole }) => {
      if (mId && readerRole === 'ADMIN') {
        setConversations((prev) =>
          prev.map((c) => (c.memberId === mId ? { ...c, unreadCount: 0 } : c))
        );
      }
    });

    socket.on('member_status', ({ memberId: mId, online }) => {
      if (!mId) return;
      setConversations((prev) =>
        prev.map((c) => (c.memberId === mId ? { ...c, isOnline: online } : c))
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [token, fetchConversations]);

  const handleTogglePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    setPushStatus({ type: '', text: '' });
    try {
      if (pushSubscribed) {
        await unsubscribeFromKingdomPush(token);
        setPushSubscribed(false);
        setPushStatus({ type: 'info', text: 'Notificaciones móviles desactivadas en este dispositivo.' });
      } else {
        await subscribeToKingdomPush(token);
        setPushSubscribed(true);
        setPushStatus({ type: 'success', text: 'Notificaciones móviles activadas correctamente.' });
      }
    } catch (err) {
      setPushStatus({
        type: 'error',
        text: err.message || 'No se pudo configurar las notificaciones móviles.'
      });
    } finally {
      if (typeof Notification !== 'undefined') {
        setNotifPermission(Notification.permission);
      }
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    if (pushTesting) return;
    setPushTesting(true);
    setPushStatus({ type: '', text: '' });
    try {
      await sendTestKingdomPush(token);
      setPushStatus({ type: 'success', text: 'Notificación de prueba enviada.' });
    } catch (err) {
      setPushStatus({
        type: 'error',
        text: err.message || 'Error al enviar notificación de prueba.'
      });
    } finally {
      setPushTesting(false);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const q = searchTerm.toLowerCase();
    return (
      c.alias?.toLowerCase().includes(q) ||
      c.memberNumber?.toLowerCase().includes(q) ||
      c.internalName?.toLowerCase().includes(q)
    );
  });

  const selectedConversation = conversations.find((c) => c.memberId === selectedMemberId);

  return (
    <div className="w-full bg-[#080205] border border-gold-500/25 rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row h-[calc(100dvh-13rem)] min-h-[480px] md:h-[750px]">

      {/* ========================================================================= */}
      {/* COLUMNA IZQUIERDA: LISTA DE CONVERSACIONES                              */}
      {/* ========================================================================= */}
      <div className={`w-full md:w-80 lg:w-96 border-r border-gold-500/20 bg-[#0e0409] flex flex-col shrink-0 min-h-0 ${
        selectedMemberId ? 'hidden md:flex' : 'flex flex-1 md:flex-initial'
      }`}>

        {/* Cabecera de la lista */}
        <div className="p-4 border-b border-gold-500/20 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-5 h-5 text-gold-400 shrink-0" />
              <h2 className="font-brand font-bold text-base text-gold-200 truncate">Mensajería del Reino</h2>
            </div>
            <button
              onClick={fetchConversations}
              disabled={loading}
              className="p-1.5 rounded-lg border border-gray-800 text-gray-400 hover:text-gold-300 hover:border-gold-500/40 transition-colors shrink-0"
              title="Actualizar lista de chats"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Barra compacta de Notificaciones Push Móvil */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleTogglePush}
                disabled={pushBusy || (!pushSupported && !iosNeedsInstall)}
                className={`flex-1 min-w-0 py-1.5 px-2.5 rounded-lg border text-[11px] font-mono font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 ${
                  pushSubscribed
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-[#170810] border-gold-500/30 text-gold-300 hover:bg-gold-500/10'
                }`}
                title={pushSubscribed ? 'Desactivar notificaciones en este dispositivo' : 'Activar notificaciones push en este dispositivo'}
              >
                {pushSubscribed ? <Bell className="w-3.5 h-3.5 shrink-0" /> : <BellOff className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">
                  {pushBusy
                    ? 'Procesando...'
                    : pushSubscribed
                    ? '🔔 Notificaciones Móvil (Activas)'
                    : '🔔 Notificaciones Móvil'}
                </span>
              </button>

              {pushSubscribed && (
                <button
                  type="button"
                  onClick={handleTestPush}
                  disabled={pushTesting}
                  className="py-1.5 px-2.5 rounded-lg border border-gold-500/40 bg-gold-500/10 hover:bg-gold-500/20 text-gold-300 text-[11px] font-mono font-bold flex items-center gap-1 transition-colors shrink-0 disabled:opacity-50"
                  title="Enviar notificación de prueba"
                >
                  <Send className="w-3 h-3" />
                  <span>{pushTesting ? '...' : 'Probar'}</span>
                </button>
              )}
            </div>

            {iosNeedsInstall && (
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono text-amber-200 leading-snug flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  En iOS: pulsa <strong>Compartir</strong> → <strong>“Añadir a pantalla de inicio”</strong> y abre la app desde allí para activar las alertas.
                </span>
              </div>
            )}

            {!iosNeedsInstall && notifPermission === 'denied' && (
              <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-[10px] font-mono text-red-300 leading-snug flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <span>
                  Permiso de notificaciones bloqueado en el navegador. Actívalo en los ajustes del sitio para recibir avisos.
                </span>
              </div>
            )}

            {pushStatus.text && (
              <div
                className={`p-2 rounded-lg border text-[10px] font-mono leading-snug flex items-start gap-1.5 ${
                  pushStatus.type === 'error'
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : pushStatus.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-gold-500/10 border-gold-500/30 text-gold-200'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{pushStatus.text}</span>
              </div>
            )}
          </div>

          {/* Barra de búsqueda */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-gray-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar sumiso por alias o #..."
              className="w-full bg-[#170810] border border-gold-500/20 focus:border-gold-400 text-xs text-[#f5ebe1] placeholder-gray-500 rounded-xl pl-9 pr-3 py-2 outline-none"
            />
          </div>
        </div>

        {/* Lista scrolleable de chats */}
        <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-[#220d18]">
          {loading && conversations.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-gray-500">
              Cargando conversaciones...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-gray-500">
              No hay conversaciones registradas
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isSelected = c.memberId === selectedMemberId;
              const hasUnread = c.unreadCount > 0;

              return (
                <div
                  key={c.memberId}
                  onClick={() => {
                    setSelectedMemberId(c.memberId);
                    setConversations((prev) =>
                      prev.map((item) =>
                        item.memberId === c.memberId ? { ...item, unreadCount: 0 } : item
                      )
                    );
                  }}
                  className={`p-3.5 flex items-start gap-3 cursor-pointer transition-all border-l-2 ${
                    isSelected
                      ? 'bg-[#1e0a15] border-gold-400 text-white shadow-inner'
                      : 'hover:bg-[#15060f] border-transparent text-gray-300'
                  }`}
                >
                  {/* Avatar con presencia */}
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-full border border-gold-500/30 bg-[#1f0b17] flex items-center justify-center font-serif text-sm font-bold text-gold-300">
                      {c.avatarUrl ? (
                        <img src={c.avatarUrl} alt={c.alias} className="w-full h-full object-cover rounded-full" />
                      ) : (
                        c.alias?.charAt(0).toUpperCase() || 'S'
                      )}
                    </div>
                    {/* Indicador en línea */}
                    <span
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#0e0409] ${
                        c.isOnline ? 'bg-emerald-500 shadow-sm shadow-emerald-500/80 animate-pulse' : 'bg-gray-600'
                      }`}
                      title={c.isOnline ? 'En línea' : 'Desconectado'}
                    />
                  </div>

                  {/* Datos del sumiso y último mensaje */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="font-brand font-bold text-xs truncate text-gold-300">
                        {c.memberNumber} {c.alias}
                      </span>
                      {c.lastMessage && (
                        <span className="text-[10px] font-mono text-gray-500 shrink-0">
                          {new Date(c.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>

                    <p className={`text-xs truncate font-sans leading-snug ${hasUnread ? 'text-white font-semibold' : 'text-gray-400'}`}>
                      {c.lastMessage ? (
                        c.lastMessage.senderRole === 'ADMIN' ? `Tú: ${c.lastMessage.content}` : c.lastMessage.content
                      ) : (
                        <span className="italic text-gray-600">Sin mensajes aún</span>
                      )}
                    </p>

                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[9px] font-mono uppercase tracking-wider text-gray-500 truncate">
                        {c.groupName || 'Sin Grupo'}
                      </span>
                      {hasUnread && (
                        <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white font-mono text-[10px] font-bold shadow-sm shadow-red-700/50 shrink-0">
                          {c.unreadCount} nuevo{c.unreadCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

      </div>

      {/* ========================================================================= */}
      {/* COLUMNA DERECHA: VENTANA DE CHAT ACTIVA                                 */}
      {/* ========================================================================= */}
      <div className={`flex-1 flex flex-col bg-[#050103] min-h-0 min-w-0 ${
        !selectedMemberId ? 'hidden md:flex' : 'flex'
      }`}>
        {selectedMemberId && selectedConversation ? (
          <div className="flex-1 flex flex-col h-full min-h-0 min-w-0">
            {/* Barra superior con navegación móvil y botón de ir a CRM */}
            <div className="bg-[#12070c] border-b border-gold-500/25 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 shrink-0 min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  onClick={() => setSelectedMemberId(null)}
                  className="md:hidden p-1.5 rounded-lg border border-gold-500/30 text-gold-400 hover:text-white shrink-0"
                  title="Volver a lista de chats"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono text-gold-300 min-w-0 truncate">
                  Canal Directo: <strong>{selectedConversation.memberNumber} {selectedConversation.alias}</strong>
                </span>
              </div>

              <button
                onClick={() => navigate(`/admin/crm/${selectedConversation.memberId}`)}
                className="px-2.5 py-1 rounded-lg bg-gold-500/10 hover:bg-gold-500/20 border border-gold-500/30 text-gold-300 text-xs font-mono flex items-center gap-1.5 transition-colors shrink-0"
                title="Abrir expediente completo en el CRM"
              >
                <span className="hidden sm:inline">Ver Ficha CRM</span>
                <span className="sm:hidden">CRM</span>
                <ExternalLink className="w-3 h-3 text-gold-400" />
              </button>
            </div>

            {/* Componente ChatBox en modo Admin */}
            <div className="flex-1 min-h-0">
              <KingdomChatBox
                key={selectedMemberId}
                memberId={selectedMemberId}
                token={token}
                userRole="ADMIN"
                memberInfo={selectedConversation}
                heightClass="h-full"
                showQuickReplies={false}
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-500 space-y-3">
            <div className="w-16 h-16 rounded-2xl border border-gold-500/20 bg-[#12070c] flex items-center justify-center text-gold-400 shadow-xl">
              <Crown className="w-8 h-8 text-gold-400" />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-lg text-gold-200">Panel de Mensajería del Reino</h3>
              <p className="text-xs font-mono text-gray-400 max-w-sm">
                Selecciona a un sumiso de la lista para emitir órdenes en tiempo real, auditar reportes o revisar mandatos.
              </p>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
