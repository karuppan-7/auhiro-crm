import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Terminal } from 'lucide-react';
import MatrixRain from '../components/MatrixRain';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#020a02] text-[#00ff41] flex items-center justify-center p-4 relative overflow-hidden">
      <MatrixRain />
      <div className="scanline-overlay" aria-hidden="true" />

      <div className="w-full max-w-md terminal-card p-6 sm:p-8 relative z-10 bg-black/90">
        <div className="flex items-center justify-between border-b border-[#0b9a2b] pb-3 mb-6">
          <div className="flex items-center gap-2 text-xs text-[#0b9a2b]">
            <Terminal className="w-4 h-4 text-[#00ff41]" />
            <span>AUHIRO_MOTORS // SECURE_SHELL</span>
          </div>
          <span className="text-xs text-[#00ff41]">[TLS_READY]</span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold mb-1 typing-heading">
          root@auhiro-crm:~$ auth
        </h1>
        <p className="text-xs text-[#0b9a2b] mb-6">
          Enter authorized dealership credentials to initialize session.
        </p>

        {error && (
          <div className="mb-4 p-3 border border-[#ff003c] bg-[#ff003c]/10 text-[#ff003c] text-xs">
            [ERROR] {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-[#0b9a2b] mb-1.5">
              &gt; OPERATOR_EMAIL
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@auhiro.com"
              className="w-full px-3 py-2.5 text-sm terminal-input"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-xs text-[#0b9a2b] mb-1.5">
              &gt; ACCESS_KEY (PASSWORD)
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 text-sm terminal-input"
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-[#00ff41] text-black font-bold text-sm hover:bg-[#33ff66] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? '[AUTHENTICATING...]' : '[EXECUTE_LOGIN]'}</span>
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#0b9a2b]/40 text-[11px] text-[#0b9a2b] flex justify-between">
          <span>SYS: AUHIRO-LEAD-MONITOR v1.0</span>
          <span className="cursor-blink" />
        </div>
      </div>
    </div>
  );
}
