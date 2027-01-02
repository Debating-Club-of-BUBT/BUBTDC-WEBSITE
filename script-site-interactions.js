

  // ==========================================
  // GLOBAL SCROLL ANIMATION OBSERVER
  // ==========================================
  const globalObserver = new IntersectionObserver(
    (entries, observer) => {

      entries.forEach(entry => {

        if (entry.isIntersecting) {

          entry.target.classList.add('is-visible');

          observer.unobserve(entry.target);

        }

      });

    },
    {
      threshold: 0.05,
      rootMargin: '0px 0px -30px 0px'
    }
  );


  function initAnimations() {

    const elements = document.querySelectorAll(
      '.section-header, .elegant-card, .committee-card, .event-card, .vc-card, .achievement-box, .form-card, .footer-col'
    );


    elements.forEach((el, index) => {

      el.classList.add('animate-on-scroll');


      if (
        el.classList.contains('elegant-card') ||
        el.classList.contains('committee-card') ||
        el.classList.contains('event-card')
      ) {

        el.style.transitionDelay =
          `${(index % 4) * 100}ms`;

      }


      globalObserver.observe(el);

    });


    const heroBadge =
      document.querySelector('.hero-badge');

    const heroTitle =
      document.querySelector('.hero-title');

    const heroDesc =
      document.querySelector('.hero-desc');

    const heroBtnWrap =
      document.querySelector('.hero-btn-wrap');


    if (heroBadge) {

      heroBadge.classList.add('animate-on-scroll');

      globalObserver.observe(heroBadge);

    }


    if (heroTitle) {

      heroTitle.classList.add('animate-on-scroll');

      heroTitle.style.transitionDelay = '150ms';

      globalObserver.observe(heroTitle);

    }


    if (heroDesc) {

      heroDesc.classList.add('animate-on-scroll');

      heroDesc.style.transitionDelay = '300ms';

      globalObserver.observe(heroDesc);

    }


    if (heroBtnWrap) {

      heroBtnWrap.classList.add('animate-on-scroll');

      heroBtnWrap.style.transitionDelay = '450ms';

      globalObserver.observe(heroBtnWrap);

    }

  }


  // ==========================================
  // PRELOADER
  // ==========================================
  let isAppLoaded = false;

  const preloader =
    document.getElementById('preloader');


  function initializeAppLoad() {

    if (isAppLoaded) return;

    isAppLoaded = true;


    if (
      preloader &&
      preloader.style.display !== 'none'
    ) {

      preloader.style.opacity = '0';

      setTimeout(() => {

        preloader.style.display = 'none';

      }, 400);

    }


    initAnimations();

  }


  window.addEventListener(
    'load',
    initializeAppLoad
  );


  setTimeout(
    initializeAppLoad,
    1500
  );


  // ==========================================
  // BACKGROUND SLIDER
  // ==========================================
  // The homepage uses a lightweight single-image engine instead of a multi-slide
  // Swiper instance. This keeps mobile rendering stable on slower phones.
  window.heroSwiperInstance = null;


  window.heroSliderTimer = null;
  window.heroSliderImages = [];
  window.heroSliderIndex = 0;
  window.heroSliderSignature = '';

  const HERO_COPY_PRESETS = [
    {
      title: 'Debate. Connect. Lead.',
      desc: 'A community where BUBT students sharpen arguments, build confidence, and turn ideas into impact.',
      meta: 'Debating Club of BUBT • BUBT Campus'
    },
    {
      title: 'Think Deeper. Speak Clearer.',
      desc: 'From competitions to workshops, every club moment is designed to grow fearless speakers and thoughtful leaders.',
      meta: 'Debating Club of BUBT • Dhaka'
    },
    {
      title: 'Ideas Have a Voice.',
      desc: 'Join a student-powered space for public speaking, critical thinking, research, teamwork, and respectful disagreement.',
      meta: 'Debating Club of BUBT • Community'
    },
    {
      title: 'Your Voice Matters.',
      desc: 'Learn together, challenge assumptions, and lead conversations that create meaningful change at BUBT and beyond.',
      meta: ''
    }
  ];

  function formatHeroMomentDate(item, index) {
    if (item?.hero_date) return String(item.hero_date);
    if (item?.date) return String(item.date);
    const ts = Number(item?.timestamp);
    if (Number.isFinite(ts) && ts > 0) {
      try {
        return new Intl.DateTimeFormat('en-GB', { day:'2-digit', month:'short', year:'numeric' }).format(new Date(ts));
      } catch (_) {}
    }
    return `Club Moment • ${String(index + 1).padStart(2,'0')}`;
  }

  function applyHeroSlideCopy(item, index, total) {
    const preset = HERO_COPY_PRESETS[index % HERO_COPY_PRESETS.length];
    const badge = document.getElementById('hero-badge-text');
    const momentTitle = document.getElementById('hero-moment-title');
    const momentDesc = document.getElementById('hero-moment-desc');
    const momentDate = document.getElementById('hero-moment-date');
    const counter = document.getElementById('hero-slide-counter');

    const momentDefaults = window.__bubtdcHeroMomentSettings || {};
    const customTitle = item?.hero_moment_title || item?.hero_caption || momentDefaults.title || '';
    const customDesc = item?.hero_moment_desc || momentDefaults.desc || '';
    const customMeta = item?.hero_moment_meta || momentDefaults.meta || '';

    if (badge) badge.textContent = String(item?.hero_badge || '').trim();
    const nextDesc = customDesc || (item?.source === 'gallery' ? '' : preset.desc);
    const write = () => {
      if (momentTitle) momentTitle.textContent = customTitle || item?.name || preset.title;
      if (momentDesc) momentDesc.textContent = nextDesc;
      if (momentDate) momentDate.textContent = customMeta || formatHeroMomentDate(item, index);
      if (counter) counter.textContent = `${index + 1} / ${Math.max(total,1)}`;
    };
    // The card itself never moves. Only its text cross-fades, in step with the photo.
    const card = document.querySelector('.hero-moments');
    if (!card || !card.dataset.ready) { write(); if (card) { card.dataset.ready = '1'; card.classList.add('is-ready'); } return; }
    card.classList.add('is-swapping');
    clearTimeout(card._swapTimer);
    card._swapTimer = setTimeout(() => { write(); requestAnimationFrame(() => card.classList.remove('is-swapping')); }, 260);
  }
  window.setHeroSliderImages = function(images) {
    const slider = document.getElementById('hero-slider');
    const wrapper = slider?.querySelector('.swiper-wrapper');
    if (!slider || !wrapper || !Array.isArray(images)) return;

    const normalizedImages = images
      .filter(item => item && item.url)
      .map((item, index) => ({ ...item, _heroIndex: index }));
    if (!normalizedImages.length) return;

    const signature = normalizedImages
      .map(item => `${String(item.url || '')}::${String(item.member_id || item.hero_source_key || item._heroIndex)}`)
      .join('|');

    if (slider.dataset.imageSignature === signature && window.heroSliderImages.length) return;

    slider.dataset.imageSignature = signature;
    window.heroSliderSignature = signature;
    window.heroSliderImages = normalizedImages;
    window.heroSliderIndex = 0;

    if (window.heroSliderTimer) {
      clearInterval(window.heroSliderTimer);
      window.heroSliderTimer = null;
    }

    wrapper.innerHTML = '';

    const slide = document.createElement('div');
    slide.className = 'swiper-slide hero-single-slide';
    slide.style.width = '100%';
    slide.style.height = '100%';
    slide.style.position = 'relative';

    const img = document.createElement('img');
    img.id = 'hero-active-image';
    img.alt = normalizedImages[0].name || 'Debating Club of BUBT';
    img.loading = 'eager';
    img.decoding = 'async';
    img.fetchPriority = 'high';
    img.draggable = false;
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'View next homepage photo');
    img.style.transition = 'opacity .6s ease, transform 1.05s cubic-bezier(.22,1,.36,1), filter .6s ease';
    img.style.opacity = '1';
    img.style.display = 'block';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.objectPosition = 'center center';
    img.style.position = 'relative';
    img.style.zIndex = '2';
    img.style.cursor = 'pointer';

    const status = document.createElement('div');
    status.className = 'hero-loading-indicator';
    status.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i>';
    status.setAttribute('aria-hidden', 'true');

    const dots = document.getElementById('hero-dots');
    if (dots) {
      dots.innerHTML = normalizedImages.map((item, index) => `
        <button type="button" class="hero-dot ${index === 0 ? 'active' : ''}" data-hero-dot="${index}" aria-label="Show homepage photo ${index + 1}"></button>
      `).join('');
    }

    let switching = false;
    let autoplayPaused = false;

    const updateDots = (index) => {
      dots?.querySelectorAll('[data-hero-dot]').forEach((dot, i) => {
        dot.classList.toggle('active', i === index);
        dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    };

    const scheduleAutoplay = () => {
      if (window.heroSliderTimer) {
        clearInterval(window.heroSliderTimer);
        window.heroSliderTimer = null;
      }
      if (normalizedImages.length > 1 && !autoplayPaused) {
        window.heroSliderTimer = setInterval(() => {
          const nextIndex = (window.heroSliderIndex + 1) % normalizedImages.length;
          showIndex(nextIndex, true);
        }, 5000);
      }
    };

    function crossfade(url) {
      slide.querySelectorAll('.hero-under').forEach(el => el.remove());
      if (img.getAttribute('src') === url) return;
      let under = null;
      if (img.getAttribute('src')) {
        under = img.cloneNode();
        under.removeAttribute('id');
        under.className = 'hero-under';
        under.setAttribute('aria-hidden', 'true');
        under.style.cssText = `position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${getComputedStyle(img).objectPosition};transform:scale(1.02);filter:saturate(1.03) contrast(1.02);z-index:1`;
        img.before(under);
      }
      img.style.setProperty('transition', 'none', 'important');
      img.style.opacity = '0';
      img.src = url;
      img.decode().catch(() => {}).then(() => requestAnimationFrame(() => {
        img.style.setProperty('transition', 'opacity 1.2s ease-in-out', 'important');
        img.style.opacity = '1';
        setTimeout(() => under?.remove(), 1300);
      }));
    }

    function showIndex(targetIndex, allowSkip = true) {
      const list = window.heroSliderImages;
      if (!list.length || switching) return;

      let attempts = 0;
      let index = ((targetIndex % list.length) + list.length) % list.length;
      switching = true;
      status.style.display = img.getAttribute('src') ? 'none' : 'flex';

      const tryLoad = () => {
        const item = list[index];
        if (!item || !item.url) {
          if (allowSkip && attempts < list.length - 1) {
            attempts += 1;
            index = (index + 1) % list.length;
            tryLoad();
          } else {
            switching = false;
            status.style.display = 'none';
          }
          return;
        }

        const test = new Image();
        test.decoding = 'async';
        test.onload = () => {
          window.heroSliderIndex = index;
          img.alt = item.name || `Debating Club of BUBT photo ${index + 1}`;
          applyHeroSlideCopy(item, index, list.length);
          window.__bubtdcRefreshHeroMoment = applyHeroSlideCopy;
          updateDots(index);
crossfade(item.url);

          status.style.display = 'none';
          switching = false;
          scheduleAutoplay();
        };
        test.onerror = () => {
          if (allowSkip && attempts < list.length - 1) {
            attempts += 1;
            index = (index + 1) % list.length;
            tryLoad();
          } else {
            switching = false;
            status.style.display = 'none';
          }
        };
        test.src = item.url;
      };

      tryLoad();
    }

    img.onerror = () => {
      img.style.opacity = '0';
      if (window.heroSliderImages.length > 1) {
        switching = false;
        showIndex((window.heroSliderIndex + 1) % window.heroSliderImages.length, true);
      }
    };

    const next = () => showIndex((window.heroSliderIndex + 1) % normalizedImages.length, true);
    const prev = () => showIndex((window.heroSliderIndex - 1 + normalizedImages.length) % normalizedImages.length, true);

    img.addEventListener('click', next);
    img.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        next();
      }
    });

    document.getElementById('hero-next')?.addEventListener('click', (event) => { event.stopPropagation(); next(); });
    document.getElementById('hero-prev')?.addEventListener('click', (event) => { event.stopPropagation(); prev(); });

    dots?.querySelectorAll('[data-hero-dot]').forEach(dot => {
      dot.addEventListener('click', (event) => {
        event.stopPropagation();
        showIndex(Number(dot.dataset.heroDot || 0), true);
      });
    });

    slider.onmouseenter = () => {
      autoplayPaused = true;
      if (window.heroSliderTimer) {
        clearInterval(window.heroSliderTimer);
        window.heroSliderTimer = null;
      }
    };
    slider.onmouseleave = () => {
      autoplayPaused = false;
      scheduleAutoplay();
    };
    slider.onfocusin = () => {
      autoplayPaused = true;
      if (window.heroSliderTimer) {
        clearInterval(window.heroSliderTimer);
        window.heroSliderTimer = null;
      }
    };
    slider.onfocusout = () => {
      autoplayPaused = false;
      scheduleAutoplay();
    };

    slide.appendChild(status);
    slide.appendChild(img);
    wrapper.appendChild(slide);

    showIndex(0, true);
    scheduleAutoplay();
  };

  // Render built-in club photos immediately so the hero never waits on
  // Firebase/Firestore to become available. The module script later replaces
  // this list with the admin-managed order once data is ready.
  window.setHeroSliderImages([
    { url:'assets/Home/761858804_122312907584195685_5668800948289094182_n.jpg', name:'BUBT Debate Club Moment 1' },
    { url:'assets/Home/IMG_2408%20(1).JPG', name:'BUBT Debate Club Moment 2' },
    { url:'assets/Home/IMG_2513.JPG', name:'BUBT Debate Club Moment 3' }
  ]);

  // ==========================================
  // DARK MODE
  // ==========================================
  const themeBtn =
    document.getElementById('theme-toggle');

  const themeIcon =
    document.getElementById('theme-icon');

  const htmlDoc =
    document.documentElement;


  if (
    localStorage.getItem('color-theme') === 'light'
  ) {

    htmlDoc.classList.remove('dark');

    themeIcon.classList.remove('fa-moon');

    themeIcon.classList.add('fa-sun');

  } else {

    htmlDoc.classList.add('dark');

    themeIcon.classList.remove('fa-sun');

    themeIcon.classList.add('fa-moon');

  }


  themeBtn.onclick = () => {

    if (
      htmlDoc.classList.contains('dark')
    ) {

      htmlDoc.classList.remove('dark');

      localStorage.setItem(
        'color-theme',
        'light'
      );

      themeIcon.classList.replace(
        'fa-moon',
        'fa-sun'
      );

    } else {

      htmlDoc.classList.add('dark');

      localStorage.setItem(
        'color-theme',
        'dark'
      );

      themeIcon.classList.replace(
        'fa-sun',
        'fa-moon'
      );

    }

  };


  // ==========================================
  // MOBILE MENU
  // ==========================================
  const mobileMenuBtn =
    document.getElementById(
      'mobile-menu-btn'
    );

  const mobileMenu =
    document.getElementById(
      'mobile-menu'
    );


  mobileMenuBtn.onclick = () => {

    const icon =
      mobileMenuBtn.querySelector('i');


    if (
      mobileMenu.classList.contains('active')
    ) {

      mobileMenu.classList.remove('active');

      icon.classList.replace(
        'fa-xmark',
        'fa-bars'
      );

    } else {

      mobileMenu.classList.add('active');

      icon.classList.replace(
        'fa-bars',
        'fa-xmark'
      );

    }

  };


  // ==========================================
  // VIEW NAVIGATION
  // ==========================================
  window.navigate = function navigate(page) {

    // There is one shared sign-in page for members and administrators.
    // Never expose the Admin view or Admin Profile unless the Firebase admin claim is verified.
    if ((page === 'admin' || page === 'admin-profile') && !window.__bubtdcAdminAuthenticated) page = 'student';
    document.body.classList.toggle('admin-member-profile-active', page === 'admin-profile');

    if (document.body.classList.contains('event-details-open') && typeof window.closeEventDetails === 'function') {
      window.closeEventDetails();
    }

    document
      .querySelectorAll('.page-view')
      .forEach(el => {

        el.classList.remove(
          'active-view'
        );

      });


    const target =
      document.getElementById(
        `view-${page}`
      );


    if (target) {

      target.classList.add(
        'active-view'
      );


      const animatedElements =
        target.querySelectorAll(
          '.animate-on-scroll'
        );


      animatedElements.forEach(
        el => el.classList.remove(
          'is-visible'
        )
      );


      setTimeout(() => {

        animatedElements.forEach(
          el => globalObserver.observe(el)
        );

      }, 50);

    }


    // Admin page should always open a usable login/dashboard state immediately.
    if (page === 'admin') {
      const adminLogin = document.getElementById('admin-login');
      const adminDashboard = document.getElementById('admin-dashboard');
      const adminUser = (window.__bubtdcAdminAuthenticated || (typeof auth !== 'undefined' && auth && auth.currentUser)) ? true : false;
      if (adminUser) {
        adminLogin?.classList.add('hidden-section');
        adminDashboard?.classList.remove('hidden-section');
      } else {
        adminLogin?.classList.remove('hidden-section');
        adminDashboard?.classList.add('hidden-section');
      }
    }


    // Student page session handling
    if (page === 'student') {

      if (
        typeof window.studentRestoreSession === 'function'
      ) {

        window.studentRestoreSession();

      }

    }

    if (page === 'committee-portal') {
      if (typeof window.committeeRestoreSession === 'function') {
        window.committeeRestoreSession();
      }
    }


    if (
      mobileMenu.classList.contains('active')
    ) {

      mobileMenu.classList.remove(
        'active'
      );

      mobileMenuBtn
        .querySelector('i')
        .classList.replace(
          'fa-xmark',
          'fa-bars'
        );

    }


    document
      .querySelectorAll(
        '.nav-link, .mobile-link'
      )
      .forEach(
        l => l.classList.remove(
          'active-link'
        )
      );


    if (
      [
        'home',
        'events',
        'committee',
        'alumni',
        'stories',
        'gallery',
        'contact',
        'portal',
        'student',
        'committee-portal',
        'admin'
      ].includes(page)
    ) {

      const deskLink =
        document.getElementById(
          `nav-${page}`
        );

      const mobLink =
        document.getElementById(
          `mob-nav-${page}`
        );


      if (deskLink) {
        deskLink.classList.add(
          'active-link'
        );
      }


      if (mobLink) {
        mobLink.classList.add(
          'active-link'
        );
      }

    }


    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

  }

  // Community footer links stay inside the BUBTDC website.
  // The Activities link opens Home and scrolls to the Core Activities section.
  window.navigateToHomeSection = function navigateToHomeSection(sectionId) {
    window.navigate('home');
    window.setTimeout(() => {
      const target = document.getElementById(sectionId);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 220);
  };


  // ==========================================
  // HTML ESCAPE
  // ==========================================
  function decodeHTMLText(value) {
    let current = String(value ?? "");
    if (!current) return "";

    // Some older registrations stored already-escaped HTML entities.
    // Decode repeatedly (safely capped) so the UI never shows strings such as &amp;.
    for (let i = 0; i < 3; i++) {
      const box = document.createElement("textarea");
      box.innerHTML = current;
      const decoded = box.value;
      if (decoded === current) break;
      current = decoded;
    }

    return current;
  }

  function escapeHTML(str) {

    if (!str) return '';

    return str
      .toString()
      .replace(
        /[&<>'"]/g,
        tag =>
          ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
          }[tag] || tag)
      );

  }


