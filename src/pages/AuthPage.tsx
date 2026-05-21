import React, { useState } from 'react';
import { User, Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function AuthPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password);
        if (error) setError(error);
      } else {
        if (!displayName.trim()) { setError('Display name required'); setLoading(false); return; }
        const { error } = await signUp(email, password, displayName);
        if (error) setError(error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center relative overflow-hidden grid-bg">
      {/* Oxblood corner accent — top left */}
      <div className="absolute top-0 left-0 w-px h-24 bg-[#8B1A1A] opacity-60" />
      <div className="absolute top-0 left-0 h-px w-24 bg-[#8B1A1A] opacity-60" />
      {/* Bottom right */}
      <div className="absolute bottom-0 right-0 w-px h-24 bg-[#8B1A1A] opacity-30" />
      <div className="absolute bottom-0 right-0 h-px w-24 bg-[#8B1A1A] opacity-30" />

      {/* System label */}
      <div className="absolute top-8 left-8 font-mono text-[9px] tracking-extreme text-[#9AA0AD]/40 uppercase">
        GANTT_RIDER // ACCESS NODE
      </div>
      <div className="absolute top-8 right-8 font-mono text-[9px] tracking-extreme text-[#9AA0AD]/40 uppercase">
        v1.0.0
      </div>

      <div className="relative z-10 w-full max-w-sm px-6">
        {/* Logo */}
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-0.5 h-8 bg-[#8B1A1A]" />
            <div>
              <div className="text-[#ECF0F2] font-light text-2xl tracking-[0.15em] uppercase">
                Gantt<span className="text-[#8B1A1A]">_rider</span>
              </div>
            </div>
          </div>
          <p className="text-[#9AA0AD] text-[10px] tracking-extreme uppercase font-mono pl-3.5">
            Project Intelligence Platform
          </p>
        </div>

        {/* Mode switcher */}
        <div className="flex mb-8 border-b border-[rgba(180,180,180,0.10)]">
          {(['login', 'signup'] as const).map(m => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(''); }}
              className={`pb-3 mr-8 text-[10px] tracking-military uppercase font-mono transition-all duration-200 relative ${
                mode === m
                  ? 'text-[#ECF0F2]'
                  : 'text-[#9AA0AD]/50 hover:text-[#9AA0AD]'
              }`}
            >
              {m === 'login' ? 'Sign In' : 'Register'}
              {mode === m && (
                <div className="absolute bottom-0 left-0 right-0 h-px bg-[#8B1A1A]" />
              )}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === 'signup' && (
            <div>
              <label className="block text-[9px] tracking-extreme text-[#9AA0AD] uppercase mb-2 font-mono">
                Display Name
              </label>
              <div className="relative">
                <User size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AD]/50" />
                <input
                  type="text"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  className="w-full bg-transparent border-b border-[rgba(180,180,180,0.15)] text-[#ECF0F2] pl-8 pr-4 py-2.5 text-sm font-light focus:outline-none focus:border-[#00F0FF]/60 transition-colors"
                  placeholder="Your name"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[9px] tracking-extreme text-[#9AA0AD] uppercase mb-2 font-mono">Email</label>
            <div className="relative">
              <Mail size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AD]/50" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-transparent border-b border-[rgba(180,180,180,0.15)] text-[#ECF0F2] pl-8 pr-4 py-2.5 text-sm font-light focus:outline-none focus:border-[#00F0FF]/60 transition-colors"
                placeholder="engineer@grid.io"
              />
            </div>
          </div>

          <div>
            <label className="block text-[9px] tracking-extreme text-[#9AA0AD] uppercase mb-2 font-mono">Password</label>
            <div className="relative">
              <Lock size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AD]/50" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full bg-transparent border-b border-[rgba(180,180,180,0.15)] text-[#ECF0F2] pl-8 pr-4 py-2.5 text-sm font-light focus:outline-none focus:border-[#00F0FF]/60 transition-colors"
                placeholder="Min 6 characters"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-[#FF003C] text-[11px] border-l-2 border-[#FF003C]/40 pl-3 py-1">
              <AlertCircle size={12} className="flex-shrink-0" />
              <span className="font-light">{error}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 border border-[rgba(139,26,26,0.5)] text-[#ECF0F2] text-[10px] font-mono tracking-military uppercase hover:border-[#8B1A1A] hover:bg-[rgba(139,26,26,0.08)] transition-all duration-200 flex items-center justify-center gap-3 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-3.5 h-3.5 border border-[#8B1A1A] border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  {mode === 'login' ? 'Authenticate' : 'Initialize Account'}
                  <ArrowRight size={12} />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Footer label */}
        <div className="mt-10 rule-h" />
        <p className="text-center text-[#9AA0AD]/30 text-[9px] mt-4 tracking-extreme font-mono uppercase">
          Secure Access — Encrypted Transit
        </p>
      </div>
    </div>
  );
}
