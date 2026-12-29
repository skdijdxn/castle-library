/* Accounts. Signing in keeps her library online, so it opens on any phone or computer.
   Talks to Firebase directly over its web addresses, so there is no big Firebase file to load.
   Signed out, nothing here runs and the library stays in this browser like before. */
window.Lib = window.Lib || {};
(() => {
  // From the Firebase console. These are meant to be public: database-rules.json is what keeps each library private.
  const FIREBASE = {
    apiKey: 'AIzaSyDHaeunYUoK_G4aH9Ixk92hsvlkFMF1RhQ',
    databaseURL: 'https://caste-library-default-rtdb.firebaseio.com',
  };
  const SESSION = 'castle-account', store = Lib.store;
  const listeners = [];
  let user = null; // { uid, email, refresh, id, exp }
  let state = 'off'; // off, saving, saved, offline, blocked
  const tell = s => { state = s; listeners.forEach(f => f(s)); };

  /* ---------- talking to Firebase ---------- */
  const SAY = {
    EMAIL_EXISTS: "That username is taken. Pick another, or sign in if it's yours.",
    INVALID_LOGIN_CREDENTIALS: "That username and password don't match an account.",
    INVALID_PASSWORD: "That username and password don't match an account.",
    EMAIL_NOT_FOUND: "That username and password don't match an account.",
    BAD_NAME: 'Use 3 to 20 letters and numbers for the username, with no spaces.',
    INVALID_EMAIL: 'Use 3 to 20 letters and numbers for the username, with no spaces.',
    MISSING_PASSWORD: 'Type a password.',
    WEAK_PASSWORD: 'Use a password with at least 6 characters.',
    PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'That password is too simple. Try a longer one with numbers and capital letters.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a few minutes and try again.',
    USER_DISABLED: 'This account has been turned off.',
    OPERATION_NOT_ALLOWED: "Email sign-in isn't turned on in Firebase yet.",
    PASSWORD_LOGIN_DISABLED: "Email sign-in isn't turned on in Firebase yet.",
    CONFIGURATION_NOT_FOUND: "Email sign-in isn't turned on in Firebase yet.",
    OFFLINE: "Can't reach the account service. Check the internet connection and try again.",
  };
  const oops = code => Object.assign(new Error(SAY[code] || "That didn't work. Try again in a minute."), { code });

  async function ask(url, opt = {}) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 30000);
    try {
      const r = await fetch(url, { ...opt, signal: c.signal, cache: 'no-store' }), j = await r.json().catch(() => null);
      return { ok: r.ok, status: r.status, j };
    } catch (e) { throw oops('OFFLINE'); } finally { clearTimeout(t); }
  }
  const post = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  async function auth(action, body) {
    const r = await ask(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${FIREBASE.apiKey}`, post(body));
    if (!r.ok) throw oops(String(r.j?.error?.message || '').split(' ')[0]);
    return r.j;
  }

  // Firebase only knows email addresses, so a username is dressed up as one. No mail is ever sent to it.
  const HOME = '@users.caste-library.firebaseapp.com';
  const address = name => { const n = name.trim().toLowerCase(); if (n.includes('@')) return n; if (!/^[a-z0-9_-]{3,20}$/.test(n)) throw oops('BAD_NAME'); return n + HOME; };

  const remember = () => { try { user ? localStorage.setItem(SESSION, JSON.stringify(user)) : localStorage.removeItem(SESSION); } catch (e) { /* private window */ } };
  const recall = () => { try { const u = JSON.parse(localStorage.getItem(SESSION) || 'null'); return u && u.uid && u.refresh ? u : null; } catch (e) { return null; } };
  const from = j => ({ uid: j.localId, email: j.email, refresh: j.refreshToken, id: j.idToken, exp: Date.now() + (j.expiresIn - 120) * 1000 });

  // The pass that opens her library lasts an hour, then is swapped for a new one
  async function pass(fresh) {
    const u = user; if (!fresh && u.exp > Date.now()) return u.id;
    const r = await ask(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(u.refresh) });
    if (!r.ok) { // password changed or account deleted somewhere else
      if (r.status === 400 && user === u) { leave(); ended?.(); }
      throw oops(r.status === 400 ? 'ENDED' : 'OFFLINE');
    }
    Object.assign(u, { id: r.j.id_token, refresh: r.j.refresh_token, exp: Date.now() + (r.j.expires_in - 120) * 1000 });
    if (user === u) remember(); return u.id;
  }
  async function db(path, method = 'GET', body) {
    const uid = user.uid, text = body === undefined ? undefined : JSON.stringify(body);
    for (let again = false; ; again = true) {
      const r = await ask(`${FIREBASE.databaseURL}/libraries/${uid}${path}.json?auth=${await pass(again)}`, { method, body: text, keepalive: !!text && text.length < 20000 });
      if (r.ok) return r.j;
      if (r.status === 401 || r.status === 403) { if (again) throw oops('BLOCKED'); } else throw oops('OFFLINE');
    }
  }

  /* ---------- keeping both copies the same ----------
     Only the details that changed are sent, so two devices never overwrite each other's books.
     "rev" goes up by one with every save. If it isn't what this device expects, something changed elsewhere. */
  let busy = null, more = false, timer = 0, tries = 0, waiting = null;
  const reading = () => !!document.querySelector('#book[open]'); // don't change a book while she has it open

  async function once(full) {
    const u = user, gone = () => { if (user !== u) throw oops('LEFT'); };
    if (waiting) full = true; else if (!full) full = (await db('/rev') || 0) !== store.rev;
    gone();
    if (full && reading()) { waiting = true; full = false; }
    if (full) {
      const there = await db(''); gone();
      if (!there && store.rev) { await pass(true); gone(); } // makes sure the account still exists before filling it again
      if (reading()) waiting = true; else { waiting = null; store.take(there); }
    }
    const out = store.changes();
    if (out) { await db('', 'PATCH', { ...out.patch, rev: { '.sv': { increment: 1 } } }); gone(); store.sent(out.mark); }
  }
  function sync(full) {
    if (!user) return Promise.resolve(false);
    if (busy) { more = true; return busy; }
    clearTimeout(timer); timer = 0; const u = user;
    if (store.changes() || full) tell('saving');
    return busy = (async () => {
      try { do { more = false; await once(full); full = false; } while (more); tries = 0; if (user === u) tell('saved'); return true; }
      catch (e) {
        if (user !== u) return false;
        tell(e.code === 'BLOCKED' ? 'blocked' : 'offline'); later(Math.min(120000, 8000 * 2 ** tries++)); return false;
      } finally { busy = null; if (more && user && !timer) later(1200); }
    })();
  }
  const later = ms => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; sync(); }, ms); };
  store.onSave(() => { if (!user) return; if (busy) more = true; else { if (state === 'saved') tell('saving'); later(1200); } });
  addEventListener('online', () => sync());
  document.addEventListener('visibilitychange', () => { if (user && (!document.hidden || timer)) sync(); });
  setInterval(() => { if (user && !document.hidden && !timer) sync(); }, 60000);

  // Another tab signed in or out: start over so both tabs show the same library
  addEventListener('storage', e => { if ((e.key === SESSION || e.key === null) && (recall()?.uid || '') !== (user?.uid || '')) location.reload(); });

  /* ---------- in and out ---------- */
  let ended = null;
  function enter(j) { user = from(j); remember(); waiting = null; tries = 0; }
  function leave() { // changes that never got online stay in this browser for next time
    const uid = user.uid, keep = !!store.changes(); user = null; remember(); clearTimeout(timer); timer = 0; more = false;
    if (!keep) store.forget(uid); store.use(''); tell('off'); return keep;
  }
  const settle = async () => { while (busy) await busy; };

  const account = Lib.account = {
    get user() { return user && { uid: user.uid, name: user.email.replace(HOME, '') }; },
    get state() { return state; },
    onChange(f) { listeners.push(f); },
    onEnd(f) { ended = f; },

    begin() { user = recall(); if (user) { store.use(user.uid); state = 'saving'; } else store.use(''); },
    sync,

    // A new account starts with whatever is already on the shelves
    async create(username, password) {
      const email = address(username); if (!email.endsWith(HOME)) throw oops('BAD_NAME');
      const j = await auth('signUp', { email, password, returnSecureToken: true }), text = store.exportText(), had = store.books.length;
      enter({ ...j, email: j.email || email }); store.use(user.uid, text); if (!store.profile.name) store.setProfile({ ...store.profile, name: username.trim() }, store.customName);
      const ok = await sync(true); if (ok) store.forget(''); return { ok, moved: had };
    },
    async signIn(username, password) {
      enter(await auth('signInWithPassword', { email: address(username), password, returnSecureToken: true })); store.use(user.uid);
      return { ok: await sync(true) };
    },
    // Books saved in this browser before signing in
    strays: () => (user ? store.guestBooks().filter(b => !store.find(b)).length : 0),
    async adopt() { const r = store.restore(store.guestText()); await settle(); if (await sync()) store.forget(''); return r.added; },

    async signOut() { if (store.changes()) await Promise.race([sync(), new Promise(r => setTimeout(r, 5000))]); return user ? leave() : false; },
    async changePassword(old, next) {
      const j = await auth('signInWithPassword', { email: user.email, password: old, returnSecureToken: true });
      enter({ email: user.email, localId: user.uid, ...await auth('update', { idToken: j.idToken, password: next, returnSecureToken: true }) });
    },
    // Erases the online copy and the account. The books go back to being saved in this browser only.
    async erase(password) {
      const j = await auth('signInWithPassword', { email: user.email, password, returnSecureToken: true });
      await settle(); enter(j); const u = user, text = store.exportText();
      user = null; clearTimeout(timer); timer = 0; // nothing may be sent again while this runs
      try {
        const r = await ask(`${FIREBASE.databaseURL}/libraries/${u.uid}.json?auth=${u.id}`, { method: 'DELETE' }); if (!r.ok) throw oops('BLOCKED');
        await auth('delete', { idToken: u.id });
      } catch (e) { user = u; later(1200); throw e; }
      remember(); store.use(''); store.restore(text); store.forget(u.uid); tell('off');
    },
  };
})();
