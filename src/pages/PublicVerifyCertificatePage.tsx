import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { getCertificateById } from '../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../services/firebase/errors';
import type { Certificate } from '../types/lms';
import { formatFirestoreDate } from '../utils/cn';
import { Button, Card, Skeleton } from '../components/ui/Primitives';

export function PublicVerifyCertificatePage() {
  const { certificateId } = useParams<{ certificateId: string }>();
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!certificateId) return;
      setLoading(true);
      try {
        const cert = await getCertificateById(certificateId);
        if (mounted) setCertificate(cert);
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
  }, [certificateId]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : error ? (
        <Card className="p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#F59E0B]" />
          <h1 className="mt-4 font-display text-xl font-bold">Verification Unavailable</h1>
          <p className="mt-2 text-sm text-[#64748B]">{error}</p>
        </Card>
      ) : !certificate ? (
        <Card className="p-8 text-center">
          <XCircle className="mx-auto h-12 w-12 text-[#EF4444]" />
          <h1 className="mt-4 font-display text-2xl font-bold text-[#172033] dark:text-white">
            Invalid Certificate
          </h1>
          <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
            No certificate record matches ID <span className="font-mono">{certificateId}</span>.
          </p>
          <div className="mt-6">
            <Link to="/">
              <Button variant="outline">Return to NexaLearn</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <Card className="p-8">
          <div className="flex items-center gap-3">
            {certificate.status === 'valid' ? (
              <CheckCircle2 className="h-8 w-8 text-[#22C55E]" />
            ) : (
              <XCircle className="h-8 w-8 text-[#EF4444]" />
            )}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                NexaLearn Credential Verification
              </p>
              <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
                {certificate.status === 'valid' ? 'Valid Certificate' : 'Certificate Revoked'}
              </h1>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            <div className="flex justify-between py-3">
              <dt className="text-[#64748B]">Recipient</dt>
              <dd className="font-semibold">{certificate.studentName}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#64748B]">Course</dt>
              <dd className="font-semibold">{certificate.courseName}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#64748B]">Issued Date</dt>
              <dd className="tabular-nums">{formatFirestoreDate(certificate.issuedAt)}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#64748B]">Verification Code</dt>
              <dd className="font-mono font-semibold text-[#635BFF]">
                {certificate.verificationCode}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-[#64748B]">Certificate ID</dt>
              <dd className="font-mono text-xs">{certificate.id}</dd>
            </div>
          </dl>
        </Card>
      )}
    </div>
  );
}