// Clean URL routing (History API). window.navigate() stays the only entry point.
(() => {
  const ORIGIN = 'https://www.bubtdc.com';
  const NAME = 'Debating Club of BUBT';
  const PAGES = {
    home: ['/', NAME + ' - Bangladesh University of Business and Technology', 'Official website of the Debating Club of BUBT: events, committee, gallery and membership for debaters at Bangladesh University of Business and Technology.'],
    events: ['/events', 'Events | ' + NAME, 'Debates, workshops and competitions organised by the Debating Club of BUBT.'],
    committee: ['/committee', 'Committee | ' + NAME, 'Meet the committee of the Debating Club of BUBT.'],
    alumni: ['/alumni', 'Alumni | ' + NAME, 'The BUBTDC alumni directory and alumni registration.'],
    stories: ['/stories', 'Stories | ' + NAME, 'Experiences shared by members and alumni of the Debating Club of BUBT.'],
    gallery: ['/gallery', 'Gallery | ' + NAME, 'Photos and albums from Debating Club of BUBT activities.'],
    contact: ['/contact', 'Contact | ' + NAME, 'Get in touch with the Debating Club of BUBT.'],
    portal: ['/membership', 'Membership | ' + NAME, 'Apply to join the Debating Club of BUBT.'],
    student: ['/login', 'Student Login | ' + NAME, 'Sign in to the BUBTDC member portal.']
  };
  const show = window.navigate;
  const clean = path => path.toLowerCase().replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  const viewFor = path => Object.keys(PAGES).find(k => PAGES[k][0] === clean(path)) || 'home';

  function setMeta(page) {
    const [path, title, description] = PAGES[page] || PAGES.student;
    const set = (selector, attr, value) => document.querySelector(selector)?.setAttribute(attr, value);
    document.title = title;
    set('meta[name="description"]', 'content', description);
    set('meta[property="og:title"]', 'content', title);
    set('meta[property="og:description"]', 'content', description);
    set('meta[property="og:url"]', 'content', ORIGIN + path);
    set('link[rel="canonical"]', 'href', ORIGIN + path);
    set('meta[name="robots"]', 'content', path === '/login' ? 'noindex, follow' : 'index, follow');
  }

  window.navigate = (page, { fromHistory = false } = {}) => {
    if (page === 'membership') page = 'portal';
    if (page === 'login') page = 'student';
    if ((page === 'admin' || page === 'admin-profile') && !window.__bubtdcAdminAuthenticated) page = 'student';
    if (!document.getElementById('view-' + page)) return;
    show(page);
    const path = (PAGES[page] || PAGES.student)[0]; // protected views share /login
    if (!fromHistory && clean(location.pathname) !== path) history.pushState(null, '', path);
    setMeta(page);
  };

  // Real links: plain clicks stay in the app, Ctrl/Cmd/Shift clicks open a new tab.
  window.addEventListener('click', event => {
    if (!event.target.closest?.('a[data-route]')) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) event.stopImmediatePropagation();
    else event.preventDefault();
  }, true);

  const sync = () => window.bubtdcDetail?.() || window.navigate(viewFor(location.pathname), { fromHistory: true });
  window.addEventListener('popstate', sync);

  // Runs after the module scripts, so the script-built Alumni view exists.
  document.addEventListener('DOMContentLoaded', () => {
    let path = clean(location.pathname);
    if (location.hash === '#stories') path = '/stories';
    const hash = location.hash === '#stories' ? '' : location.hash;
    const known = PAGES[viewFor(path)][0];
    if (window.bubtdcDetail?.()) return;
    history.replaceState(null, '', known + location.search + hash);
    if (known !== '/') sync();
  });
  window.addEventListener('hashchange', () => {
    if (location.hash !== '#stories') return;
    history.replaceState(null, '', '/stories');
    sync();
  });
})();
