import React, { useState, useEffect, useRef } from 'react';
import { Package, Plus, Edit, Trash2, Eye, EyeOff, ShieldAlert, Sparkles, RefreshCw, CheckCircle, Clock, Filter, Lock, Save, Copy, Upload, Image as ImageIcon, X, Heart, Crown, Users, Castle, BookOpen, Inbox, ShoppingBag, Gift, MessageSquare, Trophy, Truck, DollarSign, TrendingUp, Search, Link2, Check, ExternalLink } from 'lucide-react';
import { API_BASE, resolveMediaUrl, safeFetchJson } from '../config';
import { getProductPublicUrl, copyTextToClipboard } from '../utils/productLinks';
import princessVideo from '../princess-yakuza.mp4';
import { MediaPickerModal } from './MediaPickerModal';
import { KingdomCrmView } from './kingdom/KingdomCrmView';
import { KingdomHierarchyView } from './kingdom/KingdomHierarchyView';
import { KingdomActivitiesView } from './kingdom/KingdomActivitiesView';
import { KingdomRequestsView } from './kingdom/KingdomRequestsView';
import { KingdomHallOfFameAdmin } from './kingdom/KingdomHallOfFameAdmin';
import { KingdomAdminChatView } from './kingdom/KingdomAdminChatView';
import { KingdomRankingAdmin } from './kingdom/KingdomRankingAdmin';
import { CrowdfundingAdmin } from './CrowdfundingAdmin';
import { ShippingMethodsAdmin } from './ShippingMethodsAdmin';
import { ProductTypeConfigEditor, parsePurchaseConfig } from './ProductTypeConfigEditor';
import { MemberCrmModal } from './kingdom/MemberCrmModal';
import { useLocation, useNavigate } from 'react-router-dom';

const ROUTE_TAB_MAP = {
  'pedidos': 'orders',
  'orders': 'orders',
  'catalogo': 'items',
  'items': 'items',
  'categorias': 'categories',
  'categories': 'categories',
  'extras': 'extras',
  'paqueteria': 'packaging',
  'packaging': 'packaging',
  'envios': 'shipping',
  'shipping': 'shipping',
  'crowdfunding': 'crowdfunding',
  'regalos': 'crowdfunding',
  'suscripciones': 'subscriptions',
  'subscriptions': 'subscriptions',
  'crm': 'kingdom_crm',
  'chat': 'kingdom_chat',
  'mensajes': 'kingdom_chat',
  'jerarquia': 'kingdom_hierarchy',
  'actividades': 'kingdom_activities',
  'solicitudes': 'kingdom_requests',
  'muro-fama': 'kingdom_hall_of_fame',
  'ranking': 'kingdom_ranking',
  'sorteo': 'launch',
  'launch': 'launch',
  'princess': 'princess',
  'banner': 'banner',
  'valoraciones': 'reviews',
  'reviews': 'reviews'
};

const TAB_ROUTE_MAP = {
  'orders': '/admin/pedidos',
  'items': '/admin/catalogo',
  'categories': '/admin/categorias',
  'extras': '/admin/extras',
  'packaging': '/admin/paqueteria',
  'shipping': '/admin/envios',
  'crowdfunding': '/admin/crowdfunding',
  'subscriptions': '/admin/suscripciones',
  'kingdom_crm': '/admin/crm',
  'kingdom_chat': '/admin/chat',
  'kingdom_hierarchy': '/admin/jerarquia',
  'kingdom_activities': '/admin/actividades',
  'kingdom_requests': '/admin/solicitudes',
  'kingdom_hall_of_fame': '/admin/muro-fama',
  'kingdom_ranking': '/admin/ranking',
  'launch': '/admin/sorteo',
  'princess': '/admin/princess',
  'banner': '/admin/banner',
  'reviews': '/admin/valoraciones'
};

