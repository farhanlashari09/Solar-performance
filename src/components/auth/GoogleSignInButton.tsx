import React, { useEffect, useRef, useState } from 'react';
import { authApi } from '../../services/api';

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleIdentityApi {
  initialize: (options: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (element: HTMLElement, options: {
    type: 'standard';
    theme: 'outline';
    size: 'large';
    text: 'continue_with';
    shape: 'pill';
    width: number;
    locale: string;
  }) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentityApi } };
  }
}

let googleScriptPromise: Promise<void> | null = null;

const loadGoogleIdentityServices = (): Promise<void> => {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-google-identity]');
      const script = existing || document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';
      script.onload = () => resolve();
      script.onerror = () => {
        googleScriptPromise = null;
        reject(new Error('Google sign-in could not be loaded. Check your internet connection.'));
      };
      if (!existing) document.head.appendChild(script);
    });
  }
  return googleScriptPromise;
};

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
  language: string;
  disabled?: boolean;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  onCredential,
  onError,
  language,
  disabled = false,
}) => {
  const [clientId, setClientId] = useState('');
  const [isReady, setIsReady] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);
  const credentialHandler = useRef(onCredential);
  const errorHandler = useRef(onError);

  useEffect(() => {
    credentialHandler.current = onCredential;
    errorHandler.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    let active = true;
    void authApi.googleConfig().then((config) => {
      if (active && config.success) setClientId(config.googleClientId || '');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!clientId || !buttonRef.current) return;
    let active = true;
    void loadGoogleIdentityServices().then(() => {
      if (!active || !buttonRef.current || !window.google?.accounts?.id) return;
      const identity = window.google.accounts.id;
      buttonRef.current.replaceChildren();
      identity.initialize({
        client_id: clientId,
        callback: ({ credential }) => credentialHandler.current(credential),
      });
      identity.renderButton(buttonRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: Math.min(360, Math.max(240, window.innerWidth - 96)),
        locale: language === 'ur' ? 'ur' : 'en',
      });
      setIsReady(true);
    }).catch((error: Error) => {
      if (active) errorHandler.current(error.message);
    });
    return () => { active = false; };
  }, [clientId, language]);

  const showSetupMessage = () => errorHandler.current(
    'Google sign-in is not configured. Add GOOGLE_CLIENT_ID to the server environment and authorize this website origin in Google Cloud Console.',
  );

  return (
    <div className="flex min-h-11 justify-center">
      {clientId ? (
        <div
          ref={buttonRef}
          aria-label="Continue with Google"
          className={`min-h-11 ${disabled || !isReady ? 'pointer-events-none opacity-60' : ''}`}
        />
      ) : (
        <button
          type="button"
          onClick={showSetupMessage}
          className="flex min-h-11 w-full items-center justify-center gap-3 rounded-full border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 6)" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.72 7.18l7.64 5.93c4.46-4.12 7.12-10.2 7.12-17.58Z" />
            <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 0)" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.64-5.93c-2.12 1.42-4.84 2.26-8.26 2.26-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
          </svg>
          Continue with Google
        </button>
      )}
    </div>
  );
};
