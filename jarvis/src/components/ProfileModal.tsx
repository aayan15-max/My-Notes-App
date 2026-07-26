import React, { useState, useEffect } from 'react';
import { X, User, Lock, Mail, ShieldAlert, Trash2, Calendar, MessageSquare, FileText, Bookmark, Check } from 'lucide-react';
import { Statistics } from '../types';

interface ProfileModalProps {
  token: string;
  onClose: () => void;
  onLogout: () => void;
  onAvatarUpdate: (newAvatar: string) => void;
  onNameUpdate: (newName: string) => void;
}

export default function ProfileModal({ token, onClose, onLogout, onAvatarUpdate, onNameUpdate }: ProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'stats'>('profile');
  const [stats, setStats] = useState<Statistics | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileMessage, setProfileMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [securityMessage, setSecurityMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [deleteStep, setDeleteStep] = useState(0); // 0 = initial, 1 = warning, 2 = deleting

  // Pre-set avatars users can choose from (Dicebear styles or geometric)
  const avatarPresets = [
    `https://api.dicebear.com/7.x/initials/svg?seed=JARVIS`,
    `https://api.dicebear.com/7.x/bottts/svg?seed=Helper`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Aaryan`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Sofia`,
    `https://api.dicebear.com/7.x/avataaars/svg?seed=Leo`,
    `https://api.dicebear.com/7.x/pixel-art/svg?seed=Gamer`,
  ];

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const res = await fetch('/api/statistics', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStats(data);
        setName(data.name || '');
        setAvatar(data.avatar || '');
      }
    } catch (err) {
      console.error('Failed to load stats', err);
    } finally {
      setLoadingStats(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ name, avatar }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update profile');

      setProfileMessage({ type: 'success', text: 'Profile updated successfully!' });
      onNameUpdate(name);
      onAvatarUpdate(avatar);
      // Update local storage user info
      const stored = localStorage.getItem('chat_user_info');
      if (stored) {
        const user = JSON.parse(stored);
        user.name = name;
        user.avatar = avatar;
        localStorage.setItem('chat_user_info', JSON.stringify(user));
      }
    } catch (err: any) {
      setProfileMessage({ type: 'error', text: err.message || 'Error updating profile' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityMessage(null);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to change password');

      setSecurityMessage({ type: 'success', text: 'Password changed successfully!' });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      setSecurityMessage({ type: 'error', text: err.message || 'Error changing password' });
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const res = await fetch('/api/auth/delete-account', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.ok) {
        onLogout();
        onClose();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete account');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting account');
    }
  };

  const formatDate = (isoStr?: string) => {
    if (!isoStr) return '';
    return new Date(isoStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in" id="profile-modal-backdrop">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden" id="profile-modal-body">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <User className="w-5 h-5 text-emerald-500" />
            User Settings & Statistics
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            id="profile-modal-close-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b border-slate-100 dark:border-slate-800/80 px-6 bg-slate-50/50 dark:bg-slate-950/20">
          <button
            onClick={() => setActiveTab('profile')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-all ${
              activeTab === 'profile'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            Profile Info
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-all ${
              activeTab === 'stats'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            Usage Analytics
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`py-3 px-4 text-sm font-medium border-b-2 transition-all ${
              activeTab === 'security'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            Security & Danger Zone
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'profile' && (
            <form onSubmit={handleUpdateProfile} className="space-y-6">
              {profileMessage && (
                <div className={`p-3.5 rounded-xl text-sm font-medium border ${
                  profileMessage.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/50 text-emerald-600'
                    : 'bg-rose-50 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/50 text-rose-600'
                }`}>
                  {profileMessage.text}
                </div>
              )}

              {/* Avatar Selector */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Profile Photo</label>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl border-2 border-emerald-500 overflow-hidden bg-slate-50 dark:bg-slate-850 shadow-inner flex items-center justify-center">
                    {avatar ? (
                      <img src={avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-8 h-8 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Select a premium preset style:</p>
                    <div className="flex flex-wrap gap-2">
                      {avatarPresets.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setAvatar(preset)}
                          className={`w-9 h-9 rounded-xl overflow-hidden border-2 transition hover:scale-105 ${
                            avatar === preset ? 'border-emerald-500 shadow-sm' : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <img src={preset} alt="preset" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {/* Custom Image URL Option */}
                <div className="mt-2.5">
                  <input
                    type="text"
                    placeholder="Or paste custom image URL..."
                    value={avatar}
                    onChange={(e) => setAvatar(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Email (Readonly) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Email Address (Primary)</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                  <input
                    type="email"
                    disabled
                    value={stats?.email || ''}
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 text-sm focus:outline-none cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition shadow-md shadow-emerald-600/10"
              >
                Save Profile Updates
              </button>
            </form>
          )}

          {activeTab === 'stats' && (
            <div className="space-y-6">
              {loadingStats ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Loading analytics...</p>
                </div>
              ) : stats ? (
                <div className="space-y-6">
                  {/* Grid metrics */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                      <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 mb-1">
                        <MessageSquare className="w-4.5 h-4.5 text-blue-500" />
                        <span className="text-xs font-semibold uppercase tracking-wider">Total Conversations</span>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalChats}</p>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                      <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 mb-1">
                        <Bookmark className="w-4.5 h-4.5 text-amber-500" />
                        <span className="text-xs font-semibold uppercase tracking-wider">Messages Sent/Received</span>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalMessages}</p>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                      <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 mb-1">
                        <FileText className="w-4.5 h-4.5 text-emerald-500" />
                        <span className="text-xs font-semibold uppercase tracking-wider">Documents Synced</span>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white">{stats.totalFiles}</p>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20">
                      <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400 mb-1">
                        <Calendar className="w-4.5 h-4.5 text-purple-500" />
                        <span className="text-xs font-semibold uppercase tracking-wider">Joined Date</span>
                      </div>
                      <p className="text-md font-bold text-slate-900 dark:text-white mt-1.5">{formatDate(stats.createdAt)}</p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-emerald-500/10 bg-emerald-500/5 flex items-start gap-3">
                    <Check className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-emerald-800 dark:text-emerald-400">Account Health: Active</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Your AI chats are secured using end-to-end user encryption. Clear session caches to start afresh.</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-center text-slate-500">Failed to load statistics.</p>
              )}
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              {/* Change Password form */}
              <form onSubmit={handleChangePassword} className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2">
                  Change account password
                </h3>
                {securityMessage && (
                  <div className={`p-3 rounded-xl text-sm border ${
                    securityMessage.type === 'success' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-rose-50 border-rose-100 text-rose-600'
                  }`}>
                    {securityMessage.text}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-500">Current Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase text-slate-500">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2 bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-semibold rounded-lg transition"
                >
                  Update Password
                </button>
              </form>

              {/* Danger Zone */}
              <div className="border border-rose-500/20 bg-rose-500/5 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                  <ShieldAlert className="w-5 h-5 flex-shrink-0" />
                  <h4 className="text-sm font-bold uppercase tracking-wider">Danger Zone</h4>
                </div>
                <p className="text-xs text-rose-700 dark:text-rose-400">
                  Deleting your account will irreversibly remove your name, email, profile photo, uploaded documents, conversation history, and preferences. This action cannot be undone.
                </p>

                {deleteStep === 0 ? (
                  <button
                    onClick={() => setDeleteStep(1)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition shadow-md shadow-rose-600/10"
                    id="btn-delete-account-trigger"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Account Permanently
                  </button>
                ) : (
                  <div className="p-3.5 bg-rose-100/30 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 rounded-xl space-y-3">
                    <p className="text-xs font-semibold text-rose-800 dark:text-rose-400">Are you absolutely sure you want to proceed?</p>
                    <div className="flex gap-2">
                      <button
                        onClick={handleDeleteAccount}
                        className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition"
                        id="btn-delete-account-confirm"
                      >
                        Yes, delete everything
                      </button>
                      <button
                        onClick={() => setDeleteStep(0)}
                        className="px-4 py-1.5 bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-300 dark:hover:bg-slate-700 transition"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
