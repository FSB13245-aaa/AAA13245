/* 安心陪诊 H5 · 云端登录门禁（邮箱验证码登录 / 注册） */
(function () {
  var cloud = window.PZCloud;
  var pending = null;
  var onSignedIn = null;

  function overlay() {
    var el = document.getElementById('login-overlay');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'login-overlay';
    el.className = 'login-overlay';
    document.body.appendChild(el);
    return el;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function show(error, notice) {
    var el = overlay();
    el.hidden = false;
    el.innerHTML =
      '<div class="login-panel">' +
        '<div class="login-brand">安心陪诊</div>' +
        '<div class="login-sub">专业就医陪伴 · 云端服务</div>' +
        '<div class="login-desc">登录后即可同步订单、就诊档案、收藏与入驻申请，数据按账号隔离保存。</div>' +
        '<label class="form-label">邮箱地址</label>' +
        '<input class="input" id="login-email" type="email" autocomplete="email" placeholder="请输入邮箱，用于接收验证码" />' +
        '<button class="btn line block mt12" data-login="send" id="login-send">获取验证码</button>' +
        '<label class="form-label" style="margin-top:16px">验证码</label>' +
        '<input class="input" id="login-code" inputmode="numeric" autocomplete="one-time-code" placeholder="请输入邮箱收到的验证码" />' +
        '<button class="btn gradient block mt16" style="padding:13px" data-login="submit" id="login-submit">登录 / 注册</button>' +
        '<div class="login-error" id="login-error">' + esc(error || '') + '</div>' +
        '<div class="login-notice" id="login-notice">' + esc(notice || '') + '</div>' +
        '<div class="login-foot">邮箱验证码登录 · 新用户验证后自动注册，无需密码</div>' +
      '</div>';
  }

  function hide() {
    var el = document.getElementById('login-overlay');
    if (el) { el.hidden = true; el.innerHTML = ''; }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text || '';
  }

  function busy(on) {
    ['login-send', 'login-submit'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.disabled = !!on;
    });
  }

  async function sendCode() {
    var email = (document.getElementById('login-email') || {}).value || '';
    email = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setText('login-error', '请输入正确的邮箱地址');
      return;
    }
    setText('login-error', '');
    setText('login-notice', '');
    busy(true);
    try {
      var sent = await cloud.auth.sendOtp({ email: email });
      if (sent.error) {
        setText('login-error', sent.error.message || '验证码发送失败，请稍后重试');
        pending = null;
        return;
      }
      pending = {
        email: email,
        verificationId: sent.data.verificationId,
        isExistingUser: sent.data.isExistingUser,
      };
      setText('login-notice', '验证码已发送至 ' + email + '，请查收后填写');
    } catch (e) {
      setText('login-error', (e && e.message) || '网络异常，请稍后重试');
      pending = null;
    } finally {
      busy(false);
    }
  }

  async function submitCode() {
    var email = ((document.getElementById('login-email') || {}).value || '').trim();
    var token = ((document.getElementById('login-code') || {}).value || '').trim();
    if (!pending || pending.email !== email) {
      setText('login-error', '请先为当前邮箱获取验证码');
      return;
    }
    if (!token) {
      setText('login-error', '请输入验证码');
      return;
    }
    setText('login-error', '');
    busy(true);
    try {
      var done = await cloud.auth.verifyOtp({
        email: pending.email,
        verificationId: pending.verificationId,
        isExistingUser: pending.isExistingUser,
        token: token,
      });
      if (done.error) {
        setText('login-error', done.error.message || '验证码校验失败，请重试');
        return;
      }
      pending = null;
      hide();
      if (typeof onSignedIn === 'function') onSignedIn(done.data);
    } catch (e) {
      setText('login-error', (e && e.message) || '网络异常，请稍后重试');
    } finally {
      busy(false);
    }
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-login]');
    if (!el) return;
    if (el.dataset.login === 'send') sendCode();
    if (el.dataset.login === 'submit') submitCode();
  });

  async function ensureSession() {
    if (!cloud) {
      show(window.PZCloudError || '云服务 SDK 加载失败，请检查网络后刷新页面');
      return null;
    }
    try {
      var res = await cloud.auth.getSession();
      if (res.error) {
        show(res.error.message || '登录状态获取失败，请重新登录');
        return null;
      }
      if (!res.data) {
        show('');
        return null;
      }
      hide();
      return res.data;
    } catch (e) {
      show((e && e.message) || '网络异常，请稍后重试');
      return null;
    }
  }

  async function signOut() {
    try { await cloud.auth.signOut(); } catch (e) { /* 退出失败时仍回到登录页 */ }
    pending = null;
    show('', '已退出登录');
  }

  window.PZLogin = {
    ensureSession: ensureSession,
    signOut: signOut,
    show: show,
    hide: hide,
    set onSignedIn(fn) { onSignedIn = fn; },
    get onSignedIn() { return onSignedIn; },
  };
})();
