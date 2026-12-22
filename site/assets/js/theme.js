/* КЛИКАЙ AI — persistent theme switcher + shared full redesign layer */
(() => {
  const key = "clickai-theme";
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem(key); } catch (_) {}
  const theme = saved === "light" || saved === "dark" ? saved : "dark";
  const apply = value => {
    root.dataset.theme = value;
    root.style.colorScheme = value;
    const button = document.querySelector(".clickai-theme-toggle");
    if (button) {
      const light = value === "light";
      button.setAttribute("aria-label", light ? "Переключить на тёмную тему" : "Переключить на светлую тему");
      button.setAttribute("aria-pressed", String(light));
      button.innerHTML = light
        ? '<span class="theme-icon" aria-hidden="true">◐</span><span>Тёмная тема</span>'
        : '<span class="theme-icon" aria-hidden="true">☼</span><span>Светлая тема</span>';
    }
  };
  apply(theme);
  const mount = () => {
    if (!document.querySelector('link[data-clickai-redesign]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/CLICKAI/assets/css/full-redesign.css";
      link.dataset.clickaiRedesign = "true";
      document.head.appendChild(link);
    }
    const host = document.querySelector(".header .nav") || document.querySelector(".catalog-nav") || document.querySelector(".top-actions") || document.querySelector(".header") || document.querySelector(".top");
    if (!host) return;
    const menu = document.querySelector(".clickai-menu-toggle");
    if (menu && !menu.dataset.bound) {
      menu.dataset.bound = "true";
      menu.addEventListener("click", () => {
        const open = host.classList.toggle("is-open");
        menu.setAttribute("aria-expanded", String(open));
        menu.textContent = open ? "Закрыть ×" : "Меню ☰";
      });
      host.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
        host.classList.remove("is-open");
        menu.setAttribute("aria-expanded", "false");
        menu.textContent = "Меню ☰";
      }));
    }
    if (document.querySelector(".clickai-theme-toggle")) { apply(root.dataset.theme || theme); return; }
    if (!host) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "clickai-theme-toggle";
    button.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem(key, next); } catch (_) {}
    });
    host.appendChild(button);
    apply(root.dataset.theme || theme);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once:true });
  else mount();

  // Hybrid homepage refinement. The approved sphere markup and animation are not modified.
  const refineHome = () => {
    const hero=document.querySelector("main > .hero.hero-stacked");
    if(!hero || document.querySelector("#situations")) return;
    const css=document.createElement("style");
    css.textContent=`
      .clickai-grid{display:grid;gap:14px;margin-top:36px}
      #sample-result .proof-art{border-radius:16px}
      #sample-result .proof-row{align-items:flex-start}
      #sample-result .proof-row strong{max-width:62%;text-align:right}
      #trust .section-intro{max-width:760px}
      @media(max-width:620px){#sample-result .proof-row{font-size:11px}#sample-result .proof-row strong{max-width:58%}}

      #situations .clickai-grid,#outcomes .clickai-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
      #availability .clickai-grid{grid-template-columns:1fr 1fr}
      .clickai-card{padding:22px;border:1px solid #3a3937;border-radius:9px;background:linear-gradient(145deg,#242321,#1b1b1b);min-width:0}
      a.clickai-card{display:flex;flex-direction:column;text-decoration:none;min-height:185px;transition:.2s}
      a.clickai-card:hover{transform:translateY(-3px);border-color:#a45b37}
      .clickai-card small{color:#FF762E;font-size:10px;font-weight:750;letter-spacing:.14em}
      .clickai-card h3{font-size:19px;line-height:1.2;margin:15px 0 9px}
      .clickai-card p,.clickai-card li{font-size:13px;line-height:1.65;color:#b8b2aa;margin:0}
      .clickai-card .card-link{margin-top:auto;padding-top:16px;color:#FF762E;font-size:12px;font-weight:700}
      .clickai-card ul{padding-left:17px;margin:12px 0 0}.clickai-card li+li{margin-top:7px}
      .clickai-card.live{border-top:2px solid #FF762E}.clickai-card.roadmap{border-top:2px solid #77716a}
      html[data-theme="light"] .clickai-card{background:#fff;border-color:#ded9d1}
      html[data-theme="light"] .clickai-card p,html[data-theme="light"] .clickai-card li{color:#5d5851}
      @media(max-width:900px){#situations .clickai-grid,#outcomes .clickai-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:620px){#situations .clickai-grid,#outcomes .clickai-grid,#availability .clickai-grid{grid-template-columns:1fr}a.clickai-card{min-height:0}}

      /* Light theme correction: the situations block should join the light canvas. */
      html[data-theme="light"] #situations.section{
        background:
          radial-gradient(ellipse at 92% 10%,rgba(255,118,46,.09),transparent 34%),
          linear-gradient(135deg,#f0ede7 0%,#f8f6f2 54%,#f1eee8 100%) !important;
        border-top:1px solid #ded8cf !important;
        border-bottom:1px solid #ded8cf !important;
      }
      html[data-theme="light"] #situations .section-kicker{color:#963d14!important;opacity:1!important}
      html[data-theme="light"] #situations h2{color:#171717!important}
      html[data-theme="light"] #situations .section-intro{color:#49433c!important;opacity:1!important}
      html[data-theme="light"] #situations .clickai-card{
        background:linear-gradient(145deg,#fff,#f7f4ef) !important;
        border-color:#ded8cf !important;
        box-shadow:0 10px 28px rgba(38,32,25,.055),inset 0 1px 0 #fff;
      }
      html[data-theme="light"] #situations .clickai-card h3{color:#171717!important}
      html[data-theme="light"] #situations .clickai-card p{color:#49433c!important;opacity:1!important}
      html[data-theme="light"] #situations .clickai-card .card-link{color:#963d14!important;opacity:1!important}
      /* Increase light-field visibility only; all sphere keyframes and node sequencing stay intact. */
      html[data-theme="light"] .hero-stacked .visual.ai-scene{
        background:radial-gradient(ellipse at 50% 48%,rgba(255,118,46,.14),transparent 70%) !important;
        filter:drop-shadow(0 28px 62px rgba(80,57,38,.16)) !important;
      }
      html[data-theme="light"] .hero-stacked .ai-orbit-a{
        border-color:rgba(196,83,34,.62) !important;
        box-shadow:0 0 92px rgba(255,118,46,.19),inset 0 0 76px rgba(255,118,46,.10) !important;
      }
      html[data-theme="light"] .hero-stacked .ai-orbit-b{
        border-color:rgba(48,48,48,.28) !important;
      }
      html[data-theme="light"] .hero-stacked .ai-core{
        filter:drop-shadow(0 0 34px rgba(255,118,46,.28)) !important;
      }
    `;
    document.head.appendChild(css);
    hero.insertAdjacentHTML("afterend",`
      <section class="section" id="situations"><div class="shell">
        <div class="section-kicker">С чего начинается анализ</div><h2>Узнаёте ситуацию в своём бизнесе?</h2>
        <p class="section-intro">Необязательно заранее знать, какой анализ нужен. Достаточно обозначить вопрос, который хочется решить.</p>
        <div class="clickai-grid">
          <a class="clickai-card" href="/CLICKAI/services/#service-sales"><small>01 / ПРОДАЖИ</small><h3>Клиентов меньше, чем хотелось бы</h3><p>Нужно понять, где теряется интерес, обращение или сделка.</p><span class="card-link">Посмотреть направления ↗</span></a>
          <a class="clickai-card" href="/CLICKAI/services/#service-competitors"><small>02 / КОНКУРЕНТЫ</small><h3>Другие компании растут быстрее</h3><p>Хочется разобраться в их предложениях, ценах и позиционировании.</p><span class="card-link">Открыть демо анализа ↗</span></a>
          <a class="clickai-card" href="/CLICKAI/services/#service-processes"><small>03 / ЭФФЕКТИВНОСТЬ</small><h3>Много работы, но мало ясности</h3><p>Нужно увидеть общую картину, ограничения и возможные потери.</p><span class="card-link">Посмотреть пакеты ↗</span></a>
          <a class="clickai-card" href="/CLICKAI/services/#service-growth"><small>04 / РАЗВИТИЕ</small><h3>Хочу понять, куда расти дальше</h3><p>Нужна оценка возможностей, рисков и приоритетов.</p><span class="card-link">Выбрать формат анализа ↗</span></a>
        </div></div></section>`);
    const about=document.querySelector("#about");
    if(about){const t=about.querySelector(".statement-text");if(t)t.innerHTML='<h2>Сначала понять ситуацию. Затем выбирать действия.</h2><p>КЛИКАЙ AI помогает владельцам и руководителям рассматривать бизнес целиком: продукты, клиентов, продажи, процессы, рынок и конкурентов — не по отдельности, а в связи друг с другом.</p><p>В основе подхода — аналитическая методология, профессиональная работа с информацией и технологии там, где они действительно полезны. Каждый вывод должен иметь понятное основание, а неизвестное нельзя выдавать за факт.</p>';const b=about.querySelector(".statement-big");if(b)b.innerHTML='Не набор случайных советов. <span>Понимание того, что происходит и почему.</span>';}
    const simple=document.querySelector("#simple");
    if(simple){simple.id="outcomes";simple.innerHTML=`<div class="shell"><div class="section-kicker">Что даёт аналитика</div><h2>Не просто отчёт. Основа для следующего решения.</h2><p class="section-intro">Результат помогает отделить известное от предположений и увидеть, что стоит проверить или сделать дальше.</p><div class="clickai-grid">
      <article class="clickai-card"><small>01 / ФАКТЫ</small><h3>Что подтверждено</h3><p>Исходные сведения, показатели и данные, на которые можно опереться.</p></article>
      <article class="clickai-card"><small>02 / НАБЛЮДЕНИЯ</small><h3>Что удалось заметить</h3><p>Связи, закономерности, сильные стороны и возможные ограничения.</p></article>
      <article class="clickai-card"><small>03 / ГИПОТЕЗЫ</small><h3>Что ещё проверить</h3><p>Предположения, пробелы в информации и вопросы без подтверждённого ответа.</p></article>
      <article class="clickai-card"><small>04 / СЛЕДУЮЩИЕ ШАГИ</small><h3>Что рассмотреть</h3><p>Приоритетные направления действий с учётом задачи и доступных данных.</p></article>
      </div><div class="plain-note"><strong>Принцип КЛИКАЙ AI:</strong> показывать основания выводов и честно обозначать ограничения.</div></div>`;}
    const directions=document.querySelector("#directions");
    if(directions){const p=directions.querySelector(".section-intro");if(p)p.textContent="Сейчас можно заказать аналитическую работу по согласованной задаче и попробовать демонстрационный модуль анализа одного конкурента. Другие цифровые модули находятся в разработке.";
      directions.insertAdjacentHTML("afterend",`<section class="section" id="availability"><div class="shell"><div class="section-kicker">Прозрачно о возможностях</div><h2>Что доступно сейчас — и что развивается.</h2><p class="section-intro">Мы не выдаём планы развития за уже работающие функции. Ниже — состояние проекта на текущем этапе.</p><div class="clickai-grid">
      <article class="clickai-card live"><small>ДОСТУПНО СЕЙЧАС</small><h3>Можно начать работу</h3><ul><li>Обсудить задачу и определить формат аналитики.</li><li>Заказать отдельную услугу или согласовать пакет.</li><li>Пройти демо анализа одного конкурента с ручным вводом сведений.</li><li>Получить структурированную сводку в рамках выбранного формата.</li></ul></article>
      <article class="clickai-card roadmap"><small>В РАЗРАБОТКЕ</small><h3>План развития системы</h3><ul><li>Автоматический сбор и проверка информации.</li><li>Подключение ИИ-помощника к аналитическим сценариям.</li><li>Дополнительные модули диагностики и анализа бизнеса.</li><li>Личные кабинеты и расширенные инструменты работы с результатами.</li></ul></article>
      </div></div></section>`);}
    const process=document.querySelector("#process");
    if(process){const p=process.querySelector(".section-intro");if(p)p.textContent="Каждая работа начинается с постановки задачи и согласования исходных данных. В демонстрационном модуле сведения пока вносятся вручную; формат и источники для заказной аналитики определяются отдельно.";const ps=process.querySelectorAll(".phase p");if(ps[1])ps[1].textContent="Определяем, какие сведения нужны, что уже есть у компании и какие источники можно использовать в рамках задачи.";if(ps[2])ps[2].textContent="Отделяем подтверждённые сведения от наблюдений и гипотез, отмечаем ограничения и пробелы.";}
    const demo=document.querySelector("#demo .proof-copy");if(demo){const ps=demo.querySelectorAll("p");if(ps[0])ps[0].textContent="Демо показывает логику последовательного сбора исходных сведений об одном конкуренте и формирования предварительной сводки.";if(ps[1])ps[1].textContent="Это прототип: ответы вносятся вручную и обрабатываются по заранее заданному сценарию. Модуль не посещает сайты, не проверяет факты автоматически и не использует подключённую нейросеть.";}
    const cta=document.querySelector("main .cta");if(cta){const p=cta.querySelector("p");if(p)p.textContent="Расскажите о задаче — начнём с короткого знакомства, определим, какой анализ нужен, и согласуем его состав, сроки и стоимость.";const a=cta.querySelector("a.button");if(a){a.href="/CLICKAI/services/";a.textContent="Посмотреть услуги и пакеты ↗";}}
    const copy=hero.querySelector(".hero-copy");if(copy)copy.textContent="КЛИКАЙ AI помогает владельцам и руководителям разобраться, что происходит в бизнесе, увидеть сильные и слабые стороны, оценить конкурентов и определить возможности роста. Отделяем подтверждённые данные от гипотез — чтобы решения опирались на понятную картину.";
    const buttons=hero.querySelectorAll(".hero-actions a");if(buttons[0]){buttons[0].href="#situations";buttons[0].textContent="Найти решение своей задачи ↗";}if(buttons[1]){buttons[1].href="#process";buttons[1].textContent="Как мы работаем";}
    const nav=document.querySelector(".header .nav .nav-cta");if(nav){nav.href="/CLICKAI/services/";nav.textContent="Выбрать формат анализа ↗";}
    const outcomes=document.querySelector("#outcomes");
    if(outcomes && !document.querySelector("#sample-result")) outcomes.insertAdjacentHTML("afterend",`
      <section class="section" id="sample-result"><div class="shell proof">
        <div class="proof-art sample-report">
          <div class="proof-label">ПРИМЕР СТРУКТУРЫ · НЕ РЕАЛЬНЫЙ КЕЙС</div>
          <div style="font-size:23px;font-weight:750;margin-top:17px">Фрагмент аналитического вывода</div>
          <div class="proof-line"></div>
          <div class="proof-row"><span>Наблюдение</span><strong>Клиенту сложно сравнить предложения</strong></div><div class="proof-line"></div>
          <div class="proof-row"><span>Что подтверждает</span><strong>Сведения из изученных материалов</strong></div><div class="proof-line"></div>
          <div class="proof-row"><span>Гипотеза</span><strong>Это может снижать конверсию</strong></div><div class="proof-line"></div>
          <div class="proof-row"><span>Что проверить</span><strong>Путь клиента и причины отказа</strong></div>
        </div>
        <div class="proof-copy"><div class="section-kicker">Как выглядит результат</div>
          <h2>Не громкий вывод, а понятная логика.</h2>
          <p>В аналитической работе важно видеть не только рекомендацию, но и путь к ней: какие данные использованы, что из них следует, где начинается предположение и чего пока не хватает.</p>
          <p>Этот фрагмент — иллюстрация структуры, а не отзыв, кейс или результат реального клиента. Конкретный состав отчёта зависит от задачи и доступных исходных данных.</p>
          <a class="button" href="/CLICKAI/services/#order">Узнать, как начать ↗</a>
        </div>
      </div></section>`);
    const principles=document.querySelector("main .principles");
    if(principles){
      const section=principles.closest(".section");
      if(section) section.innerHTML=`<div class="shell" id="trust"><div class="section-kicker">Методология и прозрачность</div><h2>Понятно, на чём основан каждый вывод.</h2>
        <p class="section-intro">Качество аналитики — это не обещание безошибочного ответа, а прозрачный процесс работы с данными, ограничениями и проверяемыми предположениями.</p>
        <div class="principles">
          <div class="principle"><h3>Основания выводов</h3><p>Фиксируем, какие сведения получены, откуда они взяты и что именно подтверждают.</p></div>
          <div class="principle"><h3>Границы анализа</h3><p>Отмечаем пробелы, ограничения источников и вопросы, на которые пока нет надёжного ответа.</p></div>
          <div class="principle"><h3>Согласованный результат</h3><p>До начала платной работы определяем состав, формат, сроки и стоимость. Дополнительная экспертная проверка или внедрение согласуются отдельно.</p></div>
        </div></div>`;
    }
    const finalCta=document.querySelector("main .cta");
    if(finalCta){const h=finalCta.querySelector("h2");if(h)h.innerHTML="Начните с задачи.<br>Формат определим вместе.";const p=finalCta.querySelector("p");if(p)p.textContent="Опишите, что происходит в бизнесе и что хотите понять. Следующий шаг — определить подходящий формат, состав работы, сроки и стоимость до её начала.";const a=finalCta.querySelector("a.button");if(a){a.href="/CLICKAI/services/#order";a.textContent="Как начать работу ↗";}}

  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",refineHome,{once:true});else refineHome();

})();