export default function AdminPanel({ onBackToStore, onRefreshData }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [token, setToken] = useState(localStorage.getItem('yakuza_admin_token') || '');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('orders'); // orders, items, categories, reviews, banner, princess, launch, extras, packaging

  // Detectar ?memberId= en URL para preseleccionar conversación en Chat Admin
  const searchParams = new URLSearchParams(location.search);
  const chatMemberId = searchParams.get('memberId');

  // Detectar si estamos en una subpágina de sumiso: /admin/crm/:memberId o /admin/crm/member/:memberId
  const crmMemberMatch = location.pathname.match(/\/admin\/crm\/(?:member\/)?([a-zA-Z0-9_-]+)/);
  const activeMemberId = crmMemberMatch ? crmMemberMatch[1] : null;

  useEffect(() => {
    if (activeMemberId) {
      setActiveTab('kingdom_crm');
      return;
    }
    const cleanPath = location.pathname.replace(/^\/admin\/?/, '').split('/')[0];
    if (cleanPath && ROUTE_TAB_MAP[cleanPath]) {
      setActiveTab(ROUTE_TAB_MAP[cleanPath]);
    }
  }, [location.pathname, activeMemberId]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    const targetRoute = TAB_ROUTE_MAP[tabId] || '/admin';
    navigate(targetRoute);
  };

  // Data states
  const [orders, setOrders] = useState([]);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [banner, setBanner] = useState({ badge: '', title: '', subtitle: '', bgImageUrl: '', buttonText: '' });
  const [extras, setExtras] = useState([]);
  const [packaging, setPackaging] = useState([]);
  const [revenueSummary, setRevenueSummary] = useState(null);
  const [adminSubscriptions, setAdminSubscriptions] = useState({ kingdomSubscriptions: [], storeSubscriptionOrders: [] });
  const [subscriptionSearch, setSubscriptionSearch] = useState('');
  const [newTierForm, setNewTierForm] = useState({ name: '', price: '', description: '' });
  const launchDefaults = {
    state: 'soon',
    enabled: true,
    targetFollowers: 2000,
    countdownTarget: '',
    showCountdown: true,
    followersSource: 'auto',
    followersManual: 0,
    twitterHandle: '',
    twitterUrl: '',
    prize: { name: '', description: '', valueLabel: '', imageUrl: '' },
    howToEnterBody: '',
    terms: '',
    featuredItemIds: [],
    raffleNumbers: {
      total: 100,
      assigned: {}
    }
  };
  const [launch, setLaunch] = useState(launchDefaults);
  const [launchFollowers, setLaunchFollowers] = useState(null);
  const [refreshingFollowers, setRefreshingFollowers] = useState(false);
  const [selectedRaffleNum, setSelectedRaffleNum] = useState(null);
  const [raffleBuyerInput, setRaffleBuyerInput] = useState('');
  const [raffleNotesInput, setRaffleNotesInput] = useState('');
  const [raffleFilterText, setRaffleFilterText] = useState('');
  const [loading, setLoading] = useState(false);

  const defaultPrincessForm = {
    badge: "✦ SECCIÓN EXCLUSIVA D/S & PROTOCOLO DE LA PRINCESA ✦",
    titleImageUrl: "/yakuza-princess-title.png",
    titleTop: "YAKUZA",
    titleAccent: "PRINCESS",
    headerQuote: "“La sensación es la de entrar en un club privado extremadamente exclusivo. El acceso a mi energía no se compra: se conquista, se honra y se tributa con absoluta devoción.”",
    visionBannerUrl: "/princess-vision-banner.png",
    visionTitle: "Mi Visión en la Relación D/s",
    visionText1: "Quiero a alguien que pueda ser desarmado completamente, reconstruido por mis manos a mi imagen y para mi placer. Tu vida dejará de ser tuya; existirás solo para orbitarme. Tu único límite será no fallarme. El miedo inicial es natural, pero conmigo se convierte en adicción. Sé lo que deseas, y lo voy a tomar todo. Cada resistencia es solo un paso más hacia tu total entrega. No acepto a sumisos brat o sigma, no me apetece estar peleando constantemente por hacer algo que ambos queremos.",
    visionPoint1: "Tu propósito es claro: servirme, enriquecerme y ser moldeado para satisfacerme.",
    visionPoint2: "Olvídate de lo demás, solo importo yo. Tu vida será reconfigurada para contribuir en mi visión del BDSM.",
    visionQuote: "Quienes han sido lo suficientemente valientes como para entregarse lo saben: el miedo se pasa, pero la adicción a mí es para siempre.",
    requirementsTitle: "Requisitos para Servirme",
    requirementsList: [
      "Debes ser mayor de edad, tener trabajo estable y mentalidad de crecimiento.",
      "Debe gustarte el Findom, Finfet o tributar tratamiento de Princesa para optar a una relación D/s a largo plazo.",
      "Respeta mi tiempo y mi vida; aquí no hay sitio para la necesidad constante de atención sin tributar.",
      "Si decides comprometerte a SERVIRME, hazlo con seriedad, dedicación y reverencia."
    ],
    noResponseTitle: "No respondo a:",
    noResponseList: [
      "Mensajes sin educación o sin un motivo claro.",
      "Propuestas básicas de conversación sin tributo previo.",
      "Mensajes cargados de necesidad. Enviar insistentes mensajes solo aumentará mi desgana de contestarte.",
      "Si no has leído esta información antes de escribir."
    ],
    unblockNote: "* Desbloqueo tras falta grave: 666€ (Que te resulte un infierno volver a mí si estuviste a mis pies y no me valoraste).",
    protocolBadge: "PROTOCOLO OBLIGATORIO",
    protocolTitle: "Cómo Dirigirte a la Princesa",
    protocolSteps: [
      { title: "1. Tributo Inicial", text: "Haz un tributo inicial de 50€ (mínimo) como muestra de sumisión y respeto hacia mi tiempo." },
      { title: "2. Comprobante", text: "Envía la captura de pantalla del tributo inmediatamente por X / Telegram." },
      { title: "3. Mensaje Plantilla", text: "“Hola buenas, soy [Nombre] de [Ciudad], tengo X años. Me gustaría saber si le complacería usarme para...”" }
    ],
    ratesTitle: "Tarifas de Interacción Privada:",
    ratesList: [
      { label: "Por mensaje privado", price: "25€" },
      { label: "Aspirante diario", price: "100€ / día" },
      { label: "Aspirante semanal", price: "700€ / sem" },
      { label: "Plaza en el Reino", price: "1.000€ / mes" }
    ],
    kingdomHeaderBadge: "JERARQUÍA DEL REINO",
    kingdomHeaderTitle: "Haz clic en cada tarjeta para girarla y leer sus privilegios",
    kingdomTiers: [
      {
        id: "plebeyos",
        badge: "NIVEL 1",
        title: "PLEBEYOS",
        subtitle: "Sumisos humildes de primer nivel",
        frontText: "Sumisos que desean servir y ser útiles de alguna forma desde el respeto y la devoción.",
        backTitle: "Órdenes & Grupo Telegram",
        backText: "Recibes órdenes y tareas gratuitas en el grupo oficial de Telegram. El único requisito es la disponibilidad, eficacia y la satisfacción de haberme complacido."
      },
      {
        id: "sirvientes",
        badge: "NIVEL 2",
        title: "SIRVIENTES",
        subtitle: "Trato directo & Contratos",
        frontText: "Sumisos entregados que se encargan de hacer la vida de la Princesa más fácil.",
        backTitle: "Contacto Directo & Club 1k",
        backText: "Contacto directo con la Princesa, tareas personalizadas y recompensas directas al entrar en el club 1k. Contratos desbloqueados y opción de ascenso a Caballeros."
      },
      {
        id: "caballeros",
        badge: "NIVEL 3",
        title: "CABALLEROS",
        subtitle: "Aspirantes a Propiedad",
        frontText: "Sumisos que aspiran a ser propiedad exclusiva de la Princesa. ¿Conseguirás ser uno de ellos?",
        backTitle: "Cashmeets & Citas Presenciales",
        backText: "Exploraremos la dinámica juntos. Evaluaciones de sumisión, aftercare exclusivo, cashmeets, cashdrops y entregas de productos en mano."
      },
      {
        id: "elegidos",
        badge: "NIVEL MÁXIMO",
        title: "LOS ELEGIDOS",
        subtitle: "Pertenencia Absoluta (D/s)",
        frontText: "Pertenece en mente, cuerpo y espíritu a la Princesa de manera presencial y online.",
        backTitle: "Propiedad de la Diosa",
        backText: "Tu cuerpo, tu voluntad, tu mente y tu alma son míos. Soy tu propósito, tu guía y Dueña de todo tu ser. Citas presenciales exclusivas y tributo de vida."
      }
    ],
    buttonStoreText: "Explorar el Catálogo de la Tienda"
  };
  const [princessForm, setPrincessForm] = useState(defaultPrincessForm);
  const [savingPrincess, setSavingPrincess] = useState(false);
  const [uploadingVisionBanner, setUploadingVisionBanner] = useState(false);

  // ISO UTC -> string "YYYY-MM-DDTHH:mm" para <input type="datetime-local">
  const isoToLocalInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Media Picker Modal State
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [mediaPickerTarget, setMediaPickerTarget] = useState('item_images');

  // Drag & drop state
  const [draggedItemIndex, setDraggedItemIndex] = useState(null);
  const [draggedCategoryIndex, setDraggedCategoryIndex] = useState(null);

  // Edit Category Modal State
  const [editingCategory, setEditingCategory] = useState(null);
  const [categoryForm, setCategoryForm] = useState({ name: '', slug: '', description: '', active: true, order: 0 });

  // Edit Review Modal State
  const [editingReview, setEditingReview] = useState(null);
  const [reviewForm, setReviewForm] = useState({ itemId: '', author: '', rating: 5, text: '', active: true, mediaUrls: [] });

  // Edit Item Modal State
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({
    code: '',
    name: '',
    description: '',
    conditionsHtml: '',
    basePrice: 50,
    status: 'AVAILABLE',
    stock: 1,
    categoryId: '',
    featured: false,
    weightGrams: '',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    images: []
  });
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [copiedItemId, setCopiedItemId] = useState(null);

  const handleCopyItemLink = async (item, key) => {
    const url = getProductPublicUrl(item);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedItemId(key);
      window.setTimeout(() => {
        setCopiedItemId((prev) => (prev === key ? null : prev));
      }, 2200);
    } else {
      window.prompt('Copia este enlace del artículo:', url);
    }
  };

  // Edit Extra Modal State
  const [editingExtra, setEditingExtra] = useState(null);
  const [extraForm, setExtraForm] = useState({
    name: '',
    description: '',
    price: 15,
    unitType: 'UNITS',
    maxQuantity: 10,
    available: true
  });

  // Edit Packaging Modal State
  const [editingPackaging, setEditingPackaging] = useState(null);
  const [packagingForm, setPackagingForm] = useState({
    name: '',
    description: '',
    price: 0,
    optionType: 'STANDARD',
    active: true
  });

  // Order Details Modal State
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [internalNotesInput, setInternalNotesInput] = useState('');

  // Easter Egg state
  const [easterEggOpen, setEasterEggOpen] = useState(false);
  const videoRef = useRef(null);

  const orderStatuses = [
    'PAGO_PENDIENTE',
    'PAGADO',
    'PENDIENTE_VERIFICACION',
    'VERIFICADO',
    'EN_PREPARACION',
    'CONTACTADO',
    'PENDIENTE_ENVIO',
    'ENVIADO',
    'COMPLETADO',
    'CANCELADO',
    'REEMBOLSADO'
  ];

  // Auto Login or verify token
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch(`${API_BASE}/api/portfolio/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, password: passwordInput })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Credenciales incorrectas');

      localStorage.setItem('yakuza_admin_token', data.token);
      setToken(data.token);
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('yakuza_admin_token');
    setToken('');
  };

  const fetchRevenueSummary = () => {
    if (!token) return;
    fetch(`${API_BASE}/api/store/admin/revenue-summary`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data && typeof data === 'object' && !data.error) setRevenueSummary(data);
      })
      .catch(() => {});
  };

  const fetchSubscriptions = () => {
    if (!token) return;
    fetch(`${API_BASE}/api/store/admin/subscriptions`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (!data || data.error) return;
        if (Array.isArray(data)) {
          setAdminSubscriptions({ kingdomSubscriptions: data, storeSubscriptionOrders: [] });
        } else {
          setAdminSubscriptions({
            kingdomSubscriptions: data.kingdomSubscriptions || data.automaticSubscriptions || data.subscriptions || [],
            storeSubscriptionOrders: data.storeSubscriptionOrders || data.subscriptionOrders || data.orders || []
          });
        }
      })
      .catch(() => {});
  };

  // Fetch all admin datasets
  const fetchAllData = () => {
    if (!token) return;
    setLoading(true);

    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch(`${API_BASE}/api/store/admin/orders`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/store/admin/items`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/store/admin/categories`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/store/admin/item-reviews`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/store/banner`).then(r => r.json()),
      fetch(`${API_BASE}/api/store/admin/extras`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/store/admin/packaging`, { headers }).then(r => r.json()),
      fetch(`${API_BASE}/api/store/launch`).then(r => r.json()).catch(() => null),
      fetch(`${API_BASE}/api/store/princess`).then(r => r.json()).catch(() => null),
      fetch(`${API_BASE}/api/store/admin/revenue-summary`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${API_BASE}/api/store/admin/subscriptions`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null)
    ])
      .then(([ordersData, itemsData, categoriesData, reviewsData, bannerData, extrasData, packagingData, launchData, princessData, revData, subData]) => {
        if (ordersData?.error || itemsData?.error || categoriesData?.error) {
          console.warn('[AdminPanel] Token de sesión expirado o inválido. Cerrando sesión...');
          handleLogout();
          setLoginError('Tu sesión ha expirado. Por favor, vuelve a iniciar sesión para ver los artículos.');
          setLoading(false);
          return;
        }
        if (Array.isArray(ordersData)) setOrders(ordersData);
        if (Array.isArray(itemsData)) setItems(itemsData);
        if (Array.isArray(categoriesData)) setCategories(categoriesData);
        if (Array.isArray(reviewsData)) setReviews(reviewsData);
        if (bannerData && typeof bannerData === 'object') setBanner(bannerData);
        if (Array.isArray(extrasData)) setExtras(extrasData);
        if (Array.isArray(packagingData)) setPackaging(packagingData);
        if (revData && typeof revData === 'object' && !revData.error) setRevenueSummary(revData);
        if (subData && !subData.error) {
          if (Array.isArray(subData)) {
            setAdminSubscriptions({ kingdomSubscriptions: subData, storeSubscriptionOrders: [] });
          } else {
            setAdminSubscriptions({
              kingdomSubscriptions: subData.kingdomSubscriptions || subData.automaticSubscriptions || subData.subscriptions || [],
              storeSubscriptionOrders: subData.storeSubscriptionOrders || subData.subscriptionOrders || subData.orders || []
            });
          }
        }
        if (launchData && typeof launchData === 'object') {
          setLaunch(prev => ({
            ...prev,
            ...(launchData.config || {}),
            prize: { ...prev.prize, ...((launchData.config && launchData.config.prize) || {}) }
          }));
          if (launchData.followers) setLaunchFollowers(launchData.followers);
        }
        if (princessData && typeof princessData === 'object' && !princessData.error) {
          setPrincessForm(prev => ({
            ...prev,
            ...princessData
          }));
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    if (token) fetchAllData();
  }, [token]);

  // Seed default demo data if needed
  const handleSeedDefault = async () => {
    if (!confirm('¿Deseas inicializar los datos por defecto (artículos, extras y embalajes)?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/seed-default`, {
        method: 'POST',

        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      alert(data.message || 'Datos inicializados');
      fetchAllData();
    } catch (err) {
      alert('Error inicializando datos');
    }
  };

  // Image Upload handler
  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImage(true);
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    try {
      if (editingItem?.id) {
        const res = await fetch(`${API_BASE}/api/store/admin/items/${editingItem.id}/media`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        });
        const createdMedia = await res.json();
        if (!res.ok) throw new Error(createdMedia.error || 'Error al subir archivos multimedia');

        const newMediaList = Array.isArray(createdMedia) ? createdMedia : [createdMedia];
        setEditingItem(prev => ({
          ...prev,
          media: [...(prev.media || []), ...newMediaList]
        }));
        fetchAllData();
      } else {
        const res = await fetch(`${API_BASE}/api/store/admin/media/upload`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al subir imagen o vídeo');

        if (data.urls && Array.isArray(data.urls)) {
          setItemForm(prev => ({
            ...prev,
            images: [...prev.images, ...data.urls]
          }));
        }
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  // Subir imagen para Banner de Visión / Normas D/s
  const handleUploadVisionBanner = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVisionBanner(true);
    const formData = new FormData();
    formData.append('files', file);
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/media/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al subir imagen de banner');
      if (data.urls && data.urls.length > 0) {
        setPrincessForm(prev => ({ ...prev, visionBannerUrl: data.urls[0] }));
      }
    } catch (err) {
      alert(err.message || 'Error al subir la imagen');
    } finally {
      setUploadingVisionBanner(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    if (newImageUrl.trim()) {
      setItemForm(prev => ({
        ...prev,
        images: [...prev.images, newImageUrl.trim()]
      }));
      setNewImageUrl('');
    }
  };

  const handleRemoveImage = (idx) => {
    setItemForm(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx)
    }));
  };

  // Update Order Status
  const handleUpdateOrderStatus = async (orderId, newStatus, paymentStatus) => {
    try {
      const body = {
        orderStatus: newStatus,
        internalNotes: internalNotesInput
      };
      if (paymentStatus) {
        body.paymentStatus = paymentStatus;
      } else if (['PAGADO', 'VERIFICADO', 'EN_PREPARACION', 'EN_PROCESO', 'ENVIADO', 'ENTREGADO', 'COMPLETADO'].includes(newStatus)) {
        body.paymentStatus = 'PAID';
      } else if (newStatus === 'PAGO_PENDIENTE') {
        body.paymentStatus = 'PENDING';
      }

      const res = await fetch(`${API_BASE}/api/store/admin/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });
      const updated = await res.json();
      setOrders(orders.map(o => o.id === orderId ? updated : o));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
      fetchRevenueSummary();
      fetchSubscriptions();
      if (updated.itemCode === 'SORTEO-2K') {
        fetchAllData();
      }
    } catch (err) {
      alert('Error actualizando pedido');
    }
  };

  // Save Item (Create or Update)
  const handleSaveItem = async (e) => {
    e.preventDefault();
    try {
      const isEdit = Boolean(editingItem?.id);
      const url = isEdit ? `${API_BASE}/api/store/admin/items/${editingItem.id}` : `${API_BASE}/api/store/admin/items`;
      const method = isEdit ? 'PUT' : 'POST';

      const cfg = parsePurchaseConfig(itemForm.purchaseConfig);
      const skipDefaultTiers =
        (itemForm.productType || 'PHYSICAL') !== 'PHYSICAL' ||
        Boolean(cfg.useCustomOptionsOnly) ||
        (Array.isArray(cfg.variants) && cfg.variants.length > 0);

      const payload = isEdit
        ? itemForm
        : { ...itemForm, skipDefaultTiers };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando artículo');

      setEditingItem(null);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Gestión de Tiers de un artículo existente
  const handleCreateItemTier = async (itemId) => {
    if (!newTierForm.name.trim()) return alert('Indica el nombre de la modalidad/tier.');
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/items/${itemId}/tiers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: newTierForm.name.trim(),
          price: parseFloat(newTierForm.price) || 0,
          description: newTierForm.description.trim() || null,
          tierType: 'CUSTOM'
        })
      });
      const created = await res.json();
      if (!res.ok) throw new Error(created.error || 'Error creando modalidad');
      setEditingItem(prev => prev ? { ...prev, tiers: [...(prev.tiers || []), created] } : prev);
      setNewTierForm({ name: '', price: '', description: '' });
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateItemTier = async (tierId, patch) => {
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/tiers/${tierId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(patch)
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || 'Error actualizando modalidad');
      setEditingItem(prev => prev ? {
        ...prev,
        tiers: (prev.tiers || []).map(t => (t.id === tierId ? updated : t))
      } : prev);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteItemTier = async (itemId, tierId) => {
    if (!confirm('¿Eliminar esta modalidad/tier?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/items/${itemId}/tiers/${tierId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Error eliminando modalidad');
      }
      setEditingItem(prev => prev ? {
        ...prev,
        tiers: (prev.tiers || []).filter(t => t.id !== tierId)
      } : prev);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteItem = async (id) => {
    if (!confirm('¿Seguro que deseas eliminar este artículo?')) return;
    try {
      await fetch(`${API_BASE}/api/store/admin/items/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAllData();
    } catch (err) {
      alert('Error al eliminar artículo');
    }
  };

  const handleToggleItemActive = async (item) => {
    try {
      const nextActive = item.active === false ? true : false;
      const res = await fetch(`${API_BASE}/api/store/admin/items/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ active: nextActive })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cambiando visibilidad');
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Save Extra
  const handleSaveExtra = async (e) => {
    e.preventDefault();
    try {
      const url = editingExtra?.id ? `${API_BASE}/api/store/admin/extras/${editingExtra.id}` : `${API_BASE}/api/store/admin/extras`;
      const method = editingExtra?.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(extraForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando extra');

      setEditingExtra(null);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteExtra = async (id) => {
    if (!confirm('¿Seguro que deseas eliminar este extra?')) return;
    try {
      await fetch(`${API_BASE}/api/store/admin/extras/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAllData();
    } catch (err) {
      alert('Error al eliminar extra');
    }
  };

  // Save Packaging
  const handleSavePackaging = async (e) => {
    e.preventDefault();
    try {
      const url = editingPackaging?.id ? `${API_BASE}/api/store/admin/packaging/${editingPackaging.id}` : `${API_BASE}/api/store/admin/packaging`;
      const method = editingPackaging?.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(packagingForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando opción de embalaje');

      setEditingPackaging(null);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeletePackaging = async (id) => {
    if (!confirm('¿Seguro que deseas eliminar esta opción de embalaje?')) return;
    try {
      await fetch(`${API_BASE}/api/store/admin/packaging/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAllData();
    } catch (err) {
      alert('Error al eliminar opción de embalaje');
    }
  };

  // Category Save / Delete / Reorder
  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      const url = editingCategory?.id ? `${API_BASE}/api/store/admin/categories/${editingCategory.id}` : `${API_BASE}/api/store/admin/categories`;
      const method = editingCategory?.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(categoryForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando categoría');
      setEditingCategory(null);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!confirm('¿Seguro que deseas eliminar esta categoría?')) return;
    try {
      await fetch(`${API_BASE}/api/store/admin/categories/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAllData();
    } catch (err) {
      alert('Error al eliminar categoría');
    }
  };

  const handleCategoryDrop = async (dropIndex) => {
    if (draggedCategoryIndex === null || draggedCategoryIndex === dropIndex) return;
    const next = [...categories];
    const [moved] = next.splice(draggedCategoryIndex, 1);
    next.splice(dropIndex, 0, moved);
    setCategories(next);
    setDraggedCategoryIndex(null);
    try {
      await fetch(`${API_BASE}/api/store/admin/categories/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ items: next.map((cat, order) => ({ id: cat.id, order })) })
      });
    } catch (e) {
      alert('Error reordenando categorías');
    }
  };

  // Item Drop Reorder
  const handleItemDrop = async (dropIndex) => {
    if (draggedItemIndex === null || draggedItemIndex === dropIndex) return;
    const next = [...items];
    const [moved] = next.splice(draggedItemIndex, 1);
    next.splice(dropIndex, 0, moved);
    setItems(next);
    setDraggedItemIndex(null);
    try {
      await fetch(`${API_BASE}/api/store/admin/items/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ items: next.map((it, order) => ({ id: it.id, order })) })
      });
    } catch (e) {
      alert('Error reordenando artículos');
    }
  };

  // Item Media Upload (Photos & Videos up to 200MB)
  const handleItemMediaUpload = async (itemId, files) => {
    if (!files || files.length === 0) return;
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/items/${itemId}/media`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error subiendo multimedia');
      alert('Multimedia subida correctamente');
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteItemMedia = async (itemId, mediaId) => {
    if (!confirm('¿Eliminar esta foto/vídeo del producto?')) return;
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/items/${itemId}/media/${mediaId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Error al eliminar multimedia');

      // Actualizar estado local inmediatamente para que desaparezca del modal
      setEditingItem(prev => prev ? {
        ...prev,
        media: (prev.media || []).filter(m => m.id !== mediaId)
      } : prev);

      fetchAllData();
    } catch (err) {
      alert(err.message || 'Error al eliminar multimedia');
    }
  };

  // Reviews Save / Delete
  const handleSaveReview = async (e) => {
    e.preventDefault();
    try {
      const url = editingReview?.id ? `${API_BASE}/api/store/admin/item-reviews/${editingReview.id}` : `${API_BASE}/api/store/admin/items/${reviewForm.itemId}/reviews`;
      const method = editingReview?.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(reviewForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando reseña');
      setEditingReview(null);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteReview = async (id) => {
    if (!confirm('¿Seguro que deseas eliminar esta reseña?')) return;
    try {
      await fetch(`${API_BASE}/api/store/admin/item-reviews/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchAllData();
    } catch (err) {
      alert('Error al eliminar reseña');
    }
  };

  // Banner Save
  const handleSaveBanner = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/banner`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(banner)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando portada');
      alert('Portada / Banner del Hero actualizado correctamente.');
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  // Yakuza Princess Save
  const handleSavePrincessConfig = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSavingPrincess(true);
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/princess`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(princessForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando configuración de Yakuza Princess');
      alert('¡Configuración y textos de Yakuza Princess guardados con éxito!');
      fetchAllData();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert(err.message || 'Error guardando configuración');
    } finally {
      setSavingPrincess(false);
    }
  };

  // ==== Grand Opening / Sorteo ====
  const handleSaveLaunch = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...launch,
        countdownTarget: launch.countdownTarget ? new Date(launch.countdownTarget).toISOString() : null
      };
      await safeFetchJson(`${API_BASE}/api/store/admin/launch`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      alert('Configuración del Grand Opening guardada.');
      fetchAllData();
    } catch (err) {
      alert(err.message || 'Error guardando lanzamiento');
    }
  };

  const handleRefreshFollowers = async () => {
    setRefreshingFollowers(true);
    try {
      const res = await fetch(`${API_BASE}/api/store/admin/launch/refresh-followers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error refrescando followers');
      fetchAllData();
    } catch (err) {
      alert(err.message);
    } finally {
      setRefreshingFollowers(false);
    }
  };

  const toggleFeaturedItem = (id) => {
    setLaunch(prev => ({
      ...prev,
      featuredItemIds: prev.featuredItemIds.includes(id)
        ? prev.featuredItemIds.filter(i => i !== id)
        : [...prev.featuredItemIds, id]
    }));
  };


  // Login Form View if unauthenticated
  if (!token) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 glass-modal rounded-2xl text-gray-100 shadow-2xl">
        <div className="text-center mb-6">
          <Lock className="w-10 h-10 text-crimson-500 mx-auto mb-2" />
          <h2 className="font-sans font-bold text-xl text-white">Panel de Administración Yakuza</h2>
          <p className="text-xs text-gray-400">Introduce tus credenciales para acceder a la gestión.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-gray-300 mb-1">Email de Admin</label>
            <input
              type="email"
              value={emailInput}
              onChange={e => setEmailInput(e.target.value)}
              placeholder="admin@yakuza.com"
              className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-gray-300 mb-1">Contraseña</label>
            <input
              type="password"
              value={passwordInput}
              onChange={e => setPasswordInput(e.target.value)}
              className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-400"
              required
            />
          </div>

          {loginError && (
            <p className="text-xs text-crimson-400 bg-crimson-600/10 p-2 rounded border border-crimson-500/20">{loginError}</p>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onBackToStore}
              className="py-2.5 px-4 rounded-xl border border-gray-800 text-xs text-gray-400"
            >
              Volver
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase"
            >
              Acceder
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Subpágina independiente de cada sumiso en el CRM (NO como modal)
  if (token && activeMemberId) {
    return (
      <div className="w-full min-h-screen bg-[#080305]">
        <MemberCrmModal
          key={activeMemberId}
          memberId={activeMemberId}
          token={token}
          isSubpage={true}
          onSelectMember={(newId) => navigate(`/admin/crm/${newId}`)}
          onClose={() => navigate('/admin/crm')}
          onRefreshList={() => {
            fetchAllData();
            if (onRefreshData) onRefreshData();
          }}
        />
      </div>
    );
  }

  const pendingOrdersCount = orders.filter(o => o.orderStatus === 'PAGO_PENDIENTE' || o.paymentStatus !== 'PAID').length;
  const pendingRaffleCount = Object.values(launch.raffleNumbers?.assigned || {}).filter(a => a.status === 'PENDING').length;

  const tabGroups = [
    {
      id: 'store',
      label: 'Tienda & Pedidos',
      icon: ShoppingBag,
      badge: pendingOrdersCount > 0 ? `${pendingOrdersCount} pend.` : null,
      subTabs: [
        { id: 'orders', label: `Pedidos (${orders.length})`, icon: Package, badge: pendingOrdersCount > 0 ? `${pendingOrdersCount}` : null },
        { id: 'items', label: `Artículos & Catálogo (${items.length})`, icon: Sparkles },
        { id: 'subscriptions', label: 'Suscripciones', icon: Crown },
        { id: 'crowdfunding', label: 'Crowdfunding / Regalos', icon: Gift },
        { id: 'categories', label: `Categorías (${categories.length})`, icon: Filter },
        { id: 'shipping', label: 'Métodos de Envío', icon: Truck },
        { id: 'extras', label: `Extras (${extras.length})`, icon: Plus },
        { id: 'packaging', label: `Embalaje (${packaging.length})`, icon: Package }
      ]
    },
    {
      id: 'kingdom',
      label: 'El Reino (Club Privado)',
      icon: Castle,
      subTabs: [
        { id: 'kingdom_ranking', label: 'Ranking del Reino', icon: Trophy },
        { id: 'kingdom_crm', label: 'CRM Miembros', icon: Users },
        { id: 'kingdom_chat', label: 'Chat y Mensajería', icon: MessageSquare },
        { id: 'kingdom_hierarchy', label: 'Jerarquía Reino', icon: Castle },
        { id: 'kingdom_activities', label: 'Biblioteca Objetivos', icon: BookOpen },
        { id: 'kingdom_requests', label: 'Candidatos (Comparativa)', icon: Inbox },
        { id: 'kingdom_hall_of_fame', label: 'Muro de la Fama', icon: Crown }
      ]
    },
    {
      id: 'events',
      label: 'Sorteo 2K & Eventos',
      icon: Gift,
      badge: pendingRaffleCount > 0 ? `${pendingRaffleCount} pend.` : null,
      subTabs: [
        { id: 'launch', label: 'Gran Sorteo 2K / Giveaway', icon: Gift, badge: pendingRaffleCount > 0 ? `${pendingRaffleCount}` : null }
      ]
    },
    {
      id: 'branding',
      label: 'Identidad & Web',
      icon: Crown,
      subTabs: [
        { id: 'princess', label: 'Yakuza Princess (Perfil)', icon: Crown },
        { id: 'banner', label: 'Portada / Hero', icon: ImageIcon },
        { id: 'reviews', label: `Reseñas & Fotos (${reviews.length})`, icon: Heart }
      ]
    }
  ];

  const activeGroup = tabGroups.find(g => g.subTabs.some(s => s.id === activeTab)) || tabGroups[0];

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 text-gray-100">
      
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 pb-6 border-b border-gray-800">
        <div>
          <span className="text-xs font-mono text-gold-400 uppercase tracking-widest block">Panel Privado</span>
          <h1 className="font-sans font-extrabold text-2xl text-white">Gestión de Yakuza Store</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={handleSeedDefault}
            className="py-2 px-3 rounded-lg bg-gold-500/10 hover:bg-gold-500/20 text-gold-400 border border-gold-500/30 text-xs font-mono flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Cargar Datos por Defecto
          </button>
          <button
            onClick={handleLogout}
            className="py-2 px-3 rounded-lg bg-dark-900 border border-gray-800 text-gray-400 hover:text-white text-xs font-mono"
          >
            Cerrar Sesión
          </button>
        </div>
      </div>

      {/* NAVEGACIÓN EN 2 NIVELES */}
      <div className="space-y-3 mb-8">
        {/* Nivel 1: Categorías Maestras */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 bg-dark-950/90 p-2 rounded-2xl border border-gold-500/25 shadow-xl backdrop-blur-md">
          {tabGroups.map(group => {
            const isGroupActive = activeGroup.id === group.id;
            const IconComponent = group.icon;

            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  if (!isGroupActive) {
                    handleTabChange(group.subTabs[0].id);
                  }
                }}
                className={`py-3 px-3.5 rounded-xl font-sans text-xs font-bold transition-all flex items-center justify-between relative overflow-hidden group ${
                  isGroupActive
                    ? 'bg-gradient-to-r from-bordeaux-700 via-bordeaux-600 to-dark-950 border border-gold-400 text-gold-200 shadow-lg shadow-gold-500/15 ring-1 ring-gold-400/40'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isGroupActive ? 'bg-gold-500/25 text-gold-300' : 'bg-dark-900 text-gray-400 group-hover:text-gold-400'
                  }`}>
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <span className="tracking-wide truncate">{group.label}</span>
                </div>

                {group.badge && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                    {group.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Nivel 2: Sub-pestañas del Grupo Activo */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 font-mono text-xs border-b border-gold-500/20 pt-1">
          {activeGroup.subTabs.map(sub => {
            const isSubActive = activeTab === sub.id;
            const SubIcon = sub.icon;

            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleTabChange(sub.id)}
                className={`py-2 px-3.5 rounded-lg font-bold transition-all whitespace-nowrap flex items-center gap-2 text-xs ${
                  isSubActive
                    ? 'bg-gold-500/20 text-gold-300 border border-gold-400/50 shadow-sm'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                {SubIcon && <SubIcon className="w-3.5 h-3.5 text-gold-400" />}
                <span>{sub.label}</span>
                {sub.badge && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {sub.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-5">
          {/* Resumen Económico / Ingresos Generales */}
          <div className="glass-panel rounded-2xl p-4 sm:p-5 border border-gold-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gold-400" />
                <h3 className="font-brand font-bold text-sm sm:text-base text-gold-300 uppercase tracking-wider">
                  Resumen Económico / Ingresos Generales
                </h3>
              </div>
              <button
                onClick={fetchAllData}
                className="text-gold-400 hover:underline flex items-center gap-1 font-mono text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Actualizar
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-left font-mono">
              {[
                {
                  label: 'Total Ingresos Generales',
                  val: `${Number(revenueSummary?.totalGeneral ?? revenueSummary?.totalRevenue ?? revenueSummary?.total ?? 0).toFixed(2)}€`,
                  cls: 'border-gold-400/50 bg-gold-500/10 text-gold-300'
                },
                {
                  label: 'Ingresos del Mes',
                  val: `${Number(revenueSummary?.monthlyRevenue ?? revenueSummary?.monthRevenue ?? revenueSummary?.currentMonth ?? 0).toFixed(2)}€`,
                  cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                },
                {
                  label: 'Tienda',
                  val: `${Number(revenueSummary?.storeRevenue ?? revenueSummary?.store ?? 0).toFixed(2)}€`,
                  cls: 'border-gray-800 bg-dark-950/90 text-white'
                },
                {
                  label: 'Suscripciones',
                  val: `${Number(revenueSummary?.subscriptionsRevenue ?? revenueSummary?.subscriptions ?? 0).toFixed(2)}€`,
                  cls: 'border-gray-800 bg-dark-950/90 text-purple-300'
                },
                {
                  label: 'Crowdfunding',
                  val: `${Number(revenueSummary?.crowdfundingRevenue ?? revenueSummary?.crowdfunding ?? 0).toFixed(2)}€`,
                  cls: 'border-gray-800 bg-dark-950/90 text-pink-300'
                },
                {
                  label: 'Tributos Manuales',
                  val: `${Number(revenueSummary?.manualTributesRevenue ?? revenueSummary?.manualTributes ?? revenueSummary?.tributesRevenue ?? 0).toFixed(2)}€`,
                  cls: 'border-gray-800 bg-dark-950/90 text-sky-300'
                },
                {
                  label: 'Pedidos Pendientes',
                  val: `${revenueSummary?.pendingOrdersCount ?? revenueSummary?.pendingOrders ?? pendingOrdersCount}`,
                  cls: 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                }
              ].map((kpi, idx) => (
                <div key={idx} className={`p-3 rounded-xl border ${kpi.cls}`}>
                  <span className="block text-[9px] uppercase text-gray-400 leading-tight mb-1">{kpi.label}</span>
                  <span className="font-bold text-sm sm:text-base block truncate">{kpi.val}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center text-xs text-gray-400">
            <span>Mostrando todos los pedidos en tiempo real ({orders.length})</span>
          </div>

          {/* Vista móvil en tarjetas para Pedidos */}
          <div className="md:hidden space-y-3">
            {orders.length === 0 ? (
              <div className="glass-panel rounded-xl p-6 text-center text-gray-500 font-mono text-xs border border-gray-800">
                No hay pedidos registrados.
              </div>
            ) : (
              orders.map(ord => (
                <div key={ord.id} className="glass-panel rounded-xl p-4 border border-gray-800 space-y-3 text-xs font-mono">
                  <div className="flex items-start justify-between gap-2 border-b border-gray-800 pb-2">
                    <div>
                      <span className="font-bold text-gold-400 block">{ord.orderNumber}</span>
                      <span className="font-sans font-semibold text-white text-sm">{ord.itemName}</span>
                      <span className="text-[10px] text-gray-400 block">{ord.tierName}</span>
                    </div>
                    <span className="font-sans font-black text-base text-gold-300 shrink-0">{ord.totalAmount.toFixed(2)}€</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-gray-500 block">Comprador</span>
                      <span className="text-white font-sans font-medium">{ord.alias}</span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Contacto</span>
                      <span className="text-crimson-300">{ord.contactChannel}: {ord.contactHandle}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-800">
                    <button
                      type="button"
                      onClick={() => handleUpdateOrderStatus(ord.id, ord.orderStatus, ord.paymentStatus === 'PAID' ? 'PENDING' : 'PAID')}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold border ${
                        ord.paymentStatus === 'PAID'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                      }`}
                    >
                      {ord.paymentStatus === 'PAID' ? '✓ PAID' : 'PENDING'}
                    </button>
                    <select
                      value={ord.orderStatus}
                      onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                      className="bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-white"
                    >
                      {orderStatuses.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        setSelectedOrder(ord);
                        setInternalNotesInput(ord.internalNotes || '');
                      }}
                      className="py-1 px-2.5 rounded bg-dark-900 border border-gray-700 text-gray-200 flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Detalle
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block glass-panel rounded-xl overflow-hidden border border-gray-800">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-dark-950 text-gray-400 uppercase border-b border-gray-800">
                  <tr>
                    <th className="p-3.5">Pedido</th>
                    <th className="p-3.5">Artículo / Modalidad</th>
                    <th className="p-3.5">Comprador (Alias)</th>
                    <th className="p-3.5">Canal de Contacto</th>
                    <th className="p-3.5">Gestión Vinted</th>
                    <th className="p-3.5">Total</th>
                    <th className="p-3.5">Estado Pago</th>
                    <th className="p-3.5">Estado Pedido</th>
                    <th className="p-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/60">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="p-8 text-center text-gray-500 font-mono">
                        No hay pedidos registrados.
                      </td>
                    </tr>
                  ) : (
                    orders.map(ord => (
                      <tr key={ord.id} className="hover:bg-white/5 transition-colors">
                        <td className="p-3.5 font-bold text-gold-400">
                          {ord.orderNumber}
                          {ord.itemCode === 'SORTEO-2K' && (
                            <span className="block mt-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 w-fit font-bold font-sans">
                              🎟️ Sorteo 2K
                            </span>
                          )}
                        </td>
                        <td className="p-3.5">
                          <span className="text-white block font-sans font-semibold">{ord.itemName}</span>
                          <span className="text-[10px] text-gray-400">{ord.tierName}</span>
                        </td>
                        <td className="p-3.5 font-sans font-medium text-white">{ord.alias}</td>
                        <td className="p-3.5">
                          <span className="text-crimson-400 font-bold block">{ord.contactChannel}</span>
                          <span className="text-[10px] text-gray-300">{ord.contactHandle}</span>
                        </td>
                        <td className="p-3.5 text-gray-300">
                          {ord.vintedPreference === 'VINTED' ? 'Vinted 🛒' : ord.vintedPreference === 'DECIDE_LATER' ? 'Decidir luego' : ord.vintedPreference === 'DIGITAL' ? 'Digital' : 'Directa'}
                        </td>
                        <td className="p-3.5 font-sans font-bold text-white text-sm">{ord.totalAmount.toFixed(2)}€</td>
                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateOrderStatus(ord.id, ord.orderStatus, ord.paymentStatus === 'PAID' ? 'PENDING' : 'PAID')}
                            title="Pulsar para alternar entre PAID y PENDING"
                            className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all hover:scale-105 border ${
                              ord.paymentStatus === 'PAID'
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                                : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                            }`}
                          >
                            {ord.paymentStatus === 'PAID' ? '✓ PAID' : 'PENDING'}
                          </button>
                        </td>
                        <td className="p-3.5">
                          <select
                            value={ord.orderStatus}
                            onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                            className="bg-dark-950 border border-gray-700 rounded px-2 py-1 text-[11px] text-white focus:border-crimson-500"
                          >
                            {orderStatuses.map(st => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {ord.itemCode === 'SORTEO-2K' && (ord.orderStatus === 'PAGO_PENDIENTE' || ord.paymentStatus !== 'PAID') && (
                              <button
                                onClick={() => handleUpdateOrderStatus(ord.id, 'PAGADO', 'PAID')}
                                className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-bold text-[10px] flex items-center gap-1 shadow transition-all whitespace-nowrap"
                                title="Confirmar Pago y Asignar Papeletas Oficialmente"
                              >
                                <CheckCircle className="w-3 h-3" />
                                Confirmar Pago
                              </button>
                            )}
                            {ord.itemCode === 'SORTEO-2K' && ord.orderStatus === 'PAGO_PENDIENTE' && (
                              <button
                                onClick={() => {
                                  if (confirm(`¿Cancelar solicitud del pedido ${ord.orderNumber} y liberar las papeletas?`)) {
                                    handleUpdateOrderStatus(ord.id, 'CANCELADO');
                                  }
                                }}
                                className="px-1.5 py-1 rounded bg-red-950 border border-red-800 hover:bg-red-900 text-red-300 font-sans text-[10px] flex items-center gap-0.5"
                                title="Cancelar solicitud y liberar papeletas"
                              >
                                <X className="w-3 h-3" />
                                Liberar
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setSelectedOrder(ord);
                                setInternalNotesInput(ord.internalNotes || '');
                              }}
                              className="p-1.5 rounded bg-dark-900 border border-gray-700 text-gray-300 hover:text-white"
                              title="Ver Detalle Pedido"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SUSCRIPCIONES (AUTOMÁTICAS, CONCEDIDAS Y PEDIDOS) */}
      {activeTab === 'subscriptions' && (() => {
        const q = subscriptionSearch.trim().toLowerCase();
        const kSubs = (adminSubscriptions.kingdomSubscriptions || []).filter(s =>
          !q ||
          (s.member?.alias || s.memberAlias || '').toLowerCase().includes(q) ||
          (s.member?.memberNumber || '').toLowerCase().includes(q) ||
          (s.group?.name || '').toLowerCase().includes(q) ||
          (s.grantReason || '').toLowerCase().includes(q) ||
          (s.status || '').toLowerCase().includes(q)
        );
        const sOrders = (adminSubscriptions.storeSubscriptionOrders || []).filter(o =>
          !q ||
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.alias || '').toLowerCase().includes(q) ||
          (o.itemName || '').toLowerCase().includes(q) ||
          (o.contactHandle || '').toLowerCase().includes(q) ||
          (o.paymentStatus || '').toLowerCase().includes(q)
        );

        return (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-dark-950/80 p-5 rounded-xl border border-gold-500/30">
              <div>
                <h3 className="font-brand font-bold text-lg text-white flex items-center gap-2">
                  <Crown className="w-5 h-5 text-gold-400" />
                  Suscripciones del Reino & Tienda
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Control centralizado de suscripciones automáticas/concedidas en el Reino y pedidos de suscripción en tienda (Telegram, Instagram, SockSub).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={subscriptionSearch}
                    onChange={e => setSubscriptionSearch(e.target.value)}
                    placeholder="Filtrar alias, plataforma, estado..."
                    className="w-full bg-dark-900 border border-gray-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white"
                  />
                </div>
                <button
                  onClick={fetchSubscriptions}
                  className="p-2 rounded-lg bg-dark-900 border border-gray-700 text-gray-300 hover:text-white"
                  title="Actualizar Suscripciones"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Suscripciones del Reino (KingdomSubscription) */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono font-bold uppercase text-gold-400 tracking-wider">
                Suscripciones del Reino (Automáticas y Concedidas) — {kSubs.length}
              </h4>
              <div className="glass-panel rounded-xl overflow-hidden border border-gray-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-dark-950 text-gray-400 uppercase text-[10px] border-b border-gray-800">
                      <tr>
                        <th className="p-3">Miembro</th>
                        <th className="p-3">Rango / Motivo</th>
                        <th className="p-3">Método</th>
                        <th className="p-3">Fechas</th>
                        <th className="p-3">Importe</th>
                        <th className="p-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800/70">
                      {kSubs.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="p-6 text-center text-gray-500">
                            No hay suscripciones del Reino registradas.
                          </td>
                        </tr>
                      ) : kSubs.map(sub => (
                        <tr key={sub.id} className="hover:bg-white/[0.02]">
                          <td className="p-3">
                            {sub.memberId ? (
                              <button
                                onClick={() => navigate(`/admin/crm/${sub.memberId}`)}
                                className="text-gold-300 hover:underline font-bold text-left"
                              >
                                {sub.member?.memberNumber || '#'} {sub.member?.alias || sub.memberAlias || 'Miembro'}
                              </button>
                            ) : (
                              <span className="text-white font-bold">{sub.member?.alias || sub.memberAlias || '—'}</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="text-white block font-sans font-semibold">{sub.group?.name || 'Acceso Reino'}</span>
                            {sub.grantReason && <span className="text-[10px] text-gray-400">{sub.grantReason}</span>}
                          </td>
                          <td className="p-3 text-gray-300">{sub.activationMethod || 'MANUAL_GRANT'}</td>
                          <td className="p-3 text-[11px]">
                            <span className="block text-gray-300">Inicio: {sub.startDate ? new Date(sub.startDate).toLocaleDateString('es-ES') : '—'}</span>
                            <span className="block text-gray-500">Fin: {sub.endDate ? new Date(sub.endDate).toLocaleDateString('es-ES') : 'Indefinida'}</span>
                          </td>
                          <td className="p-3 font-bold text-gold-300">
                            {sub.amount != null ? `${Number(sub.amount).toFixed(2)}€` : '—'}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              sub.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-400' :
                              sub.status === 'PENDING_RENEWAL' ? 'bg-amber-500/20 text-amber-300' :
                              'bg-gray-800 text-gray-400'
                            }`}>
                              {sub.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Pedidos de Suscripción en Tienda */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono font-bold uppercase text-gold-400 tracking-wider">
                Pedidos de Suscripción en Tienda (Telegram / IG / SockSub) — {sOrders.length}
              </h4>
              <div className="glass-panel rounded-xl overflow-hidden border border-gray-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-dark-950 text-gray-400 uppercase text-[10px] border-b border-gray-800">
                      <tr>
                        <th className="p-3">Pedido / Fecha</th>
                        <th className="p-3">Suscripción</th>
                        <th className="p-3">Usuario / Contacto</th>
                        <th className="p-3">Duración</th>
                        <th className="p-3">Importe</th>
                        <th className="p-3">Estado</th>
                        <th className="p-3 text-right">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800/70">
                      {sOrders.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="p-6 text-center text-gray-500">
                            No hay pedidos de suscripción registrados.
                          </td>
                        </tr>
                      ) : sOrders.map(ord => (
                        <tr key={ord.id} className="hover:bg-white/[0.02]">
                          <td className="p-3">
                            <span className="text-gold-300 font-bold block">{ord.orderNumber}</span>
                            <span className="text-[10px] text-gray-500">{new Date(ord.createdAt).toLocaleDateString('es-ES')}</span>
                          </td>
                          <td className="p-3">
                            <span className="text-white font-sans font-bold block">{ord.itemName}</span>
                            <span className="text-[10px] text-gray-400">{ord.tierName}</span>
                          </td>
                          <td className="p-3">
                            <span className="text-white block">{ord.alias}</span>
                            <span className="text-[10px] text-gold-400">{ord.contactChannel}: {ord.contactHandle}</span>
                          </td>
                          <td className="p-3 text-gray-300">
                            {ord.selectedMonths ? `${ord.selectedMonths} ${ord.selectedMonths === 1 ? 'mes' : 'meses'}` : '1 mes'}
                          </td>
                          <td className="p-3 font-bold text-gold-300">{Number(ord.totalAmount || 0).toFixed(2)}€</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold block w-fit ${
                              ord.paymentStatus === 'PAID' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {ord.paymentStatus} · {ord.orderStatus}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedOrder(ord);
                                setInternalNotesInput(ord.internalNotes || '');
                              }}
                              className="p-1.5 rounded bg-dark-900 border border-gray-700 text-gray-300 hover:text-white"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 2: ITEMS & CONDITIONS EDITOR WITH DRAG & DROP */}
      {activeTab === 'items' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-sans font-bold text-lg text-white">Artículos y Drag & Drop</h3>
              <p className="text-xs text-gray-400">Arrastra y suelta las tarjetas para reordenar los productos en la tienda en tiempo real.</p>
            </div>
            <button
              onClick={() => {
                setEditingItem({});
                setItemForm({
                  code: `RIA${items.length + 1}`,
                  name: '',
                  description: '',
                  conditionsHtml: '<h3>Condiciones Específicas</h3><p>Escribe aquí las condiciones del artículo, plazos y empaquetado libremente...</p>',
                  basePrice: 60,
                  productType: 'PHYSICAL',
                  purchaseConfig: {},
                  status: 'AVAILABLE',
                  stock: 1,
                  categoryId: '',
                  featured: false,
                  active: true,
                  weightGrams: '',
                  lengthCm: '',
                  widthCm: '',
                  heightCm: '',
                  images: []
                });
              }}
              className="py-2 px-4 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Nuevo Artículo
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item, index) => {
              let imageList = [];
              try {
                imageList = typeof item.images === 'string' ? JSON.parse(item.images) : (item.images || []);
              } catch {
                imageList = [];
              }
              const coverMedia = item.media?.find(m => m.isCover) || item.media?.[0];
              const cover = coverMedia ? resolveMediaUrl(coverMedia.url) : (resolveMediaUrl(imageList[0]) || 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=400&q=80');

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={() => setDraggedItemIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleItemDrop(index)}
                  className="glass-panel p-5 rounded-xl border border-gray-800 space-y-3 flex flex-col justify-between cursor-grab active:cursor-grabbing hover:border-crimson-500/40 transition-all"
                >
                  <div>
                    <div className="relative aspect-video rounded-lg overflow-hidden bg-dark-950 mb-3 border border-gray-800">
                      <img src={cover} alt="" className="w-full h-full object-cover" />
                      <div className="absolute top-2 left-2 bg-crimson-600/90 text-white font-mono text-[10px] font-bold px-2 py-0.5 rounded">
                        #{index + 1} | {item.code}
                      </div>
                      <div className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-mono font-bold ${item.active !== false ? 'bg-emerald-600/90 text-white' : 'bg-red-600/90 text-white'}`}>
                        {item.active !== false ? 'Publicado' : 'Oculto'}
                      </div>
                      <div className="absolute bottom-2 right-2 bg-dark-900/90 px-2 py-0.5 rounded text-gold-400 font-bold font-mono text-xs">
                        {item.basePrice}€
                      </div>
                    </div>

                    {item.category && (
                      <span className="text-[10px] font-mono text-gold-400 uppercase tracking-widest block mb-1">
                        {item.category.name}
                      </span>
                    )}
                    <h4 className="font-sans font-bold text-base text-white">{item.name}</h4>
                    <p className="text-xs text-gray-400 line-clamp-2 mt-1">{item.description}</p>
                  </div>

                  <div className="pt-3 border-t border-gray-800 flex flex-wrap justify-between items-center gap-2">
                    <span className="text-[10px] font-mono text-gray-500">Stock: {item.stock}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyItemLink(item, `card-${item.id}`)}
                        className={`py-1.5 px-2.5 rounded-lg border text-xs font-mono flex items-center gap-1 transition-colors ${copiedItemId === `card-${item.id}` ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300' : 'bg-dark-900 border-gold-500/30 text-gold-300 hover:border-gold-400 hover:bg-gold-500/10'}`}
                        title="Copiar enlace permanente del artículo"
                      >
                        {copiedItemId === `card-${item.id}` ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                        <span>{copiedItemId === `card-${item.id}` ? 'Copiado' : 'Copiar enlace'}</span>
                      </button>
                      <button
                        onClick={() => handleToggleItemActive(item)}
                        className={`py-1.5 px-2.5 rounded-lg border text-xs font-mono flex items-center gap-1 transition-colors ${item.active !== false ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300 hover:bg-emerald-900/60' : 'bg-red-950/40 border-red-700/50 text-red-300 hover:bg-red-900/60'}`}
                        title={item.active !== false ? 'Ocultar producto de la tienda' : 'Mostrar producto en la tienda'}
                      >
                        {item.active !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{item.active !== false ? 'Ocultar' : 'Mostrar'}</span>
                      </button>
                      <button
                        onClick={() => handleDeleteItem(item.id)}
                        className="p-1.5 rounded-lg bg-dark-900 border border-gray-800 text-gray-400 hover:text-red-400"
                        title="Eliminar Artículo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setItemForm({
                            code: item.code,
                            name: item.name,
                            description: item.description,
                            conditionsHtml: item.conditionsHtml || '',
                            basePrice: item.basePrice,
                            productType: item.productType || 'PHYSICAL',
                            purchaseConfig: parsePurchaseConfig(item.purchaseConfig),
                            status: item.status,
                            stock: item.stock || 1,
                            categoryId: item.categoryId || '',
                            featured: Boolean(item.featured),
                            active: item.active !== false,
                            weightGrams: item.weightGrams ?? '',
                            lengthCm: item.lengthCm ?? '',
                            widthCm: item.widthCm ?? '',
                            heightCm: item.heightCm ?? '',
                            images: imageList
                          });
                        }}
                        className="py-1.5 px-3 rounded-lg bg-dark-900 border border-gray-700 text-xs font-mono text-gray-300 hover:text-white flex items-center gap-1.5"
                      >
                        <Edit className="w-3.5 h-3.5 text-gold-400" />
                        Editar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: CATEGORÍAS */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-sans font-bold text-lg text-white">Categorías de la Tienda</h3>
              <p className="text-xs text-gray-400">Organiza tus productos por categorías temáticas (Prints, Marcapáginas, Stickers, RIA, etc.).</p>
            </div>
            <button
              onClick={() => {
                setEditingCategory({});
                setCategoryForm({ name: '', slug: '', description: '', active: true, order: categories.length });
              }}
              className="py-2 px-4 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Nueva Categoría
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat, index) => (
              <div
                key={cat.id}
                draggable
                onDragStart={() => setDraggedCategoryIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleCategoryDrop(index)}
                className="glass-panel p-5 rounded-xl border border-gray-800 space-y-3 flex flex-col justify-between cursor-grab active:cursor-grabbing hover:border-gold-500/40"
              >
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] font-mono text-gold-400 bg-gold-500/10 px-2 py-0.5 rounded border border-gold-500/20">
                      Orden #{index + 1}
                    </span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${cat.active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-800 text-gray-500'}`}>
                      {cat.active ? 'Activa' : 'Oculta'}
                    </span>
                  </div>
                  <h4 className="font-sans font-bold text-base text-white">{cat.name}</h4>
                  <p className="text-xs text-gray-400 font-mono mt-1">Slug: /{cat.slug}</p>
                  {cat.description && <p className="text-xs text-gray-300 mt-2">{cat.description}</p>}
                </div>

                <div className="pt-3 border-t border-gray-800 flex justify-between items-center">
                  <span className="text-[10px] font-mono text-gray-500">{cat._count?.items ?? 0} artículos</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="p-1.5 rounded-lg bg-dark-900 border border-gray-800 text-gray-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingCategory(cat);
                        setCategoryForm({
                          name: cat.name,
                          slug: cat.slug,
                          description: cat.description || '',
                          active: cat.active,
                          order: cat.order || 0
                        });
                      }}
                      className="py-1.5 px-3 rounded-lg bg-dark-900 border border-gray-700 text-xs font-mono text-gray-300 hover:text-white flex items-center gap-1.5"
                    >
                      <Edit className="w-3.5 h-3.5 text-gold-400" />
                      Editar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: RESEÑAS Y VALORACIONES */}
      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-sans font-bold text-lg text-white">Reseñas y Valoraciones de Clientes</h3>
              <p className="text-xs text-gray-400">Gestiona las valoraciones con estrellas (1-5), testimonios y fotos/vídeos demostrativos.</p>
            </div>
            <button
              onClick={() => {
                setEditingReview({});
                setReviewForm({ itemId: items[0]?.id || '', author: '', rating: 5, text: '', active: true, mediaUrls: [] });
              }}
              className="py-2 px-4 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Nueva Reseña
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map(rev => (
              <div key={rev.id} className="glass-panel p-5 rounded-xl border border-gray-800 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-sans font-bold text-sm text-white">{rev.author}</h4>
                    <span className="text-[10px] font-mono text-gold-400 block">{rev.item?.name || 'Artículo'}</span>
                  </div>
                  <div className="flex items-center text-gold-400">
                    {[1, 2, 3, 4, 5].map(s => (
                      <span key={s} className={s <= rev.rating ? 'text-gold-400 font-bold' : 'text-gray-700'}>★</span>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">{rev.text}</p>
                <div className="pt-3 border-t border-gray-800 flex justify-between items-center">
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${rev.active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-800 text-gray-500'}`}>
                    {rev.active ? 'Visible' : 'Oculta'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeleteReview(rev.id)}
                      className="p-1.5 rounded-lg bg-dark-900 border border-gray-800 text-gray-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingReview(rev);
                        setReviewForm({
                          itemId: rev.itemId,
                          author: rev.author,
                          rating: rev.rating,
                          text: rev.text,
                          active: rev.active,
                          mediaUrls: rev.media?.map(m => m.url) || []
                        });
                      }}
                      className="py-1.5 px-3 rounded-lg bg-dark-900 border border-gray-700 text-xs font-mono text-gray-300 hover:text-white flex items-center gap-1.5"
                    >
                      <Edit className="w-3.5 h-3.5 text-gold-400" />
                      Editar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: PORTADA / HERO BANNER */}
      {activeTab === 'banner' && (
        <div className="max-w-2xl glass-panel p-6 rounded-2xl border border-gray-800 space-y-4">
          <h3 className="font-sans font-bold text-lg text-white">Configuración del Banner de Portada</h3>
          <p className="text-xs text-gray-400">Personaliza la insignia, título, subtítulo e imagen de fondo de la portada de la tienda.</p>

          <form onSubmit={handleSaveBanner} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Insignia Superior (Badge)</label>
              <input
                type="text"
                value={banner.badge || ''}
                onChange={e => setBanner({ ...banner, badge: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Título Principal</label>
              <input
                type="text"
                value={banner.title || ''}
                onChange={e => setBanner({ ...banner, title: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Subtítulo / Mensaje Promocional</label>
              <textarea
                rows={3}
                value={banner.subtitle || ''}
                onChange={e => setBanner({ ...banner, subtitle: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">URL de Imagen de Fondo (opcional)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={banner.bgImageUrl || ''}
                  onChange={e => setBanner({ ...banner, bgImageUrl: e.target.value })}
                  placeholder="https://..."
                  className="flex-1 bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    setMediaPickerTarget('banner_bg');
                    setMediaPickerOpen(true);
                  }}
                  className="py-2 px-3 rounded-lg bg-gold-500/20 hover:bg-gold-500/30 border border-gold-500/40 text-gold-300 font-mono text-xs font-bold flex items-center gap-1.5"
                >
                  <ImageIcon className="w-4 h-4" />
                  Elegir / Subir
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Texto del Botón Acción</label>
              <input
                type="text"
                value={banner.buttonText || ''}
                onChange={e => setBanner({ ...banner, buttonText: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="py-2.5 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider"
            >
              Guardar Banner de Portada
            </button>
          </form>
        </div>
      )}

      {/* TAB: LANZAMIENTO / GRAND OPENING */}
      {activeTab === 'launch' && (
        <div className="max-w-3xl glass-panel p-6 rounded-2xl border border-gray-800 space-y-6">
          <div>
            <h3 className="font-sans font-bold text-lg text-white">Grand Opening — 2K Giveaway</h3>
            <p className="text-xs text-gray-400 mt-1">
              Control central del lanzamiento: estado del evento, cuenta atrás, seguidores de X/Twitter, premio y productos destacados del sorteo.
            </p>
          </div>

          <form onSubmit={handleSaveLaunch} className="space-y-6">

            {/* Estado del evento */}
            <div className="space-y-2">
              <label className="block text-xs font-mono text-gray-300">Estado del evento</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'soon', label: 'Próximamente', hint: 'La Casa se ordena', color: 'amber' },
                  { id: 'live', label: 'Sorteo activo', hint: 'Participación abierta', color: 'crimson' },
                  { id: 'open', label: 'Oficialmente abierta', hint: 'Tras la coronación', color: 'gold' }
                ].map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setLaunch(prev => ({ ...prev, state: s.id }))}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      launch.state === s.id
                        ? 'bg-crimson-600/20 border-crimson-500 text-white shadow-md shadow-crimson-600/20'
                        : 'bg-dark-950 border-gray-800 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    <span className="block text-xs font-bold font-sans uppercase tracking-wider">{s.label}</span>
                    <span className="block text-[10px] font-mono mt-0.5 opacity-70">{s.hint}</span>
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-gray-300 pt-1">
                <input
                  type="checkbox"
                  checked={!!launch.enabled}
                  onChange={e => setLaunch(prev => ({ ...prev, enabled: e.target.checked }))}
                  className="accent-gold-500 w-4 h-4"
                />
                Mostrar el bloque Grand Opening en la portada y la navegación
              </label>
            </div>

            {/* Seguidores */}
            <div className="bg-dark-950/70 rounded-xl border border-gray-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-mono text-gold-400 font-bold">Progreso de seguidores (X/Twitter)</label>
                <button
                  type="button"
                  onClick={handleRefreshFollowers}
                  disabled={refreshingFollowers}
                  className="py-1.5 px-3 rounded-lg bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/40 text-gold-300 font-mono text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingFollowers ? 'animate-spin' : ''}`} />
                  Refrescar ahora
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-gray-400 mb-1">Handle de X/Twitter (sin @)</label>
                  <input
                    type="text"
                    value={launch.twitterHandle}
                    onChange={e => setLaunch(prev => ({ ...prev, twitterHandle: e.target.value.replace(/^@/, '') }))}
                    placeholder="FINDOMYAKUZA"
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-gray-400 mb-1">Objetivo (umbral del sorteo)</label>
                  <input
                    type="number"
                    min="1"
                    value={launch.targetFollowers}
                    onChange={e => setLaunch(prev => ({ ...prev, targetFollowers: parseInt(e.target.value, 10) || 2000 }))}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">Número actual de Seguidores / Participantes (Manual)</label>
                <input
                  type="number"
                  min="0"
                  value={launch.followersManual}
                  onChange={e => setLaunch(prev => ({ ...prev, followersManual: parseInt(e.target.value, 10) || 0, followersSource: 'manual' }))}
                  className="w-full bg-dark-950 border border-gold-500/40 rounded px-3 py-2 text-xs text-gold-300 font-bold"
                />
                <p className="text-[10px] text-gray-400 font-mono mt-1">
                  ✦ Contador manual exclusivo (sin depender de la API/scraping externo de X).
                </p>
              </div>
            </div>

            {/* Cuenta atrás */}
            <div className="bg-dark-950/70 rounded-xl border border-gray-800 p-4 space-y-3">
              <label className="flex items-center gap-2 text-xs text-gray-300">
                <input
                  type="checkbox"
                  checked={!!launch.showCountdown}
                  onChange={e => setLaunch(prev => ({ ...prev, showCountdown: e.target.checked }))}
                  className="accent-gold-500 w-4 h-4"
                />
                Activar cuenta atrás hacia una fecha fija
              </label>
              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">Fecha y hora del Grand Opening</label>
                <input
                  type="datetime-local"
                  value={isoToLocalInput(launch.countdownTarget)}
                  onChange={e => setLaunch(prev => ({ ...prev, countdownTarget: e.target.value }))}
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">URL de la publicación del sorteo (X/Twitter)</label>
                <input
                  type="url"
                  value={launch.twitterUrl}
                  onChange={e => setLaunch(prev => ({ ...prev, twitterUrl: e.target.value }))}
                  placeholder="https://x.com/FINDOMYAKUZA/status/..."
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {/* Premio */}
            <div className="bg-dark-950/70 rounded-xl border border-gray-800 p-4 space-y-3">
              <p className="text-xs font-mono text-gold-400 font-bold">El Premio</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-gray-400 mb-1">Nombre</label>
                  <input
                    type="text"
                    value={launch.prize.name}
                    onChange={e => setLaunch(prev => ({ ...prev, prize: { ...prev.prize, name: e.target.value } }))}
                    placeholder="Devoción Coronada"
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-gray-400 mb-1">Etiqueta de valor</label>
                  <input
                    type="text"
                    value={launch.prize.valueLabel}
                    onChange={e => setLaunch(prev => ({ ...prev, prize: { ...prev.prize, valueLabel: e.target.value } }))}
                    placeholder="Valor simbólico 300€"
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">Descripción</label>
                <textarea
                  rows={3}
                  value={launch.prize.description}
                  onChange={e => setLaunch(prev => ({ ...prev, prize: { ...prev.prize, description: e.target.value } }))}
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">Imagen del premio</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={launch.prize.imageUrl}
                    onChange={e => setLaunch(prev => ({ ...prev, prize: { ...prev.prize, imageUrl: e.target.value } }))}
                    placeholder="https://..."
                    className="flex-1 bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => { setMediaPickerTarget('launch_prize'); setMediaPickerOpen(true); }}
                    className="py-2 px-3 rounded-lg bg-gold-500/20 hover:bg-gold-500/30 border border-gold-500/40 text-gold-300 font-mono text-xs font-bold flex items-center gap-1.5"
                  >
                    <ImageIcon className="w-4 h-4" />
                    Elegir / Subir
                  </button>
                </div>
              </div>
            </div>

            {/* Cómo participar + condiciones */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">Cómo participar (visible en la página del sorteo)</label>
                <textarea
                  rows={4}
                  value={launch.howToEnterBody}
                  onChange={e => setLaunch(prev => ({ ...prev, howToEnterBody: e.target.value }))}
                  placeholder="Pasos para participar…"
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-gray-400 mb-1">Condiciones</label>
                <textarea
                  rows={3}
                  value={launch.terms}
                  onChange={e => setLaunch(prev => ({ ...prev, terms: e.target.value }))}
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {/* Productos destacados */}
            <div className="bg-dark-950/70 rounded-xl border border-gray-800 p-4 space-y-3">
              <p className="text-xs font-mono text-gold-400 font-bold">Productos destacados del sorteo ({launch.featuredItemIds.length})</p>
              <p className="text-[11px] text-gray-500">Se muestran en la página del sorteo para que quien entra siga explorando la tienda.</p>
              <div className="grid sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {items.map(item => (
                  <label
                    key={item.id}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-all text-xs ${
                      launch.featuredItemIds.includes(item.id)
                        ? 'border-gold-500/60 bg-gold-500/10 text-white'
                        : 'border-gray-800 bg-dark-900 text-gray-400 hover:border-gray-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="accent-gold-500"
                      checked={launch.featuredItemIds.includes(item.id)}
                      onChange={() => toggleFeaturedItem(item.id)}
                    />
                    <span className="font-mono text-gold-400">{item.code}</span>
                    <span className="truncate">{item.name}</span>
                    <span className="ml-auto font-mono flex-shrink-0">{item.basePrice}€</span>
                  </label>
                ))}
              </div>
            </div>

            {/* PANEL EDITABLE DE NÚMEROS DEL SORTEO / PAPELETAS */}
            <div className="bg-dark-950/70 rounded-xl border border-gray-800 p-4 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-gray-800 pb-3">
                <div>
                  <p className="text-xs font-mono text-gold-400 font-bold uppercase tracking-wider flex items-center gap-2">
                    🎟️ Panel de Números / Papeletas del Sorteo
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Gestiona la disponibilidad de números. Asigna cada número al Sumi que lo compre o desasígnalo cuando quede libre.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono px-3 py-1 rounded-full bg-bordeaux-600/50 border border-gold-500/40 text-gold-300 font-bold">
                    {Object.keys(launch.raffleNumbers?.assigned || {}).length} / {launch.raffleNumbers?.total || 100} Vendidos
                  </span>
                </div>
              </div>

              {/* Total de números configurados y filtro */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-gray-400 mb-1">Total de Papeletas Generadas (Ej: 100 para 00-99)</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={launch.raffleNumbers?.total || 100}
                    onChange={e => {
                      const total = parseInt(e.target.value, 10) || 100;
                      setLaunch(prev => ({
                        ...prev,
                        raffleNumbers: {
                          total,
                          assigned: prev.raffleNumbers?.assigned || {}
                        }
                      }));
                    }}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-gray-400 mb-1">Filtrar por Número o Nombre de Sumi</label>
                  <input
                    type="text"
                    value={raffleFilterText}
                    onChange={e => setRaffleFilterText(e.target.value)}
                    placeholder="Ej: 07 o @Sumi_Alpha..."
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Grid de números interactivos */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 max-h-72 overflow-y-auto p-3 bg-dark-900 rounded-xl border border-gray-800">
                {Array.from({ length: launch.raffleNumbers?.total || 100 }).map((_, idx) => {
                  const numStr = String(idx).padStart((launch.raffleNumbers?.total || 100) > 100 ? 3 : 2, '0');
                  const assignedData = launch.raffleNumbers?.assigned?.[numStr];
                  const isAssigned = !!assignedData;

                  if (raffleFilterText.trim()) {
                    const q = raffleFilterText.toLowerCase();
                    const matchesNum = numStr.includes(q);
                    const matchesBuyer = assignedData?.buyer?.toLowerCase().includes(q);
                    if (!matchesNum && !matchesBuyer) return null;
                  }

                  return (
                    <button
                      key={numStr}
                      type="button"
                      onClick={() => {
                        setSelectedRaffleNum(numStr);
                        setRaffleBuyerInput(assignedData?.buyer || '');
                        setRaffleNotesInput(assignedData?.notes || '');
                      }}
                      className={`p-2 rounded-lg border text-center font-mono text-xs transition-all flex flex-col items-center justify-center min-h-[3.2rem] ${
                        isAssigned
                          ? assignedData.status === 'PENDING'
                            ? 'bg-amber-950/80 border-amber-500/70 text-amber-200 shadow-md hover:bg-amber-900'
                            : 'bg-bordeaux-700/80 border-bordeaux-400 text-ivory-100 shadow-md hover:bg-bordeaux-600'
                          : 'bg-dark-950 hover:bg-gold-500/20 border-gray-800 hover:border-gold-500/60 text-gold-400'
                      }`}
                      title={
                        isAssigned
                          ? assignedData.status === 'PENDING'
                            ? `Pendiente de pago: ${assignedData.buyer}`
                            : `Vendido oficial a: ${assignedData.buyer}`
                          : `Número #${numStr} Disponible`
                      }
                    >
                      <span className={`font-bold text-xs ${
                        isAssigned
                          ? assignedData.status === 'PENDING'
                            ? 'text-amber-300'
                            : 'text-gold-300'
                          : 'text-gold-400'
                      }`}>
                        #{numStr}
                      </span>
                      <span className="text-[9px] truncate max-w-full block text-ivory-300 font-sans mt-0.5 opacity-90">
                        {isAssigned ? (assignedData.status === 'PENDING' ? `⏳ ${assignedData.buyer}` : assignedData.buyer) : 'Libre'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="py-2.5 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider"
            >
              Guardar Configuración del Grand Opening
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: EXTRAS CONFIGURABLES */}
      {activeTab === 'extras' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-sans font-bold text-lg text-white">Extras Configurables por Unidades</h3>
              <p className="text-xs text-gray-400">Añade o edita los complementos seleccionables por el comprador en el checkout.</p>
            </div>
            <button
              onClick={() => {
                setEditingExtra({});
                setExtraForm({
                  name: '',
                  description: '',
                  price: 15,
                  unitType: 'UNITS',
                  maxQuantity: 10,
                  available: true
                });
              }}
              className="py-2 px-4 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Añadir Nuevo Extra
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {extras.map(ex => (
              <div key={ex.id} className="glass-panel p-5 rounded-xl border border-gray-800 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-sans font-bold text-base text-white">{ex.name}</h4>
                    <span className="font-mono font-bold text-gold-400 text-sm">+{ex.price}€</span>
                  </div>
                  <span className="text-[10px] font-mono text-crimson-400 uppercase bg-crimson-600/10 px-2 py-0.5 rounded border border-crimson-500/20 inline-block mb-2">
                    Tipo: {ex.unitType} (Máx: {ex.maxQuantity})
                  </span>
                  <p className="text-xs text-gray-400">{ex.description || 'Sin descripción'}</p>
                </div>

                <div className="pt-3 border-t border-gray-800 flex justify-between items-center">
                  <span className={`text-[10px] font-mono font-bold ${ex.available ? 'text-emerald-400' : 'text-gray-500'}`}>
                    {ex.available ? '● Activo' : '○ Inactivo'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeleteExtra(ex.id)}
                      className="p-1.5 rounded-lg bg-dark-900 border border-gray-800 text-gray-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingExtra(ex);
                        setExtraForm({
                          name: ex.name,
                          description: ex.description || '',
                          price: ex.price,
                          unitType: ex.unitType || 'UNITS',
                          maxQuantity: ex.maxQuantity || 10,
                          available: ex.available !== false
                        });
                      }}
                      className="py-1.5 px-3 rounded-lg bg-dark-900 border border-gray-700 text-xs font-mono text-gray-300 hover:text-white flex items-center gap-1.5"
                    >
                      <Edit className="w-3.5 h-3.5 text-gold-400" />
                      Editar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PACKAGING / EMBALAJE Y ENTREGA */}
      {activeTab === 'packaging' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-sans font-bold text-lg text-white">Opciones de Embalaje y Entrega</h3>
              <p className="text-xs text-gray-400">Configura modalidades como Embalaje Discreto, Vinted, Entrega Digital, etc.</p>
            </div>
            <button
              onClick={() => {
                setEditingPackaging({});
                setPackagingForm({
                  name: '',
                  description: '',
                  price: 0,
                  optionType: 'STANDARD',
                  active: true
                });
              }}
              className="py-2 px-4 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Añadir Opción de Entrega
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {packaging.map(pack => (
              <div key={pack.id} className="glass-panel p-5 rounded-xl border border-gray-800 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-sans font-bold text-base text-white">{pack.name}</h4>
                    <span className="font-mono font-bold text-gold-400 text-sm">
                      {pack.price > 0 ? `+${pack.price}€` : 'Gratis'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-gold-400 uppercase bg-gold-500/10 px-2 py-0.5 rounded border border-gold-500/20 inline-block mb-2">
                    {pack.optionType}
                  </span>
                  <p className="text-xs text-gray-400">{pack.description || 'Sin descripción'}</p>
                </div>

                <div className="pt-3 border-t border-gray-800 flex justify-between items-center">
                  <span className={`text-[10px] font-mono font-bold ${pack.active ? 'text-emerald-400' : 'text-gray-500'}`}>
                    {pack.active ? '● Activa' : '○ Inactiva'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeletePackaging(pack.id)}
                      className="p-1.5 rounded-lg bg-dark-900 border border-gray-800 text-gray-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingPackaging(pack);
                        setPackagingForm({
                          name: pack.name,
                          description: pack.description || '',
                          price: pack.price || 0,
                          optionType: pack.optionType || 'STANDARD',
                          active: pack.active !== false
                        });
                      }}
                      className="py-1.5 px-3 rounded-lg bg-dark-900 border border-gray-700 text-xs font-mono text-gray-300 hover:text-white flex items-center gap-1.5"
                    >
                      <Edit className="w-3.5 h-3.5 text-gold-400" />
                      Editar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: YAKUZA PRINCESS (TEXTOS & JERARQUÍA) */}
      {activeTab === 'princess' && (
        <div className="space-y-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-dark-950/80 p-5 rounded-xl border border-gold-500/30">
            <div>
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-gold-400" />
                <h3 className="font-sans font-bold text-lg text-white">Configuración de Yakuza Princess</h3>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                Modifica todos los textos de la página privada: frase de cabecera, requisitos, reglas, tarifas y las 4 tarjetas de la Jerarquía del Reino.
              </p>
            </div>
            <button
              onClick={handleSavePrincessConfig}
              disabled={savingPrincess}
              className="py-2.5 px-6 rounded-xl bg-gold-500 hover:bg-gold-400 text-dark-950 font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-gold-500/20 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {savingPrincess ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>

          {/* SECCIÓN 1: CABECERA & CITA */}
          <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-4">
            <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> 1. Cabecera Principal & Cita Destacada
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Badge de Cabecera</label>
                <input
                  type="text"
                  value={princessForm.badge || ''}
                  onChange={e => setPrincessForm({ ...princessForm, badge: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Título Superior</label>
                <input
                  type="text"
                  value={princessForm.titleTop || ''}
                  onChange={e => setPrincessForm({ ...princessForm, titleTop: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Título Acento (Color Carmesí)</label>
                <input
                  type="text"
                  value={princessForm.titleAccent || ''}
                  onChange={e => setPrincessForm({ ...princessForm, titleAccent: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-crimson-400 font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Frase / Cita de la Princesa (Caja destacada superior)</label>
              <textarea
                rows="3"
                value={princessForm.headerQuote || ''}
                onChange={e => setPrincessForm({ ...princessForm, headerQuote: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gold-200 font-serif italic"
              />
            </div>
          </div>

          {/* SECCIÓN NUEVA: BANNER VISUAL & MI VISIÓN EN LA RELACIÓN D/S */}
          <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-4">
            <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> 2. Banner Visual & Mi Visión en la Relación D/s
            </h4>
            <p className="text-xs text-gray-400">
              Aparece en la pestaña "Mis Normas D/s" como el gran banner cinematográfico y el manifiesto superior sobre los dos bloques.
            </p>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">
                Imagen del Banner Horizontal ("Mis Normas D/s")
              </label>

              <div className="flex flex-wrap items-center gap-2 mb-2">
                <label className="py-2 px-3.5 rounded-lg bg-bordeaux-950/70 border border-gold-500/50 hover:border-gold-400 text-gold-300 hover:text-white font-mono text-xs font-bold cursor-pointer flex items-center gap-2 transition-colors">
                  <Upload className="w-3.5 h-3.5 text-gold-400" />
                  {uploadingVisionBanner ? 'Subiendo banner...' : 'Subir Foto del Banner (PC)'}
                  <input type="file" accept="image/*" onChange={handleUploadVisionBanner} className="hidden" />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setMediaPickerTarget('princess_vision_banner');
                    setMediaPickerOpen(true);
                  }}
                  className="py-2 px-3.5 rounded-lg bg-dark-900 border border-gray-700 hover:border-gold-500/50 text-gray-300 hover:text-white font-mono text-xs flex items-center gap-2 transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-gold-400" />
                  Elegir de Biblioteca
                </button>

                <button
                  type="button"
                  onClick={() => setPrincessForm(prev => ({ ...prev, visionBannerUrl: '/princess-vision-banner.png' }))}
                  className="py-2 px-2.5 rounded-lg bg-dark-900 border border-gray-800 hover:border-gray-600 text-[11px] font-mono text-gray-400 hover:text-white transition-colors"
                >
                  Restaurar Banner Original
                </button>
              </div>

              <input
                type="text"
                value={princessForm.visionBannerUrl || ''}
                onChange={e => setPrincessForm({ ...princessForm, visionBannerUrl: e.target.value })}
                placeholder="/princess-vision-banner.png"
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-mono"
              />

              {princessForm.visionBannerUrl && (
                <div className="mt-2.5 rounded-xl overflow-hidden border border-gold-500/30 max-h-56 max-w-xl relative group">
                  <img 
                    src={resolveMediaUrl(princessForm.visionBannerUrl)} 
                    alt="Preview Banner" 
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/70 text-[10px] font-mono text-gold-300 border border-gold-500/30">
                    Vista previa del banner horizontal
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Título de la Visión</label>
              <input
                type="text"
                value={princessForm.visionTitle || ''}
                onChange={e => setPrincessForm({ ...princessForm, visionTitle: e.target.value })}
                placeholder="Mi Visión en la Relación D/s"
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Texto del Manifiesto / Visión</label>
              <textarea
                rows="4"
                value={princessForm.visionText1 || ''}
                onChange={e => setPrincessForm({ ...princessForm, visionText1: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-ivory-200 font-body leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Punto Destacado 1 (🔹)</label>
                <textarea
                  rows="2"
                  value={princessForm.visionPoint1 || ''}
                  onChange={e => setPrincessForm({ ...princessForm, visionPoint1: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gold-300"
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Punto Destacado 2 (🔹)</label>
                <textarea
                  rows="2"
                  value={princessForm.visionPoint2 || ''}
                  onChange={e => setPrincessForm({ ...princessForm, visionPoint2: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gold-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Cita de Cierre / Sentencia Final</label>
              <input
                type="text"
                value={princessForm.visionQuote || ''}
                onChange={e => setPrincessForm({ ...princessForm, visionQuote: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gold-300 italic font-serif"
              />
            </div>
          </div>

          {/* SECCIÓN 3: REQUISITOS PARA SERVIRME */}
          <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2">
                <CheckCircle className="w-4 h-4" /> 3. Requisitos para Servirme
              </h4>
              <button
                type="button"
                onClick={() => setPrincessForm(prev => ({ ...prev, requirementsList: [...(prev.requirementsList || []), ''] }))}
                className="py-1 px-3 rounded-lg bg-crimson-600/30 hover:bg-crimson-600/50 text-crimson-300 border border-crimson-500/40 text-xs font-mono flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Requisito
              </button>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Título del Bloque</label>
              <input
                type="text"
                value={princessForm.requirementsTitle || ''}
                onChange={e => setPrincessForm({ ...princessForm, requirementsTitle: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-mono text-gray-400">Lista de Requisitos</label>
              {(princessForm.requirementsList || []).map((reqItem, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <span className="text-xs font-mono text-gold-400 w-5 text-right">{idx + 1}.</span>
                  <input
                    type="text"
                    value={reqItem}
                    onChange={e => {
                      const updated = [...princessForm.requirementsList];
                      updated[idx] = e.target.value;
                      setPrincessForm({ ...princessForm, requirementsList: updated });
                    }}
                    className="flex-1 bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const updated = princessForm.requirementsList.filter((_, i) => i !== idx);
                      setPrincessForm({ ...princessForm, requirementsList: updated });
                    }}
                    className="p-2 rounded-lg bg-dark-900 text-gray-400 hover:text-red-400 border border-gray-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* SECCIÓN 3: NO RESPONDO A & DESBLOQUEO */}
          <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" /> 3. Reglas "No Respondo a" & Nota de Desbloqueo
              </h4>
              <button
                type="button"
                onClick={() => setPrincessForm(prev => ({ ...prev, noResponseList: [...(prev.noResponseList || []), ''] }))}
                className="py-1 px-3 rounded-lg bg-crimson-600/30 hover:bg-crimson-600/50 text-crimson-300 border border-crimson-500/40 text-xs font-mono flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Añadir Regla
              </button>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Título del Bloque</label>
              <input
                type="text"
                value={princessForm.noResponseTitle || ''}
                onChange={e => setPrincessForm({ ...princessForm, noResponseTitle: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-mono text-gray-400">Mensajes / Actitudes que NO se responden</label>
              {(princessForm.noResponseList || []).map((noItem, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <span className="text-xs font-mono text-crimson-400 w-5 text-right">✕</span>
                  <input
                    type="text"
                    value={noItem}
                    onChange={e => {
                      const updated = [...princessForm.noResponseList];
                      updated[idx] = e.target.value;
                      setPrincessForm({ ...princessForm, noResponseList: updated });
                    }}
                    className="flex-1 bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const updated = princessForm.noResponseList.filter((_, i) => i !== idx);
                      setPrincessForm({ ...princessForm, noResponseList: updated });
                    }}
                    className="p-2 rounded-lg bg-dark-900 text-gray-400 hover:text-red-400 border border-gray-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Nota de Desbloqueo (Penalización)</label>
              <input
                type="text"
                value={princessForm.unblockNote || ''}
                onChange={e => setPrincessForm({ ...princessForm, unblockNote: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-crimson-300 italic"
              />
            </div>
          </div>

          {/* SECCIÓN 4: PROTOCOLO OBLIGATORIO & TARIFAS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* PROTOCOLO STEPS */}
            <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2">
                  <Clock className="w-4 h-4" /> Protocolo Obligatorio
                </h4>
                <button
                  type="button"
                  onClick={() => setPrincessForm(prev => ({
                    ...prev,
                    protocolSteps: [...(prev.protocolSteps || []), { title: `${(prev.protocolSteps || []).length + 1}. Nuevo Paso`, text: '' }]
                  }))}
                  className="py-1 px-3 rounded-lg bg-crimson-600/30 hover:bg-crimson-600/50 text-crimson-300 border border-crimson-500/40 text-xs font-mono flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Paso
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Badge Protocolo</label>
                  <input
                    type="text"
                    value={princessForm.protocolBadge || ''}
                    onChange={e => setPrincessForm({ ...princessForm, protocolBadge: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Título Protocolo</label>
                  <input
                    type="text"
                    value={princessForm.protocolTitle || ''}
                    onChange={e => setPrincessForm({ ...princessForm, protocolTitle: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {(princessForm.protocolSteps || []).map((step, idx) => (
                  <div key={idx} className="p-3 bg-dark-950/60 rounded-lg border border-gray-800 space-y-2">
                    <div className="flex justify-between items-center">
                      <input
                        type="text"
                        value={step.title}
                        onChange={e => {
                          const updated = [...princessForm.protocolSteps];
                          updated[idx] = { ...updated[idx], title: e.target.value };
                          setPrincessForm({ ...princessForm, protocolSteps: updated });
                        }}
                        className="bg-dark-900 border border-gray-700 rounded px-2 py-1 text-xs text-gold-300 font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = princessForm.protocolSteps.filter((_, i) => i !== idx);
                          setPrincessForm({ ...princessForm, protocolSteps: updated });
                        }}
                        className="p-1 text-gray-400 hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows="2"
                      value={step.text}
                      onChange={e => {
                        const updated = [...princessForm.protocolSteps];
                        updated[idx] = { ...updated[idx], text: e.target.value };
                        setPrincessForm({ ...princessForm, protocolSteps: updated });
                      }}
                      className="w-full bg-dark-900 border border-gray-700 rounded px-2 py-1 text-xs text-gray-200"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* TARIFAS DE INTERACCIÓN */}
            <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2">
                  <Lock className="w-4 h-4" /> Tarifas de Interacción Privada
                </h4>
                <button
                  type="button"
                  onClick={() => setPrincessForm(prev => ({
                    ...prev,
                    ratesList: [...(prev.ratesList || []), { label: 'Nueva Tarifa', price: '0€' }]
                  }))}
                  className="py-1 px-3 rounded-lg bg-crimson-600/30 hover:bg-crimson-600/50 text-crimson-300 border border-crimson-500/40 text-xs font-mono flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Tarifa
                </button>
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Título de Tarifas</label>
                <input
                  type="text"
                  value={princessForm.ratesTitle || ''}
                  onChange={e => setPrincessForm({ ...princessForm, ratesTitle: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
                />
              </div>

              <div className="space-y-2">
                {(princessForm.ratesList || []).map((rate, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Concepto (ej: Por mensaje)"
                      value={rate.label}
                      onChange={e => {
                        const updated = [...princessForm.ratesList];
                        updated[idx] = { ...updated[idx], label: e.target.value };
                        setPrincessForm({ ...princessForm, ratesList: updated });
                      }}
                      className="flex-1 bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Precio (ej: 25€)"
                      value={rate.price}
                      onChange={e => {
                        const updated = [...princessForm.ratesList];
                        updated[idx] = { ...updated[idx], price: e.target.value };
                        setPrincessForm({ ...princessForm, ratesList: updated });
                      }}
                      className="w-28 bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gold-400 font-bold text-right"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const updated = princessForm.ratesList.filter((_, i) => i !== idx);
                        setPrincessForm({ ...princessForm, ratesList: updated });
                      }}
                      className="p-2 rounded-lg bg-dark-900 text-gray-400 hover:text-red-400 border border-gray-800"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* SECCIÓN 5: JERARQUÍA DEL REINO (TARJETAS 3D FLIP CARDS) */}
          <div className="glass-panel p-6 rounded-xl border border-gray-800 space-y-6">
            <div>
              <h4 className="font-sans font-bold text-sm text-gold-400 uppercase tracking-widest flex items-center gap-2 mb-3">
                👑 5. Jerarquía del Reino (Las 4 Tarjetas Interactivas)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Badge Superior Jerarquía</label>
                  <input
                    type="text"
                    value={princessForm.kingdomHeaderBadge || ''}
                    onChange={e => setPrincessForm({ ...princessForm, kingdomHeaderBadge: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Título de Instrucciones</label>
                  <input
                    type="text"
                    value={princessForm.kingdomHeaderTitle || ''}
                    onChange={e => setPrincessForm({ ...princessForm, kingdomHeaderTitle: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(princessForm.kingdomTiers || []).map((tier, idx) => (
                <div key={tier.id || idx} className="p-5 rounded-xl bg-dark-950/80 border border-gold-500/20 space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-gray-800">
                    <span className="text-xs font-mono text-gold-400 font-bold uppercase">
                      Tarjeta #{idx + 1}: {tier.title || tier.id}
                    </span>
                    <span className="text-[10px] font-mono text-gray-500">ID: {tier.id}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-mono text-gray-400 mb-0.5">Nivel / Badge</label>
                      <input
                        type="text"
                        value={tier.badge || ''}
                        onChange={e => {
                          const updated = [...princessForm.kingdomTiers];
                          updated[idx] = { ...updated[idx], badge: e.target.value };
                          setPrincessForm({ ...princessForm, kingdomTiers: updated });
                        }}
                        className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-gold-300"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-gray-400 mb-0.5">Título Frontal</label>
                      <input
                        type="text"
                        value={tier.title || ''}
                        onChange={e => {
                          const updated = [...princessForm.kingdomTiers];
                          updated[idx] = { ...updated[idx], title: e.target.value };
                          setPrincessForm({ ...princessForm, kingdomTiers: updated });
                        }}
                        className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-white font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-gray-400 mb-0.5">Subtítulo Frontal</label>
                    <input
                      type="text"
                      value={tier.subtitle || ''}
                      onChange={e => {
                        const updated = [...princessForm.kingdomTiers];
                        updated[idx] = { ...updated[idx], subtitle: e.target.value };
                        setPrincessForm({ ...princessForm, kingdomTiers: updated });
                      }}
                      className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-gray-300"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-gray-400 mb-0.5">Descripción Cara Frontal (Resumen que representa el nivel)</label>
                    <textarea
                      rows="3"
                      value={tier.frontText || ''}
                      placeholder="Resumen breve de lo que representa ese nivel (aparece en el anverso de la tarjeta)..."
                      onChange={e => {
                        const updated = [...princessForm.kingdomTiers];
                        updated[idx] = { ...updated[idx], frontText: e.target.value };
                        setPrincessForm({ ...princessForm, kingdomTiers: updated });
                      }}
                      className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-gray-200"
                    />
                  </div>

                  <div className="pt-2 border-t border-gray-800 space-y-2">
                    <div>
                      <label className="block text-[11px] font-mono text-crimson-400 mb-0.5">Título Cara Trasera (Al Girar)</label>
                      <input
                        type="text"
                        value={tier.backTitle || ''}
                        placeholder="Ej: Órdenes & Grupo Telegram / Deberes & Privilegios"
                        onChange={e => {
                          const updated = [...princessForm.kingdomTiers];
                          updated[idx] = { ...updated[idx], backTitle: e.target.value };
                          setPrincessForm({ ...princessForm, kingdomTiers: updated });
                        }}
                        className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-crimson-300 font-bold"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-0.5">
                        <label className="block text-[11px] font-mono text-crimson-400">Texto Cara Trasera (Deberes y Privilegios)</label>
                        <span className="text-[10px] font-mono text-gold-400/80">Estructura DEBERES / PRIVILEGIOS</span>
                      </div>
                      <textarea
                        rows="7"
                        value={tier.backText || ''}
                        placeholder={`DEBERES\n- Deber principal 1\n- Deber principal 2\n\nPRIVILEGIOS\n- Privilegio clave 1\n- Privilegio clave 2`}
                        onChange={e => {
                          const updated = [...princessForm.kingdomTiers];
                          updated[idx] = { ...updated[idx], backText: e.target.value };
                          setPrincessForm({ ...princessForm, kingdomTiers: updated });
                        }}
                        className="w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-gray-200 font-mono"
                      />
                      <span className="text-[10px] text-gray-400 block mt-1">
                        ✦ Tip: Puedes incluir las cabeceras <strong>DEBERES</strong> y <strong>PRIVILEGIOS</strong> con viñetas (-), o escribir texto libre. Todo se reflejará dinámicamente en la tarjeta pública.
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECCIÓN 6: BOTÓN TIENDA */}
          <div className="glass-panel p-6 rounded-xl border border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex-1 w-full">
              <label className="block text-xs font-mono text-gray-300 mb-1">Texto del Botón Inferior hacia la Tienda</label>
              <input
                type="text"
                value={princessForm.buttonStoreText || ''}
                onChange={e => setPrincessForm({ ...princessForm, buttonStoreText: e.target.value })}
                className="w-full bg-dark-950 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              onClick={handleSavePrincessConfig}
              disabled={savingPrincess}
              className="py-3 px-8 rounded-xl bg-gold-500 hover:bg-gold-400 text-dark-950 font-sans font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-gold-500/20 disabled:opacity-50 whitespace-nowrap mt-4 sm:mt-5"
            >
              <Save className="w-4 h-4" />
              {savingPrincess ? 'Guardando...' : 'Guardar Todo'}
            </button>
          </div>
        </div>
      )}

      {/* EDIT ITEM MODAL WITH PHOTO UPLOAD & URL */}
      {editingItem !== null && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 w-full max-w-2xl text-gray-100 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="font-sans font-bold text-lg text-white mb-4">
              {editingItem?.id ? 'Editar Artículo y Fotos' : 'Crear Nuevo Artículo'}
            </h3>

            {editingItem?.id && (editingItem?.slug || editingItem?.id) && (
              <div className="mb-4 p-3 rounded-xl bg-dark-950 border border-gold-500/30 space-y-2">
                <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-gold-400">
                  Enlace permanente del artículo
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={getProductPublicUrl(editingItem)}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-[200px] bg-dark-900 border border-gray-800 rounded-lg px-3 py-1.5 text-xs font-mono text-gray-300"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyItemLink(editingItem, `modal-${editingItem.id}`)}
                    className={`py-1.5 px-3 rounded-lg border text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors ${copiedItemId === `modal-${editingItem.id}` ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300' : 'bg-gold-500/15 border-gold-500/40 text-gold-300 hover:bg-gold-500/25'}`}
                  >
                    {copiedItemId === `modal-${editingItem.id}` ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                    <span>{copiedItemId === `modal-${editingItem.id}` ? 'Copiado' : 'Copiar enlace'}</span>
                  </button>
                  <a
                    href={getProductPublicUrl(editingItem)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1.5 px-3 rounded-lg border border-gray-700 bg-dark-900 text-xs font-mono text-gray-200 hover:border-gold-400 hover:text-gold-300 flex items-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir</span>
                  </a>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Código Único (ej: RIA1)</label>
                  <input
                    type="text"
                    value={itemForm.code}
                    onChange={e => setItemForm({ ...itemForm, code: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Nombre del Artículo</label>
                  <input
                    type="text"
                    value={itemForm.name}
                    onChange={e => setItemForm({ ...itemForm, name: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Precio Inicial (€)</label>
                  <input
                    type="number"
                    value={itemForm.basePrice}
                    onChange={e => setItemForm({ ...itemForm, basePrice: parseFloat(e.target.value) })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Categoría</label>
                  <select
                    value={itemForm.categoryId || ''}
                    onChange={e => setItemForm({ ...itemForm, categoryId: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  >
                    <option value="">-- Sin Categoría --</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Estado / Disponibilidad</label>
                  <select
                    value={itemForm.status}
                    onChange={e => setItemForm({ ...itemForm, status: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  >
                    <option value="AVAILABLE">Disponible</option>
                    <option value="RESERVED">Reservado</option>
                    <option value="OUT_OF_STOCK">Agotado</option>
                  </select>
                </div>
              </div>

              {/* Visibilidad & Ocultar / Mostrar */}
              <div className="flex items-center gap-3 p-3 bg-dark-950 rounded-lg border border-gray-800">
                <input
                  type="checkbox"
                  id="itemActiveCheck"
                  checked={itemForm.active !== false}
                  onChange={e => setItemForm({ ...itemForm, active: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-700 text-crimson-600 focus:ring-crimson-500 bg-dark-900 cursor-pointer"
                />
                <label htmlFor="itemActiveCheck" className="text-xs font-mono text-gray-200 cursor-pointer flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${itemForm.active !== false ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
                    {itemForm.active !== false ? 'PUBLICADO' : 'OCULTO'}
                  </span>
                  <span>Visible públicamente en la Tienda Yakuza (los clientes podrán verlo y comprarlo)</span>
                </label>
              </div>

              {/* TIPO DE PRODUCTO Y OPCIONES DE COMPRA ADAPTADAS */}
              <ProductTypeConfigEditor
                productType={itemForm.productType || 'PHYSICAL'}
                purchaseConfig={itemForm.purchaseConfig || {}}
                basePrice={itemForm.basePrice}
                onChangeType={(nextType) => setItemForm({ ...itemForm, productType: nextType })}
                onChangeConfig={(nextCfg) => setItemForm({ ...itemForm, purchaseConfig: nextCfg })}
              />

              {/* Peso y Dimensiones para Cálculo Automático de Envío */}
              {((itemForm.productType || 'PHYSICAL') === 'PHYSICAL' && itemForm.purchaseConfig?.requiresShipping !== false) || ((itemForm.productType || '') === 'SUBSCRIPTION' && itemForm.purchaseConfig?.requiresShipping === true) ? (
                <div className="p-4 rounded-xl bg-dark-950 border border-gray-800 space-y-2.5 text-xs font-mono">
                  <span className="text-gold-300 font-bold uppercase text-[11px] block">
                    Peso y Dimensiones para Envío Automático (opcional)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="text-gray-400">
                      Peso (g)
                      <input
                        type="number"
                        min="0"
                        placeholder="300"
                        value={itemForm.weightGrams ?? ''}
                        onChange={e => setItemForm({ ...itemForm, weightGrams: e.target.value })}
                        className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
                      />
                    </label>
                    <label className="text-gray-400">
                      Largo (cm)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="25"
                        value={itemForm.lengthCm ?? ''}
                        onChange={e => setItemForm({ ...itemForm, lengthCm: e.target.value })}
                        className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
                      />
                    </label>
                    <label className="text-gray-400">
                      Ancho (cm)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="18"
                        value={itemForm.widthCm ?? ''}
                        onChange={e => setItemForm({ ...itemForm, widthCm: e.target.value })}
                        className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
                      />
                    </label>
                    <label className="text-gray-400">
                      Alto (cm)
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="5"
                        value={itemForm.heightCm ?? ''}
                        onChange={e => setItemForm({ ...itemForm, heightCm: e.target.value })}
                        className="mt-1 w-full bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-white"
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {/* GESTIÓN DE MODALIDADES / TIERS EN BD (SOLO AL EDITAR) */}
              {editingItem?.id && (
                <div className="p-4 rounded-xl bg-dark-950 border border-gray-800 space-y-3 text-xs font-mono">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-gold-300 font-bold uppercase text-[11px]">
                      Modalidades / Tiers en BD ({editingItem.tiers?.length || 0})
                    </span>
                    <span className="text-[10px] text-gray-500">
                      Opcional si usas variantes personalizadas o producto no físico
                    </span>
                  </div>

                  {editingItem.tiers && editingItem.tiers.length > 0 && (
                    <div className="space-y-2">
                      {editingItem.tiers.map(t => (
                        <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-dark-900 border border-gray-800">
                          <div className="min-w-0 flex-1">
                            <span className="text-white font-bold block truncate">{t.name}</span>
                            <span className="text-[10px] text-gray-400">{t.tierType} · {Number(t.price).toFixed(2)}€</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUpdateItemTier(t.id, { active: t.active === false })}
                              className={`px-2 py-1 rounded text-[10px] font-bold ${t.active !== false ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-800 text-gray-400'}`}
                            >
                              {t.active !== false ? 'Activo' : 'Oculto'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const nextPrice = prompt(`Nuevo precio para "${t.name}" (€):`, String(t.price));
                                if (nextPrice !== null && nextPrice !== '') {
                                  handleUpdateItemTier(t.id, { price: parseFloat(nextPrice) || 0 });
                                }
                              }}
                              className="p-1.5 rounded bg-dark-950 border border-gray-700 text-gold-300 hover:text-white"
                              title="Editar precio tier"
                            >
                              <Edit className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItemTier(editingItem.id, t.id)}
                              className="p-1.5 rounded bg-dark-950 border border-gray-700 text-gray-400 hover:text-red-400"
                              title="Eliminar tier"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={newTierForm.name}
                      onChange={e => setNewTierForm({ ...newTierForm, name: e.target.value })}
                      placeholder="Nombre nuevo tier (ej: VIP)"
                      className="flex-1 bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-[11px] text-white"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={newTierForm.price}
                      onChange={e => setNewTierForm({ ...newTierForm, price: e.target.value })}
                      placeholder="Precio €"
                      className="w-full sm:w-24 bg-dark-900 border border-gray-700 rounded px-2.5 py-1.5 text-[11px] text-gold-300"
                    />
                    <button
                      type="button"
                      onClick={() => handleCreateItemTier(editingItem.id)}
                      className="py-1.5 px-3 rounded bg-gold-500/20 border border-gold-500/40 text-gold-300 hover:bg-gold-500 hover:text-dark-950 font-bold text-[11px] flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Añadir Tier
                    </button>
                  </div>
                </div>
              )}

              {/* SECCIÓN DE FOTOGRAFÍAS Y VÍDEOS */}
              <div className="bg-dark-950 p-4 rounded-xl border border-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-mono text-gold-400 font-bold">
                    Fotografías y Vídeos del Artículo (Total: {(editingItem?.media?.length || 0) + itemForm.images.length})
                  </label>
                  <span className="text-[10px] font-mono text-gray-400">Soporta múltiples imágenes y vídeos (.mp4, .webm, .mov)</span>
                </div>

                {/* Opciones de Selección / Subida de fotos y vídeos */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaPickerTarget('item_images');
                      setMediaPickerOpen(true);
                    }}
                    className="py-2 px-4 rounded-lg bg-gold-500/20 hover:bg-gold-500/30 border border-gold-500/50 text-gold-300 font-mono text-xs font-bold flex items-center gap-2"
                  >
                    <ImageIcon className="w-4 h-4" />
                    Elegir de Biblioteca o Subir Nuevo
                  </button>

                  <label className="py-2 px-3 rounded-lg bg-dark-900 border border-gold-500/40 hover:border-gold-400 text-gold-300 hover:text-white font-mono text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-colors">
                    <Upload className="w-3.5 h-3.5 text-gold-400" />
                    {uploadingImage ? 'Subiendo archivos...' : 'Subir Fotos / Vídeos (PC)'}
                    <input type="file" multiple accept="image/*,video/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>

                {/* Añadir URL */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newImageUrl}
                    onChange={e => setNewImageUrl(e.target.value)}
                    placeholder="https://ejemplo.com/archivo.mp4 o .jpg"
                    className="flex-1 bg-dark-900 border border-gray-700 rounded px-3 py-1.5 text-xs text-white placeholder-gray-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="py-1.5 px-3 rounded bg-dark-800 border border-gray-700 text-xs font-mono text-gold-400 hover:text-white"
                  >
                    Añadir URL
                  </button>
                </div>

                {/* Galería guardada en BD (media real) */}
                {editingItem?.id && editingItem?.media?.length > 0 && (
                  <div>
                    <p className="text-[10px] font-mono text-emerald-400 mb-1.5">✓ Galería guardada ({editingItem.media.length}) — haz hover y pulsa ✕ para borrar definitivamente</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {editingItem.media.map((m) => {
                        const isVid = m.type === 'VIDEO' || /\.(mp4|webm|mov|mkv|m4v)(\?.*)?$/i.test(m.url);
                        return (
                          <div key={m.id} className="relative w-20 h-20 rounded border border-emerald-700/40 overflow-hidden flex-shrink-0 group bg-dark-900">
                            {isVid ? (
                              <video src={resolveMediaUrl(m.url)} muted className="w-full h-full object-cover" />
                            ) : (
                              <img src={resolveMediaUrl(m.url)} alt="" className="w-full h-full object-cover" />
                            )}
                            {isVid && (
                              <span className="absolute top-1 left-1 bg-black/80 text-[8px] font-mono font-bold text-gold-400 px-1 rounded border border-gold-500/40">VÍDEO</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteItemMedia(editingItem.id, m.id)}
                              className="absolute top-1 right-1 md:inset-0 bg-red-600/95 md:bg-red-700/90 text-white rounded-full md:rounded-none p-1 md:p-0 flex md:flex-col items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity gap-0.5 shadow-md"
                            >
                              <X className="w-3.5 h-3.5 md:w-5 md:h-5" />
                              <span className="hidden md:inline text-[9px] font-mono font-bold">BORRAR</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* URLs pendientes (aún no guardadas como media en BD) */}
                {itemForm.images.length > 0 && (
                  <div>
                    <p className="text-[10px] font-mono text-amber-400 mb-1.5">⏳ Archivos pendientes ({itemForm.images.length}) — se guardarán al pulsar "Guardar Artículo"</p>
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {itemForm.images.map((img, i) => {
                        const isVid = /\.(mp4|webm|mov|mkv|m4v)(\?.*)?$/i.test(img);
                        return (
                          <div key={i} className="relative w-20 h-20 rounded border border-amber-700/40 overflow-hidden flex-shrink-0 group bg-dark-900">
                            {isVid ? (
                              <video src={resolveMediaUrl(img)} muted className="w-full h-full object-cover" />
                            ) : (
                              <img src={resolveMediaUrl(img)} alt="" className="w-full h-full object-cover" />
                            )}
                            {isVid && (
                              <span className="absolute top-1 left-1 bg-black/80 text-[8px] font-mono font-bold text-gold-400 px-1 rounded border border-gold-500/40">VÍDEO</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(i)}
                              className="absolute top-1 right-1 md:inset-0 bg-red-600/95 md:bg-red-700/90 text-white rounded-full md:rounded-none p-1 md:p-0 flex md:flex-col items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity gap-0.5 shadow-md"
                            >
                              <X className="w-3.5 h-3.5 md:w-5 md:h-5" />
                              <span className="hidden md:inline text-[9px] font-mono font-bold">QUITAR</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Descripción Breve</label>
                <textarea
                  rows="2"
                  value={itemForm.description}
                  onChange={e => setItemForm({ ...itemForm, description: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                />
              </div>

              {/* AMPLE RICH TEXT CONDITIONS EDITOR */}
              <div>
                <label className="block text-xs font-mono text-gold-400 font-bold mb-1">
                  Editor de Condiciones Específicas del Artículo
                </label>
                <textarea
                  rows="5"
                  value={itemForm.conditionsHtml}
                  onChange={e => setItemForm({ ...itemForm, conditionsHtml: e.target.value })}
                  placeholder="Puedes escribir libremente en formato HTML o texto amplio: Plazos, embalajes, discreción, contenido exacto incluido, etc."
                  className="w-full bg-dark-950 border border-gold-500/40 rounded px-3 py-2 text-xs font-mono text-white focus:border-gold-400"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="py-2 px-4 rounded-xl border border-gray-800 text-xs font-mono text-gray-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase"
                >
                  Guardar Artículo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CATEGORY MODAL */}
      {editingCategory !== null && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 w-full max-w-md text-gray-100 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="font-sans font-bold text-lg text-white mb-4">
              {editingCategory?.id ? 'Editar Categoría' : 'Crear Nueva Categoría'}
            </h3>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Nombre de Categoría *</label>
                <input
                  type="text"
                  value={categoryForm.name}
                  onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  placeholder="Ej: Prints, Stickers, Libros, RIA..."
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Slug URL (opcional)</label>
                <input
                  type="text"
                  value={categoryForm.slug}
                  onChange={e => setCategoryForm({ ...categoryForm, slug: e.target.value })}
                  placeholder="ej: prints-fine-art"
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={categoryForm.description}
                  onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="catActive"
                  checked={categoryForm.active}
                  onChange={e => setCategoryForm({ ...categoryForm, active: e.target.checked })}
                  className="rounded border-gray-700 bg-dark-950 text-crimson-600"
                />
                <label htmlFor="catActive" className="text-xs text-gray-300">Categoría activa en la tienda</label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="py-2 px-4 rounded-xl border border-gray-800 text-xs font-mono text-gray-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase"
                >
                  Guardar Categoría
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT REVIEW MODAL */}
      {editingReview !== null && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 w-full max-w-lg text-gray-100 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="font-sans font-bold text-lg text-white mb-4">
              {editingReview?.id ? 'Editar Reseña' : 'Crear Reseña de Cliente'}
            </h3>

            <form onSubmit={handleSaveReview} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Artículo Asociado *</label>
                <select
                  value={reviewForm.itemId}
                  onChange={e => setReviewForm({ ...reviewForm, itemId: e.target.value })}
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  required
                >
                  <option value="">-- Seleccionar Artículo --</option>
                  {items.map(it => (
                    <option key={it.id} value={it.id}>{it.code} - {it.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Autor (Cliente) *</label>
                  <input
                    type="text"
                    value={reviewForm.author}
                    onChange={e => setReviewForm({ ...reviewForm, author: e.target.value })}
                    placeholder="ej: Alexander M."
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Valoración (1 a 5 Estrellas) *</label>
                  <select
                    value={reviewForm.rating}
                    onChange={e => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white font-mono"
                  >
                    <option value={5}>★★★★★ (5/5 Excelente)</option>
                    <option value={4}>★★★★☆ (4/5 Muy Bueno)</option>
                    <option value={3}>★★★☆☆ (3/5 Bueno)</option>
                    <option value={2}>★★☆☆☆ (2/5 Regular)</option>
                    <option value={1}>★☆☆☆☆ (1/5 Malo)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Comentario / Testimonio *</label>
                <textarea
                  rows={3}
                  value={reviewForm.text}
                  onChange={e => setReviewForm({ ...reviewForm, text: e.target.value })}
                  placeholder="Opinión sobre el envío, empaquetado, acabados o discreción..."
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="revActive"
                  checked={reviewForm.active}
                  onChange={e => setReviewForm({ ...reviewForm, active: e.target.checked })}
                  className="rounded border-gray-700 bg-dark-950 text-crimson-600"
                />
                <label htmlFor="revActive" className="text-xs text-gray-300">Reseña visible públicamente en la ficha</label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingReview(null)}
                  className="py-2 px-4 rounded-xl border border-gray-800 text-xs font-mono text-gray-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase"
                >
                  Guardar Reseña
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {editingExtra !== null && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 w-full max-w-lg text-gray-100 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="font-sans font-bold text-lg text-white mb-4">
              {editingExtra?.id ? 'Editar Extra' : 'Crear Nuevo Extra'}
            </h3>

            <form onSubmit={handleSaveExtra} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Nombre del Extra *</label>
                <input
                  type="text"
                  value={extraForm.name}
                  onChange={e => setExtraForm({ ...extraForm, name: e.target.value })}
                  placeholder="Ej: Vídeo personalizado (1-2 min)"
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Precio (€) *</label>
                  <input
                    type="number"
                    value={extraForm.price}
                    onChange={e => setExtraForm({ ...extraForm, price: parseFloat(e.target.value) })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Tipo de Unidad</label>
                  <select
                    value={extraForm.unitType}
                    onChange={e => setExtraForm({ ...extraForm, unitType: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                  >
                    <option value="UNITS">Unidades estándar</option>
                    <option value="DAYS">Días</option>
                    <option value="PHOTOS">Fotografías</option>
                    <option value="VIDEOS">Vídeos</option>
                    <option value="AUDIOS">Audios</option>
                    <option value="CUSTOM">Personalizado</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Cantidad Máxima Seleccionable</label>
                  <input
                    type="number"
                    value={extraForm.maxQuantity}
                    onChange={e => setExtraForm({ ...extraForm, maxQuantity: parseInt(e.target.value, 10) })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Disponibilidad</label>
                  <select
                    value={extraForm.available ? 'true' : 'false'}
                    onChange={e => setExtraForm({ ...extraForm, available: e.target.value === 'true' })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                  >
                    <option value="true">Activo / Disponible</option>
                    <option value="false">Inactivo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Descripción Breve</label>
                <textarea
                  rows="2"
                  value={extraForm.description}
                  onChange={e => setExtraForm({ ...extraForm, description: e.target.value })}
                  placeholder="Detalles sobre lo que incluye este extra..."
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingExtra(null)}
                  className="py-2 px-4 rounded-xl border border-gray-800 text-xs font-mono text-gray-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase"
                >
                  Guardar Extra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT PACKAGING MODAL */}
      {editingPackaging !== null && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 w-full max-w-lg text-gray-100 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="font-sans font-bold text-lg text-white mb-4">
              {editingPackaging?.id ? 'Editar Opción de Embalaje/Entrega' : 'Crear Nueva Opción de Entrega'}
            </h3>

            <form onSubmit={handleSavePackaging} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Nombre de la Opción *</label>
                <input
                  type="text"
                  value={packagingForm.name}
                  onChange={e => setPackagingForm({ ...packagingForm, name: e.target.value })}
                  placeholder="Ej: Embalaje Discreto 🔒"
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Precio Adicional (€)</label>
                  <input
                    type="number"
                    value={packagingForm.price}
                    onChange={e => setPackagingForm({ ...packagingForm, price: parseFloat(e.target.value) })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-300 mb-1">Tipo de Modalidad</label>
                  <select
                    value={packagingForm.optionType}
                    onChange={e => setPackagingForm({ ...packagingForm, optionType: e.target.value })}
                    className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                  >
                    <option value="STANDARD">Estándar</option>
                    <option value="DISCREET">Discreto</option>
                    <option value="RECYCLED">Reciclado</option>
                    <option value="VINTED">Gestión Vinted</option>
                    <option value="DIGITAL">Entrega Digital</option>
                    <option value="OTHER">Otro</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">Descripción Breve</label>
                <textarea
                  rows="2"
                  value={packagingForm.description}
                  onChange={e => setPackagingForm({ ...packagingForm, description: e.target.value })}
                  placeholder="Descripción de la entrega o paquete..."
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white placeholder-gray-400"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingPackaging(null)}
                  className="py-2 px-4 rounded-xl border border-gray-800 text-xs font-mono text-gray-400"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2 px-6 rounded-xl bg-crimson-600 hover:bg-crimson-500 text-white font-sans font-bold text-xs uppercase"
                >
                  Guardar Embalaje
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ORDER DETAILS MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="glass-modal rounded-2xl p-5 sm:p-6 w-full max-w-xl text-gray-100 my-auto max-h-[92dvh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-gray-800 pb-3">
              <div>
                <span className="text-xs font-mono text-gold-400 uppercase">Detalle Completo</span>
                <h3 className="font-sans font-bold text-lg text-white">Pedido {selectedOrder.orderNumber}</h3>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="p-1.5 rounded bg-dark-800 text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-dark-950 p-4 rounded-xl text-xs space-y-2 font-mono">
              <p><strong className="text-gray-400">Artículo:</strong> {selectedOrder.itemName} ({selectedOrder.itemCode || '-'})</p>
              <p><strong className="text-gray-400">Modalidad:</strong> {selectedOrder.tierName} ({Number(selectedOrder.tierPrice || 0).toFixed(2)}€)</p>
              {selectedOrder.selectedVariantName && (
                <p><strong className="text-gray-400">Variante / Opción:</strong> <span className="text-gold-300">{selectedOrder.selectedVariantName}</span></p>
              )}
              {selectedOrder.quantity > 1 && (
                <p><strong className="text-gray-400">Cantidad:</strong> {selectedOrder.quantity} uds.</p>
              )}
              {selectedOrder.selectedDurationMinutes && (
                <p><strong className="text-gray-400">Duración solicitada:</strong> {selectedOrder.selectedDurationMinutes} min</p>
              )}
              {selectedOrder.selectedMonths && (
                <p><strong className="text-gray-400">Duración / Meses:</strong> {selectedOrder.selectedMonths} {selectedOrder.selectedMonths === 1 ? 'mes' : 'meses'}</p>
              )}
              <p><strong className="text-gray-400">Alias Comprador:</strong> {selectedOrder.alias}</p>
              {selectedOrder.email && (
                <p><strong className="text-gray-400">Email:</strong> <span className="text-ivory-200">{selectedOrder.email}</span></p>
              )}
              <p><strong className="text-gray-400">Canal Contacto:</strong> {selectedOrder.contactChannel} → <span className="text-gold-400 font-bold">{selectedOrder.contactHandle}</span></p>
              <p><strong className="text-gray-400">Método de Pago:</strong> {selectedOrder.paymentMethod || '—'} ({selectedOrder.paymentStatus})</p>
              <p><strong className="text-gray-400">Gestión Vinted / Entrega:</strong> {selectedOrder.vintedPreference}</p>
              {selectedOrder.shippingMethodName && (
                <p><strong className="text-gray-400">Envío:</strong> {selectedOrder.shippingMethodName} ({Number(selectedOrder.shippingAmount || 0).toFixed(2)}€)</p>
              )}
              <p><strong className="text-gray-400">Embalaje:</strong> {selectedOrder.packagingOptionName || '—'}</p>
              <p><strong className="text-gray-400">Máxima Discreción:</strong> {selectedOrder.discretionPreference ? 'Sí 🔒' : 'No'}</p>
              {Array.isArray(selectedOrder.extras) && selectedOrder.extras.length > 0 && (
                <div className="pt-2 border-t border-gray-800">
                  <strong className="text-gray-400 block mb-1">Extras Seleccionados:</strong>
                  <ul className="space-y-1 pl-2">
                    {selectedOrder.extras.map((ex, idx) => (
                      <li key={ex.id || idx} className="flex justify-between text-ivory-200">
                        <span>• {ex.extraName} ×{ex.quantity}</span>
                        <span className="text-gold-300">{Number(ex.totalPrice || 0).toFixed(2)}€</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {selectedOrder.buyerNotes && (
                <div className="pt-2 border-t border-gray-800">
                  <strong className="text-gold-400 block mb-1">Notas del Comprador:</strong>
                  <p className="p-2.5 rounded-lg bg-dark-900 border border-gray-800 text-ivory-200 whitespace-pre-wrap">{selectedOrder.buyerNotes}</p>
                </div>
              )}
              <p className="pt-2 border-t border-gray-800"><strong className="text-gray-400">Importe Total:</strong> <span className="text-gold-400 font-bold text-sm">{Number(selectedOrder.totalAmount || 0).toFixed(2)}€</span></p>
            </div>

            <div>
              <label className="block text-xs font-mono text-gray-300 mb-1">Notas Internas para este Pedido</label>
              <textarea
                rows="3"
                value={internalNotesInput}
                onChange={e => setInternalNotesInput(e.target.value)}
                placeholder="Añade notas de seguimiento o enlace de Vinted generado..."
                className="w-full bg-dark-950 border border-gray-700 rounded p-2 text-xs text-white font-mono placeholder-gray-400"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => handleUpdateOrderStatus(selectedOrder.id, selectedOrder.orderStatus)}
                className="py-2 px-4 rounded-xl bg-crimson-600 text-white font-sans font-bold text-xs uppercase"
              >
                Guardar Notas y Cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ PRINCESA YAKUZA EASTER EGG ═══ */}
      <div
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 9999,
          transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          ...(easterEggOpen
            ? {
                width: '320px',
                borderRadius: '16px',
                background: 'rgba(11, 11, 16, 0.97)',
                backdropFilter: 'blur(24px)',
                WebkitBackdropFilter: 'blur(24px)',
                border: '1px solid rgba(212, 175, 55, 0.35)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.8), 0 0 40px rgba(212, 175, 55, 0.15), 0 0 80px rgba(230, 57, 70, 0.08)',
                overflow: 'hidden',
              }
            : {
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: 'rgba(11, 11, 16, 0.85)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid rgba(212, 175, 55, 0.2)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.5), 0 0 15px rgba(212, 175, 55, 0.08)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }),
        }}
        onClick={() => {
          if (!easterEggOpen) {
            setEasterEggOpen(true);
            setTimeout(() => {
              if (videoRef.current) videoRef.current.play();
            }, 600);
          }
        }}
        title={!easterEggOpen ? '👑' : undefined}
      >
        {!easterEggOpen ? (
          <span
            style={{
              fontSize: '18px',
              opacity: 0.6,
              transition: 'opacity 0.3s, transform 0.3s',
              display: 'block',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.transform = 'scale(1.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.6';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            👑
          </span>
        ) : (
          <div style={{ padding: '0' }}>
            {/* Close button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setEasterEggOpen(false);
                if (videoRef.current) {
                  videoRef.current.pause();
                  videoRef.current.currentTime = 0;
                }
              }}
              style={{
                position: 'absolute',
                top: '8px',
                right: '8px',
                zIndex: 10,
                background: 'rgba(0,0,0,0.6)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '50%',
                width: '24px',
                height: '24px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'rgba(255,255,255,0.6)',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#fff';
                e.currentTarget.style.background = 'rgba(230, 57, 70, 0.6)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'rgba(255,255,255,0.6)';
                e.currentTarget.style.background = 'rgba(0,0,0,0.6)';
              }}
            >
              <X style={{ width: '12px', height: '12px' }} />
            </button>

            {/* Video */}
            <video
              ref={videoRef}
              src={princessVideo}
              loop
              muted
              playsInline
              style={{
                width: '100%',
                aspectRatio: '16 / 9',
                objectFit: 'cover',
                display: 'block',
                borderRadius: '16px 16px 0 0',
              }}
            />

            {/* Dedication text */}
            <div
              style={{
                padding: '12px 16px 14px',
                textAlign: 'center',
                borderTop: '1px solid rgba(212, 175, 55, 0.15)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  marginBottom: '6px',
                }}
              >
                <Heart
                  style={{
                    width: '12px',
                    height: '12px',
                    color: '#e63946',
                    fill: '#e63946',
                    animation: 'princess-heartbeat 1.5s ease-in-out infinite',
                  }}
                />
                <span
                  style={{
                    fontFamily: 'serif',
                    fontSize: '10px',
                    letterSpacing: '2px',
                    textTransform: 'uppercase',
                    color: 'rgba(212, 175, 55, 0.5)',
                  }}
                >
                  dedicado con amor
                </span>
                <Heart
                  style={{
                    width: '12px',
                    height: '12px',
                    color: '#e63946',
                    fill: '#e63946',
                    animation: 'princess-heartbeat 1.5s ease-in-out infinite',
                    animationDelay: '0.3s',
                  }}
                />
              </div>
              <p
                style={{
                  fontFamily: 'serif',
                  fontStyle: 'italic',
                  fontSize: '13px',
                  lineHeight: '1.5',
                  background: 'linear-gradient(135deg, #f4d068 0%, #d4af37 50%, #aa8c2c 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  margin: 0,
                }}
              >
                Para la maravillosa, increíble y perfecta Princesa Yakuza
              </p>
              <span style={{ fontSize: '14px', marginTop: '4px', display: 'block' }}>👑</span>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes princess-heartbeat {
          0%, 100% { transform: scale(1); }
          15% { transform: scale(1.3); }
          30% { transform: scale(1); }
          45% { transform: scale(1.2); }
        }
      `}</style>

      {/* Selector de Biblioteca de Medios */}
      <MediaPickerModal
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        token={token}
        multiple={mediaPickerTarget === 'item_images'}
        title={
          mediaPickerTarget === 'banner_bg' ? 'Elegir Imagen de Fondo del Banner' :
          mediaPickerTarget === 'princess_vision_banner' ? 'Elegir Foto del Banner Mis Normas D/s' :
          'Añadir Multimedia a la Galería del Artículo'
        }
        onSelectUrl={(url) => {
          if (mediaPickerTarget === 'banner_bg') {
            setBanner(prev => ({ ...prev, bgImageUrl: url }));
          }
          if (mediaPickerTarget === 'launch_prize') {
            setLaunch(prev => ({ ...prev, prize: { ...prev.prize, imageUrl: url } }));
          }
          if (mediaPickerTarget === 'princess_vision_banner') {
            setPrincessForm(prev => ({ ...prev, visionBannerUrl: url }));
          }
        }}
        onSelectUrls={async (urls) => {
          if (mediaPickerTarget === 'item_images') {
            setItemForm(prev => ({
              ...prev,
              images: [...prev.images, ...urls]
            }));

            if (editingItem?.id) {
              try {
                await fetch(`${API_BASE}/api/store/admin/items/${editingItem.id}/media-from-library`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                  },
                  body: JSON.stringify({ urls })
                });
              } catch (e) {
                console.error('Error guardando media en backend:', e);
              }
            }
          }
        }}
      />

      {/* MODAL DE ASIGNACIÓN / LIBERACIÓN DE NÚMERO DE SORTEO */}
      {selectedRaffleNum !== null && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
          <div className="glass-modal p-5 sm:p-6 rounded-2xl max-w-md w-full text-gray-100 border border-gold-500/40 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-gold-500/20 pb-3">
              <h3 className="font-sans font-bold text-lg text-gold-300 flex items-center gap-2">
                🎟️ Gestionar Papeleta #{selectedRaffleNum}
              </h3>
              <button
                onClick={() => setSelectedRaffleNum(null)}
                className="text-gray-400 hover:text-white p-1 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">
                  Alias del Sumiso / Nombre del Comprador
                </label>
                <input
                  type="text"
                  value={raffleBuyerInput}
                  onChange={e => setRaffleBuyerInput(e.target.value)}
                  placeholder="Ej: @Sumi_Carlos o Devoto_99"
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-mono text-gray-300 mb-1">
                  Notas / Nº de Pedido (opcional)
                </label>
                <input
                  type="text"
                  value={raffleNotesInput}
                  onChange={e => setRaffleNotesInput(e.target.value)}
                  placeholder="Ej: YAK-2026-0014"
                  className="w-full bg-dark-950 border border-gray-700 rounded px-3 py-2 text-xs text-white"
                />
              </div>

              {/* Indicador de Estado del Pago */}
              {launch.raffleNumbers?.assigned?.[selectedRaffleNum]?.status === 'PENDING' ? (
                <div className="p-3 bg-amber-950/50 border border-amber-500/40 rounded-xl text-xs space-y-2">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Estado: Reserva Provisional (Pago Pendiente)
                  </span>
                  <p className="text-gray-300 text-[11px] leading-relaxed">
                    El devoto solicitó este número y está a la espera de comprobar el pago de 3€.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setLaunch(prev => ({
                        ...prev,
                        raffleNumbers: {
                          ...prev.raffleNumbers,
                          assigned: {
                            ...(prev.raffleNumbers?.assigned || {}),
                            [selectedRaffleNum]: {
                              ...prev.raffleNumbers?.assigned?.[selectedRaffleNum],
                              buyer: raffleBuyerInput.trim(),
                              notes: raffleNotesInput.trim(),
                              status: 'CONFIRMED',
                              confirmedAt: new Date().toISOString()
                            }
                          }
                        }
                      }));
                      setSelectedRaffleNum(null);
                    }}
                    className="py-1.5 px-3 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 shadow"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Confirmar Pago Oficial
                  </button>
                </div>
              ) : launch.raffleNumbers?.assigned?.[selectedRaffleNum] ? (
                <div className="p-2.5 bg-emerald-950/30 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 font-bold flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5" /> Estado: Asignación Oficial Confirmada
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2 justify-end pt-2 border-t border-gold-500/20">
              {launch.raffleNumbers?.assigned?.[selectedRaffleNum] && (
                <button
                  type="button"
                  onClick={() => {
                    setLaunch(prev => {
                      const newAssigned = { ...(prev.raffleNumbers?.assigned || {}) };
                      delete newAssigned[selectedRaffleNum];
                      return {
                        ...prev,
                        raffleNumbers: {
                          ...prev.raffleNumbers,
                          assigned: newAssigned
                        }
                      };
                    });
                    setSelectedRaffleNum(null);
                  }}
                  className="py-2 px-4 rounded-lg bg-bordeaux-600/60 hover:bg-bordeaux-500 border border-bordeaux-400 text-xs font-sans text-white font-bold"
                >
                  Liberar (Hacer Disponible)
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!raffleBuyerInput.trim()) {
                    alert('Por favor introduce el nombre o alias del comprador.');
                    return;
                  }
                  setLaunch(prev => ({
                    ...prev,
                    raffleNumbers: {
                      ...prev.raffleNumbers,
                      assigned: {
                        ...(prev.raffleNumbers?.assigned || {}),
                        [selectedRaffleNum]: {
                          buyer: raffleBuyerInput.trim(),
                          notes: raffleNotesInput.trim(),
                          assignedAt: prev.raffleNumbers?.assigned?.[selectedRaffleNum]?.assignedAt || new Date().toISOString(),
                          status: prev.raffleNumbers?.assigned?.[selectedRaffleNum]?.status || 'CONFIRMED'
                        }
                      }
                    }
                  }));
                  setSelectedRaffleNum(null);
                }}
                className="py-2 px-5 rounded-lg bg-gold-500 hover:bg-gold-400 text-dark-950 font-sans font-bold text-xs uppercase"
              >
                Guardar Asignación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KINGDOM ARCHITECTURE TABS */}
      {activeTab === 'kingdom_crm' && (
        <KingdomCrmView 
          token={token} 
          onOpenMember={(memberId) => navigate(`/admin/crm/${memberId}`)} 
        />
      )}

      {activeTab === 'kingdom_chat' && (
        <KingdomAdminChatView token={token} initialSelectedMemberId={chatMemberId} />
      )}

      {activeTab === 'kingdom_hierarchy' && (
        <KingdomHierarchyView token={token} />
      )}

      {activeTab === 'kingdom_activities' && (
        <KingdomActivitiesView token={token} />
      )}

      {activeTab === 'kingdom_requests' && (
        <KingdomRequestsView token={token} />
      )}

      {activeTab === 'kingdom_hall_of_fame' && (
        <KingdomHallOfFameAdmin token={token} />
      )}

      {activeTab === 'kingdom_ranking' && (
        <KingdomRankingAdmin token={token} />
      )}

      {activeTab === 'crowdfunding' && (
        <CrowdfundingAdmin token={token} />
      )}

      {activeTab === 'shipping' && (
        <ShippingMethodsAdmin token={token} />
      )}

    </div>
  );
}
