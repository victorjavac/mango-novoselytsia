/* MANGO premium JavaScript. Save as js/main.js */

(() => {
    'use strict';

    let catalogData = [];

    async function fetchCatalog() {
        try {
            const response = await fetch('./products.json');
            if (!response.ok) throw new Error('Помилка завантаження каталогу');
            
            catalogData = await response.json();
            renderCatalogIfEmpty();
            setMissingAltText();
        } catch (error) {
            console.error('Дані каталогу недоступні:', error);
        }
    }

    function renderCatalogIfEmpty() {
        const menu = $('#categories-cover-menu');
        const container = $('#catalog-container') || $('.catalog-container');

        if (!menu || !container || catalogData.length === 0) return;

        if (!$all('.category-cover-item', menu).length) {
            menu.innerHTML = catalogData.map(category => `
                <button class="category-cover-item" type="button" data-category-id="${category.id}" aria-label="${escapeHtml(category.title)}">
                    <img src="${category.cover}" loading="lazy" alt="${escapeHtml(category.alt)}" onerror="this.closest('.category-cover-item').style.display='none'">
                    <span class="cover-overlay"><span class="category-cover-title">${escapeHtml(category.title)}</span></span>
                </button>
            `).join('');
        }

        if (!$all('.category-group', container).length) {
            container.innerHTML = catalogData.map(category => `
                <section class="category-group" id="${category.id}" aria-labelledby="${category.id}-title">
                    <div class="category-header-block">
                        <h3 class="category-group-title" id="${category.id}-title">${escapeHtml(category.title)}</h3>
                        <button class="btn-back" type="button" data-action="close-category">← До категорій</button>
                    </div>
                    <p class="category-seo-text">${escapeHtml(category.text)}</p>
                    <div class="catalog-grid">
                        ${category.items.map(item => `
                            <article class="catalog-item" data-image-src="${item.src}" data-title="${escapeHtml(item.title)}" data-category="${escapeHtml(category.title)}">
                                <img src="${item.src}" loading="lazy" alt="${escapeHtml(item.title)} — ${escapeHtml(category.title)}" onerror="this.closest('.catalog-item').style.display='none'">
                                <span class="item-text-overlay"><h4>${escapeHtml(item.title)}</h4></span>
                            </article>
                        `).join('')}
                    </div>
                </section>
            `).join('');
        }
    }

    function $(selector, root = document) {
        return root.querySelector(selector);
    }

    function $all(selector, root = document) {
        return Array.from(root.querySelectorAll(selector));
    }

    function track(eventName, params = {}) {
        // Send site interactions to the active GTM container, not the retired GA4 stream.
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
            event: eventName,
            ...params
        });
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    let toastHideTimer = null;
    let toastRemoveTimer = null;

    function showToast(message) {
        clearTimeout(toastHideTimer);
        clearTimeout(toastRemoveTimer);

        let toast = $('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            toast.innerHTML = '<i class="fas fa-circle-check"></i><span class="toast-message"></span>';
            document.body.appendChild(toast);
        }

        toast.querySelector('.toast-message').textContent = message;
        requestAnimationFrame(() => toast.classList.add('toast-visible'));

        toastHideTimer = setTimeout(() => {
            toast.classList.remove('toast-visible');
            toastRemoveTimer = setTimeout(() => toast.remove(), 350);
        }, 2500);
    }

    function throttle(func, limit) {
        let inThrottle;
        return function(...args) {
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => (inThrottle = false), limit);
            }
        };
    }

    function registerServiceWorker() {
        if (!('serviceWorker' in navigator)) {
            return;
        }

        window.addEventListener('load', () => {
            navigator.serviceWorker
                .register('./sw.js')
                .then(registration => console.log('МАНГО PWA зареєстровано', registration))
                .catch(error => console.warn('PWA не зареєстровано', error));
        });
    }

    function hideCategoryGroups() {
        $all('.category-group').forEach(group => {
            group.classList.remove('active');
            group.style.display = 'none';
        });
    }

    function runWithViewTransition(updateFn) {
        if (document.startViewTransition) {
            document.startViewTransition(updateFn);
        } else {
            updateFn();
        }
    }

    function openCategory(categoryId, options = {}) {
        const menu = $('#categories-cover-menu');
        const title = $('#main-title') || $('#catalog-title');
        const targetGroup = document.getElementById(categoryId);
        const catalogAnchor = $('#catalog-anchor');

        if (!targetGroup) {
            return;
        }

        track('category_open', { category_name: categoryId });

        runWithViewTransition(() => {
            if (menu) {
                menu.style.display = 'none';
            }

            if (title && title.id === 'main-title') {
                title.style.display = 'none';
            }

            hideCategoryGroups();
            targetGroup.classList.add('active');
            targetGroup.style.display = 'block';
        });

        if (!options.skipHistory) {
            history.pushState({ category: categoryId }, '', `#${categoryId}`);
        }

        (catalogAnchor || targetGroup).scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function hasOpenCategory() {
        return Boolean($('.category-group.active'));
    }

    function closeCategory(isBackAction = false, options = {}) {
        const { skipScroll = false } = options;

        if (isBackAction && !hasOpenCategory()) {
            return;
        }

        const menu = $('#categories-cover-menu');
        const title = $('#main-title') || $('#catalog-title');
        const catalogAnchor = $('#catalog-anchor');

        const updateDom = () => {
            hideCategoryGroups();

            if (menu) {
                menu.style.display = 'grid';
            }

            if (title && title.id === 'main-title') {
                title.style.display = 'block';
            }
        };

        if (skipScroll) {
            updateDom();
        } else {
            runWithViewTransition(updateDom);
        }

        if (!isBackAction) {
            history.pushState(null, '', `${window.location.pathname}${window.location.search}`);
        }

        if (!skipScroll && catalogAnchor) {
            catalogAnchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    function scrollToMap() {
        const map = $('#google-map-block');
        if (map) {
            map.scrollIntoView({ behavior: 'smooth', block: 'center' });
            track('map_scroll');
        }
    }

    function openProductView(imageSrc, title = 'Товар МАНГО', category = '') {
        const modal = $('#productViewModal');
        const image = $('#viewLargeImage');
        const heading = $('#viewProductTitle');
        const viberLink = $('#viewViberLink') || $('#viewInstaLink');

        if (!modal || !image || !heading) {
            return;
        }

        const modalContent = $('.modal-content', modal);
        if (modalContent) {
            modalContent.scrollTop = 0;
        }

        const fullTitle = category ? `${title} · ${category}` : title;
        image.src = imageSrc;
        heading.textContent = fullTitle;
        if (viberLink) {
            viberLink.style.display = '';
        }

        modal.classList.add('active');
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        track('product_quick_view', { product: fullTitle });
    }

    function closeProductView() {
        const modal = $('#productViewModal');
        if (!modal) {
            return;
        }

        modal.classList.remove('active');
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }

    function bindCatalogItems() {
        const container = $('#catalog-container');
        if (!container || container.dataset.eventsBound) {
            return;
        }

        container.dataset.eventsBound = 'true';

        container.addEventListener('click', event => {
            // Клік по кнопці "Назад до категорій"
            const closeBtn = event.target.closest('[data-action="close-category"]');
            if (closeBtn) {
                closeCategory();
                return;
            }

            // Клік по картці товару
            const item = event.target.closest('.catalog-item');
            if (!item) {
                return;
            }

            const { imageSrc, title, category } = item.dataset;

            if (imageSrc) {
                openProductView(imageSrc, title, category);
            } else {
                // Фоллбек для старих версій, якщо дані не в data-атрибутах
                const image = $('img', item);
                if (image?.src) openProductView(image.src, title, category);
            }
        });
    }

    function setMissingAltText() {
        $all('.category-cover-item img').forEach(image => {
            if (image.alt) {
                return;
            }

            const title = image.closest('.category-cover-item')?.querySelector('.category-cover-title')?.textContent?.trim();
            image.alt = title ? `${title} МАНГО Новоселиця` : 'Категорія МАНГО Новоселиця';
        });

        $all('.catalog-item img').forEach(image => {
            if (image.alt) {
                return;
            }

            const card = image.closest('.catalog-item');
            const title = card?.querySelector('h4')?.textContent?.trim();
            const groupTitle = card?.closest('.category-group')?.querySelector('.category-group-title, h3')?.textContent?.trim();
            image.alt = title ? `${title}${groupTitle ? ` — ${groupTitle}` : ''} МАНГО` : 'Товар МАНГО';
        });
    }

    function enhanceModalAccessibility() {
        const modal = $('#productViewModal');
        if (!modal) {
            return;
        }

        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'viewProductTitle');

        modal.addEventListener('click', event => {
            if (event.target === modal) {
                closeProductView();
            }
        });

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                closeProductView();
            }
        });
    }

    function bindAnalytics() {
        const trackedLinks = [
            ['.fc-viber, a[href^="viber:"]', 'viber_click'],
            ['.fc-instagram, a[href*="instagram.com"]', 'instagram_click'],
            ['.fc-phone, a[href^="tel:"]', 'phone_click'],
            ['a[href*="g.page"], a[href*="maps.google"]', 'map_click'],
            ['a[href*="/review"]', 'google_review_click']
        ];

        // Обробник для кнопок скролу до карти
        $all('[data-action="scroll-to-map"]').forEach(element => {
            if (element.dataset.analyticsBound) return;
            element.dataset.analyticsBound = 'map_scroll';
            element.addEventListener('click', () => scrollToMap());
        });

        trackedLinks.forEach(([selector, eventName]) => {
            $all(selector).forEach(element => {
                if (element.dataset.analyticsBound === eventName) {
                    return;
                }

                element.dataset.analyticsBound = eventName;
                element.addEventListener('click', () => track(eventName));
            });
        });
    }

    function handleInstagramWidgetFallback() {
        const wrapper = $('.instagram-widget-wrapper');
        const fallback = $('#instagram-widget-fallback');
        const widget = $('.elfsight-app-939efd3d-ab40-4a1b-8ea6-fce18e0f5e96', wrapper);

        if (!wrapper || !fallback || !widget) {
            return;
        }

        const hasWidgetContent = widget.childElementCount > 0 || widget.textContent?.trim();
        if (!hasWidgetContent) {
            wrapper.classList.add('widget-fallback-active');
            fallback.setAttribute('aria-hidden', 'false');
        }
    }

    function addShareButtons() {
        $all('.category-header-block').forEach(block => {
            if (block.dataset.shareReady === 'true') {
                return;
            }

            const backButton = $('.btn-back', block);
            const title = $('.category-group-title, h3', block);

            if (!backButton || !title) {
                return;
            }

            const wrapper = document.createElement('div');
            wrapper.className = 'category-actions';
            wrapper.style.display = 'flex';
            wrapper.style.gap = '10px';
            wrapper.style.flexWrap = 'wrap';

            const shareButton = document.createElement('button');
            shareButton.type = 'button';
            shareButton.className = 'btn-back';
            shareButton.style.padding = '10px 15px';
            shareButton.setAttribute('aria-label', 'Поділитися категорією');
            shareButton.innerHTML = '<i class="fas fa-share-nodes"></i>';

            shareButton.addEventListener('click', async () => {
                const shareData = {
                    title: `МАНГО — ${title.textContent.trim()}`,
                    text: 'Дивись, яку красу я знайшла в магазині МАНГО у Новоселиці.',
                    url: window.location.href
                };

                if (navigator.share) {
                    try {
                        await navigator.share(shareData);
                        track('share_category');
                        return;
                    } catch (err) {
                        console.info('Шеринг скасовано', err);
                    }
                }

                // Фоллбек: копіювання в буфер, якщо Web Share API недоступний або шеринг не вдався
                if (navigator.clipboard) {
                    await navigator.clipboard.writeText(window.location.href);
                    showToast('Посилання скопійовано.');
                }
            });

            block.insertBefore(wrapper, backButton);
            wrapper.appendChild(shareButton);
            wrapper.appendChild(backButton);
            block.dataset.shareReady = 'true';
        });
    }

    function handleInitialHash() {
        const currentHash = window.location.hash.replace('#', '');
        if (currentHash && document.getElementById(currentHash)?.classList.contains('category-group')) {
            openCategory(currentHash, { skipHistory: true });
        }
    }

    function bindHistory() {
        window.addEventListener('popstate', event => {
            if (event.state?.category && document.getElementById(event.state.category)) {
                openCategory(event.state.category, { skipHistory: true });
                return;
            }

            if (!hasOpenCategory()) {
                return;
            }

            const currentHash = window.location.hash.replace('#', '');
            const isSectionAnchor = Boolean(
                currentHash &&
                !document.getElementById(currentHash)?.classList.contains('category-group')
            );

            closeCategory(true, { skipScroll: isSectionAnchor });
        });
    }

    function bindCategoryCovers() {
        const menu = $('#categories-cover-menu');
        if (!menu || menu.dataset.eventsBound) {
            return;
        }

        menu.dataset.eventsBound = 'true';
        menu.addEventListener('click', event => {
            const cover = event.target.closest('[data-category-id]');
            if (cover) {
                openCategory(cover.dataset.categoryId);
            }
        });
    }

    function bindRevealAnimations() {
        const revealEls = $all('.reveal');
        if (!revealEls.length) {
            return;
        }

        if (!('IntersectionObserver' in window)) {
            revealEls.forEach(el => el.classList.add('reveal-visible'));
            return;
        }

        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('reveal-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

        revealEls.forEach(el => observer.observe(el));
    }

    function bindYouTubeShorts() {
        if (document.body.dataset.shortsBound) {
            return;
        }

        document.body.dataset.shortsBound = 'true';
        let activeShortCard = null;

        document.addEventListener('click', event => {
            const trigger = event.target.closest('.short-trigger');
            if (!trigger) {
                return;
            }

            const card = trigger.closest('.short-card');
            if (!card) {
                return;
            }

            const { videoId, videoTitle = '' } = card.dataset;
            if (!videoId) {
                return;
            }

            if (activeShortCard && activeShortCard !== card && activeShortCard.dataset.facadeHtml) {
                activeShortCard.innerHTML = activeShortCard.dataset.facadeHtml;
                activeShortCard.classList.remove('is-playing');
            }

            if (!card.dataset.facadeHtml) {
                card.dataset.facadeHtml = card.innerHTML;
            }

            const iframe = document.createElement('iframe');
            iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1&rel=0`;
            iframe.title = videoTitle || 'YouTube Shorts МАНГО';
            iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
            iframe.allowFullscreen = true;

            card.innerHTML = '';
            card.appendChild(iframe);
            card.classList.add('is-playing');
            activeShortCard = card;

            track('youtube_short_play', {
                video_id: videoId,
                video_title: videoTitle
            });
        });
    }

    function bindCertAmountSelector() {
        const group = $('.cert-amounts');
        const orderBtn = $('#certOrderBtn');
        if (!group || !orderBtn || group.dataset.eventsBound) {
            return;
        }

        group.dataset.eventsBound = 'true';
        const labelEl = $('span', orderBtn);
        const buttons = $all('.cert-amount-btn', group);

        const applyAmount = amount => {
            const isCustom = amount === 'Інша сума';
            const message = isCustom
                ? 'Хочу замовити подарунковий сертифікат МАНГО'
                : `Хочу замовити подарунковий сертифікат МАНГО на ${amount}`;

            orderBtn.href = `viber://chat?number=%2B380507559456&text=${encodeURIComponent(message)}`;
            if (labelEl) {
                labelEl.textContent = isCustom
                    ? 'Замовити сертифікат у Viber'
                    : `Замовити сертифікат на ${amount} у Viber`;
            }
        };

        group.addEventListener('click', event => {
            const btn = event.target.closest('.cert-amount-btn');
            if (!btn) {
                return;
            }

            const { amount } = btn.dataset;
            if (!amount) {
                return;
            }

            buttons.forEach(item => {
                const isSelected = item === btn;
                item.classList.toggle('active', isSelected);
                item.setAttribute('aria-pressed', String(isSelected));
            });

            applyAmount(amount);
            track('cert_amount_select', { amount });
        });
    }

    function updateShopLiveStatus() {
        const statusEl = $('#shop-live-status');
        if (!statusEl) {
            return;
        }

        try {
            const formatter = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Europe/Kyiv',
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23'
            });
            const parts = Object.fromEntries(
                formatter.formatToParts(new Date()).map(part => [part.type, part.value])
            );
            const weekday = parts.weekday;
            const hour = Number(parts.hour);
            const minute = Number(parts.minute);
            const totalMinutes = hour * 60 + minute;

            const isWeekend = weekday === 'Sat' || weekday === 'Sun';
            const openMinutes = 9 * 60;
            const closeHour = isWeekend ? 16 : 19;
            const closeMinutes = closeHour * 60;
            const isOpen = totalMinutes >= openMinutes && totalMinutes < closeMinutes;

            statusEl.classList.toggle('is-open', isOpen);
            statusEl.classList.toggle('is-closed', !isOpen);
            statusEl.innerHTML = isOpen
                ? `<span class="status-dot" aria-hidden="true"></span><span>Зараз відчинено · сьогодні до ${closeHour}:00</span>`
                : '<span class="status-dot" aria-hidden="true"></span><span>Зараз зачинено · відчинимося о 09:00</span>';
        } catch (error) {
            console.warn('Не вдалося визначити статус роботи магазину:', error);
        }
    }

    function init() {
        fetchCatalog();
        enhanceModalAccessibility();
        bindCatalogItems();
        bindCategoryCovers();
        bindYouTubeShorts();
        bindCertAmountSelector();
        updateShopLiveStatus();
        bindAnalytics();
        addShareButtons();
        bindHistory();
        handleInitialHash();
        bindRevealAnimations();
        window.setTimeout(handleInstagramWidgetFallback, 2500);
    }

    registerServiceWorker();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

   // Глобальні функції більше не потрібні, оскільки події обробляються всередині модуля

    // --- ЕКСПОРТ ГЛОБАЛЬНИХ ФУНКЦІЙ ДЛЯ HTML ---
    window.track = track;
    window.scrollToMap = scrollToMap;
    window.closeProductView = closeProductView;

    // --- ЛОГІКА КНОПКИ "ВГОРУ" ---
    const scrollTopBtn = document.getElementById('scrollToTopBtn');
    if (scrollTopBtn) {
        const handleScroll = () => {
            if (window.scrollY > 400) {
                scrollTopBtn.classList.add('show');
            } else {
                scrollTopBtn.classList.remove('show');
            }
        };

        window.addEventListener('scroll', throttle(handleScroll, 150));
        
        // Плавний скрол нагору при кліку
        scrollTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
})();

// Логіка для збільшення фото відгуків
document.addEventListener('DOMContentLoaded', () => {
    const reviews = document.querySelectorAll('.review-screen');
    const modal = document.getElementById('productViewModal');
    const modalImg = document.getElementById('viewLargeImage');
    const modalTitle = document.getElementById('viewProductTitle');
    const instaBtn = document.getElementById('viewInstaLink');

    reviews.forEach(img => {
        img.style.cursor = 'zoom-in'; 
        img.addEventListener('click', () => {
            modalImg.src = img.src;
            modalTitle.innerText = "Відгук клієнтки";
            instaBtn.style.display = 'none'; 
            modal.classList.add('active');
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
        });
    });
});