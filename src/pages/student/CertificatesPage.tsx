import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Eye, GraduationCap, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { listUserCertificates } from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Certificate } from '../../types/lms';
import { formatFirestoreDate } from '../../utils/cn';
import { downloadCertificatePdf } from '../../utils/pdfCertificate';
import { Button, Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function CertificatesPage() {
  const { firebaseUser } = useAuth();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!firebaseUser) return;
      setLoading(true);
      setError(null);
      try {
        const list = await listUserCertificates(firebaseUser.uid);
        if (mounted) setCertificates(list);
      } catch (err) {
        if (mounted) setError(formatFirebaseErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [firebaseUser]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Certificates
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Download PDF credentials and share public verification links for completed courses.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : certificates.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="No certificates earned yet"
          description="Complete all required lessons and assessments in a certificate-eligible course to receive your verified credential."
          action={
            <Link to="/my-learning">
              <Button>View My Learning</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {certificates.map((cert) => (
            <Card key={cert.id} className="p-6">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="font-mono font-medium text-[#635BFF]">
                  {cert.verificationCode}
                </span>
                <span
                  className={
                    cert.status === 'valid'
                      ? 'font-semibold text-[#22C55E]'
                      : 'font-semibold text-[#EF4444]'
                  }
                >
                  {cert.status.toUpperCase()}
                </span>
              </div>
              <h2 className="mt-2 font-display text-lg font-bold text-[#172033] dark:text-white">
                {cert.courseName}
              </h2>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Issued to {cert.studentName} on {formatFirestoreDate(cert.issuedAt)}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => downloadCertificatePdf(cert)}>
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => setPreviewCert(cert)}>
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                <Link to={`/verify/${cert.id}`}>
                  <Button size="sm" variant="ghost">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Verify Link
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {previewCert && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-2xl rounded-xl border-2 border-[#172033] bg-[#F8FAFC] p-8 text-center shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setPreviewCert(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#635BFF]">
              NexaLearn
            </p>
            <p className="mt-1 text-xs uppercase tracking-widest text-[#64748B]">
              Certificate of Completion
            </p>
            <p className="mt-6 text-xs text-[#64748B]">This certifies that</p>
            <h3 className="mt-2 font-display text-3xl font-bold text-[#172033] dark:text-white">
              {previewCert.studentName}
            </h3>
            <p className="mt-3 text-sm text-[#64748B] dark:text-slate-400">
              has successfully completed all required readings and assessments for
            </p>
            <p className="mt-2 font-display text-xl font-bold text-[#635BFF]">
              {previewCert.courseName}
            </p>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-200 pt-5 text-xs dark:border-slate-800">
              <div>
                <p className="text-[#64748B]">Issued Date</p>
                <p className="mt-1 font-semibold">{formatFirestoreDate(previewCert.issuedAt)}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Instructor</p>
                <p className="mt-1 font-semibold">{previewCert.instructorName || 'NexaLearn Faculty'}</p>
              </div>
              <div>
                <p className="text-[#64748B]">Verification Code</p>
                <p className="mt-1 font-mono font-semibold">{previewCert.verificationCode}</p>
              </div>
            </div>

            <div className="mt-6 flex justify-center gap-3">
              <Button size="sm" onClick={() => downloadCertificatePdf(previewCert)}>
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
