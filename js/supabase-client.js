
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cfg = window.APP_CONFIG || {};

const configured =
  cfg.SUPABASE_URL &&
  cfg.SUPABASE_URL.startsWith('https://') &&
  cfg.SUPABASE_ANON_KEY &&
  !cfg.SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
  !cfg.SUPABASE_ANON_KEY.includes('YOUR_SUPABASE');

const supabase = configured
  ? createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
  : null;

let authMode = 'login';
window.__savedTripsCache = [];

window.getAccessToken = async () => {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.access_token || null;
};

window.openAuthDialog = () => {
  document.getElementById('auth-dialog').classList.remove('hidden');
  document.getElementById('auth-dialog').classList.add('flex');
};

window.closeAuthDialog = () => {
  document.getElementById('auth-dialog').classList.add('hidden');
  document.getElementById('auth-dialog').classList.remove('flex');
};

function showAuthMessage(message, error = true) {
  const el = document.getElementById('auth-message');
  if (el) {
    el.textContent = message;
    el.className = error
      ? 'text-sm text-rose-600'
      : 'text-sm text-emerald-700';
  }
}

function setMode(mode) {
  authMode = mode;

  document.getElementById('auth-mode-login').className =
    mode === 'login'
      ? 'rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white'
      : 'rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700';

  document.getElementById('auth-mode-register').className =
    mode === 'register'
      ? 'rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white'
      : 'rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700';

  document.getElementById('auth-submit').textContent =
    mode === 'login' ? 'Sign in' : 'Create account';

  document.getElementById('auth-password').autocomplete =
    mode === 'login' ? 'current-password' : 'new-password';

  showAuthMessage('');
}

async function refreshSavedTrips() {
  const token = await window.getAccessToken();

  if (!token) {
    window.__savedTripsCache = [];
    if (window.renderSavedTrips) window.renderSavedTrips();
    return;
  }

  const res = await fetch('https://ai-travel-planner-1-i9yf.onrender.com/api/trips', {
    headers: { Authorization: `Bearer ${token}` }
  });

  const data = await res.json();

  if (!res.ok) throw new Error(data.error || 'Could not load saved trips');

  window.__savedTripsCache = data.trips || [];

  if (window.renderSavedTrips) window.renderSavedTrips();
}

function updateAccount(session) {
  const label = document.getElementById('account-label');
  const action = document.getElementById('account-action');

  if (!label || !action) return;

  label.textContent = session?.user?.email || 'Not signed in';
  action.textContent = session ? 'Sign out' : 'Sign in';

  action.onclick = async () => {
    if (session && supabase) {
      await supabase.auth.signOut();
    } else {
      window.openAuthDialog();
    }
  };
}

document.getElementById('auth-mode-login')
  .addEventListener('click', () => setMode('login'));

document.getElementById('auth-mode-register')
  .addEventListener('click', () => setMode('register'));

document.getElementById('auth-form')
  .addEventListener('submit', async event => {
    event.preventDefault();

    if (!supabase) {
      showAuthMessage(
        'Check your Supabase URL and publishable key in config.js.'
      );
      return;
    }

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    const submit = document.getElementById('auth-submit');

    submit.disabled = true;
    submit.textContent = 'Please wait...';
    showAuthMessage('');

    try {
      if (authMode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password
        });

        if (error) throw error;

        if (!data.session) {
          showAuthMessage(
            'Account created. Check your email to confirm, then sign in.',
            false
          );
        } else {
          window.closeAuthDialog();
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        window.closeAuthDialog();
      }
    } catch (error) {
      console.error('Authentication error:', error);
      showAuthMessage(error.message);
    } finally {
      submit.disabled = false;
      submit.textContent =
        authMode === 'login' ? 'Sign in' : 'Create account';
    }
  });

async function onSession(session) {
  updateAccount(session);

  if (session) {
    try {
      await refreshSavedTrips();
    } catch (error) {
      console.error('Saved trips error:', error);
    }
  } else {
    window.__savedTripsCache = [];
    if (window.renderSavedTrips) window.renderSavedTrips();
  }
}

if (!supabase) {
  updateAccount(null);
  showAuthMessage(
    'Configure Supabase in frontend/js/config.js to enable online accounts.',
    false
  );
} else {
  const { data: { session } } = await supabase.auth.getSession();

  await onSession(session);

  supabase.auth.onAuthStateChange((_event, nextSession) => {
    queueMicrotask(() => onSession(nextSession));
  });
}
