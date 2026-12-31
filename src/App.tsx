import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Car,
  Columns3,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import {
  auth,
  db,
  firebaseProjectMeta,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  BRAND_COLOR_PRESETS,
  DEFAULT_AI_FAQ,
  DEFAULT_STORE_SETTINGS,
  FIELD_LIMITS,
  isMasterAdminEmail,
  isValidAccessEmail,
  MEMBER_ROLE_LABELS,
  normalizeAccessEmail,
  type AccessDirectoryEntry,
  type Appointment,
  type AppointmentStatus,
  type AppointmentType,
  type ChannelDepartment,
  type ConnectionState,
  type Dealership,
  type FunnelStage,
  type Lead,
  type MemberRole,
  type NavSection,
  type SdrApiResponse,
  type Seller,
  type SellerSpecialty,
  type StoreSettings,
  type Vehicle,
  type VehicleStatus,
  type WhatsAppChannel,
  type WhatsAppProvider,
} from './types/crm';
import { seedDealershipDemoData } from './lib/seedData';
import type { DatabaseBackupPayload } from './lib/databaseBackup';
import { sanitizeImageUrl } from './lib/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandMark } from './components/BrandMark';
import { LoginView } from './components/LoginView';
import { AdminPortalView } from './components/AdminPortalView';
import { GuideModal } from './components/GuideModal';
import { OverviewView } from './components/OverviewView';
import { PipelineView } from './components/PipelineView';
import { InboxView } from './components/InboxView';
import { InventoryView } from './components/InventoryView';
import { AppointmentsView } from './components/AppointmentsView';
import { LeadDrawer } from './components/LeadDrawer';
import { NewLeadModal } from './components/NewLeadModal';
import { StoreTeamView } from './components/StoreTeamView';

const NAV_ITEMS: { id: NavSection; label: string; shortLabel: string; subtitle: string; icon: typeof LayoutDashboard; managerOnly?: boolean }[] = [
  { id: 'overview', label: 'Visão geral', shortLabel: 'Início', subtitle: 'Resumo comercial e agenda do dia', icon: LayoutDashboard },
  { id: 'pipeline', label: 'Funil de vendas', shortLabel: 'Funil', subtitle: 'Acompanhe e mova leads entre etapas', icon: Columns3 },
  { id: 'inbox', label: 'Atendimento IA', shortLabel: 'Chat IA', subtitle: 'Conversas WhatsApp e SDR treinado', icon: MessageSquare },
  { id: 'inventory', label: 'Estoque', shortLabel: 'Estoque', subtitle: 'Novos e seminovos consultados pela IA', icon: Car },
  { id: 'appointments', label: 'Agenda', shortLabel: 'Agenda', subtitle: 'Visitas, test-drives e reuniões', icon: Calendar },
  { id: 'team', label: 'Equipe', shortLabel: 'Equipe', subtitle: 'Vendedores e visibilidade de leads', icon: Users, managerOnly: true },
];

function CrmWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  // Two-layer mode: Master Admin ('admin') vs Dealership CRM ('crm')
  const [appMode, setAppMode] = useState<'admin' | 'crm'>('admin');
  const [activeDealershipId, setActiveDealershipId] = useState<string>('');
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [dealerships, setDealerships] = useState<Dealership[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({
    ownerId: '',
    ...DEFAULT_STORE_SETTINGS,
  });
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [channels, setChannels] = useState<WhatsAppChannel[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [inboxLeadId, setInboxLeadId] = useState<string | null>(null);
  const [showNewLead, setShowNewLead] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [dealershipsLoaded, setDealershipsLoaded] = useState(false);
  const [sellersLoaded, setSellersLoaded] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);
  const [accessStatus, setAccessStatus] = useState<'checking' | 'active' | 'not_found' | 'paused' | 'error'>('checking');
  const [accessErrorCode, setAccessErrorCode] = useState('');
  const [recheckingAccess, setRecheckingAccess] = useState(false);
  const [memberAccess, setMemberAccess] = useState<AccessDirectoryEntry | null>(null);
  const [emailVerifiedState, setEmailVerifiedState] = useState(false);
  const [verificationCooldown, setVerificationCooldown] = useState(0);
  const [verificationNotice, setVerificationNotice] = useState('');
  const [checkingVerification, setCheckingVerification] = useState(false);
  const syncedCollaboratorsRef = useRef(false);

  const isMasterAdmin = Boolean(
    user && emailVerifiedState && isMasterAdminEmail(user.email)
  );

  const isStoreManager = Boolean(
    memberAccess &&
      memberAccess.active &&
      (memberAccess.memberRole === 'gerente' || memberAccess.memberRole === 'coordenador')
  );

  const canManageStoreTeam = isMasterAdmin || isStoreManager;
  const canManageInventory = isMasterAdmin || isStoreManager;
  const isCoordinator = Boolean(memberAccess?.active && memberAccess.memberRole === 'coordenador');

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3000);
  };

  useEffect(() => {
    if (verificationCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setVerificationCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verificationCooldown]);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      const verified = Boolean(currentUser?.emailVerified);
      setEmailVerifiedState(verified);
      setAuthReady(true);
      if (currentUser && verified) {
        setAuthError('');
        setVerificationNotice('');
        const isAdmin = isMasterAdminEmail(currentUser.email);
        setAppMode(isAdmin ? 'admin' : 'crm');
      } else if (!currentUser) {
        setVerificationNotice('');
      }
    });
    return unsub;
  }, []);

  // Resolve collaborator RBAC membership from /accessDirectory/{email}
  useEffect(() => {
    if (!authReady || !user || !emailVerifiedState) {
      setMemberAccess(null);
      setAccessStatus('checking');
      setAccessErrorCode('');
      setAccessChecked(false);
      return;
    }
    if (isMasterAdmin) {
      setMemberAccess(null);
      setAccessStatus('active');
      setAccessErrorCode('');
      setAccessChecked(true);
      return;
    }
    const cleanEmail = normalizeAccessEmail(user.email);
    if (!isValidAccessEmail(cleanEmail)) {
      setMemberAccess(null);
      setAccessStatus('not_found');
      setAccessErrorCode('');
      setAccessChecked(true);
      return;
    }
    setAccessChecked(false);
    setAccessStatus('checking');
    setAccessErrorCode('');
    const unsub = onSnapshot(
      doc(db, 'accessDirectory', cleanEmail),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as AccessDirectoryEntry;
          if (data.active) {
            setMemberAccess(data);
            setAccessStatus('active');
          } else {
            setMemberAccess(null);
            setAccessStatus('paused');
          }
        } else {
          setMemberAccess(null);
          setAccessStatus('not_found');
        }
        setAccessErrorCode('');
        setAccessChecked(true);
      },
      (err) => {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code || 'erro')
            : 'erro';
        console.error('Erro ao consultar accessDirectory:', code, err);
        setMemberAccess(null);
        setAccessStatus('error');
        setAccessErrorCode(code);
        setAccessChecked(true);
      }
    );
    return unsub;
  }, [authReady, user?.uid, user?.email, emailVerifiedState, isMasterAdmin]);

  const handleRecheckAccess = async () => {
    if (!user || isMasterAdmin) return;
    const cleanEmail = normalizeAccessEmail(user.email);
    if (!isValidAccessEmail(cleanEmail)) return;
    setRecheckingAccess(true);
    try {
      const snap = await getDocFromServer(doc(db, 'accessDirectory', cleanEmail));
      if (snap.exists()) {
        const data = snap.data() as AccessDirectoryEntry;
        if (data.active) {
          setMemberAccess(data);
          setAccessStatus('active');
          setAccessErrorCode('');
        } else {
          setMemberAccess(null);
          setAccessStatus('paused');
          setAccessErrorCode('');
        }
      } else {
        setMemberAccess(null);
        setAccessStatus('not_found');
        setAccessErrorCode('');
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || 'erro')
          : 'erro';
      console.error('Erro ao reconsultar accessDirectory no servidor:', code, err);
      setMemberAccess(null);
      setAccessStatus('error');
      setAccessErrorCode(code);
    } finally {
      setRecheckingAccess(false);
    }
  };

  // Bootstrap user profile and settings (only for Master Admins or active collaborators)
  useEffect(() => {
    if (!authReady || !user || !accessChecked) return;
    if (!isMasterAdmin && !memberAccess) return;
    const uid = user.uid;

    const ensureBootstrap = async () => {
      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);
        // Firestore rules enforce role == 'seller' for non-master bootstrap;
        // store RBAC roles (coordenador/gerente/vendedor) live strictly in accessDirectory.
        const targetRole = isMasterAdmin ? 'admin' : 'seller';
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName: (user.displayName || memberAccess?.name || 'Operador').slice(0, 120),
            role: targetRole,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const existingRole = userSnap.data()?.role;
          if (isMasterAdmin && existingRole !== 'admin') {
            await updateDoc(userRef, {
              role: 'admin',
              updatedAt: serverTimestamp(),
            });
          }
        }
        if (user.email) {
          const privRef = doc(db, 'users', uid, 'private', 'info');
          const privSnap = await getDoc(privRef);
          if (!privSnap.exists()) {
            await setDoc(privRef, {
              uid,
              email: user.email.slice(0, 200),
              updatedAt: serverTimestamp(),
            });
          }
        }
        const settingsRef = doc(db, 'settings', uid);
        const settingsSnap = await getDoc(settingsRef);
        if (!settingsSnap.exists()) {
          await setDoc(settingsRef, {
            ownerId: uid,
            dealershipName: DEFAULT_STORE_SETTINGS.dealershipName,
            address: DEFAULT_STORE_SETTINGS.address,
            businessHours: DEFAULT_STORE_SETTINGS.businessHours,
            aiName: DEFAULT_STORE_SETTINGS.aiName,
            aiTone: DEFAULT_STORE_SETTINGS.aiTone,
            aiRules: DEFAULT_STORE_SETTINGS.aiRules,
            qualificationQuestions: DEFAULT_STORE_SETTINGS.qualificationQuestions,
            roundRobinIndex: 0,
            seeded: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `bootstrap/${uid}`);
      }
    };

    void ensureBootstrap();
  }, [authReady, user?.uid, accessChecked, isMasterAdmin, memberAccess?.sellerId, isCoordinator]);

  const memberDealershipId = memberAccess?.dealershipId || '';
  const memberSellerId = memberAccess?.sellerId || '';
  const memberDealer = useMemo(
    () => (memberDealershipId ? dealerships.find((d) => d.id === memberDealershipId) || null : null),
    [dealerships, memberDealershipId]
  );
  const memberCanViewAllLeads = isStoreManager || memberDealer?.sellersCanViewAllLeads !== false;

  // Firestore real-time listeners (dealerships, settings, team, inventory, channels)
  useEffect(() => {
    if (!authReady || !user || !accessChecked) return;
    if (!isMasterAdmin && !memberDealershipId) {
      setDealerships([]);
      setSellers([]);
      setVehicles([]);
      setChannels([]);
      setDealershipsLoaded(true);
      setSellersLoaded(true);
      return;
    }
    const uid = user.uid;

    setDealershipsLoaded(false);
    setSellersLoaded(false);
    syncedCollaboratorsRef.current = false;

    const unsubDealerships = isMasterAdmin
      ? onSnapshot(
          query(collection(db, 'dealerships'), limit(50)),
          (snap) => {
            setDealerships(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<Dealership, 'id'>),
              }))
            );
            setDealershipsLoaded(true);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'dealerships')
        )
      : onSnapshot(
          doc(db, 'dealerships', memberDealershipId),
          (snap) => {
            if (snap.exists()) {
              setDealerships([{ id: snap.id, ...(snap.data() as Omit<Dealership, 'id'>) }]);
            } else {
              setDealerships([]);
            }
            setDealershipsLoaded(true);
          },
          (err) => handleFirestoreError(err, OperationType.GET, `dealerships/${memberDealershipId}`)
        );

    const unsubSettings = onSnapshot(
      doc(db, 'settings', uid),
      (snap) => {
        if (snap.exists()) setSettings(snap.data() as StoreSettings);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `settings/${uid}`)
    );

    const unsubSellers = onSnapshot(
      isMasterAdmin
        ? query(collection(db, 'sellers'), limit(200))
        : query(collection(db, 'sellers'), where('dealershipId', '==', memberDealershipId), limit(200)),
      (snap) => {
        setSellers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Seller, 'id'>) })));
        setSellersLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sellers')
    );

    const unsubVehicles = onSnapshot(
      isMasterAdmin
        ? query(collection(db, 'vehicles'), limit(80))
        : query(collection(db, 'vehicles'), where('dealershipId', '==', memberDealershipId), limit(80)),
      (snap) => {
        setVehicles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'vehicles')
    );

    const unsubChannels = onSnapshot(
      isMasterAdmin
        ? query(collection(db, 'whatsappChannels'), limit(30))
        : query(collection(db, 'whatsappChannels'), where('dealershipId', '==', memberDealershipId), limit(30)),
      (snap) => {
        setChannels(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WhatsAppChannel, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'whatsappChannels')
    );

    return () => {
      unsubDealerships();
      unsubSettings();
      unsubSellers();
      unsubVehicles();
      unsubChannels();
    };
  }, [authReady, user?.uid, accessChecked, isMasterAdmin, memberDealershipId]);

  // Real-time listeners for leads & appointments (respects sellersCanViewAllLeads toggle)
  useEffect(() => {
    if (!authReady || !user || !accessChecked) return;
    if (!isMasterAdmin && (!memberDealershipId || !dealershipsLoaded)) {
      if (!isMasterAdmin && !memberDealershipId) {
        setLeads([]);
        setAppointments([]);
      }
      return;
    }

    const leadsQuery = isMasterAdmin
      ? query(collection(db, 'leads'), limit(120))
      : memberCanViewAllLeads
        ? query(collection(db, 'leads'), where('dealershipId', '==', memberDealershipId), limit(120))
        : query(
            collection(db, 'leads'),
            where('dealershipId', '==', memberDealershipId),
            where('sellerId', '==', memberSellerId),
            limit(120)
          );

    const appointmentsQuery = isMasterAdmin
      ? query(collection(db, 'appointments'), limit(120))
      : memberCanViewAllLeads
        ? query(collection(db, 'appointments'), where('dealershipId', '==', memberDealershipId), limit(120))
        : query(
            collection(db, 'appointments'),
            where('dealershipId', '==', memberDealershipId),
            where('sellerId', '==', memberSellerId),
            limit(120)
          );

    const unsubLeads = onSnapshot(
      leadsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, 'id'>) }));
        list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
        setLeads(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'leads')
    );

    const unsubAppointments = onSnapshot(
      appointmentsQuery,
      (snap) => {
        setAppointments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'appointments')
    );

    return () => {
      unsubLeads();
      unsubAppointments();
    };
  }, [
    authReady,
    user?.uid,
    accessChecked,
    isMasterAdmin,
    memberDealershipId,
    memberSellerId,
    dealershipsLoaded,
    memberCanViewAllLeads,
  ]);

  // Keep activeDealershipId valid
  useEffect(() => {
    if (!activeDealershipId && dealerships.length > 0) {
      setActiveDealershipId(dealerships[0].id);
    }
  }, [dealerships, activeDealershipId]);

  // One-time auto-sync: ensure every existing collaborator in `sellers` is mirrored under
  // `dealerships/{dealershipId}/colaboradores/{sellerId}`, and remove stale orphans.
  useEffect(() => {
    if (
      !authReady ||
      !user ||
      !isMasterAdmin ||
      !dealershipsLoaded ||
      !sellersLoaded ||
      syncedCollaboratorsRef.current
    ) {
      return;
    }
    syncedCollaboratorsRef.current = true;

    const runSync = async () => {
      try {
        const sellerMap = new Map<string, Seller>();
        for (const s of sellers) {
          if (s.dealershipId) sellerMap.set(s.id, s);
        }

        const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

        for (const dealer of dealerships) {
          const colSnap = await getDocs(collection(db, 'dealerships', dealer.id, 'colaboradores'));
          const existingIds = new Set<string>();

          for (const colDoc of colSnap.docs) {
            existingIds.add(colDoc.id);
            const expected = sellerMap.get(colDoc.id);
            if (!expected || expected.dealershipId !== dealer.id) {
              // Orphan collaborator no longer present in `sellers` for this dealership
              ops.push((b) => b.delete(colDoc.ref));
              continue;
            }
            const cur = colDoc.data();
            const needsUpdate =
              cur.name !== expected.name ||
              (cur.email || '') !== (expected.email || '') ||
              (cur.memberRole || 'vendedor') !== (expected.memberRole || 'vendedor') ||
              (cur.phone || '') !== (expected.phone || '') ||
              cur.specialty !== expected.specialty ||
              (cur.workHours || '') !== (expected.workHours || '') ||
              Boolean(cur.active) !== Boolean(expected.active) ||
              (cur.leadCount || 0) !== (expected.leadCount || 0);

            if (needsUpdate) {
              ops.push((b) =>
                b.update(colDoc.ref, {
                  dealershipId: dealer.id,
                  name: expected.name,
                  email: expected.email || '',
                  memberRole: expected.memberRole || 'vendedor',
                  phone: expected.phone || '',
                  specialty: expected.specialty,
                  workHours: expected.workHours || '',
                  active: Boolean(expected.active),
                  leadCount: expected.leadCount || 0,
                  updatedAt: serverTimestamp(),
                })
              );
            }
          }

          for (const s of sellers) {
            if (s.dealershipId !== dealer.id || existingIds.has(s.id)) continue;
            const targetRef = doc(db, 'dealerships', dealer.id, 'colaboradores', s.id);
            ops.push((b) =>
              b.set(targetRef, {
                ownerId: s.ownerId || user.uid,
                dealershipId: dealer.id,
                name: s.name,
                email: s.email || '',
                memberRole: s.memberRole || 'vendedor',
                phone: s.phone || '',
                specialty: s.specialty,
                workHours: s.workHours || '',
                active: Boolean(s.active),
                leadCount: s.leadCount || 0,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              })
            );
          }
        }

        // Keep accessDirectory mirrored for all registered collaborator emails
        const accessSnap = await getDocs(collection(db, 'accessDirectory'));
        const validEmails = new Set<string>();
        for (const s of sellers) {
          const cleanEmail = normalizeAccessEmail(s.email);
          if (!s.dealershipId || !isValidAccessEmail(cleanEmail) || isMasterAdminEmail(cleanEmail)) {
            continue;
          }
          validEmails.add(cleanEmail);
          ops.push((b) =>
            b.set(doc(db, 'accessDirectory', cleanEmail), {
              email: cleanEmail,
              sellerId: s.id,
              dealershipId: s.dealershipId as string,
              memberRole: s.memberRole || 'vendedor',
              name: s.name,
              active: Boolean(s.active),
              updatedAt: serverTimestamp(),
            })
          );
        }
        if (sellers.length < 200) {
          for (const aDoc of accessSnap.docs) {
            if (!validEmails.has(aDoc.id)) {
              ops.push((b) => b.delete(aDoc.ref));
            }
          }
        }

        for (let i = 0; i < ops.length; i += 400) {
          const batch = writeBatch(db);
          for (const applyOp of ops.slice(i, i + 400)) {
            applyOp(batch);
          }
          await batch.commit();
        }
      } catch (err) {
        console.error('Erro na sincronização de colaboradores:', err);
      }
    };

    void runSync();
  }, [authReady, user?.uid, isMasterAdmin, dealershipsLoaded, sellersLoaded, dealerships, sellers]);

  const activeDealership = useMemo(
    () => dealerships.find((d) => d.id === activeDealershipId) || dealerships[0] || null,
    [dealerships, activeDealershipId]
  );

  // Scoped records for the active dealership inside CRM mode
  const scopedSellers = useMemo(() => {
    if (!activeDealership) return sellers;
    return sellers.filter((s) => !s.dealershipId || s.dealershipId === activeDealership.id);
  }, [sellers, activeDealership]);

  const scopedVehicles = useMemo(() => {
    if (!activeDealership) return vehicles;
    return vehicles.filter((v) => !v.dealershipId || v.dealershipId === activeDealership.id);
  }, [vehicles, activeDealership]);

  const scopedChannels = useMemo(() => {
    if (!activeDealership) return channels;
    return channels.filter((c) => !c.dealershipId || c.dealershipId === activeDealership.id);
  }, [channels, activeDealership]);

  const scopedLeads = useMemo(() => {
    if (!activeDealership) return leads;
    return leads.filter((l) => !l.dealershipId || l.dealershipId === activeDealership.id);
  }, [leads, activeDealership]);

  const scopedAppointments = useMemo(() => {
    if (!activeDealership) return appointments;
    return appointments.filter((a) => !a.dealershipId || a.dealershipId === activeDealership.id);
  }, [appointments, activeDealership]);

  // Dynamic white-label store settings merged with active dealership training
  const activeSettings: StoreSettings = useMemo(() => {
    if (!activeDealership) return settings;
    return {
      ...settings,
      dealershipName: activeDealership.name,
      address: activeDealership.address || settings.address,
      businessHours: activeDealership.businessHours || settings.businessHours,
      aiName: activeDealership.aiName || settings.aiName,
      aiTone: activeDealership.aiTone || settings.aiTone,
      aiRules: activeDealership.aiRules || settings.aiRules,
      qualificationQuestions: activeDealership.qualificationQuestions || settings.qualificationQuestions,
      roundRobinIndex: activeDealership.roundRobinIndex ?? settings.roundRobinIndex,
    };
  }, [activeDealership, settings]);

  const brandColor = activeDealership?.brandColor || '#047857';
  const brandName = activeDealership?.name || settings.dealershipName || 'Venda Veículo';
  const brandLogo = activeDealership?.logoUrl || '';

  const drawerLead = useMemo(
    () => (drawerLeadId ? leads.find((l) => l.id === drawerLeadId) || null : null),
    [leads, drawerLeadId]
  );

  const pickNextSeller = (interestType: 'indefinido' | 'novo' | 'seminovo'): Seller | null => {
    const active = scopedSellers.filter((s) => s.active);
    if (active.length === 0) return null;
    const pool =
      interestType === 'indefinido'
        ? active
        : active.filter((s) => s.specialty === interestType || s.specialty === 'ambos');
    const candidates = pool.length > 0 ? pool : active;
    const idx = (activeSettings.roundRobinIndex || 0) % candidates.length;
    return candidates[idx] || null;
  };

  // Auth handlers
  const getAuthErrorCode = (err: unknown): string =>
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = getAuthErrorCode(err);
      console.error('Auth sign-in error:', code, err);
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site e tente novamente.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('A janela de login foi fechada antes de concluir. Tente novamente.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Este domínio ainda não está autorizado na autenticação do Firebase. Contate a administração.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('O login com Google não está ativado neste projeto Firebase.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Falha de rede ao conectar com o Google. Verifique sua conexão e tente novamente.');
      } else {
        setAuthError(
          code
            ? `Não foi possível entrar com o Google (${code}). Tente novamente.`
            : 'Não foi possível entrar com o Google. Tente novamente.'
        );
      }
    }
  };

  const handleEmailAccess = async (email: string, password: string) => {
    setAuthError('');
    const cleanEmail = email.trim().toLowerCase();
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      if (!cred.user.emailVerified) {
        setVerificationNotice(
          'Confirme o link enviado para o seu e-mail antes de acessar o painel.'
        );
      }
      return;
    } catch (err: unknown) {
      const code = getAuthErrorCode(err);
      if (code === 'auth/invalid-email') {
        setAuthError('Informe um endereço de e-mail válido.');
        return;
      }
      if (code === 'auth/too-many-requests') {
        setAuthError(
          'Muitas tentativas seguidas. Aguarde alguns minutos ou use "Esqueci minha senha".'
        );
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'O acesso por e-mail e senha ainda não foi ativado no painel do Firebase Authentication.'
        );
        return;
      }
      if (code === 'auth/network-request-failed') {
        setAuthError('Falha de rede ao conectar. Verifique sua conexão e tente novamente.');
        return;
      }
      if (
        code !== 'auth/invalid-credential' &&
        code !== 'auth/user-not-found'
      ) {
        if (code === 'auth/wrong-password') {
          setAuthError('E-mail ou senha inválidos. Se já acessa com Google, use "Continuar com Google".');
          return;
        }
        console.error('Email sign-in error:', code, err);
        setAuthError('Não foi possível entrar agora. Tente novamente em instantes.');
        return;
      }
    }

    // Account not signed in — attempt automatic first-access creation if password meets minimum length
    if (password.length < 8) {
      setAuthError(
        'E-mail ou senha inválidos. Se for seu primeiro acesso, use uma senha com pelo menos 8 caracteres.'
      );
      return;
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await sendEmailVerification(cred.user);
      setVerificationCooldown(60);
      setVerificationNotice(
        'Primeiro acesso criado! Enviamos um link de confirmação para o seu e-mail. Confira a caixa de entrada e o spam.'
      );
    } catch (createErr: unknown) {
      const createCode = getAuthErrorCode(createErr);
      if (createCode === 'auth/email-already-in-use') {
        setAuthError(
          'E-mail ou senha inválidos. Se já costuma acessar com Google, clique em "Continuar com Google".'
        );
      } else if (createCode === 'auth/weak-password') {
        setAuthError(
          'E-mail ou senha inválidos. No primeiro acesso, use uma senha com pelo menos 8 caracteres.'
        );
      } else if (createCode === 'auth/too-many-requests') {
        setAuthError('Muitas solicitações seguidas. Aguarde alguns minutos e tente novamente.');
      } else if (createCode === 'auth/operation-not-allowed') {
        setAuthError(
          'O acesso por e-mail e senha ainda não foi ativado no painel do Firebase Authentication.'
        );
      } else {
        console.error('Email auto sign-up error:', createCode, createErr);
        setAuthError('Não foi possível entrar agora. Tente novamente em instantes.');
      }
    }
  };

  const handlePasswordReset = async (email: string): Promise<boolean> => {
    setAuthError('');
    try {
      await sendPasswordResetEmail(auth, email.trim().toLowerCase());
      return true;
    } catch (err: unknown) {
      const code = getAuthErrorCode(err);
      console.error('Password reset error:', code, err);
      if (code === 'auth/user-not-found') {
        // Return generic success to prevent account enumeration
        return true;
      }
      if (code === 'auth/invalid-email') {
        setAuthError('Informe um endereço de e-mail válido.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Muitas solicitações seguidas. Aguarde alguns minutos e tente novamente.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'O acesso por e-mail e senha ainda não foi ativado no painel do Firebase Authentication.'
        );
      } else {
        setAuthError('Não foi possível enviar o link agora. Tente novamente.');
      }
      return false;
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser || verificationCooldown > 0) return;
    setVerificationNotice('');
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationCooldown(60);
      setVerificationNotice('Novo link de confirmação enviado. Confira sua caixa de entrada e o spam.');
    } catch (err: unknown) {
      const code = getAuthErrorCode(err);
      console.error('Resend verification error:', code, err);
      if (code === 'auth/too-many-requests') {
        setVerificationNotice('Aguarde alguns minutos antes de solicitar um novo e-mail.');
      } else {
        setVerificationNotice('Não foi possível reenviar agora. Tente novamente em instantes.');
      }
    }
  };

  const handleRefreshEmailVerification = async () => {
    if (!auth.currentUser) return;
    setCheckingVerification(true);
    setVerificationNotice('');
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (auth.currentUser.emailVerified) {
        setEmailVerifiedState(true);
        const isAdmin = isMasterAdminEmail(auth.currentUser.email);
        setAppMode(isAdmin ? 'admin' : 'crm');
      } else {
        setVerificationNotice(
          'O link ainda não foi confirmado. Clique no link recebido no seu e-mail e tente novamente.'
        );
      }
    } catch (err) {
      console.error('Refresh verification error:', err);
      setVerificationNotice('Não foi possível checar agora. Verifique sua conexão e tente novamente.');
    } finally {
      setCheckingVerification(false);
    }
  };

  const handleSignOut = async () => {
    setActiveDealershipId('');
    setSection('overview');
    setDrawerLeadId(null);
    setInboxLeadId(null);
    setMemberAccess(null);
    setEmailVerifiedState(false);
    setVerificationNotice('');
    setAccessChecked(false);
    await signOut(auth);
  };

  // Seed demo white-label dealerships (Master Admin only)
  const handleSeedDemo = async () => {
    if (!user || !isMasterAdmin) return;
    setSeeding(true);
    try {
      const firstId = await seedDealershipDemoData(user.uid);
      setActiveDealershipId(firstId);
      showToast('Lojas e dados de exemplo carregados.');
    } finally {
      setSeeding(false);
    }
  };

  // Delete all registration data across collections (Master Admin only)
  const handleResetAllData = async () => {
    if (!user || !isMasterAdmin) return;
    setResetting(true);
    try {
      const refsToDelete: DocumentReference[] = [];

      const leadsSnap = await getDocs(collection(db, 'leads'));
      for (const leadDoc of leadsSnap.docs) {
        const msgsSnap = await getDocs(collection(db, 'leads', leadDoc.id, 'messages'));
        msgsSnap.forEach((m) => refsToDelete.push(m.ref));
        refsToDelete.push(leadDoc.ref);
      }

      const dealershipsSnap = await getDocs(collection(db, 'dealerships'));
      for (const dDoc of dealershipsSnap.docs) {
        const colSnap = await getDocs(collection(db, 'dealerships', dDoc.id, 'colaboradores'));
        colSnap.forEach((c) => refsToDelete.push(c.ref));
        refsToDelete.push(dDoc.ref);
      }

      const collections = [
        'appointments',
        'vehicles',
        'whatsappChannels',
        'sellers',
        'accessDirectory',
      ];
      for (const colName of collections) {
        const snap = await getDocs(collection(db, colName));
        snap.forEach((d) => refsToDelete.push(d.ref));
      }

      for (let i = 0; i < refsToDelete.length; i += 400) {
        const batch = writeBatch(db);
        for (const ref of refsToDelete.slice(i, i + 400)) {
          batch.delete(ref);
        }
        await batch.commit();
      }

      const settingsRef = doc(db, 'settings', user.uid);
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists()) {
        await updateDoc(settingsRef, {
          seeded: false,
          roundRobinIndex: 0,
          updatedAt: serverTimestamp(),
        });
      }

      setActiveDealershipId('');
      setDrawerLeadId(null);
      setInboxLeadId(null);
      showToast('Todos os cadastros foram limpos e resetados.');
    } catch (err) {
      console.error('Erro ao resetar cadastros:', err);
      showToast('Não foi possível concluir a limpeza. Tente novamente.');
    } finally {
      setResetting(false);
    }
  };

  // Dealership CRUD (Master Admin only)
  const handleCreateDealership = async (data: {
    name: string;
    brandColor: string;
    logoUrl: string;
    address: string;
    businessHours: string;
    phone: string;
  }) => {
    if (!user || !isMasterAdmin) return;
    const cleanName = data.name.trim().slice(0, 120);
    if (!cleanName) return;
    try {
      const ref = await addDoc(collection(db, 'dealerships'), {
        ownerId: user.uid,
        name: cleanName,
        brandColor: data.brandColor || BRAND_COLOR_PRESETS[0].hex,
        logoUrl: sanitizeImageUrl(data.logoUrl) || '',
        address: data.address.trim().slice(0, 240),
        businessHours: data.businessHours.trim().slice(0, 160),
        phone: data.phone.trim().slice(0, 30),
        active: true,
        aiName: 'Lia',
        aiTone: 'consultivo',
        aiRules: DEFAULT_STORE_SETTINGS.aiRules,
        aiFaq: DEFAULT_AI_FAQ,
        qualificationQuestions: DEFAULT_STORE_SETTINGS.qualificationQuestions,
        roundRobinIndex: 0,
        sellersCanViewAllLeads: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActiveDealershipId(ref.id);
      showToast(`Concessionária ${cleanName} criada.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'dealerships');
    }
  };

  // Restore/import portable dealership + team backup into fixed Firestore database (Master Admin only)
  const handleImportBackup = async (payload: DatabaseBackupPayload) => {
    if (!user || !isMasterAdmin) return;
    setImportingBackup(true);
    try {
      const idMap = new Map<string, string>();
      let firstNewId = '';

      for (const d of payload.dealerships) {
        const ref = await addDoc(collection(db, 'dealerships'), {
          ownerId: user.uid,
          name: d.name,
          brandColor: d.brandColor || BRAND_COLOR_PRESETS[0].hex,
          logoUrl: sanitizeImageUrl(d.logoUrl) || '',
          address: d.address,
          businessHours: d.businessHours,
          phone: d.phone,
          active: d.active,
          aiName: d.aiName || 'Lia',
          aiTone: d.aiTone || 'consultivo',
          aiRules: d.aiRules,
          aiFaq: d.aiFaq,
          qualificationQuestions: d.qualificationQuestions,
          roundRobinIndex: d.roundRobinIndex || 0,
          sellersCanViewAllLeads: d.sellersCanViewAllLeads !== false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (!firstNewId) firstNewId = ref.id;
        idMap.set(d.legacyKey, ref.id);
      }

      for (const s of payload.sellers) {
        const mappedDealerId = idMap.get(s.dealershipLegacyKey) || firstNewId || '';
        const sellerRef = doc(collection(db, 'sellers'));
        const sellerPayload = {
          ownerId: user.uid,
          dealershipId: mappedDealerId,
          name: s.name,
          email: s.email,
          memberRole: s.memberRole,
          phone: s.phone,
          specialty: s.specialty,
          workHours: s.workHours,
          active: s.active,
          leadCount: s.leadCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const batch = writeBatch(db);
        batch.set(sellerRef, sellerPayload);
        if (mappedDealerId) {
          batch.set(
            doc(db, 'dealerships', mappedDealerId, 'colaboradores', sellerRef.id),
            sellerPayload
          );
          const cleanEmail = normalizeAccessEmail(s.email);
          if (isValidAccessEmail(cleanEmail) && !isMasterAdminEmail(cleanEmail)) {
            batch.set(doc(db, 'accessDirectory', cleanEmail), {
              email: cleanEmail,
              sellerId: sellerRef.id,
              dealershipId: mappedDealerId,
              memberRole: s.memberRole,
              name: s.name,
              active: s.active,
              updatedAt: serverTimestamp(),
            });
          }
        }
        await batch.commit();
      }

      for (const c of payload.whatsappChannels) {
        const mappedDealerId = idMap.get(c.dealershipLegacyKey) || firstNewId || '';
        await addDoc(collection(db, 'whatsappChannels'), {
          ownerId: user.uid,
          dealershipId: mappedDealerId,
          label: c.label,
          phoneNumber: c.phoneNumber,
          provider: c.provider,
          department: c.department,
          connectionState: c.connectionState,
          aiEnabled: c.aiEnabled,
          active: c.active,
          notes: c.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (firstNewId) setActiveDealershipId(firstNewId);
      showToast(
        `Backup importado: ${payload.dealerships.length} lojas, ${payload.sellers.length} equipe e ${payload.whatsappChannels.length} canais.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'backup-import');
      throw err;
    } finally {
      setImportingBackup(false);
    }
  };

  const handleUpdateDealership = async (id: string, patch: Partial<Dealership>) => {
    if (!user || !isMasterAdmin) return;
    try {
      await updateDoc(doc(db, 'dealerships', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      showToast('Concessionária atualizada.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dealerships/${id}`);
    }
  };

  const handleDeleteDealership = async (id: string) => {
    if (!user || !isMasterAdmin) return;
    try {
      const refsToDelete: DocumentReference[] = [];

      // Collaborators subcollection inside dealership
      const colSnap = await getDocs(collection(db, 'dealerships', id, 'colaboradores'));
      colSnap.forEach((c) => refsToDelete.push(c.ref));

      // Top-level records linked to this dealership
      const leadsSnap = await getDocs(query(collection(db, 'leads'), where('dealershipId', '==', id)));
      for (const leadDoc of leadsSnap.docs) {
        const msgsSnap = await getDocs(collection(db, 'leads', leadDoc.id, 'messages'));
        msgsSnap.forEach((m) => refsToDelete.push(m.ref));
        refsToDelete.push(leadDoc.ref);
      }

      for (const colName of ['appointments', 'vehicles', 'whatsappChannels', 'sellers']) {
        const snap = await getDocs(query(collection(db, colName), where('dealershipId', '==', id)));
        for (const d of snap.docs) {
          refsToDelete.push(d.ref);
          if (colName === 'sellers') {
            const cleanEmail = normalizeAccessEmail(String(d.data()?.email || ''));
            if (isValidAccessEmail(cleanEmail) && !isMasterAdminEmail(cleanEmail)) {
              const accessRef = doc(db, 'accessDirectory', cleanEmail);
              const accessSnap = await getDoc(accessRef);
              if (accessSnap.exists()) {
                refsToDelete.push(accessRef);
              }
            }
          }
        }
      }

      refsToDelete.push(doc(db, 'dealerships', id));

      for (let i = 0; i < refsToDelete.length; i += 400) {
        const batch = writeBatch(db);
        for (const ref of refsToDelete.slice(i, i + 400)) {
          batch.delete(ref);
        }
        await batch.commit();
      }

      if (activeDealershipId === id) setActiveDealershipId('');
      showToast('Concessionária e todos os vínculos removidos do banco.');
    } catch (err) {
      console.error('Erro ao excluir concessionária:', err);
      showToast('Não foi possível excluir a concessionária. Tente novamente.');
    }
  };

  // Team / Sellers (Master Admin manages all; Store Manager manages ONLY sellers of own store)
  const handleToggleLeadVisibility = async (enabled: boolean) => {
    if (!user || !activeDealership || !canManageStoreTeam) return;
    if (!isMasterAdmin && activeDealership.id !== memberDealershipId) return;
    try {
      await updateDoc(doc(db, 'dealerships', activeDealership.id), {
        sellersCanViewAllLeads: enabled,
        updatedAt: serverTimestamp(),
      });
      showToast(
        enabled
          ? 'Vendedores agora veem todos os leads da loja.'
          : 'Vendedores agora veem apenas os próprios leads.'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dealerships/${activeDealership.id}`);
    }
  };

  const handleAddSeller = async (data: {
    dealershipId: string;
    name: string;
    email: string;
    memberRole: MemberRole;
    phone: string;
    specialty: SellerSpecialty;
    workHours: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!user || !canManageStoreTeam) {
      return { ok: false, error: 'Sem permissão para cadastrar colaboradores.' };
    }
    const targetDealerId = isMasterAdmin ? data.dealershipId : memberDealershipId;
    const targetRole: MemberRole = isMasterAdmin ? data.memberRole : 'vendedor';
    if (!targetDealerId) {
      return { ok: false, error: 'Selecione uma concessionária antes de cadastrar.' };
    }
    const cleanName = data.name.trim().slice(0, 100);
    if (!cleanName) {
      return { ok: false, error: 'Informe o nome completo.' };
    }
    const cleanEmail = normalizeAccessEmail(data.email).slice(0, 200);
    if (cleanEmail && !isValidAccessEmail(cleanEmail)) {
      const msg = 'Informe um e-mail válido.';
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (isMasterAdminEmail(cleanEmail)) {
      const msg = 'Este e-mail já pertence à administração geral do sistema.';
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (
      cleanEmail &&
      sellers.some((s) => normalizeAccessEmail(s.email) === cleanEmail)
    ) {
      const msg = 'Já existe um colaborador cadastrado com este e-mail.';
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      const sellerRef = doc(collection(db, 'sellers'));
      const sellerPayload = {
        ownerId: user.uid,
        dealershipId: targetDealerId,
        name: cleanName,
        email: cleanEmail,
        memberRole: targetRole,
        phone: data.phone.trim().slice(0, 30),
        specialty: data.specialty,
        workHours: data.workHours.trim().slice(0, 100),
        active: true,
        leadCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const batch = writeBatch(db);
      batch.set(sellerRef, sellerPayload);
      batch.set(
        doc(db, 'dealerships', targetDealerId, 'colaboradores', sellerRef.id),
        sellerPayload
      );
      if (isValidAccessEmail(cleanEmail) && !isMasterAdminEmail(cleanEmail)) {
        batch.set(doc(db, 'accessDirectory', cleanEmail), {
          email: cleanEmail,
          sellerId: sellerRef.id,
          dealershipId: targetDealerId,
          memberRole: targetRole,
          name: cleanName,
          active: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(`${cleanName} cadastrado na equipe e sincronizado no banco da loja.`);
      return { ok: true };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      console.error('Erro ao cadastrar colaborador:', code, err);
      const msg = code
        ? `Não foi possível salvar no banco (${code}).`
        : 'Não foi possível salvar o colaborador no banco. Tente novamente.';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const handleUpdateSeller = async (
    sellerId: string,
    data: {
      dealershipId?: string;
      name: string;
      email: string;
      memberRole?: MemberRole;
      phone: string;
      specialty: SellerSpecialty;
      workHours: string;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!user || !canManageStoreTeam) {
      return { ok: false, error: 'Sem permissão para editar colaboradores.' };
    }
    const target = sellers.find((s) => s.id === sellerId);
    if (!target) {
      return { ok: false, error: 'Colaborador não encontrado. Atualize a página.' };
    }

    const currentRole: MemberRole = target.memberRole || 'vendedor';
    const currentDealerId = target.dealershipId || '';

    if (!isMasterAdmin) {
      if (currentDealerId !== memberDealershipId || currentRole !== 'vendedor') {
        const msg = 'Gerentes só podem editar vendedores da própria loja.';
        showToast(msg);
        return { ok: false, error: msg };
      }
    }

    const cleanName = data.name.trim().slice(0, 100);
    if (!cleanName) {
      const msg = 'Informe o nome do colaborador.';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const cleanEmail = normalizeAccessEmail(data.email).slice(0, 200);
    if (cleanEmail && !isValidAccessEmail(cleanEmail)) {
      const msg = 'Informe um e-mail válido.';
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (isMasterAdminEmail(cleanEmail)) {
      const msg = 'Este e-mail já pertence à administração geral do sistema.';
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (
      cleanEmail &&
      sellers.some((s) => s.id !== sellerId && normalizeAccessEmail(s.email) === cleanEmail)
    ) {
      const msg = 'Já existe outro colaborador cadastrado com este e-mail.';
      showToast(msg);
      return { ok: false, error: msg };
    }

    const nextDealerId = isMasterAdmin ? data.dealershipId || currentDealerId : currentDealerId;
    const nextRole: MemberRole = isMasterAdmin ? data.memberRole || currentRole : 'vendedor';
    const cleanPhone = data.phone.trim().slice(0, 30);
    const cleanHours = data.workHours.trim().slice(0, 100);
    const oldEmail = normalizeAccessEmail(target.email);

    try {
      const batch = writeBatch(db);
      const sellerPatch = isMasterAdmin
        ? {
            dealershipId: nextDealerId,
            name: cleanName,
            email: cleanEmail,
            memberRole: nextRole,
            phone: cleanPhone,
            specialty: data.specialty,
            workHours: cleanHours,
            updatedAt: serverTimestamp(),
          }
        : {
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            specialty: data.specialty,
            workHours: cleanHours,
            updatedAt: serverTimestamp(),
          };

      batch.update(doc(db, 'sellers', sellerId), sellerPatch);

      if (currentDealerId && nextDealerId && currentDealerId !== nextDealerId) {
        batch.delete(doc(db, 'dealerships', currentDealerId, 'colaboradores', sellerId));
      }

      if (nextDealerId) {
        const colRef = doc(db, 'dealerships', nextDealerId, 'colaboradores', sellerId);
        const colSnap = await getDoc(colRef);
        if (colSnap.exists()) {
          batch.update(colRef, {
            dealershipId: nextDealerId,
            name: cleanName,
            email: cleanEmail,
            memberRole: nextRole,
            phone: cleanPhone,
            specialty: data.specialty,
            workHours: cleanHours,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(colRef, {
            ownerId: target.ownerId || user.uid,
            dealershipId: nextDealerId,
            name: cleanName,
            email: cleanEmail,
            memberRole: nextRole,
            phone: cleanPhone,
            specialty: data.specialty,
            workHours: cleanHours,
            active: Boolean(target.active),
            leadCount: target.leadCount || 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (
        oldEmail &&
        oldEmail !== cleanEmail &&
        isValidAccessEmail(oldEmail) &&
        !isMasterAdminEmail(oldEmail)
      ) {
        const oldAccessRef = doc(db, 'accessDirectory', oldEmail);
        const oldAccessSnap = await getDoc(oldAccessRef);
        if (oldAccessSnap.exists()) {
          batch.delete(oldAccessRef);
        }
      }

      if (nextDealerId && isValidAccessEmail(cleanEmail) && !isMasterAdminEmail(cleanEmail)) {
        batch.set(doc(db, 'accessDirectory', cleanEmail), {
          email: cleanEmail,
          sellerId,
          dealershipId: nextDealerId,
          memberRole: nextRole,
          name: cleanName,
          active: Boolean(target.active),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      showToast(`Dados de ${cleanName} atualizados no banco de dados.`);
      return { ok: true };
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      console.error('Erro ao atualizar colaborador:', code, err);
      const msg = code
        ? `Não foi possível atualizar no banco (${code}).`
        : 'Não foi possível atualizar o colaborador no banco. Tente novamente.';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const handleToggleSeller = async (sellerId: string, active: boolean) => {
    if (!user || !canManageStoreTeam) return;
    const target = sellers.find((s) => s.id === sellerId);
    if (!target) return;
    if (!isMasterAdmin) {
      if (target.dealershipId !== memberDealershipId || (target.memberRole || 'vendedor') !== 'vendedor') {
        showToast('Gerentes só podem alterar vendedores da própria loja.');
        return;
      }
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'sellers', sellerId), {
        active,
        updatedAt: serverTimestamp(),
      });
      if (target.dealershipId) {
        const colRef = doc(db, 'dealerships', target.dealershipId, 'colaboradores', sellerId);
        const colSnap = await getDoc(colRef);
        if (colSnap.exists()) {
          batch.update(colRef, {
            active,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(colRef, {
            ownerId: target.ownerId || user.uid,
            dealershipId: target.dealershipId,
            name: target.name,
            email: target.email || '',
            memberRole: target.memberRole || 'vendedor',
            phone: target.phone || '',
            specialty: target.specialty,
            workHours: target.workHours || '',
            active,
            leadCount: target.leadCount || 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        const cleanEmail = normalizeAccessEmail(target.email);
        if (isValidAccessEmail(cleanEmail) && !isMasterAdminEmail(cleanEmail)) {
          batch.set(doc(db, 'accessDirectory', cleanEmail), {
            email: cleanEmail,
            sellerId,
            dealershipId: target.dealershipId,
            memberRole: target.memberRole || 'vendedor',
            name: target.name,
            active,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      showToast(active ? 'Acesso do colaborador reativado.' : 'Acesso do colaborador pausado.');
    } catch (err) {
      console.error('Erro ao alterar status do colaborador:', err);
      showToast('Não foi possível atualizar o status do colaborador. Tente novamente.');
    }
  };

  const handleDeleteSeller = async (sellerId: string) => {
    if (!user || !canManageStoreTeam) return;
    const target = sellers.find((s) => s.id === sellerId);
    if (!target) return;
    if (!isMasterAdmin) {
      if (target.dealershipId !== memberDealershipId || (target.memberRole || 'vendedor') !== 'vendedor') {
        showToast('Gerentes só podem excluir vendedores da própria loja.');
        return;
      }
    }
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'sellers', sellerId));
      if (target.dealershipId) {
        batch.delete(doc(db, 'dealerships', target.dealershipId, 'colaboradores', sellerId));
      }
      if (isMasterAdmin) {
        for (const d of dealerships) {
          if (d.id !== target.dealershipId) {
            batch.delete(doc(db, 'dealerships', d.id, 'colaboradores', sellerId));
          }
        }
      }
      const cleanEmail = normalizeAccessEmail(target.email);
      if (isValidAccessEmail(cleanEmail) && !isMasterAdminEmail(cleanEmail)) {
        const accessRef = doc(db, 'accessDirectory', cleanEmail);
        const accessSnap = await getDoc(accessRef);
        if (accessSnap.exists()) {
          batch.delete(accessRef);
        }
      }
      await batch.commit();
      showToast('Colaborador removido do sistema e do banco de dados.');
    } catch (err) {
      console.error('Erro ao excluir colaborador:', err);
      showToast('Não foi possível excluir o colaborador. Tente novamente.');
    }
  };

  // WhatsApp Channels & APIs (Master Admin only)
  const handleAddChannel = async (data: {
    dealershipId: string;
    label: string;
    phoneNumber: string;
    provider: WhatsAppProvider;
    department: ChannelDepartment;
    connectionState: ConnectionState;
    aiEnabled: boolean;
    notes: string;
  }) => {
    if (!user || !isMasterAdmin) return;
    const cleanLabel = data.label.trim().slice(0, 80);
    const cleanPhone = data.phoneNumber.trim().slice(0, 30);
    if (!cleanLabel || cleanPhone.length < 4) return;
    try {
      await addDoc(collection(db, 'whatsappChannels'), {
        ownerId: user.uid,
        dealershipId: data.dealershipId,
        label: cleanLabel,
        phoneNumber: cleanPhone,
        provider: data.provider,
        department: data.department,
        connectionState: data.connectionState,
        aiEnabled: data.aiEnabled,
        active: true,
        notes: data.notes.trim().slice(0, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Telefone WhatsApp cadastrado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'whatsappChannels');
    }
  };

  const handleUpdateChannelState = async (channelId: string, connectionState: ConnectionState) => {
    if (!user || !isMasterAdmin) return;
    try {
      await updateDoc(doc(db, 'whatsappChannels', channelId), {
        connectionState,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `whatsappChannels/${channelId}`);
    }
  };

  const handleToggleChannelAi = async (channelId: string, aiEnabled: boolean) => {
    if (!user || !isMasterAdmin) return;
    try {
      await updateDoc(doc(db, 'whatsappChannels', channelId), {
        aiEnabled,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `whatsappChannels/${channelId}`);
    }
  };

  const handleDeleteChannel = async (channelId: string) => {
    if (!user || !isMasterAdmin) return;
    try {
      await deleteDoc(doc(db, 'whatsappChannels', channelId));
      showToast('Número removido.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `whatsappChannels/${channelId}`);
    }
  };

  // Leads
  const handleCreateLead = async (data: {
    name: string;
    phone: string;
    source: string;
    interestType: 'indefinido' | 'novo' | 'seminovo';
    vehicleModel: string;
    budget: number;
    sellerId: string;
    channelId: string;
    aiActive: boolean;
    firstMessage: string;
  }) => {
    if (!user) return;
    const cleanName = data.name.trim().slice(0, FIELD_LIMITS.name);
    const cleanPhone = data.phone.trim().slice(0, FIELD_LIMITS.phone);
    if (!cleanName || cleanPhone.length < 4) {
      showToast('Informe o nome e um telefone válido para o lead.');
      return;
    }
    const cleanFirstMessage = data.firstMessage.trim().slice(0, FIELD_LIMITS.message);
    const uid = user.uid;
    const chosenSeller = data.sellerId
      ? scopedSellers.find((s) => s.id === data.sellerId) || null
      : pickNextSeller(data.interestType);

    try {
      const ref = await addDoc(collection(db, 'leads'), {
        ownerId: uid,
        dealershipId: activeDealership?.id || '',
        name: cleanName,
        phone: cleanPhone,
        source: (data.source || 'WhatsApp Direto').trim().slice(0, 60),
        stage: data.aiActive ? 'atendimento_ia' : 'novo',
        interestType: data.interestType,
        vehicleModel: data.vehicleModel.trim().slice(0, FIELD_LIMITS.vehicleModel),
        budget: Number.isFinite(data.budget) && data.budget >= 0 ? Math.min(data.budget, 50000000) : 0,
        paymentMethod: '',
        tradeIn: '',
        sellerId: chosenSeller?.id || '',
        sellerName: chosenSeller?.name || '',
        channelId: data.channelId || '',
        aiActive: data.aiActive,
        aiSummary: '',
        lostReason: '',
        notes: '',
        nextFollowUp: '',
        lastMessagePreview: cleanFirstMessage.slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (chosenSeller) {
        try {
          await updateDoc(doc(db, 'sellers', chosenSeller.id), {
            leadCount: increment(1),
            updatedAt: serverTimestamp(),
          });
          if (activeDealership) {
            await updateDoc(doc(db, 'dealerships', activeDealership.id), {
              roundRobinIndex: increment(1),
              updatedAt: serverTimestamp(),
            });
          }
          if (chosenSeller.dealershipId) {
            await updateDoc(
              doc(db, 'dealerships', chosenSeller.dealershipId, 'colaboradores', chosenSeller.id),
              {
                leadCount: increment(1),
                updatedAt: serverTimestamp(),
              }
            );
          }
        } catch {
          // Non-fatal: sellers without counter permission still keep the created lead.
        }
      }

      if (cleanFirstMessage) {
        await addDoc(collection(db, 'leads', ref.id, 'messages'), {
          ownerId: uid,
          leadId: ref.id,
          sender: 'customer',
          text: cleanFirstMessage,
          authorName: cleanName.slice(0, 100),
          createdAt: serverTimestamp(),
        });
      }

      showToast(`Lead ${cleanName} criado.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'leads');
    }
  };

  const handleSaveLead = async (leadId: string, patch: Partial<Lead>) => {
    try {
      await updateDoc(doc(db, 'leads', leadId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      showToast('Ficha atualizada.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
    }
  };

  const handleMoveStage = async (leadId: string, newStage: FunnelStage) => {
    try {
      await updateDoc(doc(db, 'leads', leadId), {
        stage: newStage,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    if (!user) return;
    const target = leads.find((l) => l.id === leadId);
    if (!target || (!isMasterAdmin && !isStoreManager && target.ownerId !== user.uid)) {
      showToast('Apenas o gestor ou o responsável pelo cadastro pode excluir este lead.');
      return;
    }
    try {
      const msgsSnap = await getDocs(collection(db, 'leads', leadId, 'messages'));
      if (!msgsSnap.empty) {
        const batch = writeBatch(db);
        msgsSnap.forEach((m) => batch.delete(m.ref));
        await batch.commit();
      }
      await deleteDoc(doc(db, 'leads', leadId));
      showToast('Lead removido.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `leads/${leadId}`);
    }
  };

  const handleSendMessage = async (
    leadId: string,
    sender: 'customer' | 'ai' | 'seller',
    text: string,
    authorName: string
  ) => {
    if (!user) return;
    const cleanText = text.trim().slice(0, FIELD_LIMITS.message);
    if (!cleanText) return;
    try {
      await addDoc(collection(db, 'leads', leadId, 'messages'), {
        ownerId: user.uid,
        leadId,
        sender,
        text: cleanText,
        authorName: authorName.slice(0, 100),
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'leads', leadId), {
        lastMessagePreview: cleanText.slice(0, 240),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `leads/${leadId}/messages`);
    }
  };

  const handleToggleAi = async (lead: Lead, active: boolean) => {
    try {
      await updateDoc(doc(db, 'leads', lead.id), {
        aiActive: active,
        updatedAt: serverTimestamp(),
      });
      showToast(active ? 'Robô SDR IA reativado.' : 'Atendimento assumido por você.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${lead.id}`);
    }
  };

  const handleApplySdrResult = async (lead: Lead, result: SdrApiResponse) => {
    if (!user) return;
    await handleSendMessage(lead.id, 'ai', result.reply, `${activeSettings.aiName} (SDR IA)`);

    let nextSellerId = lead.sellerId || '';
    let nextSellerName = lead.sellerName || '';
    const shouldPauseAi = result.action === 'handoff_human' || result.action === 'schedule_visit';

    if (!nextSellerId && (shouldPauseAi || result.suggestedStage === 'qualificado')) {
      const picked = pickNextSeller(result.extractedLead.interestType || lead.interestType);
      if (picked) {
        nextSellerId = picked.id;
        nextSellerName = picked.name;
        try {
          await updateDoc(doc(db, 'sellers', picked.id), {
            leadCount: increment(1),
            updatedAt: serverTimestamp(),
          });
          if (activeDealership) {
            await updateDoc(doc(db, 'dealerships', activeDealership.id), {
              roundRobinIndex: increment(1),
              updatedAt: serverTimestamp(),
            });
          }
          if (picked.dealershipId) {
            await updateDoc(
              doc(db, 'dealerships', picked.dealershipId, 'colaboradores', picked.id),
              {
                leadCount: increment(1),
                updatedAt: serverTimestamp(),
              }
            );
          }
        } catch {
          // Non-fatal if caller cannot update shared queue counters.
        }
      }
    }

    const patch: Record<string, unknown> = {
      stage: result.suggestedStage,
      aiActive: shouldPauseAi ? false : lead.aiActive,
      sellerId: nextSellerId,
      sellerName: nextSellerName,
      lastMessagePreview: result.reply.slice(0, 240),
      updatedAt: serverTimestamp(),
    };
    if (result.extractedLead.interestType !== 'indefinido') {
      patch.interestType = result.extractedLead.interestType;
    }
    if (result.extractedLead.vehicleModel) {
      patch.vehicleModel = result.extractedLead.vehicleModel.slice(0, FIELD_LIMITS.vehicleModel);
    }
    if (result.extractedLead.budget > 0) {
      patch.budget = result.extractedLead.budget;
    }
    if (result.extractedLead.paymentMethod) {
      patch.paymentMethod = result.extractedLead.paymentMethod.slice(0, FIELD_LIMITS.paymentMethod);
    }
    if (result.extractedLead.tradeIn) {
      patch.tradeIn = result.extractedLead.tradeIn.slice(0, FIELD_LIMITS.tradeIn);
    }
    if (result.extractedLead.summary) {
      patch.aiSummary = result.extractedLead.summary.slice(0, 1000);
    }

    try {
      await updateDoc(doc(db, 'leads', lead.id), patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${lead.id}`);
    }

    const apptDate = result.appointment?.date?.trim() || '';
    const apptTime = result.appointment?.time?.trim() || '';
    const hasValidApptFormat =
      apptDate.length >= 8 &&
      apptDate.length <= 20 &&
      /^\d{4}-\d{2}-\d{2}$/.test(apptDate) &&
      apptTime.length >= 4 &&
      apptTime.length <= 10 &&
      /^\d{2}:\d{2}/.test(apptTime);

    if (result.appointment?.shouldCreate && hasValidApptFormat) {
      try {
        await addDoc(collection(db, 'appointments'), {
          ownerId: user.uid,
          dealershipId: activeDealership?.id || '',
          leadId: lead.id,
          leadName: lead.name,
          sellerId: nextSellerId,
          sellerName: nextSellerName,
          type: result.appointment.type,
          date: apptDate,
          time: apptTime,
          notes: (result.appointment.notes || 'Agendado pelo SDR IA').slice(0, 500),
          status: 'agendada',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Visita agendada pela IA para ${apptDate} às ${apptTime}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'appointments');
      }
    }
  };

  // Vehicles
  const handleAddVehicle = async (
    data: Omit<Vehicle, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'vehicles'), {
        ...data,
        ownerId: user.uid,
        dealershipId: activeDealership?.id || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Veículo cadastrado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'vehicles');
    }
  };

  const handleUpdateVehicleStatus = async (vehicleId: string, status: VehicleStatus) => {
    try {
      await updateDoc(doc(db, 'vehicles', vehicleId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `vehicles/${vehicleId}`);
    }
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    if (!user) return;
    const target = vehicles.find((v) => v.id === vehicleId);
    if (!target || (!isMasterAdmin && !isStoreManager && target.ownerId !== user.uid)) {
      showToast('Apenas o gerente ou o administrador geral pode excluir este veículo.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'vehicles', vehicleId));
      showToast('Veículo removido.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `vehicles/${vehicleId}`);
    }
  };

  // Appointments
  const handleScheduleAppointment = async (data: {
    leadId: string;
    leadName: string;
    sellerId?: string;
    sellerName?: string;
    type: AppointmentType;
    date: string;
    time: string;
    notes: string;
  }) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'appointments'), {
        ownerId: user.uid,
        dealershipId: activeDealership?.id || '',
        leadId: data.leadId,
        leadName: data.leadName,
        sellerId: data.sellerId || '',
        sellerName: data.sellerName || '',
        type: data.type,
        date: data.date,
        time: data.time,
        notes: data.notes,
        status: 'agendada',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'leads', data.leadId), {
        stage: 'visita_agendada',
        aiActive: false,
        updatedAt: serverTimestamp(),
      });
      showToast('Visita agendada.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'appointments');
    }
  };

  const handleUpdateAppointmentStatus = async (appointmentId: string, status: AppointmentStatus) => {
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${appointmentId}`);
    }
  };

  const handleDeleteAppointment = async (appointmentId: string) => {
    if (!user) return;
    const target = appointments.find((a) => a.id === appointmentId);
    if (!target || (!isMasterAdmin && !isStoreManager && target.ownerId !== user.uid)) {
      showToast('Apenas o gestor ou o responsável pelo cadastro pode excluir este agendamento.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'appointments', appointmentId));
      showToast('Agendamento removido.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `appointments/${appointmentId}`);
    }
  };

  // Loading gate (wait for auth and verified collaborator RBAC lookup)
  if (!authReady || (user && emailVerifiedState && !accessChecked)) {
    return (
      <div className="min-h-screen bg-[#090E12] flex flex-col items-center justify-center gap-4 p-6">
        <BrandMark name="Venda Veículo" brandColor="#047857" size="lg" variant="emblem" surface="dark" />
        <p className="font-display text-sm font-medium text-slate-300 tracking-wide">
          Carregando Venda Veículo...
        </p>
      </div>
    );
  }

  // Home / Login screen
  if (!user) {
    return (
      <LoginView
        brandName="Venda Veículo"
        brandColor="#047857"
        onSignIn={handleSignIn}
        onEmailAccess={handleEmailAccess}
        onPasswordReset={handlePasswordReset}
        errorMessage={authError}
        onClearError={() => setAuthError('')}
      />
    );
  }

  // Mandatory e-mail verification gate (for email/password accounts before first access)
  if (!emailVerifiedState) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E2E7E5] rounded-2xl max-w-md w-full p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-[#047857] flex items-center justify-center mx-auto">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#090E12]">
              Confirme seu e-mail
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              Enviamos um link de confirmação para{' '}
              <span className="font-medium text-[#090E12] break-all">{user.email}</span>.
              Clique nele para liberar a verificação de acesso.
            </p>
            <p className="text-xs text-slate-500 leading-relaxed mt-2">
              Não encontrou? Confira a pasta de spam ou lixo eletrônico.
            </p>
          </div>

          {verificationNotice && (
            <div
              role="status"
              className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 leading-relaxed"
            >
              {verificationNotice}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={checkingVerification}
              onClick={() => void handleRefreshEmailVerification()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#047857] rounded-xl hover:bg-[#065F46] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${checkingVerification ? 'animate-spin' : ''}`} />
              {checkingVerification ? 'Verificando...' : 'Já confirmei — entrar agora'}
            </button>
            <button
              type="button"
              disabled={verificationCooldown > 0}
              onClick={() => void handleResendVerification()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#090E12] bg-white border border-[#E2E7E5] rounded-xl hover:bg-[#F6F8F7] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {verificationCooldown > 0
                ? `Reenviar link em ${verificationCooldown}s`
                : 'Reenviar e-mail de confirmação'}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-600 hover:text-[#090E12] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair e trocar conta
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Unlinked or paused account gate
  if (!isMasterAdmin && !memberAccess) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E2E7E5] rounded-2xl max-w-md w-full p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#090E12]">
              {accessStatus === 'paused'
                ? 'Acesso pausado'
                : accessStatus === 'error'
                  ? 'Não foi possível validar o acesso'
                  : 'Acesso aguardando liberação'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              {accessStatus === 'paused' ? (
                <>
                  O e-mail <span className="font-medium text-[#090E12] break-all">{user.email}</span> está cadastrado, mas o acesso está pausado no momento.
                </>
              ) : accessStatus === 'error' ? (
                <>
                  Houve uma falha ao consultar a liberação de <span className="font-medium text-[#090E12] break-all">{user.email}</span> no banco de dados
                  {accessErrorCode ? ` (${accessErrorCode})` : ''}.
                </>
              ) : (
                <>
                  O e-mail <span className="font-medium text-[#090E12] break-all">{user.email}</span> ainda não está vinculado a uma concessionária ativa no banco de dados.
                </>
              )}
            </p>
            <p className="text-xs text-slate-500 leading-relaxed mt-2">
              {accessStatus === 'paused'
                ? 'Peça à gestão da loja ou à administração geral para reativar seu acesso na aba Equipe.'
                : accessStatus === 'error'
                  ? 'Verifique sua conexão e tente novamente. Se persistir, avise a administração geral.'
                  : 'Confirme se o e-mail exato acima está salvo na aba Equipe pela gestão da loja ou administração geral.'}
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={recheckingAccess}
              onClick={() => void handleRecheckAccess()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#090E12] bg-white border border-[#E2E7E5] rounded-xl hover:bg-[#F6F8F7] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${recheckingAccess ? 'animate-spin' : ''}`} />
              {recheckingAccess ? 'Consultando banco...' : 'Verificar acesso novamente'}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#090E12] rounded-xl hover:bg-[#162138] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sair e trocar conta
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Layer 1: Master Admin Portal (exclusive to verified Gestor Geral accounts)
  if (isMasterAdmin && appMode === 'admin') {
    return (
      <>
        <AdminPortalView
          userEmail={user.email || ''}
          dealerships={dealerships}
          sellers={sellers}
          vehicles={vehicles}
          leads={leads}
          channels={channels}
          onSignOut={handleSignOut}
          onSeedDemo={handleSeedDemo}
          seeding={seeding}
          onResetAllData={handleResetAllData}
          resetting={resetting}
          databaseProjectId={firebaseProjectMeta.projectId}
          databaseId={firebaseProjectMeta.databaseId}
          onImportBackup={handleImportBackup}
          importingBackup={importingBackup}
          onEnterDealershipCrm={(id) => {
            setActiveDealershipId(id);
            setSection('overview');
            setAppMode('crm');
          }}
          onCreateDealership={handleCreateDealership}
          onUpdateDealership={handleUpdateDealership}
          onDeleteDealership={handleDeleteDealership}
          onAddSeller={handleAddSeller}
          onUpdateSeller={handleUpdateSeller}
          onToggleSeller={handleToggleSeller}
          onDeleteSeller={handleDeleteSeller}
          onAddChannel={handleAddChannel}
          onUpdateChannelState={handleUpdateChannelState}
          onToggleChannelAi={handleToggleChannelAi}
          onDeleteChannel={handleDeleteChannel}
        />
        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-md"
          >
            {toast}
          </div>
        )}
      </>
    );
  }

  // Layer 2: White-Label Dealership CRM (Managers & Salespeople)
  const activeNav = NAV_ITEMS.find((i) => i.id === section) || NAV_ITEMS[0];

  const SidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#090E12] text-slate-200">
      <div className="overflow-y-auto obsidian-scroll">
        <div className="px-5 h-16 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark
              name={brandName}
              brandColor={brandColor}
              logoUrl={brandLogo}
              size="md"
              variant={brandLogo ? 'default' : 'emblem'}
              surface="dark"
            />
            <span className="font-display text-[15px] font-bold tracking-tight text-white truncate">
              {brandName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
            className="lg:hidden p-1.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isMasterAdmin && (
          <div className="px-3 pt-4 pb-1">
            <button
              type="button"
              onClick={() => {
                setAppMode('admin');
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/[0.06] border border-white/10 rounded-lg hover:bg-white/[0.12] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#34D399]" />
              Portal de Gestão
            </button>
          </div>
        )}

        {isCoordinator && dealerships.length > 1 && (
          <div className="px-3 pt-3 pb-1">
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5 px-1">
              Concessionária
            </label>
            <select
              value={activeDealershipId}
              onChange={(e) => {
                setActiveDealershipId(e.target.value);
                setMobileMenuOpen(false);
              }}
              aria-label="Selecionar concessionária"
              className="w-full px-2.5 py-2 text-xs font-medium text-white bg-[#131D31] border border-white/10 rounded-lg"
            >
              {dealerships.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="p-3 pt-4 space-y-1">
          {NAV_ITEMS.filter((i) => !i.managerOnly || canManageStoreTeam).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                style={active ? { backgroundColor: brandColor } : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-white/10 space-y-3 bg-[#080E1A]">
        <button
          type="button"
          onClick={() => {
            setShowGuide(true);
            setMobileMenuOpen(false);
          }}
          className="w-full inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/[0.05] border border-white/10 rounded-lg hover:bg-white/[0.1] transition-colors cursor-pointer whitespace-nowrap"
        >
          <BookOpen className="w-3.5 h-3.5 text-slate-400" />
          Guia rápido de uso
        </button>

        <div className="pt-1">
          <div className="text-xs font-semibold text-white truncate">
            {user.displayName || 'Operador'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {isMasterAdmin
              ? 'Gestor Geral'
              : memberAccess
                ? MEMBER_ROLE_LABELS[memberAccess.memberRole]
                : 'Equipe Comercial'}
            <span aria-hidden="true"> · </span>
            <span>Venda Veículo</span>
          </div>
          <div className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex">
      {/* Desktop Obsidian Showroom Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#0B1220] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile slide-over menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0B1220]/55 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#0B1220] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        <header className="bg-white border-b border-[#E4E7EC] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-[#0B1220] rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0B1220] truncate">
                {activeNav.label}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                {brandName} · {activeNav.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-[#E4E7EC] rounded-lg hover:bg-[#F6F7F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Ajuda
            </button>
            <button
              type="button"
              onClick={() => setShowNewLead(true)}
              style={{ backgroundColor: brandColor }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg hover:brightness-95 transition-[filter] duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo lead
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {section === 'overview' && (
            <OverviewView
              leads={scopedLeads}
              vehicles={scopedVehicles}
              appointments={scopedAppointments}
              brandColor={brandColor}
              storeName={brandName}
              onNavigate={setSection}
              onOpenLead={(l) => setDrawerLeadId(l.id)}
              onNewLead={() => setShowNewLead(true)}
              onSeedDemo={handleSeedDemo}
              seeding={seeding}
              canSeedDemo={isMasterAdmin}
            />
          )}

          {section === 'pipeline' && (
            <PipelineView
              leads={scopedLeads}
              sellers={scopedSellers}
              brandColor={brandColor}
              onMoveStage={handleMoveStage}
              onOpenLead={(l) => setDrawerLeadId(l.id)}
              onOpenInbox={(l) => {
                setInboxLeadId(l.id);
                setSection('inbox');
              }}
              onNewLead={() => setShowNewLead(true)}
            />
          )}

          {section === 'inbox' && (
            <InboxView
              uid={user.uid}
              canViewAllMessages={isMasterAdmin || isStoreManager || Boolean(memberAccess)}
              leads={scopedLeads}
              selectedLeadId={inboxLeadId}
              onSelectLead={setInboxLeadId}
              vehicles={scopedVehicles}
              sellers={scopedSellers}
              settings={activeSettings}
              aiFaq={activeDealership?.aiFaq || DEFAULT_AI_FAQ}
              brandColor={brandColor}
              onSendMessage={handleSendMessage}
              onApplySdrResult={handleApplySdrResult}
              onToggleAi={handleToggleAi}
              onOpenLeadDrawer={(l) => setDrawerLeadId(l.id)}
            />
          )}

          {section === 'inventory' && (
            <InventoryView
              vehicles={scopedVehicles}
              onAddVehicle={handleAddVehicle}
              onUpdateStatus={handleUpdateVehicleStatus}
              onDeleteVehicle={handleDeleteVehicle}
              canManageInventory={canManageInventory}
              canDeleteVehicle={(v) => isMasterAdmin || isStoreManager || v.ownerId === user.uid}
            />
          )}

          {section === 'appointments' && (
            <AppointmentsView
              appointments={scopedAppointments}
              leads={scopedLeads}
              sellers={scopedSellers}
              onCreateAppointment={handleScheduleAppointment}
              onUpdateStatus={handleUpdateAppointmentStatus}
              onDelete={handleDeleteAppointment}
              onOpenLead={(id) => setDrawerLeadId(id)}
              canDeleteAppointment={(a) => isMasterAdmin || isStoreManager || a.ownerId === user.uid}
            />
          )}

          {section === 'team' && canManageStoreTeam && activeDealership && (
            <StoreTeamView
              dealershipName={activeDealership.name}
              brandColor={brandColor}
              sellers={scopedSellers}
              sellersCanViewAllLeads={activeDealership.sellersCanViewAllLeads !== false}
              canManageAllRoles={isMasterAdmin}
              onToggleLeadVisibility={handleToggleLeadVisibility}
              onAddSeller={(data) =>
                handleAddSeller({
                  dealershipId: activeDealership.id,
                  name: data.name,
                  email: data.email,
                  memberRole: isMasterAdmin ? data.memberRole : 'vendedor',
                  phone: data.phone,
                  specialty: data.specialty,
                  workHours: data.workHours,
                })
              }
              onUpdateSeller={(sellerId, data) =>
                handleUpdateSeller(sellerId, {
                  dealershipId: activeDealership.id,
                  name: data.name,
                  email: data.email,
                  memberRole: isMasterAdmin ? data.memberRole : 'vendedor',
                  phone: data.phone,
                  specialty: data.specialty,
                  workHours: data.workHours,
                })
              }
              onToggleSeller={handleToggleSeller}
              onDeleteSeller={handleDeleteSeller}
            />
          )}
        </main>
      </div>

      {/* Mobile bottom navigation bar (<= 15% viewport height, thumb-friendly) */}
      <nav
        aria-label="Navegação principal"
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B1220] border-t border-white/10 grid h-16 ${
          canManageStoreTeam ? 'grid-cols-6' : 'grid-cols-5'
        }`}
      >
        {NAV_ITEMS.filter((i) => !i.managerOnly || canManageStoreTeam).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              style={active ? { color: brandColor } : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                active ? 'font-semibold' : 'text-slate-400'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: brandColor }}
                  className="absolute top-0 left-3 right-3 h-0.5 rounded-b"
                />
              )}
              <Icon className="w-4 h-4" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <LeadDrawer
        lead={drawerLead}
        sellers={scopedSellers}
        brandColor={brandColor}
        canDelete={Boolean(drawerLead && (isMasterAdmin || isStoreManager || drawerLead.ownerId === user.uid))}
        onClose={() => setDrawerLeadId(null)}
        onSave={handleSaveLead}
        onDelete={handleDeleteLead}
        onOpenInbox={(l) => {
          setDrawerLeadId(null);
          setInboxLeadId(l.id);
          setSection('inbox');
        }}
        onScheduleAppointment={handleScheduleAppointment}
      />

      <NewLeadModal
        open={showNewLead}
        sellers={scopedSellers}
        channels={scopedChannels}
        onClose={() => setShowNewLead(false)}
        onCreate={handleCreateLead}
      />

      <GuideModal
        open={showGuide}
        dealershipName={brandName}
        aiName={activeSettings.aiName}
        onClose={() => setShowGuide(false)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrmWorkspace />
    </ErrorBoundary>
  );
}
