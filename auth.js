/* TIXO Studio - Sign in / Sign up
   NOTE: GitHub Pages has no server, so accounts are stored only in the visitor's own
   browser (localStorage). For real shared accounts, swap read/write for Firebase or Supabase. */
(function () {
  'use strict';
  var USERS = 'tixo_users', SESSION = 'tixo_session';
  var modal = document.getElementById('auth-modal');
  var guest = document.getElementById('auth-guest');
  var userBox = document.getElementById('auth-user');
  var nameEl = document.getElementById('auth-name');
  var forms = { signin: document.getElementById('form-signin'), signup: document.getElementById('form-signup') };
  var opener = null;

  function read(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  async function hashPw(pw, salt) {
    var enc = new TextEncoder();
    var key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    var bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
    return hex(bits);
  }
  function msg(form, text, ok) {
    var m = form.querySelector('.auth-msg');
    m.textContent = text || '';
    m.className = 'auth-msg' + (ok ? ' ok' : '');
  }
  function render() {
    var email = null, u = null;
    try { email = localStorage.getItem(SESSION); } catch (e) {}
    if (email) u = read(USERS, {})[email];
    guest.hidden = !!u;
    userBox.hidden = !u;
    if (u) nameEl.textContent = u.name.split(' ')[0];
  }
  function showForm(which) {
    Object.keys(forms).forEach(function (k) { forms[k].hidden = k !== which; msg(forms[k], ''); });
  }
  function openModal(which) {
    showForm(which);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(function () { forms[which].querySelector('input').focus(); }, 30);
  }
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.documentElement.style.overflow = '';
    if (opener) opener.focus();
  }

  forms.signin.addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector('.auth-submit');
    var email = f.elements.email.value.trim().toLowerCase(), pw = f.elements.password.value;
    if (!email || !pw) return msg(f, 'Enter your email and password.');
    btn.disabled = true;
    try {
      var u = read(USERS, {})[email];
      if (!u || (await hashPw(pw, u.salt)) !== u.hash) return msg(f, 'Incorrect email or password.');
      localStorage.setItem(SESSION, email);
      f.reset(); render(); closeModal();
    } catch (err) { msg(f, 'Something went wrong. Please try again over https.'); }
    finally { btn.disabled = false; }
  });

  forms.signup.addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector('.auth-submit');
    var name = f.elements.name.value.trim(), email = f.elements.email.value.trim().toLowerCase();
    var pw = f.elements.password.value, pw2 = f.elements.confirm.value;
    if (name.length < 2) return msg(f, 'Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg(f, 'Enter a valid email address.');
    if (pw.length < 8) return msg(f, 'Password must be at least 8 characters.');
    if (pw !== pw2) return msg(f, 'Passwords do not match.');
    btn.disabled = true;
    try {
      var users = read(USERS, {});
      if (users[email]) return msg(f, 'An account with this email already exists.');
      var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      users[email] = { name: name, salt: salt, hash: await hashPw(pw, salt), created: Date.now() };
      if (!write(USERS, users)) return msg(f, 'Could not save your account. Is browser storage disabled?');
      localStorage.setItem(SESSION, email);
      f.reset(); render(); closeModal();
    } catch (err) { msg(f, 'Something went wrong. Please try again over https.'); }
    finally { btn.disabled = false; }
  });

  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-auth-open]');
    if (o) {
      e.preventDefault();
      if (!modal.classList.contains('open')) opener = o;
      openModal(o.getAttribute('data-auth-open'));
      return;
    }
    if (e.target.closest('[data-auth-close]') || e.target === modal) closeModal();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
  document.getElementById('auth-logout').addEventListener('click', function () {
    try { localStorage.removeItem(SESSION); } catch (e) {}
    render();
  });
  window.addEventListener('storage', render);
  render();
})();
