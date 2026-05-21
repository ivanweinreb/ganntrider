import React, { useEffect, useState } from 'react';
import { X, Link, Plus, Trash2, Copy, Check, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface ShareToken {
  id: string;
  project_id: string;
  token: string;
  label: string;
  created_at: string;
  expires_at: string | null;
}

interface Props {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

const EXPIRY_OPTIONS = [
  { label: 'Never expires', value: null },
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
];

function buildShareUrl(token: string) {
  return `${window.location.origin}/share/${token}`;
}

export default function ShareModal({ projectId, projectName, onClose }: Props) {
  const { user } = useAuth();
  const [tokens, setTokens] = useState<ShareToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newLabel, setNewLabel] = useState('Share link');
  const [expiryDays, setExpiryDays] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  const borderStyle = { borderColor: 'rgba(180,180,180,0.08)' };
  const mutedStyle = { color: 'var(--text-muted)' };

  const loadTokens = async () => {
    const { data } = await supabase
      .from('project_share_tokens')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    setTokens(data ?? []);
    setLoading(false);
  };

  useEffect(() => { loadTokens(); }, [projectId]);

  const handleCreate = async () => {
    if (!newLabel.trim()) return;
    setCreating(true);
    const expiresAt = expiryDays
      ? new Date(Date.now() + expiryDays * 86400000).toISOString()
      : null;
    await supabase.from('project_share_tokens').insert({
      project_id: projectId,
      owner_id: user!.id,
      label: newLabel.trim(),
      expires_at: expiresAt,
    });
    setNewLabel('Share link');
    setExpiryDays(null);
    setShowNewForm(false);
    await loadTokens();
    setCreating(false);
  };

  const handleRevoke = async (id: string) => {
    await supabase.from('project_share_tokens').delete().eq('id', id);
    setTokens(prev => prev.filter(t => t.id !== id));
  };

  const handleCopy = async (token: ShareToken) => {
    await navigator.clipboard.writeText(buildShareUrl(token.token));
    setCopiedId(token.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const isExpired = (t: ShareToken) => t.expires_at ? new Date(t.expires_at) < new Date() : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)' }}>
      <div className="w-full max-w-md rounded border flex flex-col"
        style={{ background: 'var(--bg-secondary)', borderColor: 'rgba(180,180,180,0.12)', maxHeight: '85vh' }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={borderStyle}>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <Link size={13} style={{ color: 'var(--accent-glow)' }} />
              <span className="text-[11px] font-mono tracking-widest uppercase" style={{ color: 'var(--text-heading)' }}>
                Share Project
              </span>
            </div>
            <p className="text-[10px] font-light truncate max-w-xs" style={mutedStyle}>{projectName}</p>
          </div>
          <button onClick={onClose} className="p-1 transition-opacity opacity-40 hover:opacity-100">
            <X size={14} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-4">
          <p className="text-[11px] font-light leading-relaxed" style={mutedStyle}>
            Generate a read-only link to share this project with anyone — no account required.
          </p>

          {/* Existing tokens */}
          {loading ? (
            <div className="text-center py-6">
              <span className="text-[10px] font-mono tracking-widest uppercase" style={mutedStyle}>Loading...</span>
            </div>
          ) : tokens.length === 0 && !showNewForm ? (
            <div className="text-center py-6 border rounded" style={{ borderColor: 'rgba(180,180,180,0.06)' }}>
              <Link size={18} className="mx-auto mb-2 opacity-20" style={{ color: 'var(--text-muted)' }} />
              <p className="text-[11px] font-light" style={mutedStyle}>No share links yet</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {tokens.map(token => {
                const expired = isExpired(token);
                return (
                  <div key={token.id} className="border rounded px-4 py-3"
                    style={{ borderColor: expired ? 'rgba(239,68,68,0.2)' : 'rgba(180,180,180,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[12px] font-light" style={{ color: expired ? 'rgba(180,180,180,0.3)' : 'var(--text-body)' }}>
                            {token.label}
                          </span>
                          {expired && (
                            <span className="text-[8px] font-mono tracking-widest uppercase px-1.5 py-0.5 border"
                              style={{ color: '#ef4444', borderColor: '#ef4444', opacity: 0.7 }}>
                              Expired
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[9px] font-mono truncate" style={{ color: 'rgba(180,180,180,0.3)' }}>
                            {buildShareUrl(token.token).replace('https://', '').substring(0, 42)}...
                          </span>
                        </div>
                        {token.expires_at && (
                          <div className="flex items-center gap-1 mt-1">
                            <Clock size={8} style={{ color: 'rgba(180,180,180,0.3)' }} />
                            <span className="text-[9px] font-mono" style={{ color: 'rgba(180,180,180,0.3)' }}>
                              Expires {new Date(token.expires_at).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {!expired && (
                          <button
                            onClick={() => handleCopy(token)}
                            className="p-1.5 rounded transition-colors"
                            style={{ color: copiedId === token.id ? 'var(--accent-glow)' : 'rgba(180,180,180,0.4)' }}
                            title="Copy link"
                          >
                            {copiedId === token.id ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        )}
                        <button
                          onClick={() => handleRevoke(token.id)}
                          className="p-1.5 rounded transition-colors"
                          style={{ color: 'rgba(180,180,180,0.3)' }}
                          onMouseEnter={e => (e.currentTarget.style.color = '#ef4444')}
                          onMouseLeave={e => (e.currentTarget.style.color = 'rgba(180,180,180,0.3)')}
                          title="Revoke link"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* New link form */}
          {showNewForm && (
            <div className="border rounded p-4 flex flex-col gap-3"
              style={{ borderColor: 'rgba(0,212,255,0.2)', background: 'rgba(0,212,255,0.03)' }}>
              <div>
                <label className="text-[9px] font-mono tracking-widest uppercase mb-1.5 block" style={mutedStyle}>
                  Link label
                </label>
                <input
                  value={newLabel}
                  onChange={e => setNewLabel(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCreate()}
                  className="w-full px-3 py-2 text-[12px] font-light rounded border outline-none"
                  style={{
                    background: 'var(--bg-primary)',
                    borderColor: 'rgba(180,180,180,0.12)',
                    color: 'var(--text-body)',
                  }}
                  placeholder="e.g. Client review, Stakeholder update"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-[9px] font-mono tracking-widest uppercase mb-1.5 block" style={mutedStyle}>
                  Expiry
                </label>
                <div className="flex gap-1.5 flex-wrap">
                  {EXPIRY_OPTIONS.map(opt => (
                    <button
                      key={String(opt.value)}
                      onClick={() => setExpiryDays(opt.value)}
                      className="px-2.5 py-1 text-[9px] font-mono tracking-widest uppercase border rounded transition-colors"
                      style={{
                        borderColor: expiryDays === opt.value ? 'var(--accent-glow)' : 'rgba(180,180,180,0.12)',
                        color: expiryDays === opt.value ? 'var(--accent-glow)' : 'rgba(180,180,180,0.4)',
                        background: expiryDays === opt.value ? 'rgba(0,212,255,0.06)' : 'transparent',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleCreate}
                  disabled={creating || !newLabel.trim()}
                  className="flex-1 py-2 text-[10px] font-mono tracking-widest uppercase border rounded transition-colors disabled:opacity-40"
                  style={{ background: 'var(--accent-glow)', color: 'var(--bg-primary)', borderColor: 'var(--accent-glow)' }}
                >
                  {creating ? 'Creating...' : 'Create Link'}
                </button>
                <button
                  onClick={() => setShowNewForm(false)}
                  className="px-4 py-2 text-[10px] font-mono tracking-widest uppercase border rounded transition-colors"
                  style={{ borderColor: 'rgba(180,180,180,0.12)', color: 'rgba(180,180,180,0.4)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {!showNewForm && (
          <div className="px-5 py-4 border-t flex-shrink-0" style={borderStyle}>
            <button
              onClick={() => setShowNewForm(true)}
              className="w-full flex items-center justify-center gap-2 py-2.5 border rounded text-[10px] font-mono tracking-widest uppercase transition-colors"
              style={{ borderColor: 'rgba(0,212,255,0.3)', color: 'var(--accent-glow)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,212,255,0.05)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <Plus size={12} />
              New Share Link
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
