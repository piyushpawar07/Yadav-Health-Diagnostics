import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity, Search, ShoppingCart, Calendar, FileText, MapPin, 
  Phone, User as UserIcon, LogOut, ArrowRight, CheckCircle2, 
  TrendingUp, Users, Database, Clock, FlaskConical, AlertCircle,
  TrendingDown, Star, ChevronRight, Lock, Map, Trash2, Edit3,
  CheckCircle, RefreshCw, Eye, EyeOff, ShieldAlert, Upload, HelpCircle,
  Download, PlusCircle, Heart, Sparkles, Zap, Menu, X, Package as PackageIcon
} from 'lucide-react';
import { User, BloodTest, Booking, PatientReport, LabInfo, ActiveOfferSummary, PublicPackage } from './types';
import TestCard from './components/TestCard';
import LabMap from './components/LabMap';
import ReportViewer, { getSafeReportUrl } from './components/ReportViewer';
import AdminTestForm from './components/AdminTestForm';
import LabLogo from './components/LabLogo';
import PriceTag, { formatRupees } from './components/PriceTag';
import OfferBanner from './components/OfferBanner';
import AdminOfferPanel from './components/AdminOfferPanel';
import AdminPackagesPanel from './components/AdminPackagesPanel';
import PackageCard from './components/PackageCard';
import PackagePosterRow from './components/PackagePosterRow';
import { HomeVisitForm, VisitDetailsPanel, VisitDetails } from './components/HomeVisit';
import axiosClient from './lib/axios';
import { loadSavedCartIds, saveCartIds } from './lib/cartStorage';
import { SLOT_TIMES, MAX_SLOT_CAPACITY, getSlotCapacity } from './lib/slots';
import { findNearbyVisit } from './lib/nearby';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './components/LanguageSwitcher';
import GoogleAuthPanel, { googleSignOutHint } from './components/GoogleAuthPanel';
import { apiErrorMessage } from './lib/apiError';
import { OTHER_SPECIMEN, TEST_SPECIMENS, catalogFields, categoryKey, categoryText, hasSpecimen, matchesCatalogSearch, specimenText } from './lib/testCatalog';
import { calendarDayParts, formatDate, monthShortNames } from './lib/dates';

const parseTimeToMinutes = (timeStr: string): number => {
  try {
    const trimmed = timeStr.trim();
    const parts = trimmed.split(' ');
    const hhmm = parts[0];
    const ampm = parts[1] ? parts[1].toUpperCase() : 'AM';
    
    const hhmmParts = hhmm.split(':');
    let hh = parseInt(hhmmParts[0], 10);
    const mm = hhmmParts[1] ? parseInt(hhmmParts[1], 10) : 0;
    
    if (ampm === 'PM' && hh !== 12) {
      hh += 12;
    } else if (ampm === 'AM' && hh === 12) {
      hh = 0;
    }
    
    return hh * 60 + mm;
  } catch (err) {
    return 0;
  }
};

const getSlotEndMinutes = (slotStr: string): number => {
  try {
    const parts = slotStr.split('-');
    const endPart = parts[1] ? parts[1].trim() : parts[0].trim();
    return parseTimeToMinutes(endPart);
  } catch (err) {
    return 0;
  }
};

