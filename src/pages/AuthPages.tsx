import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useToast } from '../contexts/ToastContext';
import {
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  sendPasswordReset,
} from '../services/auth/authService';
import { formatFirebaseErrorMessage } from '../services/firebase/errors';
import { Button, Card, Input } from '../components/ui/Primitives';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name').max(100),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
    agreeTerms: z.boolean().refine((v) => v, 'You must accept the learner terms'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export function LoginPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [authError, setAuthError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: z.infer<typeof loginSchema>) => {
    setAuthError(null);
    try {
      const profile = await loginWithEmail(values.email, values.password);
      toast({ title: `Welcome back, ${profile.displayName}`, variant: 'success' });
      navigate(profile.role === 'admin' && fromPath === '/dashboard' ? '/admin' : fromPath, {
        replace: true,
      });
    } catch (err) {
      setAuthError(formatFirebaseErrorMessage(err));
    }
  };

  const handleGoogle = async () => {
    setAuthError(null);
    setGoogleLoading(true);
    try {
      const profile = await loginWithGoogle();
      toast({ title: `Signed in as ${profile.displayName}`, variant: 'success' });
      navigate(profile.role === 'admin' && fromPath === '/dashboard' ? '/admin' : fromPath, {
        replace: true,
      });
    } catch (err) {
      setAuthError(formatFirebaseErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-4 py-12">
      <Card className="w-full p-8">
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Sign in to NexaLearn
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400">
          Access your courses, reading progress, and certificates.
        </p>

        <div className="mt-6">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            loading={googleLoading}
            onClick={handleGoogle}
          >
            Continue with Google
          </Button>
        </div>

        <div className="my-6 flex items-center gap-3 text-xs text-[#64748B]">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Email</label>
            <Input type="email" placeholder="you@example.com" {...register('email')} />
            {errors.email && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium">Password</label>
              <Link to="/forgot-password" className="text-xs font-medium text-[#635BFF] hover:underline">
                Forgot password?
              </Link>
            </div>
            <Input type="password" placeholder="••••••••" {...register('password')} />
            {errors.password && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
            )}
          </div>

          {authError && (
            <div className="rounded-lg border border-red-200 bg-red-50/80 p-3 text-xs text-[#EF4444] dark:border-red-900 dark:bg-red-950/30">
              {authError}
            </div>
          )}

          <Button type="submit" className="w-full" loading={isSubmitting}>
            Sign In
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#64748B] dark:text-slate-400">
          New to NexaLearn?{' '}
          <Link to="/register" className="font-semibold text-[#635BFF] hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}

export function RegisterPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { agreeTerms: false },
  });

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setAuthError(null);
    try {
      await registerWithEmail(values.fullName, values.email, values.password);
      toast({
        title: 'Account created',
        description: 'A verification link has been sent to your email.',
        variant: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setAuthError(formatFirebaseErrorMessage(err));
    }
  };

  const handleGoogle = async () => {
    setAuthError(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
      toast({ title: 'Welcome to NexaLearn', variant: 'success' });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setAuthError(formatFirebaseErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-4 py-12">
      <Card className="w-full p-8">
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Create your learner account
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400">
          Start tracking reading progress, XP, and achievements.
        </p>

        <div className="mt-6">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            loading={googleLoading}
            onClick={handleGoogle}
          >
            Sign up with Google
          </Button>
        </div>

        <div className="my-6 flex items-center gap-3 text-xs text-[#64748B]">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or register with email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Full name</label>
            <Input placeholder="Jordan Rivera" {...register('fullName')} />
            {errors.fullName && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium">Email</label>
            <Input type="email" placeholder="you@example.com" {...register('email')} />
            {errors.email && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium">Password</label>
            <Input type="password" placeholder="At least 8 characters" {...register('password')} />
            {errors.password && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium">Confirm password</label>
            <Input type="password" placeholder="Repeat password" {...register('confirmPassword')} />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.confirmPassword.message}</p>
            )}
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#64748B] dark:text-slate-400">
            <input
              type="checkbox"
              {...register('agreeTerms')}
              className="mt-0.5 h-4 w-4 rounded accent-[#635BFF]"
            />
            <span>
              I agree to the NexaLearn platform guidelines and academic integrity policy.
            </span>
          </label>
          {errors.agreeTerms && (
            <p className="text-xs text-[#EF4444]">{errors.agreeTerms.message}</p>
          )}

          {authError && (
            <div className="rounded-lg border border-red-200 bg-red-50/80 p-3 text-xs text-[#EF4444] dark:border-red-900 dark:bg-red-950/30">
              {authError}
            </div>
          )}

          <Button type="submit" className="w-full" loading={isSubmitting}>
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#64748B] dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotSchema>) => {
    setError(null);
    try {
      await sendPasswordReset(values.email);
      setSent(true);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-4 py-12">
      <Card className="w-full p-8">
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Reset your password
        </h1>
        <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400">
          Enter your account email and Firebase Authentication will send a reset link.
        </p>

        {sent ? (
          <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            Password reset email sent. Check your inbox and return to{' '}
            <Link to="/login" className="font-semibold underline">
              login
            </Link>
            .
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium">Email</label>
              <Input type="email" placeholder="you@example.com" {...register('email')} />
              {errors.email && (
                <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>
              )}
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50/80 p-3 text-xs text-[#EF4444]">
                {error}
              </div>
            )}
            <Button type="submit" className="w-full" loading={isSubmitting}>
              Send Reset Link
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-[#64748B]">
          Remembered it?{' '}
          <Link to="/login" className="font-semibold text-[#635BFF] hover:underline">
            Back to login
          </Link>
        </p>
      </Card>
    </div>
  );
}
