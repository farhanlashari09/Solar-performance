import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useSolar } from '../../context/SolarContext';
import { Language } from '../../types';
import { translatePortalText } from '../../i18n/portal';
import {
  User,
  Sun,
  Lock,
  LogOut,
} from 'lucide-react';

interface ProfileSettingsViewProps {
  onOpenOnboarding: () => void;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  onOpenOnboarding,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const { currentUser, logout } = useAuth();
  const { systems } = useSolar();
  const isAdmin = currentUser?.role === 'admin';

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {t.profile.title}
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {t.profile.subtitle}
        </p>
      </div>

      {/* Personal Info Card */}
      <div className="solar-card p-6">
        <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
          <User className="w-4 h-4 text-emerald-600" />
          <span>{t.profile.personalInfo}</span>
        </h3>

        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-name" className="block font-semibold text-slate-700 mb-1">
                {t.profile.fullName}
              </label>
              <input
                id="profile-name"
                type="text"
                readOnly
                value={currentUser?.name || ''}
                className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-xl font-medium text-slate-600"
              />
            </div>

            <div>
              <label htmlFor="profile-email" className="block font-semibold text-slate-700 mb-1">
                {t.profile.verifiedEmail}
              </label>
              <div className="relative">
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  disabled
                  value={currentUser?.email || ''}
                  className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-xl font-medium text-slate-500 cursor-not-allowed"
                />
                <span className="absolute right-3 top-2.5 text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-bold">
                  {translatePortalText(language, 'Verified')}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {t.profile.preferredLanguage}
            </label>
            <div className="grid grid-cols-3 gap-2.5 max-w-md">
              {[
                { code: 'en' as Language, label: translatePortalText(language, 'English') },
                { code: 'ur' as Language, label: translatePortalText(language, 'اردو (Urdu)') },
                { code: 'ur-roman' as Language, label: translatePortalText(language, 'Roman Urdu') },
              ].map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  className={`p-2.5 rounded-xl border text-center font-bold transition-all ${
                    language === l.code
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* Client-only registered systems card */}
      {!isAdmin && (
        <div className="solar-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sun className="w-4 h-4 text-emerald-600" />
              <span>{t.profile.solarSystemsManager}</span>
            </h3>

            <button
              onClick={onOpenOnboarding}
              className="text-xs font-bold text-emerald-700 hover:bg-emerald-50 py-1.5 px-3 rounded-lg border border-emerald-200 transition-colors"
            >
              {t.profile.addNewSystem}
            </button>
          </div>

          <div className="space-y-3">
            {systems.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h4 className="font-bold text-slate-900">{s.name}</h4>
                  <p className="text-slate-500 mt-0.5">
                    {s.location} • {translatePortalText(language, 'Inverter:')} {s.inverterBrand} {s.inverterModel} • {translatePortalText(language, 'Panels:')} {s.panelCount} {translatePortalText(language, 'units')}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-emerald-800 bg-white border border-emerald-200 px-2 py-1 rounded">
                    {s.capacityKw} kW
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    s.connectionStatus === 'connected'
                      ? 'bg-[#e9f4ed] text-[#2e7158]'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    {translatePortalText(language, s.connectionStatus === 'connected' ? 'Active' : 'Not connected')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Account Security & Password Change */}
      <div className="solar-card p-6">
        <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Lock className="w-4 h-4 text-emerald-600" />
          <span>{t.profile.securitySection}</span>
        </h3>

        <p className="text-xs leading-5 text-slate-600">
          {translatePortalText(language, 'Password changes are not available in profile settings. Log out and use Forgot password on the sign-in screen to reset it securely.')}
        </p>
      </div>

      {/* Logout */}
      <div className="pt-2">
        <button
          onClick={logout}
          className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.nav.logout}</span>
        </button>
      </div>
    </div>
  );
};
