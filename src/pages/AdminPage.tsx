import { useCallback, useEffect, useState } from 'react';
import { Award, CheckCircle2, ClipboardList, Flag, Loader2, ShieldAlert, ShieldCheck, Store } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { fetchAllBusinessesForAdmin } from '../lib/businessService';
import { formatShortDate } from '../lib/format';
import { fetchAllLiveProductsForAdmin } from '../lib/marketplaceProductService';
import {
  adminModerateProduct,
  adminReviewBusiness,
  adminReviewGiClaim,
  fetchAuditLogsForAdmin,
  fetchGiClaimsForAdmin,
  fetchReportsForAdmin,
} from '../lib/marketplaceService';
import type { Product } from '../types/catalog';
import type {
  AuditLogEntry,
  BusinessPublicProfile,
  GiClaim,
  ModerationReport,
} from '../types/marketplace';

type AdminTab = 'overview' | 'businesses' | 'gi_claims' | 'products' | 'reports' | 'audit';

export function AdminPage({ initialTab = 'overview' }: { initialTab?: AdminTab }) {
  const { lang } = useLanguage();
  const { authReady, firebaseUser, isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [businesses, setBusinesses] = useState<BusinessPublicProfile[]>([]);
  const [claims, setClaims] = useState<GiClaim[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [reasonNote, setReasonNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [b, c, p, r, a] = await Promise.all([
        fetchAllBusinessesForAdmin().catch(() => []),
        fetchGiClaimsForAdmin().catch(() => []),
        fetchAllLiveProductsForAdmin().catch(() => []),
        fetchReportsForAdmin().catch(() => []),
        fetchAuditLogsForAdmin().catch(() => []),
      ]);
      setBusinesses(b);
      setClaims(c);
      setProducts(p);
      setReports(r);
      setAuditLogs(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin queues.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) void loadAll();
    else if (authReady) setLoading(false);
  }, [authReady, isAdmin, loadAll]);

  if (authReady && (!firebaseUser || !isAdmin)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-[#9E4B32] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-3xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'केवल व्यवस्थापक प्रवेश' : 'Restricted Admin Console'}
          </h1>
          <p className="text-sm text-[#635A50]">
            {lang === 'hi'
              ? 'यह पन्ना केवल सत्यापित व्यवस्थापकों के लिए सुरक्षित है।'
              : 'Access requires a verified platform reviewer account enforced by Firestore security rules.'}
          </p>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; en: string; hi: string }> = [
    { id: 'overview', en: 'Overview', hi: 'सारांश' },
    { id: 'businesses', en: `Businesses (${businesses.length})`, hi: `व्यवसाय (${businesses.length})` },
    { id: 'gi_claims', en: `GI Claims (${claims.length})`, hi: `GI दावे (${claims.length})` },
    { id: 'products', en: `Products (${products.length})`, hi: `उत्पाद (${products.length})` },
    { id: 'reports', en: `Reports (${reports.length})`, hi: `रिपोर्ट (${reports.length})` },
    { id: 'audit', en: 'Audit Log', hi: 'ऑडिट लॉग' },
  ];

  const handleBusinessDecision = async (
    biz: BusinessPublicProfile,
    newStatus: 'approved' | 'rejected' | 'needs_more_information',
  ) => {
    if (!firebaseUser) return;
    setBusyId(biz.businessId);
    setError(null);
    setMessage(null);
    try {
      await adminReviewBusiness({
        businessId: biz.businessId,
        ownerUid: biz.ownerUid,
        reviewerUid: firebaseUser.uid,
        newStatus,
        reason: reasonNote.trim() || `Marked ${newStatus} by reviewer.`,
        identityVerified: newStatus === 'approved',
        businessVerified: newStatus === 'approved',
        producerVerified: newStatus === 'approved' && biz.supplierRole !== 'distributor',
      });
      setMessage(`Updated ${biz.displayName} → ${newStatus}`);
      setReasonNote('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleProductDecision = async (productId: string, newStatus: 'active' | 'rejected' | 'paused') => {
    if (!firebaseUser) return;
    setBusyId(productId);
    setError(null);
    setMessage(null);
    try {
      await adminModerateProduct({
        productId,
        reviewerUid: firebaseUser.uid,
        newStatus,
        reason: reasonNote.trim() || `Listing set to ${newStatus}.`,
      });
      setMessage(`Product ${productId} → ${newStatus}`);
      setReasonNote('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimDecision = async (claimId: string, newStatus: 'verified_record' | 'rejected' | 'needs_more_information') => {
    if (!firebaseUser) return;
    setBusyId(claimId);
    setError(null);
    setMessage(null);
    try {
      await adminReviewGiClaim({
        claimId,
        reviewerUid: firebaseUser.uid,
        newStatus,
        reason: reasonNote.trim() || `GI claim marked ${newStatus}.`,
      });
      setMessage(`GI Claim ${claimId} → ${newStatus}`);
      setReasonNote('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <header className="border-b border-[#DDD2C0] pb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E4B32] font-semibold">
            {lang === 'hi' ? 'सत्यापन एवं निगरानी' : 'Verification & Moderation'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1B18]">
            {lang === 'hi' ? 'व्यवस्थापक कंसोल' : 'Admin & Verifier Console'}
          </h1>
        </div>
        <div className="w-full sm:w-80">
          <input
            type="text"
            value={reasonNote}
            onChange={(e) => setReasonNote(e.target.value)}
            placeholder={lang === 'hi' ? 'समीक्षा कारण / नोट लिखें...' : 'Optional review note / reason...'}
            className="w-full min-h-[42px] px-3 bg-[#FAF7F1] border border-[#DDD2C0] rounded-sm text-sm"
          />
        </div>
      </header>

      <div className="flex items-center gap-2 overflow-x-auto border-b border-[#DDD2C0]">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[44px] px-3 text-sm border-b-2 whitespace-nowrap cursor-pointer ${
              tab === item.id ? 'border-[#1E2852] text-[#1E2852] font-semibold' : 'border-transparent text-[#635A50]'
            }`}
          >
            {lang === 'hi' ? item.hi : item.en}
          </button>
        ))}
      </div>

      {error && <StatusText tone="error" label={error} />}
      {message && (
        <p className="text-sm text-[#2F6F4E] font-medium inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{message}</span>
        </p>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#635A50] inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading live queues...</span>
        </div>
      ) : tab === 'overview' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Store, label: 'Business Applications', value: businesses.length },
            { icon: Award, label: 'GI Claims Queue', value: claims.length },
            { icon: ClipboardList, label: 'Live Seller Listings', value: products.length },
            { icon: Flag, label: 'Open Reports', value: reports.filter((r) => r.status === 'open').length },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 space-y-2">
              <stat.icon className="w-5 h-5 text-[#9A7434]" aria-hidden="true" />
              <p className="font-display text-4xl font-semibold text-[#1E2852] tabular-nums">{stat.value}</p>
              <p className="text-xs text-[#635A50]">{stat.label}</p>
            </div>
          ))}
        </div>
      ) : tab === 'businesses' ? (
        <div className="space-y-3">
          {businesses.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">No business applications submitted yet.</p>
          ) : (
            businesses.map((biz) => (
              <div key={biz.businessId} className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.08em] text-[#9A7434] font-semibold">
                    {biz.businessType} · {biz.district} · {biz.profileStatus}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#1F1B18]">{biz.displayName}</h2>
                  <p className="text-xs text-[#635A50]">{biz.publicDescription}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === biz.businessId}
                    onClick={() => void handleBusinessDecision(biz, 'approved')}
                    className="min-h-[40px] px-3 bg-[#2F6F4E] text-white text-xs font-semibold rounded-sm cursor-pointer disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === biz.businessId}
                    onClick={() => void handleBusinessDecision(biz, 'needs_more_information')}
                    className="min-h-[40px] px-3 border border-[#9A7434] text-[#9A7434] text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    Request info
                  </button>
                  <button
                    type="button"
                    disabled={busyId === biz.businessId}
                    onClick={() => void handleBusinessDecision(biz, 'rejected')}
                    className="min-h-[40px] px-3 border border-[#9E4B32] text-[#9E4B32] text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'gi_claims' ? (
        <div className="space-y-3">
          {claims.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">No GI claims waiting for review.</p>
          ) : (
            claims.map((claim) => (
              <div key={claim.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.08em] text-[#9A7434] font-semibold">
                    {claim.status} · Ref: {claim.registrationReference}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#1F1B18]">{claim.giName}</h2>
                  <p className="text-xs text-[#635A50]">
                    Proprietor: {claim.registeredProprietor}
                    {claim.authorisedUserRef ? ` · Auth User: ${claim.authorisedUserRef}` : ''}
                  </p>
                  <p className="text-xs text-[#635A50]">{claim.evidenceNotes}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => void handleClaimDecision(claim.id, 'verified_record')}
                    className="min-h-[40px] px-3 bg-[#1E2852] text-[#FAF7F1] text-xs font-semibold rounded-sm cursor-pointer inline-flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mark checked</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => void handleClaimDecision(claim.id, 'rejected')}
                    className="min-h-[40px] px-3 border border-[#9E4B32] text-[#9E4B32] text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'products' ? (
        <div className="space-y-3">
          {products.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">No live seller product listings yet.</p>
          ) : (
            products.map((prod) => (
              <div key={prod.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.08em] text-[#9A7434] font-semibold">
                    {prod.listingStatus} · {prod.district} · ₹{prod.priceInr}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#1F1B18]">{prod.name}</h2>
                  <p className="text-xs text-[#635A50]">{prod.story}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === prod.id}
                    onClick={() => void handleProductDecision(prod.id, 'active')}
                    className="min-h-[40px] px-3 bg-[#2F6F4E] text-white text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    Approve & Publish
                  </button>
                  <button
                    type="button"
                    disabled={busyId === prod.id}
                    onClick={() => void handleProductDecision(prod.id, 'paused')}
                    className="min-h-[40px] px-3 border border-[#9A7434] text-[#9A7434] text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    Pause
                  </button>
                  <button
                    type="button"
                    disabled={busyId === prod.id}
                    onClick={() => void handleProductDecision(prod.id, 'rejected')}
                    className="min-h-[40px] px-3 border border-[#9E4B32] text-[#9E4B32] text-xs font-semibold rounded-sm cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="text-sm text-[#635A50] bg-[#FAF7F1] border border-[#DDD2C0] p-6">No reports filed.</p>
          ) : (
            reports.map((rpt) => (
              <div key={rpt.id} className="bg-[#FAF7F1] border border-[#DDD2C0] p-4 space-y-1">
                <p className="text-xs uppercase tracking-[0.08em] text-[#9E4B32] font-semibold">
                  {rpt.entityType} · {rpt.entityId} · {rpt.status}
                </p>
                <p className="text-sm font-medium text-[#1F1B18]">{rpt.reason}</p>
                <p className="text-xs text-[#635A50]">{rpt.details}</p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-[#FAF7F1] border border-[#DDD2C0] divide-y divide-[#ECE4D6]">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-sm text-[#635A50]">No audit log entries recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-4 text-xs flex flex-col sm:flex-row sm:justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#1E2852]">{log.action}</span>{' '}
                  <span className="text-[#635A50]">on {log.entityType}/{log.entityId}</span>
                  <p className="text-[#1F1B18] mt-0.5">{log.reason}</p>
                </div>
                <span className="text-[#635A50] tabular-nums shrink-0">{formatShortDate(log.createdAt, lang)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