export default function App() {
  const { t, i18n } = useTranslation();
  // Navigation State
  const [view, setView] = useState<'home' | 'search' | 'cart' | 'bookings' | 'reports' | 'about' | 'login' | 'register' | 'admin-login' | 'admin-dashboard'>('home');
  
  // Admin selected sub-tab
  const [adminSubTab, setAdminSubTab] = useState<'orders' | 'tests' | 'offers' | 'packages' | 'analytics' | 'location' | 'patients'>('orders');

  // Slots availability state
  const [slotsAvailability, setSlotsAvailability] = useState<{timeSlot: string; bookedCount: number; maxSlots: number; remainingSlots: number}[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Admin lab custom settings states
  const [labName, setLabName] = useState('');
  const [labAddress, setLabAddress] = useState('');
  const [labPhone, setLabPhone] = useState('');
  const [labEmail, setLabEmail] = useState('');
  const [labOpeningHours, setLabOpeningHours] = useState('');
  const [labGoogleMapLink, setLabGoogleMapLink] = useState('');
  const [labLat, setLabLat] = useState(28.5912);
  const [labLng, setLabLng] = useState(77.0583);

  // Authentication State
  const [token, setToken] = useState<string | null>(localStorage.getItem('yadav_diagnostics_token'));
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Login and Reset state
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');
  const [loginStage, setLoginStage] = useState<'login' | 'forgot' | 'reset-password-view'>('login');
  const [adminLoginStage, setAdminLoginStage] = useState<'login' | 'forgot'>('login');
  const [forgotEmailOrPhone, setForgotEmailOrPhone] = useState('');
  const [forgotSuccessMessage, setForgotSuccessMessage] = useState('');

  // Real token-based reset states
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [tokenValidating, setTokenValidating] = useState<boolean>(false);
  const [tokenEmail, setTokenEmail] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openForgotOnLogin = useRef(false);
  useEffect(() => {
    if (view === 'login') {
      const params = new URLSearchParams(window.location.search);
      if (openForgotOnLogin.current) {
        openForgotOnLogin.current = false;
        setLoginStage('forgot');
        setAuthError('');
        setForgotSuccessMessage('');
      } else if (!params.get('resetToken')) {
        setLoginStage('login');
        setAuthError('');
        setForgotSuccessMessage('');
      }
    }
  }, [view]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('resetToken');
    if (tokenParam) {
      setResetToken(tokenParam);
      setView('login');
      setLoginStage('reset-password-view');
      
      const validate = async () => {
        setTokenValidating(true);
        setAuthError('');
        try {
          const res = await axiosClient.get(`/api/auth/validate-token?token=${tokenParam}`);
          if (res.data.valid) {
            setTokenValid(true);
            setTokenEmail(res.data.email);
          } else {
            setTokenValid(false);
            setAuthError(t('auth.linkInvalid'));
          }
        } catch (err: any) {
          setTokenValid(false);
          setAuthError(apiErrorMessage(err, t, 'auth.linkInvalid'));
        } finally {
          setTokenValidating(false);
        }
      };
      validate();
    }
  }, []);

  // Diagnostics & Lab Data State
  const [tests, setTests] = useState<BloodTest[]>([]);
  const [activeTest, setActiveTest] = useState<BloodTest | null>(null);
  const [labInfo, setLabInfo] = useState<LabInfo | null>(null);
  const [cart, setCart] = useState<BloodTest[]>([]);
  const cartOwnerId = useRef<string | null>(null); // Patient whose saved cart has been restored

  // Restore a patient's saved cart after login or reload, keeping anything added as a guest
  useEffect(() => {
    if (!user || user.role === 'admin' || tests.length === 0 || cartOwnerId.current === user.id) return;
    const savedTests = loadSavedCartIds(user.id)
      .map(id => tests.find(t => t.id === id))
      .filter((t): t is BloodTest => !!t);
    setCart(current => [...savedTests, ...current.filter(c => !savedTests.some(t => t.id === c.id))]);
    cartOwnerId.current = user.id;
  }, [user, tests]);

  // Save after every change, but only once the patient's cart has been restored
  useEffect(() => {
    if (user && cartOwnerId.current === user.id) saveCartIds(user.id, cart.map(t => t.id));
  }, [cart, user]);
  
  // Booking / Reports States
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [myReports, setMyReports] = useState<PatientReport[]>([]);
  const [activeReport, setActiveReport] = useState<PatientReport | null>(null);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(''); // a category id, or an older free-text category
  const [specimenFilter, setSpecimenFilter] = useState('');
  const [adminCategoryFilter, setAdminCategoryFilter] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  
  // Interactive Health Recommendation Hub state
  const [selectedHealthGoal, setSelectedHealthGoal] = useState<'energy' | 'heart' | 'immunity' | 'diabetes'>('energy');

  // Hidden secure admin gate triggering state
  const [logoClicks, setLogoClicks] = useState(0);
  const [lastClickTime, setLastClickTime] = useState(0);
  const [showAdminPasscodeModal, setShowAdminPasscodeModal] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const handleLogoClick = () => {
    const nowStamp = Date.now();
    if (nowStamp - lastClickTime > 2000) {
      setLogoClicks(1);
    } else {
      const nextCount = logoClicks + 1;
      setLogoClicks(nextCount);
      if (nextCount >= 3) {
        setShowAdminPasscodeModal(true);
        setLogoClicks(0);
        setAdminPasscode('');
        setPasscodeError('');
      }
    }
    setLastClickTime(nowStamp);
  };

  // Populate coordinates when labInfo pulls from server
  useEffect(() => {
    if (labInfo) {
      setLabName(labInfo.labName);
      setLabAddress(labInfo.address);
      setLabPhone(labInfo.phone);
      setLabEmail(labInfo.email);
      setLabOpeningHours(labInfo.openingHours);
      setLabGoogleMapLink(labInfo.googleMapLink);
      setLabLat(labInfo.latitude);
      setLabLng(labInfo.longitude);
    }
  }, [labInfo]);

  // Fetch slots availability routine
  const fetchSlotsAvailability = async (dateStr: string) => {
    if (!dateStr) return;
    setLoadingSlots(true);
    try {
      const res = await axiosClient.get(`/api/slots/availability?date=${dateStr}`);
      setSlotsAvailability(res.data.slots);
    } catch (err) {
      console.error('Error fetching remaining appointment slots:', err);
    } finally {
      setLoadingSlots(false);
    }
  };

  // Admin save lab coords handler
  const handleUpdateLabInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await axiosClient.put('/api/admin/lab-info', {
        labName,
        address: labAddress,
        phone: labPhone,
        email: labEmail,
        openingHours: labOpeningHours,
        googleMapLink: labGoogleMapLink,
        latitude: Number(labLat),
        longitude: Number(labLng)
      });
      setLabInfo(res.data.labInfo);
      setAdminMessage(t('admin.labSaved'));
      // Auto fade announcement
      setTimeout(() => setAdminMessage(''), 4500);
    } catch (err: any) {
      alert(apiErrorMessage(err, t, 'admin.labSaveFailed'));
      console.error('Failed updating lab information administrative coordinates:', err);
    }
  };

  // Toggle freeze/unfreeze slot handler for lab administration
  const handleToggleFreezeSlot = async (slotKey: string) => {
    if (!labInfo) return;
    const currentFrozen = labInfo.frozenSlots || [];
    let updatedFrozen: string[] = [];
    if (currentFrozen.includes(slotKey)) {
      updatedFrozen = currentFrozen.filter(s => s !== slotKey);
    } else {
      updatedFrozen = [...currentFrozen, slotKey];
    }

    try {
      const res = await axiosClient.put('/api/admin/lab-info', {
        ...labInfo,
        frozenSlots: updatedFrozen
      });
      setLabInfo(res.data.labInfo);
    } catch (err: any) {
      alert(apiErrorMessage(err, t, 'admin.frozenFailed'));
    }
  };

  // Show slot changes at once and save after the admin stops tapping, because a save can take seconds
  const SLOT_SAVE_DELAY_MS = 500;
  const slotSaveTimer = useRef<ReturnType<typeof setTimeout>>();
  const latestSlotChange = useRef(0);

  const handleSetSlotCapacity = (slotKey: string, capacity: number) => {
    if (!labInfo) return;
    const updated = { ...labInfo, slotCapacities: { ...labInfo.slotCapacities, [slotKey]: capacity } };
    setLabInfo(updated);
    const changeId = ++latestSlotChange.current;

    clearTimeout(slotSaveTimer.current);
    slotSaveTimer.current = setTimeout(async () => {
      try {
        const res = await axiosClient.put('/api/admin/lab-info', updated);
        // Ignore replies for older changes, so they never undo a newer tap
        if (changeId === latestSlotChange.current) setLabInfo(res.data.labInfo);
      } catch (err: any) {
        if (changeId !== latestSlotChange.current) return;
        alert(apiErrorMessage(err, t, 'admin.slotsFailed'));
        fetchTestsAndLabInfo(); // Show the values that were really saved
      }
    }, SLOT_SAVE_DELAY_MS);
  };

  // Booking details form
  const [showPatientPassword, setShowPatientPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');
  const [visitType, setVisitType] = useState<'home_visit' | 'lab_visit'>('home_visit');
  const [visitDetails, setVisitDetails] = useState<VisitDetails>({ contactPhone: '', visitAddress: '', visitArea: '', visitPincode: '', visitLandmark: '', visitLocation: null });

  // Prefill home visit contact details from the patient's profile
  useEffect(() => {
    if (!user) return;
    setVisitDetails(d => ({
      ...d,
      contactPhone: d.contactPhone || user.phone || '',
      visitAddress: d.visitAddress || user.address || '',
    }));
  }, [user]);

  // Show current slot availability whenever the patient returns to the booking page
  useEffect(() => {
    if (view === 'cart' && appointmentDate) fetchSlotsAvailability(appointmentDate);
  }, [view]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<Booking | null>(null);
  const [bookingPriceChanged, setBookingPriceChanged] = useState(false);
  const [activeOffer, setActiveOffer] = useState<ActiveOfferSummary | null>(null);
  // Running health packages from the catalogue. A package is booked on its own, never through the cart:
  // bookingPackage is the package being booked on the booking page (the cart is left untouched meanwhile).
  const [packages, setPackages] = useState<PublicPackage[]>([]);
  const [bookingPackage, setBookingPackage] = useState<PublicPackage | null>(null);
  const [highlightPackageId, setHighlightPackageId] = useState<string | null>(null);

  // A package opened from a home page poster: scroll to it in Search Tests; the highlight ends on leaving
  useEffect(() => {
    if (view !== 'search') {
      if (highlightPackageId) setHighlightPackageId(null);
      return;
    }
    if (!highlightPackageId) return;
    const timer = setTimeout(() => {
      document.getElementById(`package-${highlightPackageId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => clearTimeout(timer);
  }, [view, highlightPackageId]);
  const [lockDate, setLockDate] = useState<string>('');

  // Helper to generate next 7 days for the interactive slot calendar
  const getUpcomingDaysList = () => {
    const days = [];
    // Get local current time
    const start = new Date();
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      
      const parts = calendarDayParts(dateStr, i18n.language);
      days.push({
        dateStr,
        dayName: parts.dayName,
        dayNumber: parts.day,
        monthName: parts.month,
        isToday: i === 0
      });
    }
    return days;
  };

  // Admin Specific state dashboard
  const [adminBookings, setAdminBookings] = useState<Booking[]>([]);
  const [adminReports, setAdminReports] = useState<PatientReport[]>([]);
  const [adminPatients, setAdminPatients] = useState<User[]>([]);
  const [isTestFormOpen, setIsTestFormOpen] = useState(false);
  const [testToEdit, setTestToEdit] = useState<BloodTest | undefined>(undefined);
  const [adminReportBookingId, setAdminReportBookingId] = useState('');
  const [adminReportFileUrl, setAdminReportFileUrl] = useState('');
  const [adminReportFileName, setAdminReportFileName] = useState('');
  const [adminMessage, setAdminMessage] = useState('');

  // Setup headers with token
  const getHeaders = () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  };

  // 1. Fetch Basic Public data
  const fetchTestsAndLabInfo = async () => {
    try {
      const testsRes = await axiosClient.get('/api/tests');
      setTests(testsRes.data.tests);
      setActiveOffer(testsRes.data.activeOffer ?? null);
      setPackages(testsRes.data.packages ?? []);
      
      const labRes = await axiosClient.get('/api/lab-info');
      setLabInfo(labRes.data.labInfo);
    } catch (e) {
      console.error('Failure carrying out diagnostics synch:', e);
    }
  };

  // 2. Load authenticated user profile
  const fetchUserProfile = async (savedToken: string) => {
    setAuthLoading(true);
    try {
      const res = await axiosClient.get('/api/auth/me');
      setUser(res.data.user);
      
      // Sync role routing
      if (res.data.user.role === 'admin') {
        setView('admin-dashboard');
        fetchAdminDashboardData();
      } else {
        fetchPatientSpecificData(savedToken);
      }
    } catch (err: any) {
      if (err.response?.status === 403 || err.response?.status === 401) {
        console.warn('Profile authentication expired or invalid. Resetting session.');
      } else {
        console.error('Profile authentication failed:', err);
      }
      // Stale token/failed auth, clear it
      handleLogOut({ skipServer: true });
    } finally {
      setAuthLoading(false);
    }
  };

  // 3. Get Patient specifics
  const fetchPatientSpecificData = async (savedToken: string) => {
    try {
      const bookingsRes = await axiosClient.get('/api/bookings/my-bookings');
      setMyBookings(bookingsRes.data.bookings);

      const reportsRes = await axiosClient.get('/api/reports/my-reports');
      setMyReports(reportsRes.data.reports);
    } catch (e: any) {
      if (e.response?.status === 403 || e.response?.status === 401) {
        console.warn('Patient session expired while fetching clinical data.');
        handleLogOut({ skipServer: true });
      } else {
        console.error('Error fetching patient diagnostics reports:', e);
      }
    }
  };

  // 4. Fetch Admin dashboards
  const fetchAdminDashboardData = async () => {
    if (!token) return;
    try {
      const bookingsRes = await axiosClient.get('/api/admin/bookings');
      setAdminBookings(bookingsRes.data.bookings);

      const reportsRes = await axiosClient.get('/api/admin/reports');
      setAdminReports(reportsRes.data.reports);

      const patientsRes = await axiosClient.get('/api/admin/patients');
      setAdminPatients(patientsRes.data.patients);
    } catch (err: any) {
      if (err.response?.status === 403 || err.response?.status === 401) {
        console.warn('Admin session expired or unauthorized. Logging out.');
        handleLogOut({ skipServer: true });
      } else {
        console.error('Admin synch failed:', err);
      }
    }
  };

  // Initial Boot loader hook
  useEffect(() => {
    fetchTestsAndLabInfo();
    if (token) {
      fetchUserProfile(token);
    }
  }, [token]);

  // Proactively fetch updated records when changing views to ensure instant sync-up of newly published items.
  useEffect(() => {
    if (token) {
      if (user?.role === 'admin') {
        fetchAdminDashboardData();
      } else if (user?.role === 'patient') {
        fetchPatientSpecificData(token);
      }
    }
  }, [view, token, user?.role]);

  // Handle Authentication Actions
  const handleLogin = async (e: React.FormEvent, credentials: { email: string; pass: string }, forceAdmin = false) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    
    try {
      const res = await axiosClient.post('/api/auth/login', {
        email: credentials.email,
        password: credentials.pass,
        portal: forceAdmin ? 'admin' : 'patient'
      });

      finishSignIn(res.data.token, res.data.user);
    } catch (err: any) {
      setAuthError(apiErrorMessage(err, t, 'errors.INVALID_CREDENTIALS'));
    } finally {
      setAuthLoading(false);
    }
  };

   const handleForgotPassword = async (e: React.FormEvent, emailOrPhone: string) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    setForgotSuccessMessage('');

    try {
      const res = await axiosClient.post('/api/auth/forgot-password', { emailOrPhone });
      const data = res.data;
      if (data.success) {
        setForgotEmailOrPhone(emailOrPhone);
        setForgotSuccessMessage(t('auth.forgotSent'));
      }
    } catch (err: any) {
      setAuthError(apiErrorMessage(err, t));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent, pass: string, confirmPass: string) => {
    e.preventDefault();
    setAuthError('');
    
    if (pass !== confirmPass) {
      setAuthError(t('auth.passwordsMismatch'));
      return;
    }

    // Strong password rules check
    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;
    if (!strongPasswordRegex.test(pass)) {
      setAuthError(t('auth.passwordWeak'));
      return;
    }

    setAuthLoading(true);
    try {
      const res = await axiosClient.post('/api/auth/reset-password', {
        token: resetToken,
        newPassword: pass
      });

      if (res.data.success) {
        alert(t('auth.resetDone'));
        
        // Remove token from query parameters without reloading
        const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
        window.history.pushState({ path: newUrl }, '', newUrl);

        setLoginStage('login');
        setResetToken(null);
        setTokenValid(null);
        setTokenEmail('');
        setForgotEmailOrPhone('');
        setForgotSuccessMessage('');
      }
    } catch (err: any) {
      setAuthError(apiErrorMessage(err, t));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent, form: { name: string; email: string; pass: string; phone: string; address: string }) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const res = await axiosClient.post('/api/auth/register', {
        name: form.name,
        email: form.email,
        password: form.pass,
        phone: form.phone,
        address: form.address
      });

      finishSignIn(res.data.token, res.data.user);
    } catch (err: any) {
      setAuthError(apiErrorMessage(err, t));
    } finally {
      setAuthLoading(false);
    }
  };

  // Shared by email/password, registration and Google sign-in: all of them return our own session token
  const finishSignIn = (newToken: string, signedInUser: User) => {
    localStorage.setItem('yadav_diagnostics_token', newToken);
    setToken(newToken);
    setUser(signedInUser);
    setAuthError('');
    setGoogleStepActive(false);
    setView(signedInUser.role === 'admin' ? 'admin-dashboard' : 'home');
  };

  // Google step (complete profile / link account) open: hide the email form so only one form shows
  const [googleStepActive, setGoogleStepActive] = useState(false);

  // Logout ends the session on the server too: the token is blacklisted (Redis) until it expires.
  // skipServer is for tokens the server already rejected (expired, revoked).
  const handleLogOut = (options: { skipServer?: boolean } = {}) => {
    const currentToken = localStorage.getItem('yadav_diagnostics_token');
    if (currentToken && !options.skipServer) {
      axiosClient
        .post('/api/auth/logout', {}, { headers: { Authorization: `Bearer ${currentToken}` } })
        .catch((err) => console.warn('Server logout failed; the session will still expire on its own.', err?.response?.status ?? err?.message));
    }
    googleSignOutHint();
    localStorage.removeItem('yadav_diagnostics_token');
    cartOwnerId.current = null; // The saved cart stays in storage for this patient's next login
    setToken(null);
    setUser(null);
    setCart([]);
    setMyBookings([]);
    setMyReports([]);
    setView('home');
  };

  // Cart Operations
  const handleAddToCart = (test: BloodTest) => {
    if (cart.some(item => item.id === test.id)) return;
    setCart([...cart, test]);
  };

  const handleRemoveFromCart = (testId: string) => {
    setCart(cart.filter(item => item.id !== testId));
  };

  // Cart items keep the price they had when added, so read the latest server pricing
  const getCurrentTest = (test: BloodTest) => tests.find(t => t.id === test.id) ?? test;
  const getPayablePrice = (test: BloodTest) => getCurrentTest(test).pricing?.finalPrice ?? test.sellingPrice;

  const getCartTotal = () => {
    return cart.reduce((acc, current) => acc + getPayablePrice(current), 0);
  };

  const getCartSavings = () => {
    return cart.reduce((acc, current) => acc + (getCurrentTest(current).pricing?.discountAmount ?? 0), 0);
  };

  // Appointment Submission
  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setView('login');
      return;
    }

    if (!bookingPackage && cart.length === 0) return;
    if (!appointmentDate || !appointmentTime) {
      alert(t('bookingAlerts.pickSlot'));
      return;
    }

    // Prevent booking a slot in the past for today's date
    const nowCheck = new Date();
    const yyyyCheck = nowCheck.getFullYear();
    const mmCheck = String(nowCheck.getMonth() + 1).padStart(2, '0');
    const ddCheck = String(nowCheck.getDate()).padStart(2, '0');
    const todayStrCheck = `${yyyyCheck}-${mmCheck}-${ddCheck}`;
    
    if (appointmentDate === todayStrCheck) {
      const currentMinutes = nowCheck.getHours() * 60 + nowCheck.getMinutes();
      const endMinutes = getSlotEndMinutes(appointmentTime);
      if (currentMinutes >= endMinutes) {
        alert(t('bookingAlerts.slotPassed'));
        return;
      }
    }

    if (visitType === 'home_visit' && !visitDetails.visitLocation) {
      alert(t('bookingAlerts.shareLocation'));
      return;
    }
    if (visitType === 'home_visit' && !visitDetails.visitLocation?.pinConfirmed) {
      alert(t('bookingAlerts.confirmPin'));
      return;
    }

    setBookingLoading(true);
    try {
      // A package booking sends only the package ID; the server sets its tests and price
      const res = await axiosClient.post('/api/bookings', {
        ...(bookingPackage ? { packageId: bookingPackage.id } : { tests: cart.map(t => t.id) }),
        appointmentDate,
        appointmentTime,
        visitType,
        ...(visitType === 'home_visit' ? visitDetails : {})
      });

      const data = res.data;
      setBookingPriceChanged(data.booking.totalAmount !== (bookingPackage ? bookingPackage.packagePrice : getCartTotal()));
      setBookingSuccess(data.booking);
      fetchTestsAndLabInfo();
      setVisitDetails(d => ({ ...d, visitLocation: null }));
      setAppointmentTime('');
      if (bookingPackage) setBookingPackage(null); // The cart stays as it was
      else setCart([]);
      fetchPatientSpecificData(token);
      setView('bookings');
    } catch (err: any) {
      alert(apiErrorMessage(err, t, 'bookingAlerts.failed'));
      if (appointmentDate) fetchSlotsAvailability(appointmentDate);
      // The package ended or changed while the patient was booking: show the current packages instead
      if (bookingPackage && err?.response?.data?.code === 'PACKAGE_UNAVAILABLE') {
        setBookingPackage(null);
        fetchTestsAndLabInfo();
        setView('search');
      }
    } finally {
      setBookingLoading(false);
    }
  };

  // Admin Dashboard actions
  const getAnalyticsData = () => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    const currentYear = String(new Date().getFullYear());

    // Only real completed bookings are counted. Nothing is added to make the charts look fuller.
    const monthlyMap = months.map(() => ({ revenue: 0, profit: 0 }));
    const yearlyMap: Record<string, { revenue: number; cost: number; profit: number }> = {};

    adminBookings.forEach(booking => {
      if (booking.status !== 'completed') return;
      const [year, month] = (booking.appointmentDate || '').split('-');
      const mIdx = parseInt(month, 10) - 1;
      if (!/^\d{4}$/.test(year) || !(mIdx >= 0 && mIdx < 12)) return;

      const revenue = booking.totalAmount;
      const cost = booking.tests.reduce((accTest, t) => accTest + (t.basePrice || Math.round(t.sellingPrice * 0.6)), 0);
      const profit = Math.max(0, revenue - cost);

      if (year === currentYear) {
        monthlyMap[mIdx].revenue += revenue;
        monthlyMap[mIdx].profit += profit;
      }
      yearlyMap[year] ??= { revenue: 0, cost: 0, profit: 0 };
      yearlyMap[year].revenue += revenue;
      yearlyMap[year].cost += cost;
      yearlyMap[year].profit += profit;
    });

    const monthlyChartData = months.map((m, i) => ({ month: m, ...monthlyMap[i] }));
    const yearlyChartData = Object.keys(yearlyMap).sort().map(year => ({ year, ...yearlyMap[year] }));

    return { monthlyChartData, yearlyChartData, currentYear };
  };

  const handleSaveTest = async (testData: Omit<BloodTest, 'id' | 'createdAt'>) => {
    try {
      const isEdit = testToEdit !== undefined;
      const url = isEdit ? `/api/admin/tests/${testToEdit.id}` : '/api/admin/tests';
      const method = isEdit ? 'PUT' : 'POST';

      await axiosClient({
        url,
        method,
        data: testData
      });

      setIsTestFormOpen(false);
      setTestToEdit(undefined);
      setAdminMessage(isEdit ? t('admin.testUpdated') : t('admin.testAdded'));
      fetchTestsAndLabInfo();
      fetchAdminDashboardData();
    } catch (err: any) {
      alert(apiErrorMessage(err, t, 'admin.operationFailed'));
      console.error(err);
    }
  };

  const handleDeleteTest = async (testId: string) => {
    if (!confirm(t('admin.confirmDelete'))) return;
    try {
      await axiosClient.delete(`/api/admin/tests/${testId}`);
      setAdminMessage(t('admin.testDeleted'));
      fetchTestsAndLabInfo();
      fetchAdminDashboardData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, status: string) => {
    try {
      await axiosClient.put(`/api/admin/bookings/${bookingId}/status`, { status });
      setAdminMessage(t('admin.statusUpdated', { status: t(`status.${status}`) }));
      fetchAdminDashboardData();
    } catch (e) {
      console.error(e);
    }
  };

  // Securely simulate lab PDF upload
  const handleUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminReportBookingId) {
      alert(t('admin.chooseBooking'));
      return;
    }

    // A report is published only with the real file from the lab
    if (!adminReportFileUrl) {
      alert(t('admin.reportFileRequired'));
      return;
    }

    try {
      await axiosClient.post('/api/admin/reports/upload', {
        bookingId: adminReportBookingId,
        reportFileName: adminReportFileName || `Report_${adminReportBookingId.slice(2)}.pdf`,
        reportFileUrl: adminReportFileUrl
      });

      setAdminMessage(t('admin.reportPublished'));
      setAdminReportBookingId('');
      setAdminReportFileName('');
      setAdminReportFileUrl(''); // Reset file URL state
      fetchAdminDashboardData();
      // Clear message
      setTimeout(() => setAdminMessage(''), 4000);
    } catch (err: any) {
      alert(apiErrorMessage(err, t, 'admin.reportFailed'));
      console.error('Critical failure releasing report:', err);
    }
  };

  // Category and specimen filter choices come from the tests on show, so no filter leads to an empty list
  // [key, label] once per category. No `new Map` here: this file imports the lucide `Map` icon, which hides the built-in.
  const categoryOptions = (list: BloodTest[]) => list
    .map(test => [categoryKey(test), categoryText(test, t)] as [string, string])
    .filter(([key], index, all) => key && all.findIndex(([other]) => other === key) === index)
    .sort((a, b) => a[1].localeCompare(b[1]));
  const specimenOptions = TEST_SPECIMENS
    .filter(s => s.id !== OTHER_SPECIMEN && tests.some(test => catalogFields(test).specimenTypes.includes(s.id)))
    .map(s => [s.id, t(`catalog.specimens.${s.id}`)] as const);

  // Test filter: name, category or specimen, plus the category and specimen filters
  const filteredTests = tests.filter(test =>
    matchesCatalogSearch(test, searchQuery, t) &&
    (!categoryFilter || categoryKey(test) === categoryFilter) &&
    (!specimenFilter || hasSpecimen(test, specimenFilter))
  );
  const adminCatalogTests = tests.filter(test => !adminCategoryFilter || categoryKey(test) === adminCategoryFilter);

  // Packages match by their name, description or any included test
  const query = searchQuery.trim().toLowerCase();
  const filteredPackages = packages.filter(pkg => !query ||
    pkg.name.toLowerCase().includes(query) ||
    pkg.description.toLowerCase().includes(query) ||
    pkg.tests.some(test => test.testName.toLowerCase().includes(query)));

  const openPackageFromPoster = (packageId: string) => {
    setSearchQuery(''); // so the highlighted package is not filtered out
    setHighlightPackageId(packageId);
    setView('search');
  };

  const startPackageBooking = (pkg: PublicPackage) => {
    setBookingPackage(pkg);
    setView('cart');
  };

  return (
    <div id="diagnostics-app-container" className="min-h-screen bg-slate-950 font-sans text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-slate-950">
      
      {/* NAVBAR */}
      <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-md border-b border-slate-900 px-4 md:px-12 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div 
            onClick={() => {
              setView('home');
              handleLogoClick();
            }} 
            className="flex items-center gap-2 cursor-pointer group shrink-0"
          >
            <Activity className="h-5 w-5 sm:h-6 sm:w-6 text-indigo-400 group-hover:text-emerald-400 group-hover:rotate-12 transition-all duration-300" />
            <span className="font-extrabold text-sm sm:text-base md:text-lg tracking-tight bg-gradient-to-r from-slate-100 via-emerald-100 to-indigo-400 bg-clip-text text-transparent font-sans truncate max-w-[140px] sm:max-w-none">
              Yadav Diagnostics
            </span>
          </div>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center gap-4 lg:gap-6 text-sm font-semibold text-slate-400 whitespace-nowrap">
            <button onClick={() => setView('home')} className={`hover:text-emerald-400 cursor-pointer transition ${view === 'home' ? 'text-emerald-400 font-bold' : ''}`}>{t('nav.home')}</button>
            <button onClick={() => setView('search')} className={`hover:text-emerald-400 cursor-pointer transition ${view === 'search' ? 'text-emerald-400 font-bold' : ''}`}>{t('nav.searchTests')}</button>
            {user && user.role === 'patient' && (
              <>
                <button onClick={() => setView('bookings')} className={`hover:text-emerald-400 cursor-pointer transition ${view === 'bookings' ? 'text-emerald-400 font-bold' : ''}`}>{t('nav.myBookings')}</button>
                <button onClick={() => setView('reports')} className={`hover:text-emerald-400 cursor-pointer transition ${view === 'reports' ? 'text-emerald-400 font-bold' : ''}`}>{t('nav.myReports')}</button>
              </>
            )}
            <button onClick={() => setView('about')} className={`hover:text-emerald-400 cursor-pointer transition ${view === 'about' ? 'text-emerald-400 font-bold' : ''}`}>{t('nav.labMap')}</button>
          </nav>

          {/* User Auth Info & Cart Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language switcher: always visible on desktop; on phones it lives in the menu */}
            <div className="hidden lg:block"><LanguageSwitcher /></div>
            {/* Cart Widget - Hide for admin */}
            {(!user || user.role === 'patient') && (
              <button
                onClick={() => { setBookingPackage(null); setView('cart'); }}
                aria-label={t('nav.cartWithCount', { count: cart.length })}
                className="relative p-2 text-slate-300 hover:text-emerald-400 cursor-pointer hover:bg-slate-900 border border-transparent hover:border-slate-800 rounded-xl transition shrink-0"
              >
                <ShoppingCart className="h-5 w-5" />
                {cart.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-slate-900 font-extrabold text-[10px] h-4.5 w-4.5 rounded-full flex items-center justify-center border-2 border-slate-950 font-mono">
                    {cart.length}
                  </span>
                )}
              </button>
            )}

            {/* Profile trigger */}
            {user ? (
              <div className="hidden lg:flex items-center gap-3 bg-slate-900/50 hover:bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 transition">
                <div className="text-right">
                  <p className="text-xs font-semibold text-slate-300 truncate max-w-[100px]">{user.name}</p>
                  <p className="text-[10px] text-emerald-400 uppercase tracking-widest font-mono font-bold leading-none">{t(`roles.${user.role}`)}</p>
                </div>
                
                {user.role === 'admin' ? (
                  <button onClick={() => setView('admin-dashboard')} className="p-1 px-2.5 text-[11px] font-bold bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 rounded border border-amber-500/30 transition cursor-pointer">
                    {t('nav.dashboard')}
                  </button>
                ) : null}

                <button
                  onClick={() => handleLogOut()}
                  className="p-1.5 text-slate-400 hover:text-rose-400 transition cursor-pointer"
                  title={t('nav.logoutTitle')}
                  aria-label={t('nav.logoutTitle')}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2">
                <button
                  onClick={() => setView('login')}
                  className="px-4 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-200 rounded-xl border border-slate-800 transition cursor-pointer whitespace-nowrap"
                >
                  {t('nav.signIn')}
                </button>
                <button
                  onClick={() => setView('register')}
                  className="px-4 py-2 text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl hover:scale-[1.02] active:scale-95 transition-all cursor-pointer shadow-lg shadow-emerald-500/10 whitespace-nowrap"
                >
                  {t('nav.register')}
                </button>
              </div>
            )}

            {/* Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-slate-300 hover:text-emerald-400 hover:bg-slate-900 border border-slate-800/40 hover:border-slate-800 rounded-xl transition cursor-pointer shrink-0"
              aria-label={t('nav.toggleMenu')}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden border-t border-slate-900 mt-4 pt-4 flex flex-col gap-3 text-sm font-semibold text-slate-400 overflow-hidden"
            >
              <button
                onClick={() => {
                  setView('home');
                  setMobileMenuOpen(false);
                }}
                className={`text-left py-3 px-3 rounded-lg hover:bg-slate-900 hover:text-emerald-400 transition ${view === 'home' ? 'text-emerald-400 font-bold bg-slate-900/45' : ''}`}
              >
                {t('nav.home')}
              </button>
              <button
                onClick={() => {
                  setView('search');
                  setMobileMenuOpen(false);
                }}
                className={`text-left py-3 px-3 rounded-lg hover:bg-slate-900 hover:text-emerald-400 transition ${view === 'search' ? 'text-emerald-400 font-bold bg-slate-900/45' : ''}`}
              >
                {t('nav.searchTests')}
              </button>
              {user && user.role === 'patient' && (
                <>
                  <button
                    onClick={() => {
                      setView('bookings');
                      setMobileMenuOpen(false);
                    }}
                    className={`text-left py-3 px-3 rounded-lg hover:bg-slate-900 hover:text-emerald-400 transition ${view === 'bookings' ? 'text-emerald-400 font-bold bg-slate-900/45' : ''}`}
                  >
                    {t('nav.myBookings')}
                  </button>
                  <button
                    onClick={() => {
                      setView('reports');
                      setMobileMenuOpen(false);
                    }}
                    className={`text-left py-3 px-3 rounded-lg hover:bg-slate-900 hover:text-emerald-400 transition ${view === 'reports' ? 'text-emerald-400 font-bold bg-slate-900/45' : ''}`}
                  >
                    {t('nav.myReports')}
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setView('about');
                  setMobileMenuOpen(false);
                }}
                className={`text-left py-3 px-3 rounded-lg hover:bg-slate-900 hover:text-emerald-400 transition ${view === 'about' ? 'text-emerald-400 font-bold bg-slate-900/45' : ''}`}
              >
                {t('nav.labMap')}
              </button>

              <div className="px-1 pt-1">
                <p className="text-[11px] text-slate-500 mb-1.5 px-2">{t('language.label')}</p>
                <LanguageSwitcher variant="full" />
              </div>

              {/* Mobile custom Auth parameters block */}
              <div className="border-t border-slate-900/85 mt-2 pt-3">
                {user ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="px-3 py-2.5 bg-slate-900/60 rounded-xl flex items-center justify-between">
                      <div className="text-left">
                        <p className="text-xs font-bold text-slate-200">{user.name}</p>
                        <p className="text-[10px] text-emerald-400 uppercase tracking-widest font-mono font-bold leading-none mt-1">{t(`roles.${user.role}`)}</p>
                      </div>
                      {user.role === 'admin' && (
                        <button
                          onClick={() => {
                            setView('admin-dashboard');
                            setMobileMenuOpen(false);
                          }}
                          className="px-3 py-1.5 text-[11px] font-extrabold bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/25 rounded transition cursor-pointer"
                        >
                          {t('nav.dashboard')}
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        handleLogOut();
                        setMobileMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-bold text-rose-400 hover:text-rose-350 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/15 rounded-xl transition cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setView('login');
                        setMobileMenuOpen(false);
                      }}
                      className="w-full py-3 text-center text-sm font-bold bg-slate-900 hover:bg-slate-855 text-slate-200 border border-slate-850 rounded-xl transition cursor-pointer"
                    >
                      {t('nav.signIn')}
                    </button>
                    <button
                      onClick={() => {
                        setView('register');
                        setMobileMenuOpen(false);
                      }}
                      className="w-full py-3 text-center text-sm font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition cursor-pointer shadow-lg shadow-emerald-500/10"
                    >
                      {t('nav.register')}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* BODY CONTENT ROUTER WITH GORGEOUS FADES */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-12 py-10">
        <AnimatePresence mode="wait">
          
          {/* HOME VIEW */}
          {view === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-16"
            >
              {(activeOffer || packages.length > 0) && (
                <div className="space-y-6">
                  {activeOffer && <OfferBanner offer={activeOffer} onBrowse={() => setView('search')} />}
                  <PackagePosterRow packages={packages} onOpen={openPackageFromPoster} />
                </div>
              )}

              {/* Hero showcase */}
              <div className="relative pt-8 pb-12 flex flex-col md:flex-row items-center gap-12 border-b border-slate-900/40">
                <div className="flex-1 space-y-6">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-gradient-to-r from-emerald-500/10 to-indigo-500/10 rounded-full text-xs font-bold border border-emerald-500/20 text-slate-300">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
                    <span>{t('home.badge')}</span>
                  </span>
                  <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight md:leading-none text-slate-100 font-sans">
                    {t('home.heroLine1')}<br />
                    <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-indigo-400 bg-clip-text text-transparent">
                      {t('home.heroLine2')}
                    </span>
                  </h1>
                  <p className="text-slate-400 text-sm md:text-md leading-relaxed max-w-lg">
                    {t('home.welcomeBefore')}<strong className="text-slate-100 font-semibold">Yadav Health Diagnostics</strong>{t('home.welcomeAfter')}
                  </p>
                  
                  {/* Hero search widget */}
                  <div className="flex flex-col sm:flex-row items-stretch gap-3 max-w-md pt-2">
                    <div className="relative flex-1 bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden focus-within:border-indigo-505/50 focus-within:ring-1 focus-within:ring-indigo-500/30 transition duration-200">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                      <input
                        type="text"
                        placeholder={t('home.searchPlaceholder')}
                        aria-label={t('home.searchPlaceholder')}
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setView('search');
                        }}
                        className="w-full bg-transparent border-none focus:outline-none pl-10 pr-4 py-3 placeholder-slate-600 text-sm"
                      />
                    </div>
                    <button
                      onClick={() => setView('search')}
                      className="px-6 py-3 bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-450 hover:to-indigo-500 text-slate-950 hover:scale-[1.02] active:scale-95 font-bold text-sm rounded-xl transition-all duration-200 cursor-pointer shadow-lg shadow-indigo-500/10 shrink-0 inline-flex items-center justify-center gap-1.5 text-white"
                    >
                      <span>{t('home.exploreCatalogue')}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 relative w-full max-w-sm aspect-video sm:aspect-square bg-slate-900 rounded-3xl overflow-hidden border border-slate-800 flex flex-col justify-between p-8 shadow-2xl relative overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/5 via-transparent to-indigo-500/10 border border-indigo-500/10 scale-102" />
                  <div className="flex items-center justify-between">
                    <Activity className="h-10 w-10 text-indigo-400 animate-pulse animate-duration-1000" />
                    <span className="font-mono text-[10px] text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">SYS_OPERATIONAL</span>
                  </div>
                  
                  <div className="space-y-4">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400">{t('home.cardBrand')}</span>
                    <h3 className="text-xl font-bold font-sans text-slate-100">{t('home.cardTitle')}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{t('home.cardText')}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-slate-850 pt-4 text-center">
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase tracking-wide">{t('home.tatAvg')}</p>
                      <p className="text-emerald-400 font-bold font-mono text-sm leading-tight mt-0.5">12h</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-[10px] uppercase tracking-wide">{t('home.verified')}</p>
                      <p className="text-indigo-400 font-bold font-mono text-sm leading-tight mt-0.5">100%</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Core value grid */}
              <div className="space-y-12">
                
                {/* 1. Interactive Doorstep Specimen Collection Flow */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-bold tracking-tight text-slate-200">{t('home.stepsTitle')}</h3>
                    <p className="text-slate-400 text-sm mt-1">{t('home.stepsSubtitle')}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-slate-900/40 border border-slate-850 p-5 rounded-2xl relative overflow-hidden group hover:border-emerald-400/30 transition-all duration-300 hover:scale-[1.03] hover:translate-x-1.5 hover:-translate-y-0.5 shadow-md shadow-transparent hover:shadow-emerald-500/5 cursor-pointer">
                      <div className="absolute top-3 right-4 font-mono text-3xl font-extrabold text-slate-800/40 select-none group-hover:text-emerald-500/10 transition-colors">01</div>
                      <div className="h-10 w-10 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400 mb-4 border border-emerald-500/20 group-hover:bg-emerald-500/20 transition-all">
                        <Search className="h-5 w-5" />
                      </div>
                      <h4 className="font-bold text-sm text-slate-200 group-hover:text-emerald-400 transition-colors">{t('home.step1Title')}</h4>
                      <p className="text-sm text-slate-400 mt-2 leading-relaxed">{t('home.step1Text')}</p>
                    </div>

                    <div className="bg-slate-900/40 border border-slate-850 p-5 rounded-2xl relative overflow-hidden group hover:border-indigo-400/30 transition-all duration-300 hover:scale-[1.03] hover:translate-x-1.5 hover:-translate-y-0.5 shadow-md shadow-transparent hover:shadow-indigo-500/5 cursor-pointer">
                      <div className="absolute top-3 right-4 font-mono text-3xl font-extrabold text-slate-800/40 select-none group-hover:text-indigo-500/10 transition-colors">02</div>
                      <div className="h-10 w-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 mb-4 border border-indigo-500/20 group-hover:bg-indigo-500/20 transition-all">
                        <Calendar className="h-5 w-5" />
                      </div>
                      <h4 className="font-bold text-sm text-slate-200 group-hover:text-indigo-400 transition-colors">{t('home.step2Title')}</h4>
                      <p className="text-sm text-slate-400 mt-2 leading-relaxed">{t('home.step2Text')}</p>
                    </div>

                    <div className="bg-slate-900/40 border border-slate-850 p-5 rounded-2xl relative overflow-hidden group hover:border-emerald-400/30 transition-all duration-300 hover:scale-[1.03] hover:translate-x-1.5 hover:-translate-y-0.5 shadow-md shadow-transparent hover:shadow-emerald-500/5 cursor-pointer">
                      <div className="absolute top-3 right-4 font-mono text-3xl font-extrabold text-slate-800/40 select-none group-hover:text-emerald-500/10 transition-colors">03</div>
                      <div className="h-10 w-10 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400 mb-4 border border-emerald-500/20 group-hover:bg-emerald-500/20 transition-all">
                        <FlaskConical className="h-5 w-5" />
                      </div>
                      <h4 className="font-bold text-sm text-slate-200 group-hover:text-emerald-400 transition-colors">{t('home.step3Title')}</h4>
                      <p className="text-sm text-slate-400 mt-2 leading-relaxed">{t('home.step3Text')}</p>
                    </div>

                    <div className="bg-slate-900/40 border border-slate-850 p-5 rounded-2xl relative overflow-hidden group hover:border-indigo-400/30 transition-all duration-300 hover:scale-[1.03] hover:translate-x-1.5 hover:-translate-y-0.5 shadow-md shadow-transparent hover:shadow-indigo-500/5 cursor-pointer">
                      <div className="absolute top-3 right-4 font-mono text-3xl font-extrabold text-slate-800/40 select-none group-hover:text-indigo-500/10 transition-colors">04</div>
                      <div className="h-10 w-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 mb-4 border border-indigo-500/20 group-hover:bg-indigo-500/20 transition-all">
                        <FileText className="h-5 w-5" />
                      </div>
                      <h4 className="font-bold text-sm text-slate-200 group-hover:text-indigo-400 transition-colors">{t('home.step4Title')}</h4>
                      <p className="text-sm text-slate-400 mt-2 leading-relaxed">{t('home.step4Text')}</p>
                    </div>
                  </div>
                </div>

                {/* 2. Interactive Preventive Health Screening & Insight Recommender */}
                <div className="space-y-6 pt-4">
                  <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-2 border-b border-slate-900 pb-4">
                    <div>
                      <h3 className="text-2xl font-bold tracking-tight text-slate-200">{t('home.guideTitle')}</h3>
                      <p className="text-slate-400 text-sm mt-1">{t('home.guideSubtitle')}</p>
                    </div>
                    <button 
                      onClick={() => {
                        setSearchQuery('');
                        setView('search');
                      }}
                      className="text-xs font-bold text-indigo-455 hover:text-indigo-300 bg-indigo-500/10 px-3 py-1.5 border border-indigo-500/20 rounded-lg transition"
                    >
                      {t('home.browseIndex')}
                    </button>
                  </div>

                  {/* Goal Selective buttons */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <button
                      onClick={() => setSelectedHealthGoal('energy')}
                      className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        selectedHealthGoal === 'energy' 
                          ? 'bg-indigo-600/10 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-500/5 scale-[1.01]' 
                          : 'bg-slate-900/50 border-slate-850 hover:border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Zap className={`h-4 w-4 ${selectedHealthGoal === 'energy' ? 'text-indigo-400 animate-bounce' : 'text-slate-500'}`} />
                      <span>{t('home.goalEnergy')}</span>
                    </button>

                    <button
                      onClick={() => setSelectedHealthGoal('heart')}
                      className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        selectedHealthGoal === 'heart' 
                          ? 'bg-rose-600/10 border-rose-500 text-rose-300 shadow-md shadow-rose-500/5 scale-[1.01]' 
                          : 'bg-slate-900/50 border-slate-850 hover:border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${selectedHealthGoal === 'heart' ? 'text-rose-400 animate-pulse' : 'text-slate-500'}`} />
                      <span>{t('home.goalHeart')}</span>
                    </button>

                    <button
                      onClick={() => setSelectedHealthGoal('diabetes')}
                      className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        selectedHealthGoal === 'diabetes' 
                          ? 'bg-emerald-600/10 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-500/5 scale-[1.01]' 
                          : 'bg-slate-900/50 border-slate-850 hover:border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Activity className={`h-4 w-4 ${selectedHealthGoal === 'diabetes' ? 'text-emerald-400 animate-spin-slow' : 'text-slate-500'}`} />
                      <span>{t('home.goalDiabetes')}</span>
                    </button>

                    <button
                      onClick={() => setSelectedHealthGoal('immunity')}
                      className={`flex items-center gap-2.5 p-3.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        selectedHealthGoal === 'immunity' 
                          ? 'bg-sky-600/10 border-sky-500 text-sky-300 shadow-md shadow-sky-500/5 scale-[1.01]' 
                          : 'bg-slate-900/50 border-slate-850 hover:border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <HelpCircle className={`h-4 w-4 ${selectedHealthGoal === 'immunity' ? 'text-sky-400' : 'text-slate-500'}`} />
                      <span>{t('home.goalImmunity')}</span>
                    </button>
                  </div>

                  {/* Recommendation Content Area styled with secondary and primary color pairings */}
                  <div className="bg-gradient-to-r from-slate-900 to-slate-950/80 border border-slate-850 rounded-2xl p-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 h-48 w-48 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
                    <div className="absolute bottom-0 left-0 h-36 w-36 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
                    
                    {selectedHealthGoal === 'energy' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 space-y-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 text-indigo-400 rounded-lg text-xs font-bold border border-indigo-500/20">
                            <Sparkles className="h-3 w-3" />
                            <span>{t('home.energyBadge')}</span>
                          </span>
                          <h4 className="text-xl font-bold text-slate-100">{t('home.energyTitle')}</h4>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            {t('home.energyText')}
                          </p>
                          <ul className="space-y-2 text-sm text-slate-300">
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-indigo-400" />
                              <span>{t('home.energyPoint1')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-indigo-400" />
                              <span>{t('home.energyPoint2')}</span>
                            </li>
                          </ul>
                          <div className="pt-2 flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => {
                                setSearchQuery('CBC');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-extrabold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5"
                            >
                              <span>{t('home.energyCta1')}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setSearchQuery('Thyroid');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-slate-955 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
                            >
                              {t('home.energyCta2')}
                            </button>
                          </div>
                        </div>

                        <div className="lg:col-span-5 bg-slate-950/60 border border-slate-800/80 p-5 rounded-xl space-y-4">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-indigo-400 block">{t('home.recommended')}</span>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Complete Blood Count (CBC)</p>
                                <p className="text-[11px] text-slate-500">{t('home.energyRec1')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹299</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Thyroid Profile (T3, T4, TSH)</p>
                                <p className="text-[11px] text-slate-500">{t('home.energyRec2')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹550</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedHealthGoal === 'heart' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 space-y-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-500/10 text-rose-400 rounded-lg text-xs font-bold border border-rose-500/20">
                            <Heart className="h-3 w-3" />
                            <span>{t('home.heartBadge')}</span>
                          </span>
                          <h4 className="text-xl font-bold text-slate-100">{t('home.heartTitle')}</h4>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            {t('home.heartText')}
                          </p>
                          <ul className="space-y-2 text-sm text-slate-300">
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-rose-400" />
                              <span>{t('home.heartPoint1')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-rose-400" />
                              <span>{t('home.heartPoint2')}</span>
                            </li>
                          </ul>
                          <div className="pt-2 flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => {
                                setSearchQuery('Lipid');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-slate-950 font-extrabold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5 animate-pulse"
                            >
                              <span>{t('home.heartCta1')}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setSearchQuery('Cardi');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
                            >
                              {t('home.heartCta2')}
                            </button>
                          </div>
                        </div>

                        <div className="lg:col-span-5 bg-slate-950/60 border border-slate-800/80 p-5 rounded-xl space-y-4">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-rose-400 block">{t('home.recommended')}</span>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Lipid Profile (Cholesterol Panel)</p>
                                <p className="text-[11px] text-slate-500">{t('home.heartRec1')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹420</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Comprehensive Cardiac Risk Panel</p>
                                <p className="text-[11px] text-slate-500">{t('home.heartRec2')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹1199</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedHealthGoal === 'diabetes' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 space-y-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-lg text-xs font-bold border border-emerald-500/20">
                            <Activity className="h-3 w-3" />
                            <span>{t('home.diabetesBadge')}</span>
                          </span>
                          <h4 className="text-xl font-bold text-slate-100">{t('home.diabetesTitle')}</h4>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            {t('home.diabetesText')}
                          </p>
                          <ul className="space-y-2 text-sm text-slate-300">
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              <span>{t('home.diabetesPoint1')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              <span>{t('home.diabetesPoint2')}</span>
                            </li>
                          </ul>
                          <div className="pt-2 flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => {
                                setSearchQuery('Glucose');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5"
                            >
                              <span>{t('home.diabetesCta1')}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setSearchQuery('HbA1c');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
                            >
                              {t('home.diabetesCta2')}
                            </button>
                          </div>
                        </div>

                        <div className="lg:col-span-5 bg-slate-950/60 border border-slate-800/80 p-5 rounded-xl space-y-4">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-emerald-400 block">{t('home.recommended')}</span>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Fasting Blood Glucose (Sugar Test)</p>
                                <p className="text-[11px] text-slate-500">{t('home.diabetesRec1')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹120</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Glycated Haemoglobin (HbA1c)</p>
                                <p className="text-[11px] text-slate-500">{t('home.diabetesRec2')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹380</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedHealthGoal === 'immunity' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        <div className="lg:col-span-7 space-y-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-500/10 text-sky-400 rounded-lg text-xs font-bold border border-sky-500/20">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{t('home.immunityBadge')}</span>
                          </span>
                          <h4 className="text-xl font-bold text-slate-100">{t('home.immunityTitle')}</h4>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            {t('home.immunityText')}
                          </p>
                          <ul className="space-y-2 text-sm text-slate-300">
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-sky-450" />
                              <span>{t('home.immunityPoint1')}</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="mt-2 shrink-0 h-1.5 w-1.5 rounded-full bg-sky-450" />
                              <span>{t('home.immunityPoint2')}</span>
                            </li>
                          </ul>
                          <div className="pt-2 flex flex-wrap items-center gap-3">
                            <button
                              onClick={() => {
                                setSearchQuery('Immune');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5"
                            >
                              <span>{t('home.immunityCta1')}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setSearchQuery('CBC');
                                setView('search');
                              }}
                              className="px-4 py-2 bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
                            >
                              {t('home.immunityCta2')}
                            </button>
                          </div>
                        </div>

                        <div className="lg:col-span-5 bg-slate-950/60 border border-slate-800/80 p-5 rounded-xl space-y-4">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-sky-400 block">{t('home.recommended')}</span>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Complete Immunoglobulins Panel</p>
                                <p className="text-[11px] text-slate-500">{t('home.immunityRec1')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹1490</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                              <div>
                                <p className="font-bold text-xs text-slate-200">Inflammatory Markers assay</p>
                                <p className="text-[11px] text-slate-500">{t('home.immunityRec2')}</p>
                              </div>
                              <span className="text-xs font-semibold text-emerald-400 font-mono">₹450</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {/* SEARCH & CATALOG VIEW */}
          {view === 'search' && (
            <motion.div
              key="search"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">{t('search.title')}</h2>
                  <p className="text-slate-400 text-sm mt-1">{t('search.subtitle')}</p>
                </div>

                <div className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl overflow-hidden focus-within:border-emerald-500/50 transition duration-200">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    placeholder={t('search.placeholder')}
                    aria-label={t('search.placeholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent border-none focus:outline-none pl-10 pr-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Category and specimen filters */}
              <div className="flex flex-col sm:flex-row gap-3 -mt-4">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label={t('search.categoryFilter')}
                  className="w-full sm:w-60 bg-slate-900 border border-slate-800 focus:border-emerald-500/50 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none"
                >
                  <option value="">{t('search.allCategories')}</option>
                  {categoryOptions(tests).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
                <select
                  value={specimenFilter}
                  onChange={(e) => setSpecimenFilter(e.target.value)}
                  aria-label={t('search.specimenFilter')}
                  className="w-full sm:w-60 bg-slate-900 border border-slate-800 focus:border-emerald-500/50 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none"
                >
                  <option value="">{t('search.allSpecimens')}</option>
                  {specimenOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </div>

              {/* Health packages, above the individual tests */}
              {filteredPackages.length > 0 && (
                <section aria-label={t('packages.sectionTitle')} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-100">{t('packages.sectionTitle')}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {t('packages.sectionHelp')}{activeOffer && ` ${t('packages.festivalNote')}`}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredPackages.map(pkg => (
                      <PackageCard key={pkg.id} pkg={pkg} highlighted={pkg.id === highlightPackageId} onBook={startPackageBooking} />
                    ))}
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-100 pt-4">{t('packages.testsTitle')}</h3>
                </section>
              )}

              {filteredTests.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTests.map((test) => (
                    <TestCard
                      key={test.id}
                      test={test}
                      onAddToCart={handleAddToCart}
                      isAddedToCart={cart.some(item => item.id === test.id)}
                      onViewDetails={(t) => {
                        setActiveTest(t);
                      }}
                    />
                  ))}
                </div>
              ) : filteredPackages.length === 0 && (
                <div className="text-center py-20 bg-slate-900/20 border border-slate-900 rounded-3xl p-8 max-w-md mx-auto">
                  <FlaskConical className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                  <h4 className="text-slate-300 font-bold">{t('search.emptyTitle')}</h4>
                  <p className="text-sm text-slate-500 mt-2">{t('search.emptyText')}</p>
                </div>
              )}
            </motion.div>
          )}

          {/* CART VIEW */}
          {view === 'cart' && (
            <motion.div
              key="cart"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">{bookingPackage ? t('packages.bookTitle') : t('cart.title')}</h2>
                <p className="text-slate-400 text-sm mt-1">{bookingPackage ? t('packages.bookSubtitle') : t('cart.subtitle')}</p>
              </div>

              {bookingPackage || cart.length > 0 ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  
                  {/* A package is booked on its own: shown instead of the cart, which is kept as it is */}
                  {bookingPackage && (
                    <div className="lg:col-span-7 space-y-4">
                      <div className="bg-slate-900 border border-amber-500/30 p-5 rounded-xl text-slate-100 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/25">
                              <PackageIcon className="h-3 w-3" /> {t('packages.badge')}
                            </span>
                            <h4 className="font-bold text-base text-slate-100 break-words">{bookingPackage.name}</h4>
                            {bookingPackage.description && <p className="text-xs text-slate-400 break-words">{bookingPackage.description}</p>}
                          </div>
                          <button
                            type="button"
                            onClick={() => { setBookingPackage(null); setView('search'); }}
                            aria-label={t('packages.removeFromBooking', { name: bookingPackage.name })}
                            title={t('packages.removeFromBooking', { name: bookingPackage.name })}
                            className="p-2.5 shrink-0 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="h-4.5 w-4.5" />
                          </button>
                        </div>
                        <ul className="space-y-1 text-sm text-slate-300">
                          {bookingPackage.tests.map(test => (
                            <li key={test.id} className="flex items-start gap-2">
                              <FlaskConical className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                              <span className="break-words">{test.testName}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex justify-between items-center px-4 pt-4 border-t border-slate-900 text-sm text-slate-400">
                        <span>{t('packages.regularTotal')}</span>
                        <span className="font-mono line-through">{formatRupees(bookingPackage.regularTotal)}</span>
                      </div>
                      {bookingPackage.savings > 0 && (
                        <div className="flex justify-between items-center px-4 text-sm font-semibold text-amber-300">
                          <span>{t('packages.savingsLine')}</span>
                          <span className="font-mono">-{formatRupees(bookingPackage.savings)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center p-4 border-t border-slate-900 font-bold text-slate-200">
                        <span>{t('packages.packagePrice')}</span>
                        <span className="text-xl text-emerald-400 font-mono">{formatRupees(bookingPackage.packagePrice)}</span>
                      </div>
                      <p className="px-4 text-[11px] text-slate-500">
                        {t('packages.priceFinal')}{cart.length > 0 && ` ${t('packages.cartKept', { count: cart.length })}`}
                      </p>
                    </div>
                  )}

                  {/* Cart catalog */}
                  {!bookingPackage && (
                  <div className="lg:col-span-7 space-y-4">
                    {cart.map((item) => (
                      <div key={item.id} className="flex justify-between items-center bg-slate-900 border border-slate-850 p-4 rounded-xl text-slate-100 gap-4">
                        <div className="space-y-1">
                          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider inline-block">{categoryText(item, t)}</span>
                          <h4 className="font-bold text-sm text-slate-200">{item.testName}</h4>
                          <PriceTag pricing={getCurrentTest(item).pricing} price={item.sellingPrice} size="sm" />
                        </div>
                        <button
                          onClick={() => handleRemoveFromCart(item.id)}
                          aria-label={t('cart.removeItem', { name: item.testName })}
                          title={t('cart.removeItem', { name: item.testName })}
                          className="p-2.5 shrink-0 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    ))}

                    {getCartSavings() > 0 && (
                      <div className="flex justify-between items-center px-4 pt-4 border-t border-slate-900 text-sm font-semibold text-amber-300">
                        <span>{t('cart.savings')}</span>
                        <span className="font-mono">-{formatRupees(getCartSavings())}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center p-4 border-t border-slate-900 font-bold text-slate-200">
                      <span>{t('cart.total')}</span>
                      <span className="text-xl text-emerald-400 font-mono">₹{getCartTotal()}</span>
                    </div>
                  </div>
                  )}

                  {/* Booking formulation block */}
                  <div className="lg:col-span-5 bg-slate-900 border border-slate-800/80 p-6 rounded-2xl space-y-6">
                    <h3 className="text-lg font-bold text-slate-200">{t('cart.scheduleTitle')}</h3>
                    
                    <form onSubmit={handleBookAppointment} className="space-y-4 text-slate-300">
                      {/* 1. Day-by-day Interactive Calendar Card Rail */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          {t('cart.step1')}
                        </label>
                        
                        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mb-3">
                          {getUpcomingDaysList().map((day) => {
                            const isSelected = appointmentDate === day.dateStr;
                            return (
                              <button
                                key={day.dateStr}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                  setAppointmentDate(day.dateStr);
                                  setAppointmentTime('');
                                  fetchSlotsAvailability(day.dateStr);
                                }}
                                className={`p-2 rounded-xl border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/20'
                                    : 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-slate-300'
                                }`}
                              >
                                <span className="text-[11px] font-bold uppercase text-slate-500 leading-none">{day.dayName}</span>
                                <span className="text-sm font-extrabold mt-1 leading-none">{day.dayNumber}</span>
                                <span className="text-[11px] text-slate-400 font-medium mt-1 leading-none">{day.monthName}</span>
                                {day.isToday && (
                                  <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-1 py-0.5 rounded font-sans mt-1">{t('common.today')}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Optional custom date fallback toggle wrapper */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900 pt-2.5 mt-2.5">
                          <label htmlFor="custom-appointment-date" className="text-xs font-bold text-slate-400">{t('cart.customDate')}</label>
                          <input
                            id="custom-appointment-date"
                            type="date"
                            value={appointmentDate}
                            onChange={(e) => {
                              setAppointmentDate(e.target.value);
                              setAppointmentTime('');
                              fetchSlotsAvailability(e.target.value);
                            }}
                            className="bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1 text-xs text-slate-300 focus:outline-none focus:ring-1 focus:ring-emerald-500 w-[140px] font-mono text-center"
                            min={new Date().toISOString().split('T')[0]}
                            required
                          />
                        </div>
                      </div>

                      {/* 2. Beautiful Time Interval Boxes (day-by-day availability) */}
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                          {t('cart.step2')} {loadingSlots && <span className="text-emerald-400 text-[11px] animate-pulse">{t('cart.checkingSlots')}</span>}
                        </label>
                        
                        {!appointmentDate ? (
                          <div className="p-4 bg-slate-950 rounded-xl border border-slate-850/50 text-center text-slate-400 text-sm">
                            {t('cart.pickDateFirst')}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {(slotsAvailability.length > 0 ? slotsAvailability : SLOT_TIMES.map(timeSlot => {
                              const maxSlots = getSlotCapacity(labInfo, appointmentDate, timeSlot);
                              return { timeSlot, bookedCount: 0, maxSlots, remainingSlots: maxSlots };
                            })).map((sl, index) => {
                              const isFrozen = !!(sl.isFrozen || (labInfo?.frozenSlots && (labInfo.frozenSlots.includes(`${appointmentDate}_${sl.timeSlot}`) || labInfo.frozenSlots.includes(sl.timeSlot))));
                              const isSoldOut = sl.remainingSlots === 0 || isFrozen;
                              const isSelected = appointmentTime === sl.timeSlot;
                              
                              const isSlotInPast = (() => {
                                if (!appointmentDate) return false;
                                const now = new Date();
                                const yyyy = now.getFullYear();
                                const mm = String(now.getMonth() + 1).padStart(2, '0');
                                const dd = String(now.getDate()).padStart(2, '0');
                                const todayStr = `${yyyy}-${mm}-${dd}`;
                                
                                if (appointmentDate === todayStr) {
                                  // Patient is looking at today's slots.
                                  const currentMinutes = now.getHours() * 60 + now.getMinutes();
                                  const endMinutes = getSlotEndMinutes(sl.timeSlot);
                                  return currentMinutes >= endMinutes;
                                }
                                return false;
                              })();

                              const isSlotDisabled = isSoldOut || isSlotInPast;
                              
                              return (
                                <button
                                  key={index}
                                  type="button"
                                  disabled={isSlotDisabled}
                                  onClick={() => setAppointmentTime(sl.timeSlot)}
                                  aria-pressed={isSelected}
                                  className={`text-left p-3 rounded-xl border transition-all flex flex-col justify-between relative cursor-pointer ${
                                    isSlotDisabled
                                      ? 'bg-slate-950/40 border-slate-900 text-slate-600 cursor-not-allowed opacity-50'
                                      : isSelected
                                        ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/20 shadow-lg shadow-emerald-500/5'
                                        : 'bg-slate-950 hover:bg-slate-920 border-slate-850 text-slate-300'
                                  }`}
                                >
                                  {isSelected && (
                                    <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                  )}
                                  
                                  <span className="font-bold text-xs text-slate-200 block">
                                    {sl.timeSlot}
                                  </span>
                                  
                                  <div className="mt-2.5 w-full">
                                    {/* Slot Availability Progress line indicator */}
                                    <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden mb-1.5">
                                      <div 
                                        className={`h-full rounded-full transition-all duration-300 ${
                                          isSlotDisabled 
                                            ? 'bg-rose-500/50' 
                                            : sl.remainingSlots <= 2 
                                              ? 'bg-amber-400' 
                                              : 'bg-emerald-500'
                                        }`}
                                        style={{ width: `${(sl.bookedCount / sl.maxSlots) * 100}%` }}
                                      />
                                    </div>
                                    
                                    <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] font-bold">
                                      {isSlotInPast ? (
                                        <span className="text-rose-500/75 uppercase">{t('cart.slotPassed')}</span>
                                      ) : isFrozen ? (
                                        <span className="text-rose-500 uppercase">{t('cart.slotFrozen')}</span>
                                      ) : isSoldOut ? (
                                        <span className="text-rose-500 uppercase">{t('cart.slotFull')}</span>
                                      ) : (
                                        <span className={sl.remainingSlots <= 2 ? 'text-amber-400' : 'text-emerald-400'}>
                                          {t('cart.slotsFree', { count: sl.remainingSlots })}
                                        </span>
                                      )}
                                      <span className="text-slate-500 font-mono">
                                        {t('cart.slotsBooked', { booked: sl.bookedCount, max: sl.maxSlots })}
                                      </span>
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* 3. Choose Visit Preference Option (Home vs Lab) */}
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                          {t('cart.step3')}
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setVisitType('home_visit')}
                            aria-pressed={visitType === 'home_visit'}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              visitType === 'home_visit'
                                ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/20 shadow-md shadow-emerald-500/5'
                                : 'bg-slate-950 hover:bg-slate-920 border-slate-850 text-slate-400'
                            }`}
                          >
                            <span className="font-bold text-sm text-slate-200 block">{t('cart.homeTitle')}</span>
                            <span className="text-xs text-slate-400 mt-1 block leading-normal">{t('cart.homeText')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setVisitType('lab_visit')}
                            aria-pressed={visitType === 'lab_visit'}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              visitType === 'lab_visit'
                                ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/20 shadow-md shadow-emerald-500/5'
                                : 'bg-slate-950 hover:bg-slate-920 border-slate-850 text-slate-400'
                            }`}
                          >
                            <span className="font-bold text-sm text-slate-200 block">{t('cart.labTitle')}</span>
                            <span className="text-xs text-slate-400 mt-1 block leading-normal">{t('cart.labText')}</span>
                          </button>
                        </div>
                      </div>

                      {visitType === 'home_visit' && (
                        <HomeVisitForm details={visitDetails} onChange={setVisitDetails} labPhone={labInfo?.phone} />
                      )}

                      {!token && (
                        <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 rounded-xl flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{t('cart.signInToBook')}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={bookingLoading}
                        className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold rounded-xl transition duration-200 shadow-md shadow-emerald-500/10 "
                      >
                        {bookingLoading ? t('cart.booking') : bookingPackage ? t('packages.bookNow', { price: formatRupees(bookingPackage.packagePrice) }) : t('cart.book')}
                      </button>
                    </form>
                  </div>

                </div>
              ) : (
                <div className="text-center py-20 bg-slate-900/20 border border-slate-900 rounded-3xl p-8 max-w-sm mx-auto">
                  <ShoppingCart className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                  <h4 className="text-slate-300 font-bold">{t('cart.emptyTitle')}</h4>
                  <p className="text-sm text-slate-500 mt-2">{t('cart.emptyText')}</p>
                  <button
                    onClick={() => setView('search')}
                    className="mt-6 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl transition cursor-pointer"
                  >
                    {t('cart.browse')}
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {/* MY BOOKINGS VIEW */}
          {view === 'bookings' && (
            <motion.div
              key="bookings"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">{t('bookings.title')}</h2>
                <p className="text-slate-400 text-sm mt-1">{t('bookings.subtitle')}</p>
              </div>

              {myBookings.length > 0 ? (
                <div className="space-y-6">
                  {myBookings.map((b) => (
                    <div key={b.id} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
                      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-850 pb-4">
                        <div>
                          <p className="text-[11px] text-slate-500 font-mono break-all">{t('bookings.bookingId', { id: b.id })}</p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="h-4 w-4 text-slate-400" />
                              <span className="text-sm font-semibold text-slate-200">{t('bookings.dateAt', { date: formatDate(b.appointmentDate, i18n.language), time: b.appointmentTime })}</span>
                            </div>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                              b.visitType === 'lab_visit'
                                ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            }`}>
                              {b.visitType === 'lab_visit' ? t('bookings.walkIn') : t('bookings.homeCall')}
                            </span>
                          </div>
                        </div>

                        {/* Booking Status Banner */}
                        <div>
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold tracking-wider uppercase rounded-full border ${
                            b.status === 'pending' ? 'bg-slate-800 text-slate-400 border-slate-700' :
                            b.status === 'confirmed' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                            b.status === 'sample_collected' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                            b.status === 'report_uploaded' || b.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 animate-pulse' :
                            'bg-red-500/10 text-rose-400 border-rose-500/20'
                          }`}>
                            <span className="h-2 w-2 rounded-full bg-current" />
                            <span>{t(`status.${b.status}`)}</span>
                          </span>
                        </div>
                      </div>

                      {/* Diagnostic Items & Total Price */}
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                        <div className="space-y-2">
                          {b.package ? (
                            // Package bookings: details from the snapshot saved at booking time. Test lines show no
                            // prices, because the patient paid one package price for all of them.
                            <>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                <PackageIcon className="h-3 w-3" /> {t('packages.badge')}
                              </span>
                              <p className="font-bold text-slate-100 break-words">{b.package.name}</p>
                              <ul className="space-y-1 text-sm text-slate-300 font-medium">
                                {b.package.tests.map(pt => (
                                  <li key={pt.id} className="flex items-center gap-2">
                                    <FlaskConical className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                    <span>{pt.testName}</span>
                                  </li>
                                ))}
                              </ul>
                            </>
                          ) : (
                            <>
                          <p className="text-xs uppercase font-bold text-slate-500 tracking-wider">{t('bookings.panels')}</p>
                          <ul className="space-y-1 text-sm text-slate-300 font-medium">
                            {b.tests.map((t, idx) => (
                              <li key={idx} className="flex items-center gap-2">
                                <FlaskConical className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                                <span>
                                  {t.testName} ({t.originalPrice !== undefined && t.originalPrice > t.sellingPrice && (
                                    <span className="line-through text-slate-500 mr-1">₹{t.originalPrice}</span>
                                  )}₹{t.sellingPrice})
                                </span>
                              </li>
                            ))}
                          </ul>
                            </>
                          )}
                        </div>

                        <div className="text-left md:text-right">
                          <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('bookings.invoice')}</p>
                          <p className="text-lg font-bold text-emerald-400 font-mono">₹{b.totalAmount}</p>
                          {b.package && b.package.regularTotal > b.totalAmount && (
                            <>
                              <p className="text-[11px] text-slate-500">{t('packages.regular')} <span className="line-through font-mono">{formatRupees(b.package.regularTotal)}</span></p>
                              <p className="text-[11px] text-amber-300 font-semibold">{t('packages.saved', { amount: formatRupees(b.package.regularTotal - b.totalAmount) })}</p>
                            </>
                          )}
                          {b.offerName && <p className="text-[11px] text-amber-300 font-semibold">{t('bookings.offerApplied', { offer: b.offerName })}</p>}
                        </div>
                      </div>

                      {/* Call to Actions for Report retrieval */}
                      {b.status === 'report_uploaded' || b.status === 'completed' ? (
                        <div className="pt-4 border-t border-slate-850 flex items-center justify-end gap-3">
                          <button
                            onClick={() => {
                              // Find corresponding report
                              const rep = myReports.find(r => r.bookingId === b.id);
                              if (rep) {
                                setView('reports');
                                setActiveReport(rep);
                              } else {
                                alert(t('bookingAlerts.reportProcessing'));
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold rounded-xl transition cursor-pointer"
                          >
                            <FileText className="h-4 w-4" />
                            <span>{t('bookings.viewReport')}</span>
                          </button>
                        </div>
                      ) : null}

                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 bg-slate-900/20 border border-slate-900 rounded-3xl p-8 max-w-sm mx-auto">
                  <Calendar className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                  <h4 className="text-slate-300 font-bold">{t('bookings.emptyTitle')}</h4>
                  <p className="text-sm text-slate-500 mt-2">{t('bookings.emptyText')}</p>
                </div>
              )}
            </motion.div>
          )}

          {/* MY BIO-REPORTS VIEW */}
          {view === 'reports' && (
            <motion.div
              key="reports"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">{t('reports.title')}</h2>
                <p className="text-slate-400 text-sm mt-1">{t('reports.subtitle')}</p>
              </div>

              {myReports.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {myReports.map((report) => {
                    const bookingId = report.bookingId;
                    const bookingObj = myBookings.find(b => b.id === bookingId);
                    
                    return (
                      <div key={report.id} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between space-y-6">
                        <div className="space-y-3">
                          <div className="flex justify-between items-start">
                            <span className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl shrink-0">
                              <FileText className="h-5 w-5" />
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">{t('reports.fileRef', { id: report.id.slice(0, 8) })}</span>
                          </div>

                          <div>
                            <h4 className="font-bold text-slate-200 break-all">{report.reportFileName}</h4>
                            <p className="text-xs text-slate-400 mt-0.5">{t('reports.uploaded', { date: formatDate(report.uploadedAt, i18n.language) })}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setActiveReport(report)}
                            className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-705 border border-slate-700 text-xs font-semibold rounded-xl text-slate-200 hover:text-white transition cursor-pointer text-center"
                          >
                            {t('reports.open')}
                          </button>
                          
                          {(() => {
                            const reportUrl = getSafeReportUrl(report);
                            if (!reportUrl) return null;
                            return (
                              <a
                                href={reportUrl}
                                download={report.reportFileName}
                                className="p-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition cursor-pointer"
                                title={t('reportViewer.download')}
                                aria-label={t('reportViewer.download')}
                              >
                                <Download className="h-4.5 w-4.5" />
                              </a>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-20 bg-slate-900/20 border border-slate-900 rounded-3xl p-8 max-w-sm mx-auto">
                  <FileText className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                  <h4 className="text-slate-300 font-bold">{t('reports.emptyTitle')}</h4>
                  <p className="text-sm text-slate-500 mt-2">{t('reports.emptyText')}</p>
                </div>
              )}
            </motion.div>
          )}

          {/* ABOUT & COORDINATES VIEW */}
          {view === 'about' && (
            <motion.div
              key="about"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100 font-sans tracking-tight">{t('about.title')}</h2>
                <p className="text-slate-400 text-sm mt-1">{t('about.subtitle')}</p>
              </div>

              {labInfo ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                  {/* Left Column - Lab Specs card */}
                  <div className="lg:col-span-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between space-y-6">
                    <div className="space-y-5">
                      <div>
                        <span className="text-[11px] uppercase font-bold text-emerald-400 font-mono tracking-wider">{t('about.official')}</span>
                        <h3 className="text-xl font-extrabold text-slate-100 font-sans mt-0.5">{labInfo.labName}</h3>
                      </div>

                      <div className="space-y-4 text-sm text-slate-300">
                        <div className="flex gap-2.5">
                          <MapPin className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-slate-200">{t('about.address')}</p>
                            <p className="text-slate-400 mt-1 leading-normal">{labInfo.address}</p>
                          </div>
                        </div>

                        <div className="flex gap-2.5">
                          <Phone className="h-5 w-5 text-teal-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-slate-200">{t('about.hotline')}</p>
                            <p className="text-slate-400 mt-1 leading-normal">{labInfo.phone}</p>
                            <p className="text-[11px] text-slate-500 font-mono break-all">{t('about.email', { email: labInfo.email })}</p>
                          </div>
                        </div>

                        <div className="flex gap-2.5">
                          <Clock className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-slate-200">{t('about.hours')}</p>
                            <p className="text-slate-400 mt-1 leading-normal">{labInfo.openingHours}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2">
                      <a
                        href={labInfo.googleMapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition shadow-lg shadow-emerald-500/10 cursor-pointer"
                      >
                        <Map className="h-4 w-4" />
                        <span>{t('about.navigate')}</span>
                      </a>
                      <p className="text-[9px] text-center text-slate-500 mt-2 font-mono">
                        LAT: {labInfo.latitude.toFixed(4)} • LNG: {labInfo.longitude.toFixed(4)}
                      </p>
                    </div>
                  </div>

                  {/* Right Column - Map viewport */}
                  <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[400px] shadow-xl relative">
                    <LabMap labInfo={labInfo} />
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center bg-slate-900 border border-slate-800 rounded-2xl">
                  <RefreshCw className="h-8 w-8 text-slate-600 animate-spin mx-auto mb-3" />
                  <p className="text-sm text-slate-500">{t('about.loading')}</p>
                </div>
              )}
            </motion.div>
          )}

          {/* AUTHENTICATION LOGIN / FORGOT PASSWORD / RESET PASSWORD */}
          {view === 'login' && (
            <motion.div
              key="login"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-md mx-auto"
            >
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl space-y-6 shadow-2xl">
                
                {/* 1. STAGE: LOGIN */}
                {loginStage === 'login' && (
                  <>
                    <div className="text-center">
                      <Activity className="h-10 w-10 text-emerald-400 mx-auto mb-3" />
                      <h3 className="text-2xl font-bold text-slate-100 font-sans">{t('auth.loginTitle')}</h3>
                      <p className="text-sm text-slate-400 mt-1">{t('auth.loginSubtitle')}</p>
                    </div>

                    {authError && !googleStepActive && (
                      <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-start gap-2">
                        <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                        <span>{authError}</span>
                      </div>
                    )}

                    <GoogleAuthPanel
                      onSignedIn={finishSignIn}
                      onStepActiveChange={setGoogleStepActive}
                      onForgotPassword={(email) => {
                        setForgotEmailOrPhone(email);
                        if (view === 'login') {
                          setLoginStage('forgot');
                          setAuthError('');
                          setForgotSuccessMessage('');
                        } else {
                          openForgotOnLogin.current = true;
                          setView('login');
                        }
                      }}
                    />

                    {!googleStepActive && (<>
                    {/* OR Option Selector (Email vs Mobile Number) */}
                    <div className="space-y-2">
                      <p className="block text-[11px] font-bold uppercase tracking-widest text-slate-500">{t('auth.loginMethod')}</p>
                      <div className="grid grid-cols-2 bg-slate-950 p-1 rounded-xl border border-slate-850">
                        <button
                          type="button"
                          onClick={() => {
                            setLoginMethod('email');
                            setAuthError('');
                          }}
                          aria-pressed={loginMethod === 'email'}
                          className={`py-2.5 text-sm font-bold rounded-lg transition-all cursor-pointer ${
                            loginMethod === 'email'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {t('auth.methodEmail')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLoginMethod('phone');
                            setAuthError('');
                          }}
                          aria-pressed={loginMethod === 'phone'}
                          className={`py-2.5 text-sm font-bold rounded-lg transition-all cursor-pointer ${
                            loginMethod === 'phone'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {t('auth.methodPhone')}
                        </button>
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const idVal = (e.currentTarget.elements.namedItem('emailOrPhone') as HTMLInputElement).value;
                        const pass = (e.currentTarget.elements.namedItem('password') as HTMLInputElement).value;
                        handleLogin(e, { email: idVal, pass });
                      }}
                      className="space-y-4 text-slate-300"
                    >
                      <div>
                        {loginMethod === 'email' ? (
                          <>
                            <label htmlFor="login-identifier" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.email')}</label>
                            <input
                              id="login-identifier"
                              name="emailOrPhone"
                              type="email"
                              autoComplete="email"
                              placeholder={t('auth.emailPlaceholder')}
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                              required
                            />
                          </>
                        ) : (
                          <>
                            <label htmlFor="login-identifier" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.phone')}</label>
                            <input
                              id="login-identifier"
                              name="emailOrPhone"
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              placeholder="9999999999"
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                              required
                            />
                          </>
                        )}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-400">{t('auth.password')}</label>
                          <button
                            type="button"
                            onClick={() => {
                              setLoginStage('forgot');
                              setAuthError('');
                            }}
                            className="text-sm text-emerald-400 hover:text-emerald-350 hover:underline font-semibold cursor-pointer"
                          >
                            {t('auth.forgot')}
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            id="login-password"
                            name="password"
                            autoComplete="current-password"
                            type={showPatientPassword ? "text" : "password"}
                            placeholder="••••••••••••"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-4 pr-11 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPatientPassword(!showPatientPassword)}
                            aria-label={showPatientPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer flex items-center justify-center"
                          >
                            {showPatientPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-sm font-bold rounded-xl transition duration-200 shadow-md cursor-pointer hover:scale-[1.01] active:scale-95"
                      >
                        {authLoading ? t('auth.verifying') : t('auth.login')}
                      </button>
                    </form>

                    <div className="text-center pt-2 text-sm text-slate-400">
                      <span>{t('auth.noAccount')}</span>
                      <button onClick={() => setView('register')} className="text-emerald-400 font-semibold hover:underline cursor-pointer">{t('auth.registerLink')}</button>
                    </div>
                    </>)}
                  </>
                )}

                {/* 2. STAGE: FORGOT PASSWORD */}
                {loginStage === 'forgot' && (
                  <>
                    <div className="text-center">
                      <Lock className="h-10 w-10 text-emerald-400 mx-auto mb-3" />
                      <h3 className="text-2xl font-bold text-slate-100 font-sans">{t('auth.forgotTitle')}</h3>
                      <p className="text-sm text-slate-400 mt-1">{t('auth.forgotSubtitle')}</p>
                    </div>

                    {authError && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
                        <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                        <span>{authError}</span>
                      </div>
                    )}

                    {forgotSuccessMessage ? (
                      <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs space-y-2 text-center">
                        <CheckCircle className="h-8 w-8 text-emerald-400 mx-auto mb-2" />
                        <p className="font-semibold text-slate-200">{t('auth.forgotSuccessTitle')}</p>
                        <p className="text-slate-300 text-sm leading-relaxed">{forgotSuccessMessage}</p>
                        <p className="text-xs text-slate-400">{t('auth.forgotSuccessHint')}</p>
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const targetVal = (e.currentTarget.elements.namedItem('forgotEmailOrPhone') as HTMLInputElement).value;
                          handleForgotPassword(e, targetVal);
                        }}
                        className="space-y-4 text-slate-300"
                      >
                        <div>
                          <label htmlFor="forgot-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.email')}</label>
                          <input
                            id="forgot-email"
                            name="forgotEmailOrPhone"
                            type="email"
                            autoComplete="email"
                            defaultValue={forgotEmailOrPhone}
                            placeholder={t('auth.forgotEmailPlaceholder')}
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-505 transition-colors"
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={authLoading}
                          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition duration-200 shadow-md cursor-pointer hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2"
                        >
                          {authLoading ? (
                            <>
                              <RefreshCw className="animate-spin h-4 w-4" />
                              <span>{t('auth.sendingReset')}</span>
                            </>
                          ) : (
                            t('auth.sendReset')
                          )}
                        </button>
                      </form>
                    )}

                    <div className="text-center pt-2 text-xs">
                      <button 
                        onClick={() => {
                          setLoginStage('login');
                          setAuthError('');
                          setForgotSuccessMessage('');
                        }} 
                        className="text-sm text-slate-400 hover:text-slate-200 font-semibold cursor-pointer"
                      >
                        {t('auth.backToLogin')}
                      </button>
                    </div>
                  </>
                )}

                {/* 3. STAGE: TOKENS RESET PASSWORD VIEW */}
                {loginStage === 'reset-password-view' && (
                  <>
                    <div className="text-center">
                      <Lock className="h-10 w-10 text-emerald-400 mx-auto mb-3" />
                      <h3 className="text-2xl font-bold text-slate-100 font-sans">{t('auth.resetTitle')}</h3>
                      <p className="text-sm text-slate-400 mt-1">{t('auth.resetSubtitle')}</p>
                    </div>

                    {tokenValidating && (
                      <div className="p-6 text-center space-y-3">
                        <RefreshCw className="animate-spin h-8 w-8 text-emerald-400 mx-auto" />
                        <p className="text-sm text-slate-400 font-medium">{t('auth.validatingLink')}</p>
                      </div>
                    )}

                    {!tokenValidating && tokenValid === false && (
                      <div className="space-y-4">
                        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
                          <AlertCircle className="h-4.5 w-4.5 shrink-0 text-red-00" />
                          <span className="font-semibold">{authError || t('auth.linkInvalid')}</span>
                        </div>
                        <p className="text-sm text-slate-400 text-center leading-relaxed">{t('auth.linkInvalidHelp')}</p>
                        
                        <button
                          onClick={() => {
                            setLoginStage('forgot');
                            setResetToken(null);
                            setTokenValid(null);
                            setAuthError('');
                            setForgotSuccessMessage('');
                            const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
                            window.history.pushState({path:newUrl}, '', newUrl);
                          }}
                          className="w-full py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-center text-sm font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          {t('auth.requestNewLink')}
                        </button>
                      </div>
                    )}

                    {!tokenValidating && tokenValid === true && (
                      <>
                        {authError && (
                          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-center gap-2">
                            <AlertCircle className="h-4.5 w-4.5 shrink-0" />
                            <span>{authError}</span>
                          </div>
                        )}

                        <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-850 text-xs text-slate-400 flex flex-col gap-1">
                          <div>
                            {t('auth.resettingFor')}<span className="font-semibold text-emerald-400 font-mono text-xs break-all">{tokenEmail}</span>
                          </div>
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const pass = (e.currentTarget.elements.namedItem('newPass') as HTMLInputElement).value;
                            const confirmPass = (e.currentTarget.elements.namedItem('confirmPass') as HTMLInputElement).value;
                            handleResetPasswordSubmit(e, pass, confirmPass);
                          }}
                          className="space-y-4 text-slate-300"
                        >
                          <div>
                            <label htmlFor="reset-new" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.newPassword')}</label>
                            <input
                              id="reset-new"
                              name="newPass"
                              type="password"
                              autoComplete="new-password"
                              minLength={8}
                              placeholder={t('auth.newPasswordPlaceholder')}
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                              required
                            />
                          </div>

                          <div>
                            <label htmlFor="reset-confirm" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.confirmPassword')}</label>
                            <input
                              id="reset-confirm"
                              name="confirmPass"
                              type="password"
                              autoComplete="new-password"
                              minLength={8}
                              placeholder={t('auth.confirmPasswordPlaceholder')}
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                              required
                            />
                          </div>

                          {/* Strong Password Rules Checklist Panel */}
                          <div className="p-3 bg-slate-950/40 rounded-xl border border-slate-850 text-xs text-slate-400 space-y-1">
                            <div className="font-bold text-slate-300 uppercase tracking-wider text-[11px] mb-1">{t('auth.rulesTitle')}</div>
                            <div>{t('auth.rule1')}</div>
                            <div>{t('auth.rule2')}</div>
                            <div>{t('auth.rule3')}</div>
                            <div>{t('auth.rule4')}</div>
                            <div>{t('auth.rule5')}</div>
                          </div>

                          <button
                            type="submit"
                            disabled={authLoading}
                            className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-sm font-bold rounded-xl transition duration-200 shadow-md cursor-pointer hover:scale-[1.01] active:scale-95 flex items-center justify-center gap-2"
                          >
                            {authLoading ? (
                              <>
                                <RefreshCw className="animate-spin h-4 w-4" />
                                <span>{t('auth.resetting')}</span>
                              </>
                            ) : (
                              t('auth.resetSubmit')
                            )}
                          </button>
                        </form>
                      </>
                    )}

                    <div className="text-center pt-2 text-xs">
                      <button 
                        type="button"
                        onClick={() => {
                          setLoginStage('login');
                          setResetToken(null);
                          setTokenValid(null);
                          setAuthError('');
                          setForgotSuccessMessage('');
                          const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
                          window.history.pushState({path:newUrl}, '', newUrl);
                        }} 
                        className="text-sm text-slate-400 hover:text-slate-200 font-semibold cursor-pointer"
                      >
                        {t('auth.cancelReturn')}
                      </button>
                    </div>
                  </>
                )}

              </div>
            </motion.div>
          )}

          {/* AUTHENTICATION REGISTER */}
          {view === 'register' && (
            <motion.div
              key="register"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="max-w-md mx-auto"
            >
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl space-y-6 shadow-2xl">
                <div className="text-center">
                  <Activity className="h-10 w-10 text-emerald-400 mx-auto mb-3" />
                  <h3 className="text-2xl font-bold text-slate-100 font-sans">{t('auth.registerTitle')}</h3>
                  <p className="text-sm text-slate-400 mt-1">{t('auth.registerSubtitle')}</p>
                </div>

                {authError && !googleStepActive && (
                  <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                    {authError}
                  </div>
                )}

                <GoogleAuthPanel
                  onSignedIn={finishSignIn}
                  onStepActiveChange={setGoogleStepActive}
                  onForgotPassword={(email) => {
                    setForgotEmailOrPhone(email);
                    if (view === 'login') {
                      setLoginStage('forgot');
                      setAuthError('');
                      setForgotSuccessMessage('');
                    } else {
                      openForgotOnLogin.current = true;
                      setView('login');
                    }
                  }}
                />

                {!googleStepActive && (<>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    const registerForm = {
                      name: fd.get('name') as string,
                      email: fd.get('email') as string,
                      pass: fd.get('password') as string,
                      phone: fd.get('phone') as string,
                      address: fd.get('address') as string,
                    };
                    handleRegister(e, registerForm);
                  }}
                  className="space-y-4"
                >
                  <div className="text-slate-300 text-sm space-y-3.5">
                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.fullName')}</label>
                      <input id="reg-name" name="name" type="text" autoComplete="name" placeholder={t('auth.fullNamePlaceholder')} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500" required />
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.regEmail')}</label>
                      <input id="reg-email" name="email" type="email" autoComplete="email" placeholder={t('auth.forgotEmailPlaceholder')} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500" required />
                    </div>

                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.contactPhone')}</label>
                      <input id="reg-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder={t('auth.phonePlaceholder')} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500" required />
                    </div>

                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.regPassword')}</label>
                      <input id="reg-password" name="password" type="password" autoComplete="new-password" placeholder={t('auth.regPasswordPlaceholder')} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500" required />
                    </div>

                    <div>
                      <label htmlFor="reg-address" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.address')}</label>
                      <input id="reg-address" name="address" type="text" autoComplete="street-address" placeholder={t('auth.addressPlaceholder')} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-500" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-sm font-extrabold rounded-xl transition duration-200 mt-2 cursor-pointer"
                  >
                    {authLoading ? t('auth.registering') : t('auth.registerSubmit')}
                  </button>
                </form>

                <div className="text-center text-sm text-slate-400 pt-2">
                  <span>{t('auth.haveAccount')}</span>
                  <button onClick={() => setView('login')} className="text-emerald-400 font-semibold hover:underline cursor-pointer">{t('auth.loginLink')}</button>
                </div>
                </>)}
              </div>
            </motion.div>
          )}

          {/* HIDDEN ADMIN ENTRANCE ROUTER */}
          {view === 'admin-login' && (
            <motion.div
              key="admin-login"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md mx-auto"
            >
              <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl space-y-6 shadow-2xl">
                {adminLoginStage === 'forgot' ? (
                  <div className="space-y-4">
                    <div className="text-center">
                      <Lock className="h-10 w-10 text-amber-450 mx-auto mb-3" />
                      <h3 className="text-2xl font-bold text-slate-100 font-sans">{t('auth.adminRecoveryTitle')}</h3>
                      <p className="text-sm text-slate-400 mt-1">{t('auth.adminRecoverySubtitle')}</p>
                    </div>

                    {authError && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs">
                        {authError}
                      </div>
                    )}

                    {forgotSuccessMessage ? (
                      <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-450 rounded-xl text-xs space-y-2.5 text-center">
                        <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto" />
                        <p className="font-semibold leading-relaxed">{forgotSuccessMessage}</p>
                        <button
                          onClick={() => {
                            setAdminLoginStage('login');
                            setForgotSuccessMessage('');
                          }}
                          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold rounded-lg text-xs mt-2 transition cursor-pointer"
                        >
                          {t('auth.backToAdminLogin')}
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const emailVal = (e.currentTarget.elements.namedItem('forgotEmail') as HTMLInputElement).value;
                          handleForgotPassword(e, emailVal);
                        }}
                        className="space-y-4"
                      >
                        <div>
                          <label htmlFor="admin-forgot-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.adminEmail')}</label>
                          <input
                            id="admin-forgot-email"
                            name="forgotEmail"
                            type="email"
                            placeholder="admin@yadavhealth.com"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-400 transition-colors"
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={authLoading}
                          className="w-full py-3 bg-amber-500 hover:bg-amber-450 disabled:opacity-50 text-slate-950 text-sm font-extrabold rounded-xl transition duration-200 cursor-pointer shadow-lg"
                        >
                          {authLoading ? t('auth.adminSending') : t('auth.adminRequest')}
                        </button>

                        <div className="text-center pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setAdminLoginStage('login');
                              setAuthError('');
                            }}
                            className="text-sm text-slate-400 hover:text-slate-200 hover:underline cursor-pointer"
                          >
                            {t('auth.returnToLogin')}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="text-center">
                      <Lock className="h-10 w-10 text-amber-400 mx-auto mb-3" />
                      <h3 className="text-2xl font-bold text-slate-100 font-sans">{t('auth.adminTitle')}</h3>
                      <p className="text-sm text-slate-400 mt-1">{t('auth.adminSubtitle')}</p>
                    </div>

                    {authError && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-xs">
                        {authError}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        const email = (e.currentTarget.elements.namedItem('email') as HTMLInputElement).value;
                        const pass = (e.currentTarget.elements.namedItem('password') as HTMLInputElement).value;
                        handleLogin(e, { email, pass }, true);
                      }}
                      className="space-y-4"
                    >
                      <div className="space-y-3.5 text-slate-300">
                        <div>
                          <label htmlFor="admin-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{t('auth.adminEmailLabel')}</label>
                          <input id="admin-email" name="email" type="email" autoComplete="username" placeholder="admin@yadavhealth.com" className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-400" required />
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                            <label htmlFor="admin-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-400">{t('auth.adminPassword')}</label>
                            <button
                              type="button"
                              onClick={() => {
                                setAdminLoginStage('forgot');
                                setAuthError('');
                              }}
                              className="text-sm text-amber-450 hover:text-amber-400 hover:underline font-semibold cursor-pointer"
                            >
                              {t('auth.forgot')}
                            </button>
                          </div>
                          <div className="relative">
                            <input
                              id="admin-password"
                              name="password"
                              autoComplete="current-password"
                              type={showAdminPassword ? "text" : "password"}
                              placeholder="••••••••••••"
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-4 pr-11 py-2.5 text-sm focus:outline-none focus:border-amber-400 transition-colors"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setShowAdminPassword(!showAdminPassword)}
                              aria-label={showAdminPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer flex items-center justify-center"
                            >
                              {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-sm font-extrabold rounded-xl transition duration-200 cursor-pointer"
                      >
                        {authLoading ? t('auth.verifying') : t('auth.adminSubmit')}
                      </button>
                    </form>
                  </>
                )}

                <div className="text-center pt-2">
                  <button onClick={() => { setView('home'); setAdminLoginStage('login'); setAuthError(''); }} className="text-slate-400 hover:text-slate-200 text-sm underline cursor-pointer">{t('auth.backToPatient')}</button>
                </div>
              </div>
            </motion.div>
          )}

          {/* SECURE ADMIN CONTROL DASHBOARD PANEL */}
          {view === 'admin-dashboard' && (
            <motion.div
              key="admin-dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              {user?.role !== 'admin' ? (
                <div className="p-8 bg-red-950/20 border border-red-500/20 text-center rounded-3xl max-w-sm mx-auto space-y-4">
                  <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
                  <h4 className="font-bold text-slate-200">{t('admin.missingTitle')}</h4>
                  <p className="text-sm text-slate-400">{t('admin.missingText')}</p>
                  <button onClick={() => setView('admin-login')} className="px-5 py-2.5 bg-slate-900 text-slate-200 text-sm font-semibold rounded-lg cursor-pointer">{t('admin.goToLogin')}</button>
                </div>
              ) : (
                <div className="space-y-8">
                  
                  {/* Dashboard header */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-900 pb-6">
                    <div>
                      <h2 className="text-2xl font-black text-slate-100 font-sans tracking-tight">{t('admin.title')}</h2>
                      <p className="text-slate-400 text-sm mt-1">{t('admin.subtitle')}</p>
                    </div>

                    <div className="flex items-center gap-3.5">
                      <button
                        onClick={() => {
                          setTestToEdit(undefined);
                          setIsTestFormOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-4.5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold rounded-xl transition cursor-pointer"
                      >
                        <PlusCircle className="h-4 w-4" />
                        <span>{t('admin.addTest')}</span>
                      </button>

                      <button
                        onClick={fetchAdminDashboardData}
                        className="p-2.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-850 transition"
                        title={t('admin.refresh')}
                        aria-label={t('admin.refresh')}
                      >
                        <RefreshCw className="h-4.5 w-4.5" />
                      </button>
                    </div>
                  </div>

                  {/* System Notifications banner */}
                  {adminMessage && (
                    <div role="status" className="p-4 bg-emerald-950/40 border border-emerald-900/60 rounded-xl text-emerald-400 text-sm flex items-center justify-between gap-3">
                      <span>{adminMessage}</span>
                      <button onClick={() => setAdminMessage('')} className="shrink-0 font-bold hover:text-white text-xs uppercase cursor-pointer">{t('common.dismiss')}</button>
                    </div>
                  )}

                  {/* Operational indicators grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                    
                    <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl space-y-2">
                      <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.statTests')}</p>
                      <div className="flex items-baseline justify-between">
                        <p className="text-2xl font-black text-slate-100 font-mono">{tests.length}</p>
                        <span className="text-[10px] px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 rounded">{t('admin.statActive')}</span>
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl space-y-2">
                      <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.statBookings')}</p>
                      <div className="flex items-baseline justify-between">
                        <p className="text-2xl font-black text-slate-100 font-mono">{adminBookings.length}</p>
                        <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/10 text-amber-400 rounded">{t('admin.statDiagnostic')}</span>
                      </div>
                    </div>

                    <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl space-y-2">
                      <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.statPending')}</p>
                      <div className="flex items-baseline justify-between">
                        <p className="text-2xl font-black text-amber-400 font-mono">
                          {adminBookings.filter(b => b.status === 'pending').length}
                        </p>
                        <span className="text-[10px] px-1.5 py-0.5 bg-blue-500/10 text-blue-400 rounded">{t('admin.statAwaiting')}</span>
                      </div>
                    </div>

                    {/* Highly relevant clinical internal pricing statistics */}
                    <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl space-y-2">
                      <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.statSales')}</p>
                      <div className="flex items-baseline justify-between">
                        <p className="text-2xl font-black text-emerald-400 font-mono">
                          ₹{adminBookings.reduce((acc, curr) => acc + curr.totalAmount, 0)}
                        </p>
                        <span className="text-[10px] text-slate-500 italic">{t('admin.statProjected')}</span>
                      </div>
                    </div>
                  </div>

                  {/* PRIMARY VIEWPORTS COLLAPSIBLE TABS (MANAGEMENT AREA) */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 lg:grid-cols-7 gap-2 border-b border-slate-900 pb-3 w-full">
                    <button
                      onClick={() => setAdminSubTab('orders')}
                      aria-pressed={adminSubTab === 'orders'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'orders'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <Database className="h-3.5 w-3.5" />
                      <span>{t('admin.tabOrders')}</span>
                    </button>

                    <button
                      onClick={() => setAdminSubTab('tests')}
                      aria-pressed={adminSubTab === 'tests'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'tests'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      <span>{t('admin.tabTests')}</span>
                    </button>

                    <button
                      onClick={() => setAdminSubTab('analytics')}
                      aria-pressed={adminSubTab === 'analytics'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'analytics'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span>{t('admin.tabAnalytics')}</span>
                    </button>

                    <button
                      onClick={() => setAdminSubTab('location')}
                      aria-pressed={adminSubTab === 'location'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'location'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{t('admin.tabLocation')}</span>
                    </button>

                    <button
                      onClick={() => setAdminSubTab('patients')}
                      aria-pressed={adminSubTab === 'patients'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'patients'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>{t('admin.tabPatients')}</span>
                    </button>

                    <button
                      onClick={() => setAdminSubTab('offers')}
                      aria-pressed={adminSubTab === 'offers'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'offers'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{t('admin.tabOffers')}</span>
                    </button>

                    <button
                      onClick={() => setAdminSubTab('packages')}
                      aria-pressed={adminSubTab === 'packages'}
                      className={`px-3 py-2.5 text-xs font-extrabold rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 w-full text-center ${
                        adminSubTab === 'packages'
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/10'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-850'
                      }`}
                    >
                      <PackageIcon className="h-3.5 w-3.5" />
                      <span>{t('admin.tabPackages')}</span>
                    </button>
                  </div>

                  <div className="space-y-8">
                    
                    {/* 1. ORDERS AND ACTIVE SLOTS BOOKING TAB */}
                    {adminSubTab === 'orders' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        
                        {/* Bookings table */}
                        <div className="lg:col-span-8 bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl space-y-4">
                          <div className="px-6 py-4 bg-slate-950/40 border-b border-slate-850 flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-bold text-slate-200 text-sm">{t('admin.ordersTitle')}</h3>
                            <span className="text-[11px] text-slate-500 font-mono">{t('admin.ordersHint')}</span>
                          </div>

                          <div className="overflow-x-auto text-xs text-slate-350">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-slate-850 bg-slate-950/20 text-slate-500 font-bold uppercase tracking-wider">
                                  <th className="p-4">{t('admin.colRef')}</th>
                                  <th className="p-4">{t('admin.colPatient')}</th>
                                  <th className="p-4">{t('admin.colPanels')}</th>
                                  <th className="p-4">{t('admin.colDateTime')}</th>
                                  <th className="p-4">{t('admin.colPrice')}</th>
                                  <th className="p-4">{t('admin.colStatus')}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-850">
                                {adminBookings.map((bk) => (
                                  <tr key={bk.id} className="hover:bg-slate-850/10 transition-all font-medium">
                                    <td className="p-4 font-mono text-slate-400">{bk.id.slice(0, 7)}</td>
                                    <td className="p-4">
                                      <div className="space-y-0.5">
                                        <p className="font-bold text-slate-200">{bk.patientName}</p>
                                        <p className="text-[10px] text-slate-500">{bk.patientEmail}</p>
                                        <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase ${
                                          bk.visitType === 'lab_visit'
                                            ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/20'
                                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                                        }`}>
                                          {bk.visitType === 'lab_visit' ? t('admin.labWalkIn') : t('admin.homeCollection')}
                                        </span>
                                        {bk.visitType !== 'lab_visit' && (() => {
                                          const profile = adminPatients.find(p => p.id === bk.patientId);
                                          return (
                                            <VisitDetailsPanel
                                              phone={bk.contactPhone || profile?.phone}
                                              address={bk.visitAddress || profile?.address}
                                              area={bk.visitArea}
                                              pincode={bk.visitPincode}
                                              landmark={bk.visitLandmark}
                                              location={bk.visitLocation}
                                              nearby={findNearbyVisit(bk, adminBookings)}
                                            />
                                          );
                                        })()}
                                      </div>
                                    </td>
                                    <td className="p-4">
                                      {/* Package bookings: the details come from the snapshot saved when the patient booked */}
                                      {bk.package && (
                                        <div className="mb-1 space-y-0.5">
                                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                            <PackageIcon className="h-2.5 w-2.5" /> {t('admin.packageBadge')}
                                          </span>
                                          <p className="font-bold text-slate-200 max-w-[180px] break-words">{bk.package.name}</p>
                                        </div>
                                      )}
                                      <p className="truncate max-w-[160px]" title={bk.tests.map(x=>x.testName).join(', ')}>
                                        {bk.tests.map(x => x.testName).join(', ')}
                                      </p>
                                      {bk.package && (
                                        <details className="mt-1 text-[10px]">
                                          <summary className="cursor-pointer text-amber-300 font-semibold select-none">{t('admin.packageDetails')}</summary>
                                          <table className="mt-1.5 w-full min-w-[220px]">
                                            <thead className="text-slate-500 uppercase tracking-wider text-[9px]">
                                              <tr><th className="py-1 pr-2">{t('admin.packageColTest')}</th><th className="py-1 pr-2">{t('admin.packageColRegular')}</th><th className="py-1">{t('admin.packageColShare')}</th></tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-850">
                                              {bk.package.tests.map(pt => (
                                                <tr key={pt.id}>
                                                  <td className="py-1 pr-2 text-slate-300">{pt.testName}</td>
                                                  <td className="py-1 pr-2 font-mono text-slate-500">{formatRupees(pt.regularPrice)}</td>
                                                  <td className="py-1 font-mono text-emerald-400">{formatRupees(pt.packageShare)}</td>
                                                </tr>
                                              ))}
                                              <tr className="font-bold">
                                                <td className="py-1 pr-2 text-slate-300">{t('admin.packageTotal')}</td>
                                                <td className="py-1 pr-2 font-mono text-slate-500">{formatRupees(bk.package.regularTotal)}</td>
                                                <td className="py-1 font-mono text-emerald-400">{formatRupees(bk.package.packagePrice)}</td>
                                              </tr>
                                            </tbody>
                                          </table>
                                        </details>
                                      )}
                                    </td>
                                    <td className="p-4 whitespace-nowrap">
                                      <p className="font-semibold text-slate-200">{bk.appointmentDate}</p>
                                      <p className="text-[10px] text-slate-500">{bk.appointmentTime}</p>
                                      {/* Dynamic Real-time Slot Capacity Tracker for Admin */}
                                      {(() => {
                                        const sameDayAndSlotBookings = adminBookings.filter(
                                          b => b.appointmentDate === bk.appointmentDate && 
                                               b.appointmentTime === bk.appointmentTime && 
                                               b.status !== 'cancelled'
                                        );
                                        const countBooked = sameDayAndSlotBookings.length;
                                        const maxLimit = getSlotCapacity(labInfo, bk.appointmentDate, bk.appointmentTime);
                                        const remainingSlots = Math.max(0, maxLimit - countBooked);
                                        return (
                                          <div className="mt-1.5 flex items-center gap-1.5 select-none">
                                            <span className={`inline-block w-1.5 h-1.5 rounded-full ${
                                              remainingSlots === 0 
                                                ? 'bg-rose-500 animate-pulse' 
                                                : remainingSlots <= 1 
                                                  ? 'bg-amber-400' 
                                                  : 'bg-emerald-500'
                                            }`} />
                                            <span className="text-[9px] text-slate-400 font-bold tracking-tight">
                                              {t('admin.filled', { booked: countBooked, max: maxLimit, remaining: remainingSlots })}
                                            </span>
                                          </div>
                                        );
                                      })()}
                                    </td>
                                    <td className="p-4 font-mono font-bold text-emerald-400">
                                      ₹{bk.totalAmount}
                                      {bk.package && <p className="text-[10px] font-normal text-slate-500 line-through">{formatRupees(bk.package.regularTotal)}</p>}
                                    </td>
                                    <td className="p-4">
                                      <div className="flex flex-col gap-1.5 min-w-[125px]">
                                        <select
                                          aria-label={t('admin.colStatus')}
                                          value={bk.status}
                                          onChange={(e) => handleUpdateBookingStatus(bk.id, e.target.value)}
                                          className={`px-2 py-1 text-[11px] font-semibold tracking-wide border rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-slate-950 text-slate-100 ${
                                            bk.status === 'pending' ? 'text-slate-400 border-slate-800' :
                                            bk.status === 'confirmed' ? 'text-amber-400 border-amber-900/40' :
                                            bk.status === 'sample_collected' ? 'text-blue-400 border-blue-900/40' :
                                            bk.status === 'report_uploaded' || bk.status === 'completed' ? 'text-emerald-400 border-emerald-950 bg-slate-950' :
                                            'text-rose-450 border-rose-900/40'
                                          }`}
                                        >
                                          <option value="pending">{t('admin.optPending')}</option>
                                          <option value="confirmed">{t('admin.optConfirmed')}</option>
                                          <option value="sample_collected">{t('admin.optSample')}</option>
                                          <option value="report_uploaded">{t('admin.optReport')}</option>
                                          <option value="completed">{t('admin.optCompleted')}</option>
                                          <option value="cancelled">{t('admin.optCancelled')}</option>
                                        </select>
 
                                        {bk.status === 'pending' && (
                                          <div className="space-y-1.5 select-none text-center">
                                            {(() => {
                                              const sameDayAndSlotBookings = adminBookings.filter(
                                                b => b.appointmentDate === bk.appointmentDate && 
                                                     b.appointmentTime === bk.appointmentTime && 
                                                     b.status !== 'cancelled'
                                              );
                                              const countBooked = sameDayAndSlotBookings.length;
                                              const remainingSlots = Math.max(0, getSlotCapacity(labInfo, bk.appointmentDate, bk.appointmentTime) - countBooked);
                                              return (
                                                <div className={`px-1.5 py-0.5 rounded text-[9px] font-bold border leading-tight ${
                                                  remainingSlots === 0 
                                                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' 
                                                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                                }`}>
                                                  {remainingSlots === 0 ? t('admin.fullyBooked') : t('admin.freeToAccept', { count: remainingSlots })}
                                                </div>
                                              );
                                            })()}
                                            <div className="flex gap-1">
                                              <button
                                                onClick={() => handleUpdateBookingStatus(bk.id, 'confirmed')}
                                                className="flex-1 py-1.5 bg-emerald-500/20 border border-emerald-500/30 hover:bg-emerald-500 hover:text-slate-950 text-[10px] font-bold text-emerald-400 rounded transition cursor-pointer"
                                              >
                                                {t('admin.accept')}
                                              </button>
                                              <button
                                                onClick={() => handleUpdateBookingStatus(bk.id, 'cancelled')}
                                                className="flex-1 py-1.5 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500 hover:text-white text-[10px] font-medium text-rose-400 rounded transition cursor-pointer"
                                              >
                                                {t('admin.decline')}
                                              </button>
                                            </div>
                                          </div>
                                        )}

                                        {bk.status === 'sample_collected' && (
                                          <button
                                            onClick={() => {
                                              setAdminReportBookingId(bk.id);
                                              setAdminReportFileName(`${bk.patientName.replace(/\s+/g, '_')}_Diagnostics_Report.pdf`);
                                              // Scroll to report input
                                              const formEl = document.getElementById('report-publish-card');
                                              if (formEl) formEl.scrollIntoView({ behavior: 'smooth' });
                                            }}
                                            className="w-full py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px] rounded flex items-center justify-center gap-1 transition cursor-pointer"
                                          >
                                            <Upload className="h-3 w-3" />
                                            <span>{t('admin.attachReport')}</span>
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Report input card */}
                        <div id="report-publish-card" className="lg:col-span-4 bg-slate-900 border border-slate-800/80 p-6 rounded-2xl shadow-xl space-y-6">
                          <div className="space-y-1">
                            <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5">
                              <Upload className="h-4.5 w-4.5 text-emerald-400" />
                              <span>{t('admin.publishTitle')}</span>
                            </h3>
                            <p className="text-[11px] text-slate-500">{t('admin.publishSubtitle')}</p>
                          </div>

                          <form onSubmit={handleUploadReport} className="space-y-4 text-slate-350 select-none">
                            <div>
                              <label htmlFor="report-booking-search" className="block text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">{t('admin.searchBooking')}</label>
                              
                              {/* Search text box inside publishing layout */}
                              <input
                                id="report-booking-search"
                                type="text"
                                placeholder={t('admin.searchBookingPlaceholder')}
                                value={reportSearch}
                                onChange={(e) => setReportSearch(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 placeholder-slate-650"
                              />

                              {/* Search results list with scroll context */}
                              <div className="mt-2.5 max-h-44 overflow-y-auto border border-slate-850 bg-slate-950/60 rounded-xl p-1.5 divide-y divide-slate-900 custom-scrollbar text-[11px]">
                                {(() => {
                                  const eligibleBookings = adminBookings.filter(b => b.status !== 'completed' && b.status !== 'cancelled');
                                  const filtered = eligibleBookings.filter(bk => {
                                    const q = reportSearch.toLowerCase();
                                    return bk.patientName.toLowerCase().includes(q) || bk.id.toLowerCase().includes(q) || (bk.appointmentDate && bk.appointmentDate.includes(q));
                                  });

                                  if (filtered.length === 0) {
                                    return (
                                      <div className="p-3 text-center text-slate-600">
                                        {t('admin.noPending')}
                                      </div>
                                    );
                                  }

                                  return filtered.map(bk => {
                                    const isSelected = adminReportBookingId === bk.id;
                                    return (
                                      <button
                                        type="button"
                                        key={bk.id}
                                        onClick={() => {
                                          setAdminReportBookingId(bk.id);
                                          setAdminReportFileName(`${bk.patientName.replace(/\s+/g, '_')}_Diagnostics_Report.pdf`);
                                        }}
                                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors flex flex-col gap-0.5 ${
                                          isSelected
                                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                            : 'hover:bg-slate-900 text-slate-350'
                                        }`}
                                      >
                                        <div className="flex justify-between font-bold">
                                          <span>{bk.patientName}</span>
                                          <span className="font-mono text-[10px] opacity-60">{t('admin.idShort', { id: bk.id.slice(0, 6) })}</span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[9px] text-slate-450">
                                          <span>{t('admin.slot', { time: bk.appointmentTime })}</span>
                                          <span>•</span>
                                          <span className="font-mono">{bk.appointmentDate}</span>
                                        </div>
                                      </button>
                                    );
                                  });
                                })()}
                              </div>

                              {/* Selected indicator check badge */}
                              {adminReportBookingId && (
                                <div className="mt-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-[10px] text-emerald-400 flex items-center justify-between">
                                  <span>{t('admin.selectedBooking')}<strong className="font-mono">{adminReportBookingId.slice(0, 8)}...</strong></span>
                                  <button
                                    type="button"
                                    onClick={() => setAdminReportBookingId('')}
                                    className="text-[9px] font-bold text-rose-400 hover:text-rose-350 hover:underline transition ml-2"
                                  >
                                    {t('admin.clearSelection')}
                                  </button>
                                </div>
                              )}
                              
                              {/* Keep basic hidden validation input so that HTML form validate on submit */}
                              <input
                                type="hidden"
                                name="reportBookingId"
                                value={adminReportBookingId}
                                required
                              />
                            </div>

                            <div>
                              <label htmlFor="report-file-name" className="block text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">{t('admin.fileName')}</label>
                              <input
                                id="report-file-name"
                                type="text"
                                value={adminReportFileName}
                                onChange={(e) => setAdminReportFileName(e.target.value)}
                                placeholder={t('admin.fileNamePlaceholder')}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono"
                              />
                            </div>

                            {/* Beautiful Drag & Drop / Select File Selector */}
                            <div>
                              <p className="block text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5">
                                {t('admin.uploadLabel')}
                              </p>
                              
                              <div 
                                className="relative flex flex-col items-center justify-center border-2 border-dashed border-slate-805 hover:border-emerald-500/50 rounded-2xl p-5 bg-slate-950 text-center transition-all cursor-pointer group hover:bg-slate-920"
                                onClick={() => document.getElementById('report-file-input')?.click()}
                              >
                                <input
                                  id="report-file-input"
                                  type="file"
                                  accept="application/pdf,image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      setAdminReportFileName(file.name);
                                      const reader = new FileReader();
                                      reader.onload = (event) => {
                                        if (event.target?.result) {
                                          setAdminReportFileUrl(String(event.target.result));
                                        }
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  }}
                                  className="hidden"
                                />
                                
                                <FileText className="h-7 w-7 text-slate-500 group-hover:text-emerald-400 group-hover:scale-105 transition duration-200 mb-2" />
                                
                                {adminReportFileUrl && adminReportFileUrl !== 'DATA_64_PDF_ENCODED_CLINICAL_VALUES' ? (
                                  <div className="space-y-1">
                                    <p className="text-xs text-emerald-400 font-bold font-mono">{t('admin.fileLoaded')}</p>
                                    <p className="text-[10px] text-slate-400 truncate max-w-[220px] font-semibold">{adminReportFileName}</p>
                                    <p className="text-[10px] text-slate-500 italic font-mono">{t('admin.fileSize', { kb: (adminReportFileUrl.length / 1024).toFixed(1) })}</p>
                                  </div>
                                ) : (
                                  <div className="space-y-0.5">
                                    <p className="text-xs text-slate-400 font-bold">{t('admin.chooseFile')}</p>
                                    <p className="text-[11px] text-slate-500">{t('admin.fileTypes')}</p>
                                  </div>
                                )}
                              </div>
                            </div>

                            <button
                              type="submit"
                              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-450 border border-emerald-400 text-slate-950 text-xs font-extrabold rounded-xl transition duration-200 mt-4"
                            >
                              {t('admin.publish')}
                            </button>
                          </form>
                        </div>

                        {/* Interactive Laboratory Slots Freezing Panel */}
                        <div className="lg:col-span-12 bg-slate-900 border border-slate-800/80 p-6 rounded-2xl shadow-xl space-y-5">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1">
                              <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5 text-rose-450">
                                <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                                <span>{t('admin.slotsTitle')}</span>
                              </h3>
                              <p className="text-[11px] text-slate-500">{t('admin.slotsHint')}</p>
                            </div>
                            <span className="w-fit rounded-full border border-slate-800 bg-slate-950 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-slate-500">
                              {t('admin.slotsBadge')}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-5 text-xs select-none xl:grid-cols-12">
                            <div className="space-y-1.5 xl:col-span-4">
                              <p className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">{t('admin.dateConstraint')}</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setLockDate('')}
                                  className={`px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wide border transition-all cursor-pointer ${
                                    lockDate === ''
                                      ? 'bg-rose-500/15 border-rose-500 text-rose-400'
                                      : 'bg-slate-950 hover:bg-slate-900 border-slate-850 text-slate-400'
                                  }`}
                                >
                                  {t('admin.anyDate')}
                                </button>
                                <input
                                  type="date"
                                  value={lockDate}
                                  onChange={(e) => setLockDate(e.target.value)}
                                  className="flex-1 bg-slate-950 border border-slate-850 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-rose-500 text-center"
                                />
                              </div>
                            </div>

                            <div className="space-y-2 border-t border-slate-850 pt-3.5 xl:col-span-8 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
                              <p className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">{t('admin.activeSlots')}</p>
                              
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                                {SLOT_TIMES.map((slot) => {
                                  const slotKey = lockDate ? `${lockDate}_${slot}` : slot;
                                  const isFrozen = !!(labInfo?.frozenSlots && labInfo.frozenSlots.includes(slotKey));
                                  const capacity = getSlotCapacity(labInfo, lockDate, slot);
                                  return (
                                    <div
                                      key={slot}
                                      onClick={() => handleToggleFreezeSlot(slotKey)}
                                      className={`min-h-[78px] p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                                        isFrozen
                                          ? 'bg-rose-95/10 border-rose-500/30 text-rose-300 shadow-md shadow-rose-950/5'
                                          : 'bg-slate-950 hover:bg-slate-920 border-slate-850 text-slate-350 hover:text-slate-200'
                                      }`}
                                    >
                                      <div className="min-w-0 space-y-0.5">
                                        <p className="font-extrabold text-[11px] font-mono">{slot}</p>
                                        <p className="text-[10px] text-slate-500">
                                          {isFrozen ? t('admin.slotFrozenNote') : t('admin.slotOpenNote')}
                                        </p>
                                        <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 pt-1.5 cursor-default">
                                          <span className="text-[11px] font-bold text-slate-400">{t('admin.slotsLabel')}</span>
                                          <button
                                            type="button"
                                            aria-label={t('admin.decrease', { slot })}
                                            disabled={capacity <= 1}
                                            onClick={() => handleSetSlotCapacity(slotKey, capacity - 1)}
                                            className="h-8 w-8 rounded-md border border-slate-700 bg-slate-900 text-slate-200 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                          >-</button>
                                          <span className="min-w-5 text-center font-mono font-bold text-sm text-emerald-400">{capacity}</span>
                                          <button
                                            type="button"
                                            aria-label={t('admin.increase', { slot })}
                                            disabled={capacity >= MAX_SLOT_CAPACITY}
                                            onClick={() => handleSetSlotCapacity(slotKey, capacity + 1)}
                                            className="h-8 w-8 rounded-md border border-slate-700 bg-slate-900 text-slate-200 font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                          >+</button>
                                        </div>
                                      </div>
                                      <span className={`shrink-0 px-2 py-0.5 rounded text-[8px] font-black uppercase border leading-none ${
                                        isFrozen
                                          ? 'bg-rose-500/10 border-rose-500 text-rose-400'
                                          : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                                      }`}>
                                        {isFrozen ? t('admin.frozen') : t('admin.open')}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 2. LAB TESTS CATALOG TABLE */}
                    {adminSubTab === 'tests' && (
                      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden shadow-xl w-full">
                        <div className="px-6 py-4 bg-slate-950/40 border-b border-slate-850 flex items-center justify-between">
                          <h3 className="font-bold text-slate-200 text-sm">{t('admin.catalogTitle')}</h3>
                          <div className="flex items-center gap-3">
                            <select
                              value={adminCategoryFilter}
                              onChange={(e) => setAdminCategoryFilter(e.target.value)}
                              aria-label={t('search.categoryFilter')}
                              className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-emerald-500"
                            >
                              <option value="">{t('search.allCategories')}</option>
                              {categoryOptions(tests).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                            </select>
                            <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">{t('admin.catalogHint')}</span>
                          </div>
                        </div>

                        <div className="overflow-x-auto scrollbar-thin scrollbar-track-slate-950 scrollbar-thumb-slate-800">
                          <div className="divide-y divide-slate-850 overflow-y-auto max-h-[600px] min-w-[700px]">
                             {adminCatalogTests.map((test) => (
                               <div key={test.id} className="p-4 flex items-center justify-between gap-6 hover:bg-slate-850/20 transition-all text-xs">
                                 <div className="space-y-1 flex-1">
                                   <h4 className="font-extrabold text-slate-200 text-sm">{test.testName}</h4>
                                   <p className="text-[10px] text-slate-500 flex flex-wrap gap-1.5 items-center leading-relaxed">
                                     <span className="inline-block px-1.5 py-0.5 rounded bg-slate-950 font-black uppercase text-[9px] tracking-wider text-emerald-400 border border-slate-850">{categoryText(test, t)}</span>
                                     <span>{t('admin.specimen')}<strong className="text-slate-400">{specimenText(test, t)}</strong></span>
                                     <span>•</span>
                                     <span>{t('admin.tat')}<strong className="text-slate-400">{test.reportTime}</strong></span>
                                   </p>
                                 </div>

                                 <div className="flex items-center gap-6 shrink-0">
                                   <div className="text-right font-mono text-[11px] space-y-0.5">
                                     <p className="text-slate-500">{t('admin.baseCost')}<strong className="text-slate-350">₹{test.basePrice}</strong></p>
                                     <p className="text-emerald-400 font-extrabold text-xs">{t('admin.offerFee', { price: test.sellingPrice })}</p>
                                     {!!test.pricing?.discountPercent && (
                                       <p className="text-amber-300 text-[11px] font-semibold">{t('admin.festivalPrice', { price: test.pricing.finalPrice, percent: test.pricing.discountPercent })}</p>
                                     )}
                                     <p className="text-teal-400 text-[11px] font-semibold">{t('admin.profit', { amount: test.sellingPrice - test.basePrice })}</p>
                                   </div>

                                   <div className="flex gap-1.5 shrink-0">
                                     <button
                                       onClick={() => {
                                         setTestToEdit(test);
                                         setIsTestFormOpen(true);
                                       }}
                                       className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition cursor-pointer"
                                       title={t('admin.editTest')}
                                       aria-label={`${t('admin.editTest')}: ${test.testName}`}
                                     >
                                       <Edit3 className="h-4 w-4" />
                                     </button>
                                     <button
                                       onClick={() => handleDeleteTest(test.id)}
                                       className="p-2 bg-rose-500/15 hover:bg-rose-500/30 rounded-lg text-rose-400 transition cursor-pointer"
                                       title={t('admin.deleteTest')}
                                       aria-label={`${t('admin.deleteTest')}: ${test.testName}`}
                                     >
                                       <Trash2 className="h-4 w-4" />
                                     </button>
                                   </div>
                                 </div>
                               </div>
                             ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. DIAGNOSTICS FINANCIAL ANALYTICS */}
                    {adminSubTab === 'analytics' && (
                      <div className="space-y-6">
                        {(() => {
                          const { monthlyChartData, yearlyChartData, currentYear } = getAnalyticsData();
                          
                          // Cumulative computations for metrics headers
                          const totalRevenue = adminBookings.filter(b=>b.status!=='cancelled').reduce((acc,curr)=>acc+curr.totalAmount, 0);
                          const totalCost = adminBookings.filter(b=>b.status!=='cancelled').reduce((acc,curr)=>acc+curr.tests.reduce((csum,t)=>csum+(t.basePrice || Math.round(t.sellingPrice*0.6)),0), 0);
                          const netProfitVal = Math.max(0, totalRevenue - totalCost);
                          const profitMarginPercent = totalRevenue > 0 ? Math.round((netProfitVal / totalRevenue) * 100) : 0;

                          const maxMonthlyVal = Math.max(...monthlyChartData.map(d => Math.max(d.revenue, d.profit))) || 100;
                          const maxYearlyValue = Math.max(...yearlyChartData.map(d => Math.max(d.revenue, d.profit))) || 100;

                          return (
                            <>
                              {/* Analytics Specific Mini KPI */}
                              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                                <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl">
                                  <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.kpiRevenue')}</p>
                                  <p className="text-2xl font-black text-emerald-400 font-mono mt-1">₹{totalRevenue}</p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">{t('admin.kpiRevenueNote')}</p>
                                </div>
                                <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl">
                                  <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.kpiCost')}</p>
                                  <p className="text-2xl font-black text-slate-300 font-mono mt-1">₹{totalCost}</p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">{t('admin.kpiCostNote')}</p>
                                </div>
                                <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl">
                                  <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.kpiProfit')}</p>
                                  <p className="text-2xl font-black text-teal-400 font-mono mt-1">₹{netProfitVal}</p>
                                  <p className="text-[11px] text-emerald-500 font-bold mt-0.5">{t('admin.kpiProfitNote')}</p>
                                </div>
                                <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl">
                                  <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('admin.kpiMargin')}</p>
                                  <p className="text-2xl font-black text-amber-500 font-mono mt-1">{profitMarginPercent}%</p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">{t('admin.kpiMarginNote')}</p>
                                </div>
                              </div>

                              {/* Live Area Graphs */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                
                                {/* A. Monthly visual bar graph */}
                                <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
                                  <div>
                                    <h4 className="font-extrabold text-slate-200 text-sm">{t('admin.monthlyTitle', { year: currentYear })}</h4>
                                    <p className="text-[11px] text-slate-500">{t('admin.monthlyLegend')}</p>
                                  </div>

                                  <div className="h-60 flex items-end justify-between gap-1 pt-6 border-b border-slate-800 pb-2 relative">
                                    {monthlyChartData.map((m, idx) => {
                                      const monthLabel = monthShortNames(i18n.language)[idx];
                                      const revHeight = (m.revenue / maxMonthlyVal) * 100;
                                      const profHeight = (m.profit / maxMonthlyVal) * 100;
                                      return (
                                        <div key={idx} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                                          {/* Tooltip on Hover */}
                                          <div className="absolute bottom-full mb-2 bg-slate-950 border border-slate-800 text-[10px] p-2 rounded-lg pointer-events-none opacity-0 group-hover:opacity-100 transition duration-200 z-10 w-28 text-center text-slate-300">
                                            <p className="font-bold text-slate-100">{monthLabel} {currentYear}</p>
                                            <p className="text-emerald-400 mt-1">{t('admin.revenue', { amount: m.revenue })}</p>
                                            <p className="text-teal-400">{t('admin.profitTip', { amount: m.profit })}</p>
                                          </div>

                                          <div className="w-full flex items-end justify-center gap-0.5 h-full">
                                            <div
                                              style={{ height: `${Math.max(2, revHeight)}%` }}
                                              className="w-2.5 bg-emerald-500 rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                                            />
                                            <div
                                              style={{ height: `${Math.max(2, profHeight)}%` }}
                                              className="w-2.5 bg-teal-400 rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                                            />
                                          </div>
                                          <span className="text-[10px] text-slate-500 mt-2 font-mono">{monthLabel}</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* B. Yearly comparisons charts */}
                                <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
                                  <div>
                                    <h4 className="font-extrabold text-slate-200 text-sm">{t('admin.yearlyTitle')}</h4>
                                    <p className="text-[11px] text-slate-500">{t('admin.yearlyLegend')}</p>
                                  </div>

                                  <div className="h-60 flex items-end justify-around gap-4 pt-6 border-b border-slate-800 pb-2 relative">
                                    {yearlyChartData.length === 0 && (
                                      <p className="self-center text-xs text-slate-500">{t('admin.noCompletedBookings')}</p>
                                    )}
                                    {yearlyChartData.map((y, idx) => {
                                      const revHeight = (y.revenue / maxYearlyValue) * 100;
                                      const profHeight = (y.profit / maxYearlyValue) * 100;
                                      return (
                                        <div key={idx} className="w-24 flex flex-col items-center group relative h-full justify-end">
                                          {/* Tooltip on Hover */}
                                          <div className="absolute bottom-full mb-1 bg-slate-950 border border-slate-800 text-[10px] p-2 rounded-lg pointer-events-none opacity-0 group-hover:opacity-100 transition duration-200 z-10 w-32 text-center text-slate-300">
                                            <p className="font-bold text-slate-100">{t('admin.year', { year: y.year })}</p>
                                            <p className="text-emerald-400 mt-1">{t('admin.earnings', { amount: y.revenue })}</p>
                                            <p className="text-teal-400">{t('admin.netProfit', { amount: y.profit })}</p>
                                            <p className="text-xs text-slate-500 font-mono mt-0.5">{t('admin.cost', { amount: y.cost })}</p>
                                          </div>

                                          <div className="w-full flex items-end justify-center gap-1 h-full">
                                            <div
                                              style={{ height: `${Math.max(3, revHeight)}%` }}
                                              className="w-5 bg-emerald-500 rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                                            />
                                            <div
                                              style={{ height: `${Math.max(3, profHeight)}%` }}
                                              className="w-5 bg-teal-400 rounded-t-sm transition-all duration-300 group-hover:brightness-110"
                                            />
                                          </div>
                                          <span className="text-[11px] font-bold text-slate-400 mt-2 font-mono">{y.year}</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                              </div>

                              {/* Breakdown table list of bookings details */}
                              <div className="bg-slate-900 border border-slate-800/80 rounded-2xl overflow-hidden text-xs">
                                <div className="px-6 py-4 bg-slate-950/40 border-b border-slate-850">
                                  <h4 className="font-semibold text-slate-200">{t('admin.breakdownTitle')}</h4>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full min-w-[600px] text-left font-medium text-slate-300">
                                    <thead className="bg-slate-950/20 text-slate-500 uppercase tracking-widest text-[9px] border-b border-slate-850">
                                      <tr>
                                        <th className="p-3">{t('admin.colRef')}</th>
                                        <th className="p-3">{t('admin.colPatient')}</th>
                                        <th className="p-3">{t('admin.colDate')}</th>
                                        <th className="p-3">{t('admin.colGross')}</th>
                                        <th className="p-3">{t('admin.colBase')}</th>
                                        <th className="p-3 text-right">{t('admin.colNet')}</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-850">
                                      {adminBookings.filter(b=>b.status!=='cancelled').map(bk => {
                                        const cost = bk.tests.reduce((s,t) => s + (t.basePrice || Math.round(t.sellingPrice*0.6)), 0);
                                        const profit = Math.max(0, bk.totalAmount - cost);
                                        return (
                                          <tr key={bk.id} className="hover:bg-slate-950/20">
                                            <td className="p-3 font-mono text-slate-500">{bk.id}</td>
                                            <td className="p-3 font-bold text-slate-200">{bk.patientName}</td>
                                            <td className="p-3 text-slate-400">{bk.appointmentDate}</td>
                                            <td className="p-3 font-mono text-emerald-400">₹{bk.totalAmount}</td>
                                            <td className="p-3 font-mono text-slate-400">₹{cost}</td>
                                            <td className="p-3 font-mono font-bold text-teal-400 text-right">₹{profit}</td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>

                              {/* Monthly Booking counter indicator card at the last of the page */}
                              {(() => {
                                const curDate = new Date();
                                const currentMonthName = formatDate(curDate, i18n.language, { month: 'long', year: 'numeric' });
                                const currentMonthNum = String(curDate.getMonth() + 1).padStart(2, '0');
                                const currentYearNum = String(curDate.getFullYear());
                                const isCurrentMonthBooking = (dStr: string) => {
                                  if (!dStr) return false;
                                  const p = dStr.split(/[-/]/);
                                  return p.length === 3 && p[0] === currentYearNum && p[1] === currentMonthNum;
                                };
                                const currentMonthBookingsCount = adminBookings.filter(b => b.status !== 'cancelled' && isCurrentMonthBooking(b.appointmentDate)).length;
                                return (
                                  <div className="bg-slate-950/40 border border-slate-800 p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 mt-6">
                                    <div className="space-y-1 text-center md:text-left">
                                      <div className="flex items-center justify-center md:justify-start gap-2">
                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                        <h4 className="font-extrabold text-slate-100 text-sm">{t('admin.ledgerTitle')}</h4>
                                      </div>
                                      <p className="text-xs text-slate-400">{t('admin.ledgerText', { month: currentMonthName })}</p>
                                    </div>
                                    <div className="bg-emerald-500/10 border border-emerald-500/20 px-8 py-4 rounded-xl text-center min-w-[180px]">
                                      <div className="text-3xl font-black text-emerald-400 font-mono">{currentMonthBookingsCount}</div>
                                      <div className="text-[10px] text-slate-400 uppercase tracking-widest font-mono mt-1 font-bold">{t('admin.ledgerCount')}</div>
                                    </div>
                                  </div>
                                );
                              })()}
                            </>
                          );
                        })()}
                      </div>
                    )}

                    {/* 4. LAB MAP COORDINATES ADMINISTRATIVE EDITOR */}
                    {adminSubTab === 'location' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        
                        {/* Editor inputs */}
                        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
                          <div>
                            <h3 className="font-extrabold text-slate-200 text-sm">{t('admin.locTitle')}</h3>
                            <p className="text-[11px] text-slate-500 mt-1">{t('admin.locSubtitle')}</p>
                          </div>

                          <form onSubmit={handleUpdateLabInfo} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
                            <div className="space-y-1.5 md:col-span-2">
                              <label htmlFor="lab-name" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labName')}</label>
                              <input
                                type="text"
                                id="lab-name"
                                value={labName}
                                onChange={(e) => setLabName(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                                required
                              />
                            </div>

                            <div className="space-y-1.5 md:col-span-2">
                              <label htmlFor="lab-address" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labAddress')}</label>
                              <input
                                type="text"
                                id="lab-address"
                                value={labAddress}
                                onChange={(e) => setLabAddress(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                                required
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label htmlFor="lab-phone" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labPhone')}</label>
                              <input
                                type="text"
                                id="lab-phone"
                                value={labPhone}
                                onChange={(e) => setLabPhone(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                                required
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label htmlFor="lab-email" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labEmail')}</label>
                              <input
                                type="email"
                                id="lab-email"
                                value={labEmail}
                                onChange={(e) => setLabEmail(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                                required
                              />
                            </div>

                            <div className="space-y-1.5 md:col-span-2">
                              <label htmlFor="lab-hours" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labHours')}</label>
                              <input
                                type="text"
                                id="lab-hours"
                                value={labOpeningHours}
                                onChange={(e) => setLabOpeningHours(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200"
                                required
                              />
                            </div>

                            <div className="space-y-1.5 md:col-span-2">
                              <label htmlFor="lab-map-link" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labMapLink')}</label>
                              <input
                                type="text"
                                id="lab-map-link"
                                value={labGoogleMapLink}
                                onChange={(e) => setLabGoogleMapLink(e.target.value)}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 font-mono"
                                required
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label htmlFor="lab-lat" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labLat')}</label>
                              <input
                                type="number"
                                step="any"
                                id="lab-lat"
                                value={labLat}
                                onChange={(e) => setLabLat(Number(e.target.value))}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 font-mono"
                                required
                              />
                            </div>

                            <div className="space-y-1.5">
                              <label htmlFor="lab-lng" className="block text-slate-400 font-bold uppercase tracking-wider text-[11px]">{t('admin.labLng')}</label>
                              <input
                                type="number"
                                step="any"
                                id="lab-lng"
                                value={labLng}
                                onChange={(e) => setLabLng(Number(e.target.value))}
                                className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-slate-200 font-mono"
                                required
                              />
                            </div>

                            <div className="md:col-span-2 pt-2">
                              <button
                                type="submit"
                                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl transition cursor-pointer shadow shadow-emerald-500/10"
                              >
                                {t('admin.saveLab')}
                              </button>
                            </div>
                          </form>
                        </div>

                        {/* Interactive live test map viewport */}
                        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                          <div>
                            <h4 className="font-semibold text-slate-200 text-sm">{t('admin.previewTitle')}</h4>
                            <p className="text-[11px] text-slate-500">{t('admin.previewSubtitle')}</p>
                          </div>
                          
                          <div className="border border-slate-850 rounded-xl overflow-hidden min-h-[300px]">
                            {labInfo && <LabMap labInfo={labInfo} />}
                          </div>
                        </div>

                      </div>
                    )}

                    {/* 5. REGISTERED PATIENTS DIRECTORY */}
                    {adminSubTab === 'offers' && (
                      <AdminOfferPanel tests={tests} onOfferChanged={fetchTestsAndLabInfo} />
                    )}

                    {adminSubTab === 'packages' && (
                      <AdminPackagesPanel onPackagesChanged={fetchTestsAndLabInfo} />
                    )}

                    {adminSubTab === 'patients' && (
                      <div className="bg-slate-900 border border-slate-800/80 p-6 rounded-2xl shadow-xl w-full space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                          <div>
                            <h3 className="font-extrabold text-slate-200 text-base">{t('admin.patientsTitle')}</h3>
                            <p className="text-xs text-slate-500 mt-0.5">{t('admin.patientsSubtitle')}</p>
                          </div>
                          <div className="bg-emerald-500/10 border border-emerald-500/20 px-4 py-2.5 rounded-xl text-center">
                            <span className="text-emerald-400 font-black text-lg font-mono">{adminPatients.length}</span>
                            <span className="text-[10px] text-slate-400 uppercase font-mono tracking-widest block font-bold leading-none mt-1">{t('admin.patientsTotal')}</span>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium mb-3">
                            <span className="w-1.5 h-1.5 bg-slate-400 rounded-full"></span>
                            <span>{t('admin.patientsNote')}</span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {adminPatients.slice(-10).reverse().map(pat => (
                              <div key={pat.id} className="bg-slate-950/50 border border-slate-850 p-4 rounded-xl flex items-start gap-3">
                                <span className="p-2.5 bg-slate-900 text-slate-400 border border-slate-800 rounded-lg shrink-0">
                                  <UserIcon className="h-4.5 w-4.5" />
                                </span>
                                <div className="text-xs space-y-1 min-w-0">
                                  <h4 className="font-bold text-slate-200">{pat.name}</h4>
                                  <p className="text-slate-500 break-all">{pat.email}</p>
                                  <p className="text-slate-400 font-mono text-[10px] pt-1">{pat.phone}</p>
                                  <p className="text-slate-500 text-[11px] italic">{pat.address || t('admin.noAddress')}</p>
                                  {pat.googleLinked && <p className="text-[10px] text-sky-400 font-semibold">{t('admin.googleLinked')}</p>}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                </div>
              )
            }
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Booking confirmation popup */}
      {bookingSuccess && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-slate-950/80 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="booking-success-title" className="w-full max-w-md max-h-full overflow-y-auto bg-slate-900 border border-emerald-500/30 rounded-2xl p-6 text-center shadow-xl">
            <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
            <h3 id="booking-success-title" className="mt-3 text-lg font-extrabold text-slate-100">{t('bookingSuccess.title')}</h3>
            <p className="mt-1 text-sm text-slate-400">{t('bookingSuccess.subtitle')}</p>
            {bookingPriceChanged && (
              <p className="mt-2 text-sm text-amber-300">{t('bookingSuccess.priceChanged')}</p>
            )}

            <div className="mt-5 space-y-2 text-left text-sm bg-slate-950/50 border border-slate-800 rounded-xl p-4">
              {bookingSuccess.package && (
                <p className="text-slate-300"><span className="text-slate-500">{t('packages.successPackage')}</span>{bookingSuccess.package.name}</p>
              )}
              <p className="text-slate-300"><span className="text-slate-500">{t('bookingSuccess.tests')}</span>{bookingSuccess.tests.map(t => t.testName).join(', ')}</p>
              <p className="text-slate-300"><span className="text-slate-500">{t('bookingSuccess.date')}</span>{formatDate(bookingSuccess.appointmentDate, i18n.language)}</p>
              <p className="text-slate-300"><span className="text-slate-500">{t('bookingSuccess.time')}</span>{bookingSuccess.appointmentTime}</p>
              <p className="text-slate-300"><span className="text-slate-500">{t('bookingSuccess.visit')}</span>{bookingSuccess.visitType === 'lab_visit' ? t('bookingSuccess.visitLab') : t('bookingSuccess.visitHome')}</p>
              {bookingSuccess.visitAddress && (
                <p className="text-slate-300"><span className="text-slate-500">{t('bookingSuccess.address')}</span>{bookingSuccess.visitAddress}, {bookingSuccess.visitArea} - {bookingSuccess.visitPincode}</p>
              )}
              {(() => {
                const savings = bookingSuccess.tests.reduce((acc, t) => acc + ((t.originalPrice ?? t.sellingPrice) - t.sellingPrice), 0);
                return savings > 0 && (
                  <p className="text-amber-300"><span className="text-slate-500">{t('bookingSuccess.savings', { offer: bookingSuccess.offerName })}</span>-{formatRupees(savings)}</p>
                );
              })()}
              {bookingSuccess.package && bookingSuccess.package.regularTotal > bookingSuccess.totalAmount && (
                <p className="text-amber-300"><span className="text-slate-500">{t('packages.successSavings', { regular: formatRupees(bookingSuccess.package.regularTotal) })}</span>-{formatRupees(bookingSuccess.package.regularTotal - bookingSuccess.totalAmount)}</p>
              )}
              <p className="text-slate-300"><span className="text-slate-500">{t('bookingSuccess.total')}</span>₹{bookingSuccess.totalAmount}</p>
            </div>

            <button
              type="button"
              onClick={() => { setBookingSuccess(null); setBookingPriceChanged(false); }}
              className="mt-5 w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold rounded-xl transition cursor-pointer"
            >
              {t('common.ok')}
            </button>
          </div>
        </div>
      )}

      {/* DETAIL MODALS & LAB DIALOGS PANEL */}
      <AnimatePresence>
        
        {/* Blood Test Specific parameters details modal */}
        {activeTest && (
          <div id="diagnostics-test-details-modal" role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-6 shadow-2xl relative"
            >
              <button onClick={() => setActiveTest(null)} className="absolute top-4 right-4 text-sm text-slate-400 hover:text-white px-2 py-1 select-none cursor-pointer">
                {t('common.close')}
              </button>
              
              <div className="space-y-4">
                <span className="px-2.5 py-0.5 text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full font-mono uppercase">
                  {categoryText(activeTest, t)}
                </span>
                <h3 className="text-xl font-bold text-slate-100 pr-14">{activeTest.testName}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{activeTest.description}</p>
              </div>

              <div className="p-4 bg-slate-950 rounded-2xl border border-slate-850/80 text-sm text-slate-300 space-y-3">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 font-medium">{t('testDetails.specimen')}</span>
                  <span className="font-semibold text-slate-200 text-right">{specimenText(activeTest, t)}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 font-medium">{t('testDetails.tat')}</span>
                  <span className="font-semibold text-slate-200 text-right">{activeTest.reportTime}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 font-medium">{t('testDetails.prep')}</span>
                  <span className="font-medium text-slate-400 max-w-[220px] text-right italic">{activeTest.preparationInstructions || t('testDetails.prepNone')}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900 pt-4">
                <div>
                  <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">{t('testDetails.pricing')}</p>
                  <PriceTag pricing={getCurrentTest(activeTest).pricing} price={activeTest.sellingPrice} size="lg" />
                </div>

                {user?.role !== 'admin' && (
                  <button
                    onClick={() => {
                      handleAddToCart(activeTest);
                      setActiveTest(null);
                    }}
                    disabled={cart.some(c => c.id === activeTest.id)}
                    className={`inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold rounded-xl border transition ${
                      cart.some(c => c.id === activeTest.id)
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400 hover:scale-102 cursor-pointer'
                    }`}
                  >
                    <ShoppingCart className="h-4 w-4" />
                    <span>{cart.some(c => c.id === activeTest.id) ? t('common.added') : t('testDetails.book')}</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {/* Pathology molecular bio-report rendering screen */}
        {activeReport && (
          <ReportViewer
            report={activeReport}
            booking={myBookings.find(b => b.id === activeReport.bookingId)}
            onClose={() => setActiveReport(null)}
          />
        )}

        {/* Admin additions or edits form overlay */}
        {isTestFormOpen && (
          <AdminTestForm
            test={testToEdit}
            onCancel={() => {
              setIsTestFormOpen(false);
              setTestToEdit(undefined);
            }}
            onSave={handleSaveTest}
          />
        )}

        {/* Secret Admin Passcode Gateway Modal */}
        {showAdminPasscodeModal && (
          <div id="admin-passcode-gateway" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl relative space-y-6"
            >
              <button 
                onClick={() => setShowAdminPasscodeModal(false)}
                aria-label={t('common.close')}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-200 focus:outline-none text-sm font-semibold select-none cursor-pointer"
              >
                ✕
              </button>

              <div className="text-center space-y-2">
                <div className="mx-auto h-12 w-12 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500 border border-amber-500/25 mb-1 animate-pulse">
                  <Lock className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-extrabold text-slate-100">{t('auth.gateTitle')}</h3>
                <p className="text-sm text-slate-400 leading-relaxed max-w-xs mx-auto">
                  {t('auth.gateText')}
                </p>
              </div>

              <form 
                onSubmit={(e) => {
                  e.preventDefault();
                  if (adminPasscode === '8911') {
                    setShowAdminPasscodeModal(false);
                    setView('admin-login');
                    setAdminPasscode('');
                    setPasscodeError('');
                  } else {
                    setPasscodeError(t('auth.gateError'));
                  }
                }}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <label htmlFor="gate-passcode" className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    {t('auth.gateLabel')}
                  </label>
                  <input
                    id="gate-passcode"
                    type="password"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="••••"
                    value={adminPasscode}
                    onChange={(e) => {
                      setAdminPasscode(e.target.value);
                      setPasscodeError('');
                    }}
                    className="w-full text-center tracking-[0.5em] font-mono text-lg bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500/20 placeholder-slate-755"
                    autoFocus
                    required
                  />
                </div>

                {passcodeError && (
                  <p role="alert" className="text-rose-500 text-xs font-semibold text-center select-none">
                    {passcodeError}
                  </p>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAdminPasscodeModal(false)}
                    className="flex-1 py-2.5 px-4 bg-slate-850 hover:bg-slate-800 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer text-center"
                  >
                    {t('auth.gateAbort')}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-450 text-slate-900 font-black text-xs rounded-xl transition hover:shadow-lg hover:shadow-emerald-500/10 cursor-pointer text-center"
                  >
                    {t('auth.gateSubmit')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

      </AnimatePresence>

      {/* FOOTER */}
      <footer className="bg-slate-950 border-t border-slate-900 px-4 md:px-12 py-10 text-slate-100 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <div className="flex items-center gap-1.5 justify-center md:justify-start">
              <Activity className="h-5 w-5 text-emerald-400 animate-pulse" />
              <span className="font-extrabold text-sm tracking-tight text-slate-100">YADAV HEALTH DIAGNOSTICS</span>
            </div>
            <p className="text-slate-500">{t('footer.rights')}</p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4.5 text-sm text-slate-500">
            <button onClick={() => setView('home')} className="hover:text-slate-3 w-max cursor-pointer">{t('footer.home')}</button>
            <span>•</span>
            <button onClick={() => setView('search')} className="hover:text-slate-3 w-max cursor-pointer">{t('footer.directory')}</button>
            <span>•</span>
            <button onClick={() => setView('about')} className="hover:text-slate-3 w-max cursor-pointer">{t('footer.coords')}</button>
            <span>•</span>
            <a href="/privacy.html" className="hover:text-slate-3 w-max">{t('footer.privacy')}</a>
            <span>•</span>
            <a href="/terms.html" className="hover:text-slate-3 w-max">{t('footer.terms')}</a>
          </div>
        </div>
      </footer>

    </div>
  );
}
