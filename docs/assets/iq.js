/*!
 * AutoFinder InventoryQuote funnel
 * Vanilla JS, no dependencies, no build step.
 *
 * Flow (per DT API v2 InventoryQuote Ping/Post spec):
 *   1. Shopper picks make / model / year / ZIP        -> POST {apiBase}/ping
 *   2. Shopper SELF-SELECTS dealers (nothing is ever pre-checked)
 *   3. Shopper enters contact details                 -> POST {apiBase}/post
 *      (the proxy posts once to DT per selected dealer)
 *   4. Confirmation
 *
 * The browser never sees DT credentials or lead prices; the server-side proxy
 * in /server adds the credentials and strips prices. With IQ_CONFIG.apiBase
 * empty the page runs in preview mode on built-in sample data.
 */
(function () {
  'use strict';

  var root = document.getElementById('iq-app');
  if (!root) return;

  /* ------------------------------------------------------------------ config */

  var CFG = {
    apiBase: '',
    sourceId: '',
    campaignId: '',
    minYear: 2005,
    requireYear: true,
    defaultZip: '',
    autoCheckOnPrefill: true,
    maxDealers: 8,
    browseUrl: 'https://autofinder.com/marketplace/used',
    consentMode: 'button',
    consentHtml: '',
    onEvent: null
  };
  var userCfg = window.IQ_CONFIG || {};
  Object.keys(userCfg).forEach(function (k) {
    if (userCfg[k] !== undefined) CFG[k] = userCfg[k];
  });

  var DATA = window.IQ_VEHICLES || { popular: [], makes: {} };
  var PREVIEW = !CFG.apiBase;
  var MAX_YEAR = new Date().getFullYear() + 1;

  /* Shopper-facing copy that depends on state. Static copy lives in index.html. */
  var T = {
    ctaVehicle: 'Check local dealers',
    ctaVehicleBusy: 'Checking dealers near {zip}',
    ctaDealersNone: 'Select at least one dealer',
    ctaDealersOne: 'Continue with 1 dealer',
    ctaDealersMany: 'Continue with {n} dealers',
    ctaFinal: 'Get my price quotes',
    ctaFinalBusy: 'Sending your request',
    pingFailed: 'We could not check dealer inventory just now. Check your connection and try again.',
    postFailed: 'We could not send your request. Check your connection and try again.',
    fixFields: 'A dealer could not accept these details. Check the highlighted fields and try again.',
    noCoverageTitle: 'No dealers near {zip} have {vehicle} right now.',
    noCoverageLead: 'Dealer inventory changes every day. You can widen the search or look at what is available now.',
    noCoverageLeadAnyYear: 'Dealer inventory changes every day. Try a different vehicle or ZIP code, or look at what is available now.',
    noCoverageLeadYearRequired: 'Dealer inventory changes every day. Try a different year, vehicle, or ZIP code, or look at what is available now.',
    dupTitle: 'These dealers already have a recent request from you.',
    dupLead: 'You do not need to send it again. They will contact you with pricing and availability.',
    busyTitle: 'Those dealers cannot take new requests right now.',
    busyLead: 'Check again to see which dealers have this vehicle and are taking requests.',
    doneTitle: 'Your request is on its way.',
    doneLeadOne: 'We sent your request for {vehicle} to the dealer below. They will contact you by phone, text, or email with pricing and availability.',
    doneLeadMany: 'We sent your request for {vehicle} to the {n} dealers below. They will contact you by phone, text, or email with pricing and availability.',
    doneNoteOne: '1 dealer you selected could not take your request right now, so it is not listed.',
    doneNoteMany: '{n} dealers you selected could not take your request right now, so they are not listed.'
  };

  /* ----------------------------------------------------------------- helpers */

  function q(name) { return root.querySelector('[data-iq="' + name + '"]'); }
  function byId(id) { return document.getElementById(id); }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fill(str, map) {
    return str.replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; });
  }
  function listNames(names) {
    if (names.length <= 1) return names.join('');
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
  function remember(key, val) { try { localStorage.setItem(key, val); } catch (e) { /* storage unavailable */ } }
  function recall(key) { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } }

  function track(name, data) {
    var payload = { event: name };
    Object.keys(data || {}).forEach(function (k) { payload[k] = data[k]; });
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(payload);
      if (typeof CFG.onEvent === 'function') CFG.onEvent(name, data || {});
    } catch (e) { /* analytics must never break the funnel */ }
  }

  var params = new URLSearchParams(window.location.search);
  function param() {
    for (var i = 0; i < arguments.length; i++) {
      var v = params.get(arguments[i]);
      if (v) return v.trim();
    }
    return '';
  }

  /* ------------------------------------------------------------------- state */

  var state = {
    step: 'vehicle',
    busy: false,
    vehicle: { make: '', model: '', year: '', zip: '' },
    dealers: [],          // from the last ping, nearest first
    required: [],         // requiredConsumerFields from the last ping
    selected: {},         // reservationId -> true, set only by the shopper
    sent: false,
    leadId: uuid(),
    sourceId: (param('sourceId', 'sid', 'utm_source') || CFG.sourceId || '').slice(0, 500),
    campaignId: (param('campaignId', 'cid', 'utm_campaign') || CFG.campaignId || '').slice(0, 500),
    /* QA hook: ?iqTest=DUPLICATE sends sourceId "TEST: DUPLICATE" on the post only,
     * which makes DT return that reject (see "Error Codes" in the DT spec). */
    testReject: /^[A-Za-z_]{3,40}$/.test(param('iqTest')) ? param('iqTest').toUpperCase() : ''
  };

  var els = {
    make: byId('iq-make'), model: byId('iq-model'), year: byId('iq-year'), zip: byId('iq-zip'),
    first: byId('iq-first'), last: byId('iq-last'), email: byId('iq-email'), phone: byId('iq-phone'),
    street: byId('iq-street'), company: byId('iq-company'), consent: byId('iq-consent')
  };
  var panels = Array.prototype.slice.call(root.querySelectorAll('.iq-panel'));
  var forms = {
    vehicle: root.querySelector('[data-panel="vehicle"]'),
    dealers: root.querySelector('[data-panel="dealers"]'),
    contact: root.querySelector('[data-panel="contact"]')
  };

  var live = h('p', 'iq-sr');
  live.setAttribute('aria-live', 'polite');
  root.appendChild(live);
  function announce(msg) { live.textContent = ''; window.setTimeout(function () { live.textContent = msg; }, 50); }

  /* ------------------------------------------------------------ vehicle data */

  function yearsFor(spec) {
    var out = [];
    (spec ? spec.split(',') : ['-']).forEach(function (range) {
      var parts = range.split('-');
      var from = Math.max(parseInt(parts[0], 10) || CFG.minYear, CFG.minYear);
      var to = Math.min(parseInt(parts[1], 10) || MAX_YEAR, MAX_YEAR);
      for (var y = from; y <= to; y++) if (out.indexOf(y) === -1) out.push(y);
    });
    return out.sort(function (a, b) { return b - a; });
  }
  function modelsFor(make) {
    var raw = DATA.makes[make];
    if (!raw) return [];
    return raw.split('|').map(function (item) {
      var i = item.indexOf(':');
      return { name: i === -1 ? item : item.slice(0, i), years: yearsFor(i === -1 ? '' : item.slice(i + 1)) };
    }).filter(function (m) { return m.years.length; });
  }
  function option(value, label) { var o = h('option', '', label); o.value = value; return o; }

  function fillMakes() {
    var all = Object.keys(DATA.makes).sort(function (a, b) { return a.toLowerCase().localeCompare(b.toLowerCase()); });
    var popular = (DATA.popular || []).filter(function (m) { return DATA.makes[m]; });
    var target = els.make;
    if (popular.length) {
      var g1 = h('optgroup'); g1.label = 'Popular makes';
      popular.forEach(function (m) { g1.appendChild(option(m, m)); });
      els.make.appendChild(g1);
      target = h('optgroup'); target.label = 'All makes';
      els.make.appendChild(target);
    }
    all.forEach(function (m) { target.appendChild(option(m, m)); });
  }
  function fillModels() {
    var models = modelsFor(els.make.value);
    els.model.textContent = '';
    els.model.appendChild(option('', 'Select model'));
    models.forEach(function (m) { els.model.appendChild(option(m.name, m.name)); });
    els.model.disabled = !models.length;
    fillYears();
  }
  function fillYears() {
    var keep = els.year.value;
    var model = modelsFor(els.make.value).filter(function (m) { return m.name === els.model.value; })[0];
    var years = model ? model.years : yearsFor('');
    els.year.textContent = '';
    els.year.appendChild(option('', CFG.requireYear ? 'Select year' : 'Any year'));
    years.forEach(function (y) { els.year.appendChild(option(String(y), String(y))); });
    if (keep && years.indexOf(parseInt(keep, 10)) !== -1) els.year.value = keep;
  }
  function matchOption(select, wanted) {
    if (!wanted) return false;
    var w = wanted.toLowerCase();
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].value && select.options[i].value.toLowerCase() === w) {
        select.value = select.options[i].value;
        return true;
      }
    }
    return false;
  }

  function vehicleLabel(withArticle) {
    var v = state.vehicle;
    var name = v.year ? v.year + ' ' + v.make + ' ' + v.model : 'used ' + v.make + ' ' + v.model;
    return withArticle ? 'a ' + name : name;
  }

  /* ------------------------------------------------------------- field state */

  function setError(input, msg) {
    var err = byId(input.id + '-err');
    input.classList.toggle('is-invalid', !!msg);
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    if (err) {
      err.textContent = msg || '';
      err.hidden = !msg;
      if (msg) input.setAttribute('aria-describedby', err.id); else input.removeAttribute('aria-describedby');
    }
  }
  function clearOnInput(input) {
    ['input', 'change'].forEach(function (ev) {
      input.addEventListener(ev, function () { if (input.classList.contains('is-invalid')) setError(input, ''); });
    });
  }
  function setAlert(name, msg) {
    var el = q(name);
    el.textContent = msg || '';
    el.hidden = !msg;
  }
  function setBusy(btn, on, label) {
    state.busy = on;
    btn.classList.toggle('is-busy', on);
    if (on) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
    btn.querySelector('.iq-btn-label').textContent = label;
    if (on) announce(label);
  }

  /* ---------------------------------------------------------------- stepping */

  var ORDER = ['vehicle', 'dealers', 'contact'];

  function canShow(step) {
    if (step === 'vehicle') return true;
    if (step === 'dealers') return !state.sent && state.dealers.length > 0;
    if (step === 'contact') return !state.sent && selectedDealers().length > 0;
    return false;
  }

  function go(step, opts) {
    opts = opts || {};
    state.step = step;
    root.setAttribute('data-step', step);
    panels.forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== step; });

    var idx = ORDER.indexOf(step);
    Array.prototype.forEach.call(q('steps').children, function (li, i) {
      li.classList.toggle('is-done', idx > -1 && i < idx);
      if (i === idx) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });

    if (opts.push !== false && window.history && history.pushState) {
      try { history.pushState({ iq: step }, ''); } catch (e) { /* ignore */ }
    }
    if (opts.scroll !== false) {
      var top = root.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo(0, top);
      var title = root.querySelector('[data-panel="' + step + '"] .iq-title');
      if (title) { try { title.focus({ preventScroll: true }); } catch (e) { title.focus(); } }
    }
    track('iq_step_view', { step: step });
  }

  window.addEventListener('popstate', function (e) {
    var step = (e.state && e.state.iq) || 'vehicle';
    if (!canShow(step)) step = 'vehicle';
    go(step, { push: false });
  });

  /* --------------------------------------------------------------------- API */

  function api(path, body, timeoutMs) {
    if (PREVIEW) return previewApi(path, body);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
    return fetch(String(CFG.apiBase).replace(/\/+$/, '') + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined,
      keepalive: path === '/post'    // let the post finish even if the tab is closed
    }).then(function (res) {
      if (timer) window.clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }, function (err) {
      if (timer) window.clearTimeout(timer);
      throw err;
    });
  }

  /* Preview mode: same response shapes as the proxy, built-in sample data.
   *   ZIP 00000            -> no coverage
   *   email with "reject"  -> INVALID_EMAIL on every dealer
   *   email with "dup"     -> DUPLICATE on every dealer                      */
  function previewApi(path, body) {
    return new Promise(function (resolve) {
      window.setTimeout(function () {
        if (path === '/ping') {
          if (body.postalCode === '00000') return resolve({ success: false, errorCode: 'NO_COVERAGE', dealers: [] });
          return resolve({
            success: true,
            requiredConsumerFields: ['firstName', 'lastName', 'email', 'phone', 'postalCode', 'tcpa'],
            dealers: [
              { reservationId: 'preview-1', name: 'Maple Road ' + body.make + ' (sample)', street: '2000 Maple Rd', city: 'Troy', state: 'MI', postalCode: '48084', distance: 2.56 },
              { reservationId: 'preview-2', name: 'Northline Auto Group (sample)', street: '41800 Northline Hwy', city: 'Sterling Heights', state: 'MI', postalCode: '48314', distance: 7.9 },
              { reservationId: 'preview-3', name: 'Lakeshore Pre-Owned (sample)', street: '915 Lakeshore Dr', city: 'Royal Oak', state: 'MI', postalCode: '48067', distance: 11.2 }
            ]
          });
        }
        var code = /reject/i.test(body.email) ? 'INVALID_EMAIL' : /dup/i.test(body.email) ? 'DUPLICATE' : '';
        resolve({
          results: body.reservationIds.map(function (id) {
            return code ? { reservationId: id, success: false, errorCode: code } : { reservationId: id, success: true };
          })
        });
      }, 900);
    });
  }

  /* ---------------------------------------------------------- step 1: vehicle */

  function readVehicle() {
    state.vehicle = {
      make: els.make.value,
      model: els.model.value,
      year: els.year.value,
      zip: els.zip.value.replace(/\D/g, '').slice(0, 5)
    };
  }

  function validateVehicle() {
    var firstBad = null;
    function check(input, bad, msg) {
      setError(input, bad ? msg : '');
      if (bad && !firstBad) firstBad = input;
    }
    check(els.make, !els.make.value, 'Select a make.');
    check(els.model, !!els.make.value && !els.model.value, 'Select a model.');
    check(els.year, CFG.requireYear && !els.year.value, 'Select a year.');
    check(els.zip, !/^\d{5}$/.test(els.zip.value.trim()), 'Enter a 5-digit ZIP code.');
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  function checkDealers(source) {
    if (state.busy) return;
    readVehicle();
    var v = state.vehicle;
    var btn = q('vehicle-btn');
    setAlert('vehicle-alert', '');
    setBusy(btn, true, fill(T.ctaVehicleBusy, { zip: v.zip }));
    remember('iq_zip', v.zip);
    track('iq_vehicle_submit', { make: v.make, model: v.model, year: v.year || 'any', source: source || 'form' });

    var body = {
      make: v.make, model: v.model, postalCode: v.zip,
      sourceId: state.sourceId, campaignId: state.campaignId,
      generatorLeadId: state.leadId, siteUrl: window.location.href.slice(0, 500)
    };
    if (v.year) body.year = parseInt(v.year, 10);

    function done() { setBusy(btn, false, T.ctaVehicle); }

    api('/ping', body, 20000).then(function (r) {
      done();
      var dealers = (r && r.success && Array.isArray(r.dealers)) ? r.dealers.filter(function (d) { return d && d.reservationId && d.name; }) : [];
      state.sent = false;
      state.selected = {};
      if (!dealers.length) {
        state.dealers = [];
        track('iq_ping_result', { covered: false, dealers: 0, errorCode: (r && r.errorCode) || '' });
        return showNoCoverage();
      }
      dealers.sort(function (a, b) { return (Number(a.distance) || 0) - (Number(b.distance) || 0); });
      state.dealers = dealers.slice(0, CFG.maxDealers);
      state.required = (r.requiredConsumerFields || []).map(function (f) { return String(f).toLowerCase(); });
      track('iq_ping_result', { covered: true, dealers: state.dealers.length });
      renderDealers();
      go('dealers');
      announce(q('dealers-title').textContent);
    }).catch(function (err) {
      done();
      if (window.console) console.error('[iq] ping failed', err);
      setAlert('vehicle-alert', T.pingFailed);
      track('iq_error', { at: 'ping' });
      if (state.step !== 'vehicle') go('vehicle');
    });
  }

  /* ---------------------------------------------------------- step 2: dealers */

  function selectedDealers() {
    return state.dealers.filter(function (d) { return state.selected[d.reservationId]; });
  }

  function renderTag(name, withChange) {
    var v = state.vehicle;
    var row = q(name);
    row.textContent = '';
    var chip = h('span', 'iq-tag-chip');
    chip.appendChild(h('b', '', (v.year ? v.year + ' ' : '') + v.make + ' ' + v.model));
    chip.appendChild(h('span', '', (v.year ? '' : 'any year, ') + 'near ' + v.zip));
    row.appendChild(chip);
    if (withChange) {
      var change = h('button', 'iq-link', 'Change');
      change.type = 'button';
      change.setAttribute('aria-label', 'Change vehicle or ZIP code');
      change.addEventListener('click', function () { go('vehicle'); });
      row.appendChild(change);
    }
  }

  function address(d) {
    var cityState = [d.city, d.state].filter(Boolean).join(', ');
    return [(d.street || '').trim(), cityState].filter(Boolean).join(', ');
  }
  function miles(d) {
    var n = Number(d.distance);
    if (!isFinite(n) || n < 0) return '';
    return (n < 10 ? Math.max(0.1, Math.round(n * 10) / 10) : Math.round(n)) + ' mi';
  }

  function renderDealers() {
    var n = state.dealers.length;
    renderTag('tag-dealers', true);
    q('dealers-title').textContent = n === 1
      ? '1 dealer near ' + state.vehicle.zip + ' has ' + vehicleLabel(true)
      : n + ' dealers near ' + state.vehicle.zip + ' have ' + vehicleLabel(true);

    var list = q('dealer-list');
    list.textContent = '';
    state.dealers.forEach(function (d, i) {
      var id = 'iq-dealer-' + i;
      var on = !!state.selected[d.reservationId];   // true only if the shopper checked it earlier
      var label = h('label', 'iq-dealer' + (on ? ' is-on' : ''));
      label.setAttribute('for', id);

      var input = h('input');
      input.type = 'checkbox';
      input.id = id;
      input.name = 'dealer';
      input.value = d.reservationId;
      input.checked = on;
      input.addEventListener('change', function () {
        if (input.checked) state.selected[d.reservationId] = true; else delete state.selected[d.reservationId];
        label.classList.toggle('is-on', input.checked);
        updateDealersCta();
        track('iq_dealer_toggle', { selected: input.checked, position: i + 1, count: selectedDealers().length });
      });

      var body = h('span', 'iq-dealer-body');
      body.appendChild(h('span', 'iq-dealer-name', d.name));
      var addr = address(d);
      if (addr) body.appendChild(h('span', 'iq-dealer-addr', addr));

      label.appendChild(input);
      label.appendChild(h('span', 'iq-box'));
      label.appendChild(body);
      label.appendChild(h('span', 'iq-dealer-dist', miles(d)));
      list.appendChild(label);
    });
    updateDealersCta();
  }

  function updateDealersCta() {
    var n = selectedDealers().length;
    var btn = q('dealers-btn');
    btn.disabled = false;
    if (n) btn.removeAttribute('aria-disabled'); else btn.setAttribute('aria-disabled', 'true');
    btn.querySelector('.iq-btn-label').textContent =
      n === 0 ? T.ctaDealersNone : n === 1 ? T.ctaDealersOne : fill(T.ctaDealersMany, { n: n });
  }

  /* ---------------------------------------------------------- step 3: contact */

  function consentText() {
    var names = listNames(selectedDealers().map(function (d) { return esc(d.name); }));
    return fill(CFG.consentHtml || '', { cta: esc(T.ctaFinal), dealers: names });
  }

  function renderContact() {
    var picked = selectedDealers();
    renderTag('tag-contact', false);

    var lead = q('contact-lead');
    lead.textContent = 'Your request goes to ' + listNames(picked.map(function (d) { return d.name; })) + '. ';
    var edit = h('button', 'iq-link', 'Change dealers');
    edit.type = 'button';
    edit.addEventListener('click', function () { go('dealers'); });
    lead.appendChild(edit);

    var needStreet = state.required.indexOf('street') !== -1 || state.forceStreet;
    q('street-field').hidden = !needStreet;
    els.street.required = needStreet;

    var useBox = CFG.consentMode === 'checkbox';
    q('consent-check').hidden = !useBox;
    q('consent').hidden = useBox;
    if (useBox) {
      /* "By clicking "Get my price quotes", I agree..." becomes "I agree..." next to the box */
      q('consent-check-text').innerHTML = consentText().replace(/^By clicking[^,]*,\s*/i, '');
    } else {
      q('consent').innerHTML = consentText();
    }
  }

  function formatPhone(value) {
    var d = value.replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    d = d.slice(0, 10);
    if (d.length < 4) return d;
    if (d.length < 7) return '(' + d.slice(0, 3) + ') ' + d.slice(3);
    return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
  }

  var EMAIL_FIXES = {
    'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com',
    'yaho.com': 'yahoo.com', 'yhoo.com': 'yahoo.com', 'yahooo.com': 'yahoo.com',
    'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'iclod.com': 'icloud.com'
  };
  function suggestEmail() {
    var box = q('email-suggest');
    var val = els.email.value.trim();
    var at = val.lastIndexOf('@');
    box.hidden = true;
    box.textContent = '';
    if (at < 1) return;
    var domain = val.slice(at + 1).toLowerCase();
    var fixed = EMAIL_FIXES[domain] || (/\.(con|cmo|ocm|vom)$/.test(domain) ? domain.replace(/\.\w+$/, '.com') : '');
    if (!fixed || fixed === domain) return;
    var suggestion = val.slice(0, at + 1) + fixed;
    box.appendChild(document.createTextNode('Did you mean '));
    var use = h('button', '', suggestion);
    use.type = 'button';
    use.addEventListener('click', function () { els.email.value = suggestion; box.hidden = true; setError(els.email, ''); });
    box.appendChild(use);
    box.appendChild(document.createTextNode('?'));
    box.hidden = false;
  }

  function validateContact() {
    var firstBad = null;
    function check(input, bad, msg) {
      setError(input, bad ? msg : '');
      if (bad && !firstBad) firstBad = input;
    }
    var nameOk = function (s) { return s.length >= 2 && !/[0-9@]/.test(s); };
    var phone = els.phone.value.replace(/\D/g, '');
    check(els.first, !nameOk(els.first.value.trim()), 'Enter your first name.');
    check(els.last, !nameOk(els.last.value.trim()), 'Enter your last name.');
    check(els.email, !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(els.email.value.trim()), 'Enter a valid email address.');
    check(els.phone, !/^[2-9]\d{2}[2-9]\d{6}$/.test(phone), 'Enter a valid 10-digit phone number.');
    if (els.street.required) check(els.street, els.street.value.trim().length < 5, 'Enter your street address.');
    if (CFG.consentMode === 'checkbox') {
      var err = byId('iq-consent-err');
      var bad = !els.consent.checked;
      err.textContent = bad ? 'Check the box to continue.' : '';
      err.hidden = !bad;
      if (bad && !firstBad) firstBad = els.consent;
    }
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  var FIELD_ERRORS = {
    INVALID_EMAIL: ['email'], INVALID_PHONE: ['phone'], INVALID_CUSTOMER_NAME: ['first', 'last'], INVALID_ADDRESS: ['street']
  };
  var FIELD_MSG = {
    email: 'This email address was not accepted. Check it and try again.',
    phone: 'This phone number was not accepted. Check it and try again.',
    first: 'Check your name.',
    last: 'Check your name.',
    street: 'Enter your street address.'
  };
  var DUPLICATE_CODES = ['DUPLICATE', 'DUPLICATE_SUBMISSION', 'RESUBMISSION_DETECTED', 'LIMIT_REACHED_BUYER_CONSUMER',
    'MAX_BRAND_EMAIL_LIMIT_REACHED', 'MAX_BRAND_PHONE_LIMIT_REACHED'];

  function fieldsFromRejects(results) {
    var fields = [];
    function add(f) { if (fields.indexOf(f) === -1) fields.push(f); }
    results.forEach(function (r) {
      var code = String(r.errorCode || '').toUpperCase();
      (FIELD_ERRORS[code] || []).forEach(add);
      if (code === 'LEAD_DATA_INVALID') {
        var msg = String(r.errorMessage || '').toLowerCase();
        if (msg.indexOf('email') !== -1) add('email');
        if (msg.indexOf('phone') !== -1) add('phone');
        if (msg.indexOf('name') !== -1) { add('first'); add('last'); }
        if (msg.indexOf('address') !== -1 || msg.indexOf('street') !== -1) add('street');
        if (!fields.length) { add('email'); add('phone'); }   /* spec: "typically invalid email and/or phone" */
      }
    });
    return fields;
  }

  function submitLead() {
    if (state.busy || state.sent) return;
    var picked = selectedDealers();
    if (!picked.length) return go('dealers');
    var btn = q('contact-btn');
    var v = state.vehicle;
    setAlert('contact-alert', '');

    /* Bots fill the hidden field; show them a success screen and send nothing. */
    if (els.company.value) {
      track('iq_bot_blocked', {});
      return showDone(picked, 0);
    }

    var phone = els.phone.value.replace(/\D/g, '');
    var body = {
      reservationIds: picked.map(function (d) { return d.reservationId; }),
      make: v.make, model: v.model, postalCode: v.zip,
      firstName: els.first.value.trim(), lastName: els.last.value.trim(),
      email: els.email.value.trim(),
      phone: phone.slice(0, 3) + '-' + phone.slice(3, 6) + '-' + phone.slice(6),
      tcpaConsent: true,
      tcpaRequired: state.required.indexOf('tcpa') !== -1,
      tcpaText: (CFG.consentMode === 'checkbox' ? q('consent-check-text') : q('consent')).textContent,
      sourceId: state.sourceId, campaignId: state.campaignId,
      generatorLeadId: state.leadId, siteUrl: window.location.href.slice(0, 500)
    };
    if (v.year) body.year = parseInt(v.year, 10);
    if (els.street.required) body.street = els.street.value.trim();
    if (state.testReject) body.sourceId = 'TEST: ' + state.testReject;

    setBusy(btn, true, T.ctaFinalBusy);
    track('iq_lead_submit', { dealers: picked.length, make: v.make, model: v.model });

    function done() { setBusy(btn, false, T.ctaFinal); }

    api('/post', body, 90000).then(function (r) {
      done();
      var results = (r && Array.isArray(r.results)) ? r.results : [];
      var okIds = {};
      results.forEach(function (x) { if (x && x.success) okIds[x.reservationId] = true; });
      var accepted = picked.filter(function (d) { return okIds[d.reservationId]; });
      var codes = results.filter(function (x) { return x && !x.success; }).map(function (x) { return String(x.errorCode || 'UNKNOWN').toUpperCase(); });
      track('iq_lead_result', { accepted: accepted.length, rejected: picked.length - accepted.length, errorCodes: codes.join(',') });

      if (accepted.length) return showDone(accepted, picked.length - accepted.length);

      var fields = fieldsFromRejects(results);
      if (fields.length) {
        if (fields.indexOf('street') !== -1 && q('street-field').hidden) {
          state.forceStreet = true;
          q('street-field').hidden = false;
          els.street.required = true;
        }
        var first = null;
        fields.forEach(function (f) {
          if (!els[f] || (f === 'street' && q('street-field').hidden)) return;
          setError(els[f], FIELD_MSG[f]);
          if (!first) first = els[f];
        });
        setAlert('contact-alert', T.fixFields);
        if (first) first.focus();
        return;
      }
      var allDup = codes.length > 0 && codes.every(function (c) { return DUPLICATE_CODES.indexOf(c) !== -1; });
      showNotice(allDup ? 'duplicate' : 'unavailable');
    }).catch(function (err) {
      done();
      if (window.console) console.error('[iq] post failed', err);
      setAlert('contact-alert', T.postFailed);
      track('iq_error', { at: 'post' });
    });
  }

  /* ------------------------------------------------- confirmation and notices */

  function showDone(accepted, missed) {
    state.sent = true;
    renderTag('tag-done', false);
    q('done-title').textContent = T.doneTitle;
    q('done-lead').textContent = fill(accepted.length === 1 ? T.doneLeadOne : T.doneLeadMany, { vehicle: vehicleLabel(true), n: accepted.length });

    var list = q('done-list');
    list.textContent = '';
    accepted.forEach(function (d) {
      var li = h('li');
      var body = h('span');
      body.appendChild(h('span', 'iq-dealer-name', d.name));
      var addr = address(d);
      if (addr) body.appendChild(h('span', 'iq-dealer-addr', addr + (d.postalCode ? ' ' + d.postalCode : '')));
      li.appendChild(body);
      if (addr) {
        var map = h('a', '', 'Directions');
        map.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.name + ', ' + addr + ' ' + (d.postalCode || ''));
        map.target = '_blank';
        map.rel = 'noopener';
        map.setAttribute('aria-label', 'Directions to ' + d.name);
        li.appendChild(map);
      }
      list.appendChild(li);
    });

    var note = q('done-note');
    note.hidden = !missed;
    note.textContent = missed ? fill(missed === 1 ? T.doneNoteOne : T.doneNoteMany, { n: missed }) : '';
    q('browse-done').href = CFG.browseUrl;

    go('done', { push: false });
    try { history.replaceState({ iq: 'done' }, ''); } catch (e) { /* ignore */ }
    announce(T.doneTitle);
    track('iq_lead_success', { dealers: accepted.length });
  }

  function action(label, primary, handler) {
    var b = h('button', 'iq-btn' + (primary ? '' : ' iq-btn-ghost'), label);
    b.type = 'button';
    b.addEventListener('click', handler);
    return b;
  }
  function browseLink() {
    var a = h('a', 'iq-link', 'Browse used listings on AutoFinder');
    a.href = CFG.browseUrl;
    a.addEventListener('click', function () { track('iq_browse_click', { from: state.step }); });
    return a;
  }

  function showNotice(kind) {
    var v = state.vehicle;
    var actions = q('notice-actions');
    actions.textContent = '';
    renderTag('tag-notice', false);

    if (kind === 'nocoverage') {
      q('notice-title').textContent = fill(T.noCoverageTitle, { zip: v.zip, vehicle: vehicleLabel(true) });
      q('notice-lead').textContent = CFG.requireYear ? T.noCoverageLeadYearRequired : v.year ? T.noCoverageLead : T.noCoverageLeadAnyYear;
      if (v.year && !CFG.requireYear) {
        actions.appendChild(action('Search any year', true, function () {
          els.year.value = '';
          go('vehicle', { scroll: false });
          checkDealers('any_year_retry');
        }));
      }
      actions.appendChild(action('Change vehicle or ZIP', !(v.year && !CFG.requireYear), function () { go('vehicle'); }));
    } else if (kind === 'duplicate') {
      state.sent = true;
      q('notice-title').textContent = T.dupTitle;
      q('notice-lead').textContent = T.dupLead;
      actions.appendChild(action('Check another vehicle', true, restart));
    } else {
      q('notice-title').textContent = T.busyTitle;
      q('notice-lead').textContent = T.busyLead;
      actions.appendChild(action('Check dealers again', true, function () {
        go('vehicle', { scroll: false });
        checkDealers('retry_after_reject');
      }));
    }
    actions.appendChild(browseLink());
    go('notice');
    announce(q('notice-title').textContent);
  }
  function showNoCoverage() { showNotice('nocoverage'); }

  function restart() {
    state.sent = false;
    state.dealers = [];
    state.selected = {};
    state.leadId = uuid();
    els.model.value = '';
    fillYears();
    go('vehicle');
    els.make.focus();
  }

  /* -------------------------------------------------------------------- wire */

  fillMakes();
  fillYears();
  var yearOpt = q('year-opt');
  if (yearOpt) yearOpt.hidden = !!CFG.requireYear;
  els.year.required = !!CFG.requireYear;
  q('preview').hidden = !PREVIEW;
  var yearEl = document.querySelector('[data-iq-year]');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  els.make.addEventListener('change', function () { fillModels(); });
  els.model.addEventListener('change', fillYears);
  els.zip.addEventListener('input', function () { els.zip.value = els.zip.value.replace(/\D/g, '').slice(0, 5); });
  els.phone.addEventListener('input', function () {
    var atEnd = els.phone.selectionStart === els.phone.value.length;
    var next = formatPhone(els.phone.value);
    if (atEnd || next.replace(/\D/g, '') !== els.phone.value.replace(/\D/g, '')) els.phone.value = next;
  });
  els.phone.addEventListener('blur', function () { els.phone.value = formatPhone(els.phone.value); });
  els.email.addEventListener('blur', suggestEmail);
  [els.make, els.model, els.year, els.zip, els.first, els.last, els.email, els.phone, els.street].forEach(clearOnInput);
  if (els.consent) els.consent.addEventListener('change', function () { byId('iq-consent-err').hidden = true; });

  forms.vehicle.addEventListener('submit', function (e) {
    e.preventDefault();
    if (validateVehicle()) checkDealers('form');
  });
  forms.dealers.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!selectedDealers().length) {
      announce(T.ctaDealersNone);
      var firstBox = q('dealer-list').querySelector('input');
      if (firstBox) firstBox.focus();
      return;
    }
    track('iq_dealers_continue', { dealers: selectedDealers().length, offered: state.dealers.length });
    renderContact();
    go('contact');
  });
  forms.contact.addEventListener('submit', function (e) {
    e.preventDefault();
    if (validateContact()) submitLead();
  });
  q('restart').addEventListener('click', restart);
  q('browse-done').addEventListener('click', function () { track('iq_browse_click', { from: 'done' }); });
  var toTop = q('to-top');
  if (toTop) toTop.addEventListener('click', function (e) {
    e.preventDefault();
    window.scrollTo(0, root.getBoundingClientRect().top + window.pageYOffset);
    els.make.focus();
  });

  try { history.replaceState({ iq: 'vehicle' }, ''); } catch (e) { /* ignore */ }

  /* Prefill: ?make=Ford&model=Escape&year=2017&zip=48084 (campaign deep links) */
  var zipParam = param('zip', 'postalCode').replace(/\D/g, '').slice(0, 5);
  els.zip.value = zipParam || String(CFG.defaultZip || '') || recall('iq_zip');
  var hasMake = matchOption(els.make, param('make'));
  var hasModel = false;
  if (hasMake) {
    fillModels();
    hasModel = matchOption(els.model, param('model'));
    if (hasModel) {
      fillYears();
      matchOption(els.year, param('year'));
    }
  }
  track('iq_view', { preview: PREVIEW, prefilled: hasMake && hasModel });
  if (hasMake && hasModel && zipParam.length === 5 && CFG.autoCheckOnPrefill && (!CFG.requireYear || els.year.value)) {
    checkDealers('deep_link');
  }
})();
