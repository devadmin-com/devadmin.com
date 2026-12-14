// Devadmin — mobile menu, home-page animations, photo lightbox. No dependencies.
(function () {
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function whenVisible(el, cb, threshold) {
    if (!('IntersectionObserver' in window)) { cb(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { io.disconnect(); cb(); } });
    }, { threshold: threshold || 0.3 });
    io.observe(el);
  }

  // ---------- Mobile menu ----------
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
    });
  }

  // ---------- Hero: team channel plays out ----------
  var feed = document.querySelector('[data-channel]');
  if (feed) {
    var msgs = Array.prototype.slice.call(feed.querySelectorAll('.msg'));
    var approve = feed.querySelector('[data-approve]');
    var approveLabel = feed.querySelector('[data-approve-label]');
    var approveBtn = feed.querySelector('[data-approve-btn]');

    function setApproved(done) {
      if (!approve) return;
      approve.classList.toggle('is-done', done);
      approveLabel.textContent = done ? 'Approved by Maya' : 'Send 3 supplier queries?';
      approveBtn.textContent = done ? 'Approved' : 'Approve';
    }

    if (reduceMotion) {
      msgs.forEach(function (m) { m.classList.add('is-in'); });
      setApproved(true);
    } else {
      var play = function () {
        msgs.forEach(function (m) { m.classList.remove('is-in'); });
        setApproved(false);
        var chain = wait(300);
        msgs.forEach(function (m, i) {
          chain = chain.then(function () {
            var p = m.querySelector('p');
            var delay = +m.getAttribute('data-wait') || 1000;
            if (m.hasAttribute('data-typing')) {
              // show the bubble with a typing indicator first
              var text = p.innerHTML;
              p.innerHTML = '<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>';
              if (approve && m.contains(approve)) approve.style.display = 'none';
              m.classList.add('is-in');
              return wait(Math.min(delay, 1400)).then(function () {
                p.innerHTML = text;
                if (approve && m.contains(approve)) approve.style.display = '';
              });
            }
            return wait(i === 0 ? 0 : delay).then(function () { m.classList.add('is-in'); });
          }).then(function () {
            // after Ledger's draft: Maya presses Approve
            if (approve && m.contains(approve)) {
              return wait(1600).then(function () {
                approve.classList.add('is-pressed');
                return wait(220);
              }).then(function () {
                approve.classList.remove('is-pressed');
                setApproved(true);
              });
            }
          });
        });
        chain.then(function () { return wait(7000); }).then(play);
      };
      play();
    }
  }

  // ---------- Flow diagram: a request travels through the team ----------
  var flow = document.querySelector('[data-flow]');
  if (flow) {
    var nodes = Array.prototype.slice.call(flow.querySelectorAll('.node[data-step]'));
    var steps = Array.prototype.slice.call(document.querySelectorAll('[data-steps] li'));
    var pts = nodes.map(function (n) { return [+n.getAttribute('data-x'), +n.getAttribute('data-y')]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' ');
    var track = flow.querySelector('[data-track]');
    var trail = flow.querySelector('[data-trail]');
    var packet = flow.querySelector('[data-packet]');
    var ring = flow.querySelector('[data-packet-ring]');
    track.setAttribute('d', d);
    trail.setAttribute('d', d);
    var total = trail.getTotalLength();
    // distance along the path at which each node sits
    var at = [0];
    for (var i = 1; i < pts.length; i++) {
      at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }

    function light(k) {
      nodes.forEach(function (n, j) { n.classList.toggle('is-lit', j === k); });
      steps.forEach(function (s, j) { s.classList.toggle('is-lit', j <= k); });
    }

    if (reduceMotion) {
      trail.style.strokeDasharray = 'none';
      steps.forEach(function (s) { s.classList.add('is-lit'); });
    } else {
      trail.style.strokeDasharray = total + ' ' + total;
      trail.style.strokeDashoffset = total;
      var speed = 0.16; // px per ms
      var pauseAt = 650; // ms paused on each node
      var runFlow = function () {
        var start = null;
        function frame(ts) {
          if (start === null) start = ts;
          var t = ts - start, dist = 0, reached = 0, done = true;
          // each node: pause on it, then travel to the next
          for (var j = 0; j < at.length; j++) {
            reached = j; dist = at[j];
            if (t < pauseAt) { done = false; break; }
            t -= pauseAt;
            if (j === at.length - 1) break;
            var seg = (at[j + 1] - at[j]) / speed;
            if (t < seg) { dist = at[j] + t * speed; done = false; break; }
            t -= seg;
          }
          light(reached);
          var p = trail.getPointAtLength(dist);
          packet.setAttribute('cx', p.x); packet.setAttribute('cy', p.y);
          ring.setAttribute('cx', p.x); ring.setAttribute('cy', p.y);
          trail.style.strokeDashoffset = total - dist;
          if (done && t > 2600) { setTimeout(runFlow, 400); return; }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      };
      whenVisible(flow, runFlow, 0.4);
    }
  }

  // ---------- Control room: an agentic business, running ----------
  var consoleEl = document.querySelector('[data-console]');
  if (consoleEl && !reduceMotion) {
    var log = consoleEl.querySelector('[data-log]');
    var clock = consoleEl.querySelector('[data-clock]');
    var waitingEl = consoleEl.querySelector('[data-waiting]');
    var LABEL = { work: 'Working', wait: 'Waiting on you', done: 'Done' };
    // who, what, kind: a = agent update, w = needs a person, h = a person acts
    // agent: which tile changes, status: its new state, task: its new line
    var EVENTS = [
      { who: 'Inbox', text: 'Followed up with 6 leads that went quiet last week.', kind: 'a', agent: 'Inbox', status: 'work', task: 'Following up with quiet leads' },
      { who: 'Echo', text: 'Newsletter draft is ready. Asked Ana to review.', kind: 'w', agent: 'Echo', status: 'wait', task: 'Newsletter draft waiting for Ana' },
      { who: 'Intake', text: 'Escalated an urgent outage report to Tomás.', kind: 'a', agent: 'Intake', status: 'work', task: 'Watching the support queue' },
      { who: 'Dan', text: 'Approved Inbox’s reply to the partner.', kind: 'h', agent: 'Inbox', status: 'done', task: 'Reply sent to partner' },
      { who: 'Ledger', text: 'Matched 38 payments to invoices. 0 exceptions.', kind: 'a', agent: 'Ledger', status: 'done', task: 'Payments reconciled' },
      { who: 'Scout', text: 'Summarised 52 reviews: delivery time is the top complaint.', kind: 'a', agent: 'Scout', status: 'work', task: 'Tracking delivery complaints' },
      { who: 'Briefing', text: 'Prepared the agenda for the 11:00 ops meeting.', kind: 'a', agent: 'Briefing', status: 'work', task: 'Agenda ready for 11:00' },
      { who: 'Ana', text: 'Approved the newsletter with one change.', kind: 'h', agent: 'Echo', status: 'work', task: 'Applying Ana’s change, then scheduling' },
      { who: 'Inbox', text: 'Customer asks for a €340 refund. Asked Dan.', kind: 'w', agent: 'Inbox', status: 'wait', task: 'Refund waiting for Dan' },
      { who: 'Echo', text: 'Newsletter scheduled for Thursday 08:00.', kind: 'a', agent: 'Echo', status: 'done', task: 'Newsletter scheduled' },
      { who: 'Ledger', text: 'Chased 3 suppliers about overdue credit notes.', kind: 'a', agent: 'Ledger', status: 'work', task: 'Chasing credit notes' },
      { who: 'Dan', text: 'Approved the €340 refund.', kind: 'h', agent: 'Inbox', status: 'done', task: 'Refund issued, customer told' }
    ];
    var tiles = {};
    Array.prototype.forEach.call(consoleEl.querySelectorAll('[data-agent]'), function (el) { tiles[el.getAttribute('data-agent')] = el; });
    var minutes = 9 * 60 + 41, n = 0, running = false;

    function fmt(m) { var h = Math.floor(m / 60), mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }
    function countWaiting() {
      var c = consoleEl.querySelectorAll('.cr-status.is-wait').length;
      waitingEl.textContent = c ? c + ' waiting on a person' : 'Nothing waiting on a person';
    }
    function tick() {
      var ev = EVENTS[n % EVENTS.length]; n++;
      minutes += 1 + Math.floor(Math.random() * 3);
      if (minutes > 17 * 60) minutes = 9 * 60 + 2;
      clock.textContent = fmt(minutes);
      var li = document.createElement('li');
      li.className = 'cr-ev cr-ev--' + ev.kind + ' is-new';
      li.innerHTML = '<time>' + fmt(minutes) + '</time><b></b><span></span>';
      li.querySelector('b').textContent = ev.who;
      li.querySelector('span').textContent = ev.text;
      log.insertBefore(li, log.firstChild);
      while (log.children.length > 7) log.removeChild(log.lastChild);
      var t = tiles[ev.agent];
      if (t) {
        var st = t.querySelector('[data-status]');
        st.className = 'cr-status is-' + ev.status;
        st.textContent = LABEL[ev.status];
        t.querySelector('[data-task]').textContent = ev.task;
        Object.keys(tiles).forEach(function (k) { tiles[k].classList.toggle('is-active', tiles[k] === t); });
      }
      countWaiting();
    }
    // run only while the console is on screen
    if ('IntersectionObserver' in window) {
      var timer = null;
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && !timer) { tick(); timer = setInterval(tick, 2400); }
          else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
        });
      }, { threshold: 0.25 }).observe(consoleEl);
    } else {
      setInterval(tick, 2400);
    }
  }

  // ---------- Onboarding autonomy bars ----------
  Array.prototype.forEach.call(document.querySelectorAll('[data-reveal]'), function (el) {
    whenVisible(el, function () { el.classList.add('is-in'); }, 0.35);
  });

  // ---------- Lightbox for any .gallery ----------
  var gallery = document.querySelector('.gallery');
  if (!gallery || typeof HTMLDialogElement !== 'function') return;

  var items = Array.prototype.slice.call(gallery.querySelectorAll('button[data-full]'));
  var dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', 'Photo viewer');
  dlg.innerHTML =
    '<img alt="">' +
    '<button class="lb-btn lb-close" type="button" aria-label="Close">&times;</button>' +
    '<button class="lb-btn lb-prev" type="button" aria-label="Previous photo">&#8249;</button>' +
    '<button class="lb-btn lb-next" type="button" aria-label="Next photo">&#8250;</button>' +
    '<div class="lb-count" aria-live="polite"></div>';
  document.body.appendChild(dlg);

  var img = dlg.querySelector('img');
  var count = dlg.querySelector('.lb-count');
  var index = 0;

  function show(i) {
    index = (i + items.length) % items.length;
    img.src = items[index].getAttribute('data-full');
    img.alt = items[index].querySelector('img').alt;
    count.textContent = (index + 1) + ' / ' + items.length;
    new Image().src = items[(index + 1) % items.length].getAttribute('data-full');
  }

  items.forEach(function (btn, i) {
    btn.addEventListener('click', function () { show(i); dlg.showModal(); });
  });
  dlg.querySelector('.lb-close').addEventListener('click', function () { dlg.close(); });
  dlg.querySelector('.lb-prev').addEventListener('click', function () { show(index - 1); });
  dlg.querySelector('.lb-next').addEventListener('click', function () { show(index + 1); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  var x0 = null;
  dlg.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) show(index + (dx < 0 ? 1 : -1));
    x0 = null;
  });
})();
