// Load only on pages that contain these examples. Leave the template's menus,
// framework controls and existing page-specific handlers in charge.
document.currentScript.initialize = function (options) {
  'use strict';
  const { page, root, original } = options;
  const all = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const lang = (en, es, ar) => ({ es, ar })[document.documentElement.lang] || en;
  const local = (path) => new URL(path, root).href;
  const text = (node) => node?.textContent.trim().replace(/\s+/g, ' ') || '';
  const label = (node) =>
    (original(node) || node.getAttribute('aria-label') || node.title || node.value || '').trim();
  const el = (tag, value, css) => {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (css) node.className = css;
    return node;
  };
  const button = (caption, run) => {
    const node = el('button', caption, 'native-action');
    node.type = 'button';
    node.addEventListener('click', run);
    return node;
  };
  const link = (caption, path) => {
    const node = el('a', caption, 'native-action');
    node.href = local(path);
    return node;
  };
  const click = (node, run) => {
    if (
      !node ||
      node.matches(
        '[disabled],.disabled,[aria-disabled="true"],[onclick],[data-bs-toggle],[data-bs-dismiss]'
      )
    )
      return;
    node.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      run(node);
    });
  };
  const context =
    '.card-body,.m-card,.dashboard-card-body,.panel-body,.widget,.panel,.card,.error-card,.login-form-body,.breadcomb-area,.pricing-list,section,main';
  let active;
  const close = (restore = true) => {
    if (!active) return;
    const { box, origin } = active;
    active = null;
    box.remove();
    if (restore && origin.isConnected) origin.focus();
  };
  const open = (origin, heading, anchor = origin.closest(context) || origin.parentElement) => {
    close(false);
    const box = el('section', '', 'native-example');
    box.setAttribute('translate', 'no');
    box.setAttribute('aria-label', heading);
    box.tabIndex = -1;
    const top = el('div', '', 'native-example-row');
    top.append(
      el('strong', heading),
      button(lang('Close', 'Cerrar', 'إغلاق'), () => close())
    );
    box.append(top);
    anchor.append(box);
    active = { box, origin };
    box.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });
    box.focus({ preventScroll: true });
    requestAnimationFrame(() => box.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    return box;
  };
  window.addEventListener('legacychange', () => close(false));
  const field = (box, caption, value = '', type = 'text') => {
    const wrap = el('label', caption, 'native-field');
    const input = el('input');
    input.type = type;
    input.value = value;
    wrap.append(input);
    box.append(wrap);
    return input;
  };
  const status = (box, message) => {
    let output = box.querySelector('.native-status');
    if (!output) {
      output = el('div', '', 'native-status');
      output.setAttribute('role', 'status');
      output.setAttribute('translate', 'no');
      box.append(output);
    }
    output.textContent = message;
  };
  const save = (name, value, type = 'text/plain') => {
    const url = URL.createObjectURL(new Blob([value], { type }));
    const anchor = el('a');
    anchor.download = name;
    anchor.href = url;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  const key = (name) => 'metis-native-' + page + '-' + name;
  const read = (name, fallback = null) => {
    try {
      return JSON.parse(localStorage.getItem(key(name))) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const write = (name, value) => {
    try {
      localStorage.setItem(key(name), JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const demo = () =>
    lang(
      'Local demo · No data was sent.',
      'Demo local · No se enviaron datos.',
      'تجربة محلية · لم تُرسل أي بيانات.'
    );
  const compose = () =>
    link(lang('Compose message', 'Redactar mensaje', 'كتابة رسالة'), 'index.html?tool=compose');

  function customize(origin) {
    const host =
      origin.closest(
        '.card-body,.m-card,.dashboard-card-body,.recent-post-items,.alert-inner,.dd-demo-card,.pg-block,.drop-icon-wrap,.dropdown-triger,.card,.panel-body'
      ) || origin.parentElement.parentElement;
    const box = open(
      origin,
      lang('Customize example', 'Personalizar ejemplo', 'تخصيص المثال'),
      host
    );
    const preview = el('div', '', 'native-sample');
    box.append(preview);
    const caption = field(box, lang('Label', 'Etiqueta', 'النص'), text(origin) || label(origin));
    caption.maxLength = 100;
    const disabled = field(box, lang('Disabled', 'Desactivado', 'معطّل'), '', 'checkbox');
    const code = el('textarea', '', 'native-code');
    code.readOnly = true;
    code.rows = 3;
    code.dir = 'ltr';
    code.setAttribute('aria-label', 'HTML');
    const row = el('div', '', 'native-example-row');
    const copy = button(lang('Copy HTML', 'Copiar HTML', 'نسخ HTML'), async () => {
      try {
        await navigator.clipboard.writeText(code.value);
        status(box, lang('HTML copied.', 'HTML copiado.', 'تم نسخ HTML.'));
      } catch {
        code.focus();
        code.select();
        status(
          box,
          lang('Copy the selected HTML.', 'Copia el HTML seleccionado.', 'انسخ الشفرة المحددة.')
        );
      }
    });
    row.append(
      copy,
      button(lang('Download', 'Descargar', 'تنزيل'), () =>
        save('component.html', code.value, 'text/html')
      )
    );
    box.append(code, row);
    function render() {
      const sample = el('button', '', origin.className);
      sample.type = 'button';
      sample.disabled = disabled.checked;
      const icon = origin.querySelector('i,svg');
      if (icon) sample.append(icon.cloneNode(true), ' ');
      sample.append(caption.value);
      code.value = sample.outerHTML;
      sample.tabIndex = -1;
      preview.replaceChildren(sample);
      box.querySelector('.native-status')?.remove();
    }
    caption.addEventListener('input', render);
    disabled.addEventListener('change', render);
    render();
  }

  function wireSamples(container) {
    for (const host of all(container)) {
      for (const item of all(
        'button, a[href="#"], a.alert-link[href=""], input[type="button"], input[type="submit"], input[type="reset"]',
        host
      )) {
        if (
          item.closest(
            '.pagination,.nav,.modal,.btn-close,.native-example,.dropdown-toggle,.accordion,.toast,.btn-check,[role="tablist"]'
          ) ||
          item.matches(
            '[data-action],[data-toggle],[data-dismiss],[data-bs-target],[data-copy],[data-tooltip],[aria-controls],[role="tab"],.chart-tab,.tab,.chip-close,.page-btn,[id]'
          )
        )
          continue;
        if (
          item.matches('a') &&
          !item.matches(
            '.btn,.m-btn,.badge,.dropdown-item,.alert-link,.list-group-item,.card-link'
          ) &&
          !item.closest('.dropdown-menu')
        )
          continue;
        const group = item.closest('.btn-group,.btn-group-vertical,.list-group,.dropdown-menu');
        click(item, () => {
          if (group && !group.querySelector('.dropdown-toggle,input')) {
            for (const option of all('button, a', group)) {
              option.classList.toggle('active', option === item);
              option.setAttribute(
                option.matches('a') ? 'aria-current' : 'aria-pressed',
                String(option === item)
              );
            }
          }
          if (group?.matches('.dropdown-menu')) {
            const toggle = group.parentElement.querySelector('.dropdown-toggle');
            if (toggle && !toggle.matches('.dropdown-toggle-split')) {
              toggle.textContent = text(item);
              toggle.focus();
            }
            return;
          }
          if (
            !group ||
            !group.matches('.list-group,.btn-group,.btn-group-vertical') ||
            group.querySelector('.dropdown-toggle')
          )
            customize(item);
        });
      }
    }

    for (const nav of all('.card-body .nav')) {
      for (const tab of all('a.nav-link[href="#"]', nav))
        click(tab, () => {
          for (const item of all('a.nav-link', nav)) {
            item.classList.toggle('active', item === tab);
            if (item === tab) item.setAttribute('aria-current', 'page');
            else item.removeAttribute('aria-current');
          }
        });
    }
    for (const pager of all('.pagination')) {
      const links = all('a[href="#"]', pager);
      const pages = links.filter((node) => /^\d+/.test(label(node)));
      if (!pages.length) continue;
      let index = Math.max(
        0,
        pages.findIndex((node) => node.closest('.active'))
      );
      for (const node of links) {
        if (node.hasAttribute('onclick')) continue;
        node.addEventListener('click', (event) => {
          event.preventDefault();
          if (pages.includes(node)) index = pages.indexOf(node);
          else
            index = Math.min(
              pages.length - 1,
              Math.max(0, index + (links.indexOf(node) < links.indexOf(pages[0]) ? -1 : 1))
            );
          pages.forEach((item, i) => {
            item.parentElement.classList.toggle('active', i === index);
            if (i === index) item.setAttribute('aria-current', 'page');
            else item.removeAttribute('aria-current');
          });
          links
            .filter((n) => !pages.includes(n))
            .forEach((n) => {
              const before = links.indexOf(n) < links.indexOf(pages[0]);
              const edge = index === (before ? 0 : pages.length - 1);
              n.parentElement.classList.toggle('disabled', edge);
              n.setAttribute('aria-disabled', String(edge));
            });
        });
      }
    }
  }

  if (['elements-buttons', 'elements-badges'].includes(page)) {
    wireSamples('.element-preview-container');
  }

  function forms() {
    const targets = all('form').filter(
      (form) =>
        !form.closest(
          'nav,header,aside,.navbar,.sidebar,.header-area,.header-wrap,.modal,.search-box'
        ) &&
        !form.matches('.form-header,.search-form,[role="search"]') &&
        ['', '#'].includes(form.getAttribute('action') || '')
    );
    for (const form of targets) {
      const host =
        form.closest('.card-body,.dashboard-card-body,.recent-post-items') || form.parentElement;
      const fields = all('input,textarea,select', form).filter(
        (item) =>
          !item.matches(':disabled,[type="hidden"],[type="submit"],[type="reset"],[type="button"]')
      );
      const payment = form.querySelector('#payment-button,#paymentAmount,#cc-number,#cardNumber');
      const sensitive = (item) =>
        payment ||
        item.type === 'password' ||
        item.type === 'file' ||
        /pass|card|secret|cvv|cvc|cc-|token|pin|otp|expir|security/i.test(
          [item.id, item.name, item.autocomplete, item.placeholder].join(' ')
        );
      const visible = fields.filter((item) => !sensitive(item));
      const choice = (input) => input.matches('[type="checkbox"],[type="radio"]');
      const entries = () => visible.map((input) => (choice(input) ? input.checked : input.value));
      function restore(name) {
        const saved = read(name);
        if (!Array.isArray(saved) || saved.length !== visible.length) return;
        visible.forEach((input, i) => {
          if (choice(input)) input.checked = saved[i] === true;
          else if (typeof saved[i] === 'string') input.value = saved[i];
        });
      }
      const project =
        form.querySelector('[name="client"],#client') && form.querySelector('[type="reset"]');
      const preferences = form.querySelector('#accountActive');
      const saved = () =>
        lang('Saved in this browser.', 'Guardado en este navegador.', 'تم الحفظ في هذا المتصفح.');
      const failure = () =>
        lang('Storage unavailable.', 'Almacenamiento no disponible.', 'التخزين غير متاح.');
      if (project) {
        restore('draft');
        project.type = 'button';
        click(project, () => status(host, write('draft', entries()) ? saved() : failure()));
      }
      if (preferences) restore('settings');
      const show = (origin, preview) => {
        if (!preview) {
          form.classList.add('was-validated');
          if (!form.reportValidity() || form.querySelector('.is-invalid')) return;
        }
        let title = preview
          ? lang('Preview', 'Vista previa', 'معاينة')
          : lang('Validation complete', 'Validación completada', 'اكتمل التحقق');
        if (payment)
          title = lang(
            'Payment preview · No charge',
            'Vista previa · Sin cargo',
            'معاينة الدفع · بدون رسوم'
          );
        if (preferences && !preview) title = write('settings', entries()) ? saved() : failure();
        if (project && !preview) {
          const projects = read('projects', []);
          if (!Array.isArray(projects) || !write('projects', [entries(), ...projects].slice(0, 50)))
            title = failure();
          else {
            write('draft', null);
            title = saved();
          }
        }
        const box = open(origin, title, host);
        box.append(el('div', demo()));
        for (const input of visible) {
          if (choice(input) && !input.checked) continue;
          const val = input.matches('select')
            ? Array.from(input.selectedOptions, text).join(', ')
            : input.value.trim();
          if (!val) continue;
          const name =
            text(input.labels?.[0]) ||
            input.getAttribute('aria-label') ||
            input.placeholder ||
            input.name;
          const line = el('div');
          if (name) line.append(el('strong', name + ' '));
          if (!choice(input) || !name) line.append(val);
          else line.append('✓');
          box.append(line);
        }
        if (payment) {
          const amount = form.querySelector('#cc-payment,#paymentAmount');
          if (amount && /^\d+([.,]\d{1,2})?$/.test(amount.value))
            box.append(el('strong', '$' + amount.value));
        }
        if (project)
          box.append(
            button(lang('Download projects', 'Descargar proyectos', 'تنزيل المشاريع'), () =>
              save(
                'projects.json',
                JSON.stringify(read('projects', []), null, 2),
                'application/json'
              )
            )
          );
        box.append(
          button(lang('Reset form', 'Restablecer formulario', 'إعادة ضبط النموذج'), () =>
            form.reset()
          )
        );
      };
      form.dataset.demoSubmit = 'false';
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        show(event.submitter || form, false);
      });
      form.addEventListener('reset', () => {
        form.classList.remove('was-validated');
        close();
        if (preferences) setTimeout(() => restore('settings'));
      });
      const footer = form.closest('.card')?.querySelector(':scope > .card-footer');
      if (footer)
        for (const action of all('button:not([form])', footer)) {
          click(action, () => (action.type === 'reset' ? form.reset() : show(action, false)));
        }
      for (const item of all('button[type="button"]', form)) {
        if (/^(preview|vista previa)$/i.test(label(item))) click(item, () => show(item, true));
        if (/^(clear|cancel)$/i.test(label(item))) click(item, () => form.reset());
      }
    }
    for (const group of all('.input-group')) {
      const input = group.querySelector('input:not([type="file"])');
      if (!input) continue;
      for (const node of all('button:not([id]),.dropdown-item[href="#"]', group)) {
        if (node.closest('.dropdown-menu'))
          click(node, () => {
            input.value = text(node);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.focus();
          });
        else if (!node.form || node.type === 'button') {
          if (
            node.querySelector('.fa-eye,.bi-eye') ||
            ['file', 'password'].includes(input.type) ||
            input
              .closest('form')
              ?.querySelector('#cc-number,#cardNumber,#payment-button,#paymentAmount')
          )
            continue;
          click(node, () => {
            if (/^(reset|clear|cancel)$/i.test(label(node))) input.value = '';
            else if (input.reportValidity() && input.value.trim()) {
              const box = open(node, label(node) || lang('Preview', 'Vista previa', 'معاينة'));
              box.append(el('div', input.value.trim()), el('div', demo()));
            }
            input.focus();
          });
        }
      }
    }
  }

  if (['elements-forms'].includes(page)) {
    forms();
  }

  function cards() {
    const destinations = [
      [
        /^(mail inbox|inbox|messages|send message|message|compose|talk to sales|contact sales)/i,
        'index.html?tool=compose',
      ],
      [/^(notifications|recent activity|api reference)/i, 'index.html?tool=team'],
      [
        /^(choose |upgrade|manage (plan|subscription)|get started|start 14-day|update card|buy package)/i,
        'index.html?tool=billing',
      ],
      [/^(new event)/i, 'calendar.html'],
      [
        /^(release notes|learn more|read$|quick start|migration guide|changelog|overview$|configuration$)/i,
        'index.html?tool=templates',
      ],
      [/^(view profile|profile|settings|invite)/i, 'index.html?tool=team'],
      [/^(components|back to section|← back)/i, 'index.html?tool=templates'],
      [/^(change password)/i, 'login.html'],
    ];
    const controls = all(
      '.card a[href="#"],.card button,.m-card button,.m-card a[href="#"],.pricing-list a[href="#"],.pricing-tier button,.page-wrapper a[href="#"],.page-actions button,.invoice-buttons a'
    );
    for (const [i, node] of controls.entries()) {
      if (
        node.closest(
          '.modal,.nav,.pagination,.card-tools,nav,header,aside,.sidebar,.legacy-trigger,#legacy-prefs'
        ) ||
        node.matches(
          '[id],[data-action],[data-copy-code],[data-copy-all],[data-show-alert],[data-toggle],.chart-tab,.card-opt-btn,.btn-close,.dropdown-toggle'
        )
      )
        continue;
      const title = label(node);
      const host = node.closest('.card,.m-card,.pricing-list,.pricing-tier') || node.parentElement;
      if (node.matches('.nav-link')) {
        click(node, () => {
          const group = node.closest('.nav') || node.parentElement;
          for (const other of all('.nav-link', group))
            other.classList.toggle('active', other === node);
        });
      } else if (/^(follow|connect)$/i.test(title)) {
        const originalText = Array.from(node.childNodes).find(
          (child) => child.nodeType === 3 && child.data.trim()
        );
        const initial = originalText?.data;
        const update = (value) => {
          node.setAttribute('aria-pressed', String(value));
          node.classList.toggle('active', value);
          if (originalText)
            originalText.data = value ? lang('Following', 'Siguiendo', 'تتابع') : initial;
        };
        update(read('follow-' + i, false));
        click(node, () => {
          const value = node.getAttribute('aria-pressed') !== 'true';
          update(value);
          write('follow-' + i, value);
        });
      } else if (/^dismiss$/i.test(title)) {
        click(node, () => (node.closest('.alert,.notice-card') || host).remove());
      } else if (/^print invoice/i.test(title)) click(node, () => window.print());
      else if (/^send invoice/i.test(title)) {
        click(node, () => {
          const box = open(node, title, host);
          box.append(
            el('div', demo()),
            button(lang('Save PDF', 'Guardar PDF', 'حفظ PDF'), () => window.print()),
            compose()
          );
        });
      } else if (/^checkout$/i.test(title)) node.href = local('pages/ecommerce/checkout.html');
      else if (/^post$/i.test(title) && host.querySelector('textarea,input')) {
        const input = host.querySelector('textarea,input');
        click(node, () => {
          if (!input.value.trim()) return input.focus();
          const post = el('p', input.value.trim());
          post.setAttribute('translate', 'no');
          node.parentNode.append(post);
          input.value = '';
        });
      } else if (node.matches('.prc-list a')) {
        click(node, () => {
          const box = open(node, text(host.querySelector('h4')), host);
          box.append(
            el('strong', title),
            el('div', text(host.querySelector('li.bold'))),
            el('div', demo())
          );
          box.append(
            link(
              lang('Review billing', 'Ver facturación', 'عرض الفواتير'),
              'index.html?tool=billing'
            )
          );
        });
      } else {
        const target = destinations.find(([pattern]) => pattern.test(title));
        if (target)
          click(node, () =>
            location.assign(
              local(
                target[1].replace(
                  'compose',
                  /^(mail inbox|inbox)/i.test(title) ? 'email' : 'compose'
                )
              )
            )
          );
        else if (
          node.matches('a[href="#"],.btn,.m-btn') &&
          !node.closest('form,.input-group,.dropdown-menu')
        ) {
          click(node, () => {
            const box = open(node, title || lang('Details', 'Detalles', 'تفاصيل'), host);
            const summary = all('h2,h3,h4,h5,h6,p,li', host).map(text).filter(Boolean);
            box.append(el('div', summary.join(' · ') || text(host)), compose());
          });
        }
      }
    }
  }

  if (['elements-cards', 'elements-alerts'].includes(page)) {
    cards();
  }

  function helpLinks() {
    for (const item of all(
      'a[href="#"],button[type="button"],.auth-social-btn,.login-other a,.auth-card button:not([type="submit"])'
    )) {
      if (item.closest('header,nav,aside,#legacy-prefs,.legacy-trigger,.sidebar')) continue;
      const title = label(item);
      const provider =
        item.matches('[data-provider],.fb-login,.google-login') ||
        item.querySelector(
          '.fa-google,.fa-facebook,.fa-facebook-f,.fa-github,.fa-twitter,.fa-x-twitter'
        ) ||
        /^(?:(sign (?:up|in)|continue|log in) with )?(google|github|microsoft|facebook|twitter)$/i.test(
          title
        );
      const details = /^(terms|privacy|términos|privacidad)/i.test(title);
      if (provider || details) {
        if (provider && !title) {
          const icon = item.querySelector('i')?.className || item.className;
          item.setAttribute(
            'aria-label',
            /google/.test(icon) ? 'Google' : /facebook/.test(icon) ? 'Facebook' : 'X'
          );
        }
        click(item, () => {
          const box = open(
            item,
            title || lang('Sign in', 'Acceder', 'تسجيل الدخول'),
            item.closest(
              '.auth-card,.login-box form,.login-box-s2 form,.nk-auth-card,.card-body,.login-content,.auth-body,.login-form,.dashboard-card,main'
            ) || item.parentElement.parentElement
          );
          if (provider) {
            box.append(
              el(
                'div',
                lang(
                  'Social sign-in requires a configured OAuth provider. Try a local demo account instead.',
                  'El acceso social requiere configurar OAuth. Prueba una cuenta local de demostración.',
                  'يتطلب الدخول الاجتماعي إعداد OAuth. جرّب حسابًا محليًا تجريبيًا.'
                )
              )
            );
            box.append(link(lang('Demo account', 'Cuenta de prueba', 'حساب تجريبي'), 'login.html'));
          } else {
            box.append(
              el(
                'div',
                lang(
                  'Template preview. Use sample information only. Local demo data stays in this browser and can be removed by clearing site data. Add your own policies before launch.',
                  'Vista previa. Utiliza solo datos de prueba. Puedes eliminar los datos locales borrando los datos del sitio. Añade tus políticas antes de publicar.',
                  'معاينة للقالب. استخدم بيانات تجريبية فقط. يمكنك حذف البيانات المحلية بمسح بيانات الموقع. أضف سياساتك قبل النشر.'
                )
              )
            );
          }
        });
      }
      if (/^(forgot password|switch user)/i.test(title)) {
        item.href = local(/^forgot/i.test(title) ? 'forgot-password.html' : 'login.html');
      }
      if (/^(← )?go back$/i.test(title))
        click(item, () => {
          if (
            document.referrer &&
            new URL(document.referrer).origin === location.origin &&
            history.length > 1
          )
            history.back();
          else location.href = local('index.html');
        });
      if (/try again/i.test(title)) click(item, () => location.reload());
      if (/^(contact support|report problem|notify me|@cooladmin|status\.cooladmin)/i.test(title)) {
        click(item, () => {
          const box = open(
            item,
            title,
            item.closest('main,.error-page-wrap') || item.parentElement
          );
          box.append(el('div', demo()), compose());
          box.append(
            button(lang('Download page details', 'Descargar detalles', 'تنزيل التفاصيل'), () =>
              save(
                'page.txt',
                [document.title, location.pathname, new Date().toISOString()].join('\n')
              )
            )
          );
          box.append(link(lang('Dashboard', 'Panel', 'لوحة التحكم'), 'index.html'));
        });
      }
    }
  }

  if (['login', 'register', 'forms', 'forgot-password', 'lock-screen'].includes(page)) {
    helpLinks();
  }
};
