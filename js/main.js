/* MANGO premium JavaScript. Save as js/main.js */

(() => {
    'use strict';

    let catalogData = [];
    const WISHLIST_STORAGE_KEY = 'mango_fitting_room';
    const BRA_SIZE_STORAGE_KEY = 'mango_bra_size';
    const SITE_ORIGIN = 'https://mango-bilyzna.com.ua/';
    const VIBER_NUMBER_ENCODED = '%2B380507559456';
    const INSTAGRAM_URL = 'https://www.instagram.com/mango_olya_lingeri/';

    let wishlistItems = loadWishlist();
    let activeModalItems = [];
    let activeModalIndex = -1;
    let currentModalProduct = null;

    function loadWishlist() {
        try {
            const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed.filter(item => item && item.src && item.title) : [];
        } catch (error) {
            return [];
        }
    }

    function saveWishlist() {
        try {
            localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistItems));
        } catch (error) {
            console.warn('Не вдалося зберегти примірочну:', error);
        }
    }

    function isInWishlist(src) {
        return wishlistItems.some(item => item.src === src);
    }

    function formatModelsCount(count) {
        const mod10 = count % 10;
        const mod100 = count % 100;
        if (mod10 === 1 && mod100 !== 11) return `${count} модель`;
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} моделі`;
        return `${count} моделей`;
    }

    function formatSizes(sizes) {
        if (!sizes) return '';
        return Array.isArray(sizes) ? sizes.join(', ') : String(sizes);
    }

    function buildViberUrl(message) {
        return `viber://chat?number=${VIBER_NUMBER_ENCODED}&text=${encodeURIComponent(message)}`;
    }

    function buildPhotoUrl(src) {
        if (!src) return SITE_ORIGIN;
        if (/^https?:\/\//i.test(src)) return src;
        return `${SITE_ORIGIN}${src.replace(/^\/+/, '')}`;
    }

    async function copyTextSafe(text) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (error) {
            // fallback below
        }

        try {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            const ok = document.execCommand('copy');
            textarea.remove();
            return ok;
        } catch (error) {
            return false;
        }
    }

    function renderProductCardHtml(item, category) {
        const isShop = category.id === 'shop';
        const priceStr = item.price ? String(item.price) : '';
        const sizesStr = formatSizes(item.sizes);
        const saved = !isShop && isInWishlist(item.src);
        const metaParts = [];
        if (priceStr) metaParts.push(`<span class="item-price">${escapeHtml(priceStr)}</span>`);
        if (sizesStr) metaParts.push(`<span class="item-sizes">Розміри: ${escapeHtml(sizesStr)}</span>`);

        return `
            <article class="catalog-item"
                data-image-src="${escapeHtml(item.src)}"
                data-title="${escapeHtml(item.title)}"
                data-category="${escapeHtml(category.title)}"
                data-category-id="${escapeHtml(category.id)}"
                data-price="${escapeHtml(priceStr)}"
                data-sizes="${escapeHtml(sizesStr)}">
                ${isShop ? '' : `<button type="button" class="item-wishlist-btn${saved ? ' active' : ''}" data-action="toggle-wishlist" aria-label="${saved ? 'Прибрати з примірочної' : 'Додати в примірочну'}" aria-pressed="${saved ? 'true' : 'false'}">${saved ? '♥' : '♡'}</button>`}
                <img src="${escapeHtml(item.src)}" loading="lazy" alt="${escapeHtml(item.title)} — ${escapeHtml(category.title)}" onerror="this.closest('.catalog-item').style.display='none'">
                <span class="item-text-overlay">
                    <h4>${escapeHtml(item.title)}</h4>
                    ${metaParts.length ? `<span class="item-meta">${metaParts.join('')}</span>` : ''}
                </span>
            </article>
        `;
    }

    async function fetchCatalog() {
        try {
            const response = await fetch('./products.json');
            if (!response.ok) throw new Error('Помилка завантаження каталогу');
            
            catalogData = await response.json();
            renderCatalogIfEmpty();
            addShareButtons();
            setMissingAltText();
            handleInitialHash();
            syncWishlistUI();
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
                    <div class="category-chips" role="tablist" aria-label="Швидкий перехід між категоріями">
                        ${catalogData.map(cat => `
                            <button type="button" class="category-chip${cat.id === category.id ? ' active' : ''}" data-switch-category="${escapeHtml(cat.id)}" aria-selected="${cat.id === category.id ? 'true' : 'false'}">${escapeHtml(cat.title)}</button>
                        `).join('')}
                    </div>
                    <div class="category-header-block">
                        <div class="category-title-wrap">
                            <h3 class="category-group-title" id="${category.id}-title">${escapeHtml(category.title)}</h3>
                            <span class="category-count-badge">${escapeHtml(formatModelsCount(category.items.length))}</span>
                        </div>
                        <button class="btn-back" type="button" data-action="close-category">← До категорій</button>
                    </div>
                    <p class="category-seo-text">${escapeHtml(category.text)}</p>
                    <div class="catalog-grid">
                        ${category.items.map(item => renderProductCardHtml(item, category)).join('')}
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

    function updateModalWishlistButton() {
        const btn = $('#viewWishlistBtn');
        if (!btn || !currentModalProduct) return;
        const saved = isInWishlist(currentModalProduct.src);
        btn.classList.toggle('active', saved);
        btn.setAttribute('aria-pressed', String(saved));
        btn.textContent = saved ? '♥ У примірочній' : '♡ В примірочну';
    }

    function renderModalProduct(item) {
        const image = $('#viewLargeImage');
        const heading = $('#viewProductTitle');
        const metaEl = $('#viewProductMeta');
        const actionsEl = $('#viewProductActions');
        const viberLink = $('#viewViberLink');
        const instaLink = $('#viewInstaLink');
        const wishlistBtn = $('#viewWishlistBtn');
        const prevBtn = $('#modalPrevBtn');
        const nextBtn = $('#modalNextBtn');

        if (!image || !heading) return;

        currentModalProduct = item;
        const isReview = Boolean(item.isReview);
        const isShop = item.categoryId === 'shop';
        const fullTitle = item.category ? `${item.title} · ${item.category}` : item.title;

        image.src = item.src;
        image.alt = fullTitle || 'Товар МАНГО';
        heading.textContent = fullTitle;

        if (metaEl) {
            const parts = [];
            if (item.price) parts.push(`<span>Ціна: <strong>${escapeHtml(item.price)}</strong></span>`);
            if (item.sizes) parts.push(`<span>Розміри: <strong>${escapeHtml(item.sizes)}</strong></span>`);
            metaEl.innerHTML = parts.join('');
            metaEl.hidden = isReview || parts.length === 0;
        }

        const canNavigate = activeModalItems.length > 1;
        if (prevBtn) prevBtn.hidden = !canNavigate;
        if (nextBtn) nextBtn.hidden = !canNavigate;

        if (actionsEl) {
            actionsEl.hidden = isReview;
        }

        if (!isReview) {
            if (viberLink) {
                if (isShop) {
                    viberLink.style.display = 'none';
                } else {
                    const viberMsg = `Добрий день! Підкажіть, будь ласка, наявність і ціну: ${item.title} (${item.category}). Фото: ${buildPhotoUrl(item.src)}`;
                    viberLink.href = buildViberUrl(viberMsg);
                    viberLink.style.display = '';
                }
            }

            if (instaLink) {
                instaLink.href = INSTAGRAM_URL;
                instaLink.style.display = '';
            }

            if (wishlistBtn) {
                wishlistBtn.style.display = isShop ? 'none' : '';
                if (!isShop) {
                    updateModalWishlistButton();
                }
            }
        }
    }

    function openProductView(imageSrc, title = 'Товар МАНГО', category = '', options = {}) {
        const modal = $('#productViewModal');
        if (!modal) {
            return;
        }

        const modalContent = $('.modal-content', modal);
        if (modalContent) {
            modalContent.scrollTop = 0;
        }

        const item = {
            src: imageSrc,
            title,
            category,
            categoryId: options.categoryId || '',
            price: options.price || '',
            sizes: options.sizes || '',
            isReview: Boolean(options.isReview)
        };

        activeModalItems = Array.isArray(options.items) ? options.items : [];
        activeModalIndex = typeof options.index === 'number' ? options.index : -1;

        renderModalProduct(item);

        modal.classList.add('active');
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';

        if (!item.isReview) {
            const fullTitle = category ? `${title} · ${category}` : title;
            track('product_quick_view', { product: fullTitle });
        }
    }

    function stepProductModal(delta) {
        if (!activeModalItems.length || activeModalIndex < 0) {
            return;
        }
        activeModalIndex = (activeModalIndex + delta + activeModalItems.length) % activeModalItems.length;
        const nextItem = activeModalItems[activeModalIndex];
        renderModalProduct(nextItem);
        if (!nextItem.isReview) {
            const fullTitle = nextItem.category ? `${nextItem.title} · ${nextItem.category}` : nextItem.title;
            track('product_quick_view', { product: fullTitle });
        }
    }

    function closeProductView() {
        const modal = $('#productViewModal');
        if (!modal) {
            return;
        }

        modal.classList.remove('active');
        modal.style.display = 'none';
        currentModalProduct = null;
        activeModalItems = [];
        activeModalIndex = -1;

        const fittingModal = $('#fittingRoomModal');
        if (!fittingModal || !fittingModal.classList.contains('active')) {
            document.body.style.overflow = '';
        }
    }

    function extractCardItem(card) {
        const image = $('img', card);
        return {
            src: card.dataset.imageSrc || image?.getAttribute('src') || '',
            title: card.dataset.title || $('h4', card)?.textContent?.trim() || 'Товар МАНГО',
            category: card.dataset.category || '',
            categoryId: card.dataset.categoryId || '',
            price: card.dataset.price || '',
            sizes: card.dataset.sizes || ''
        };
    }

    function toggleWishlistItem(item) {
        if (!item || !item.src || item.categoryId === 'shop') {
            return;
        }

        const idx = wishlistItems.findIndex(entry => entry.src === item.src);
        let action = 'add';
        if (idx >= 0) {
            wishlistItems.splice(idx, 1);
            action = 'remove';
        } else {
            wishlistItems.push({
                src: item.src,
                title: item.title,
                category: item.category
            });
        }

        saveWishlist();
        syncWishlistUI();
        track('wishlist_toggle', {
            action,
            product: item.category ? `${item.title} · ${item.category}` : item.title,
            count: wishlistItems.length
        });
    }

    function syncWishlistUI() {
        $all('.catalog-item').forEach(card => {
            const btn = $('.item-wishlist-btn', card);
            if (!btn) return;
            const saved = isInWishlist(card.dataset.imageSrc);
            btn.classList.toggle('active', saved);
            btn.setAttribute('aria-pressed', String(saved));
            btn.setAttribute('aria-label', saved ? 'Прибрати з примірочної' : 'Додати в примірочну');
            btn.textContent = saved ? '♥' : '♡';
        });

        updateModalWishlistButton();

        const bar = $('#fittingRoomBar');
        const countEl = $('#fittingRoomCount');
        const hasItems = wishlistItems.length > 0;
        if (bar && countEl) {
            countEl.textContent = String(wishlistItems.length);
            bar.hidden = !hasItems;
        }
        document.body.classList.toggle('has-fitting-bar', hasItems);

        const fittingModal = $('#fittingRoomModal');
        if (fittingModal && fittingModal.classList.contains('active')) {
            renderFittingRoomModal();
        }
    }

    function buildWishlistMessage() {
        const sizeInput = $('#fittingSizeInput');
        const size = sizeInput ? sizeInput.value.trim() : '';
        const lines = [
            'Добрий день! Підкажіть, будь ласка, наявність і ціну на моделі з моєї примірочної:'
        ];

        wishlistItems.forEach((item, index) => {
            const label = item.category ? `${item.title} (${item.category})` : item.title;
            lines.push(`${index + 1}. ${label} — ${buildPhotoUrl(item.src)}`);
        });

        if (size) {
            lines.push(`Мій розмір: ${size}`);
        }

        return lines.join('\n');
    }

    function updateFittingViberLink() {
        const viberBtn = $('#fittingViberBtn');
        if (!viberBtn) return;
        viberBtn.href = buildViberUrl(buildWishlistMessage());
    }

    function renderFittingRoomModal() {
        const listEl = $('#fittingRoomList');
        const viberBtn = $('#fittingViberBtn');
        const instaBtn = $('#fittingInstaBtn');
        const clearBtn = $('#fittingClearBtn');

        if (!listEl) return;

        if (!wishlistItems.length) {
            listEl.innerHTML = '<p class="fitting-empty">У примірочній поки порожньо. Натисніть ♡ на моделях, які сподобалися.</p>';
            if (viberBtn) viberBtn.style.display = 'none';
            if (instaBtn) instaBtn.style.display = 'none';
            if (clearBtn) clearBtn.style.display = 'none';
            return;
        }

        listEl.innerHTML = wishlistItems.map(item => `
            <div class="fitting-row" data-src="${escapeHtml(item.src)}">
                <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}">
                <div class="fitting-row-info">
                    <strong>${escapeHtml(item.title)}</strong>
                    ${item.category ? `<span>${escapeHtml(item.category)}</span>` : ''}
                </div>
                <button type="button" class="fitting-remove-btn" data-remove-src="${escapeHtml(item.src)}" aria-label="Прибрати з примірочної">×</button>
            </div>
        `).join('');

        if (viberBtn) viberBtn.style.display = '';
        if (instaBtn) instaBtn.style.display = '';
        if (clearBtn) clearBtn.style.display = '';
        updateFittingViberLink();
    }

    function openFittingRoomModal() {
        const modal = $('#fittingRoomModal');
        if (!modal) return;
        renderFittingRoomModal();
        modal.classList.add('active');
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }

    function closeFittingRoomModal() {
        const modal = $('#fittingRoomModal');
        if (!modal) return;
        modal.classList.remove('active');
        modal.style.display = 'none';

        const productModal = $('#productViewModal');
        if (!productModal || !productModal.classList.contains('active')) {
            document.body.style.overflow = '';
        }
    }

    function bindFittingRoom() {
        const openBtn = $('#openFittingRoomBtn');
        const closeBtn = $('#closeFittingRoomBtn');
        const modal = $('#fittingRoomModal');
        const listEl = $('#fittingRoomList');
        const sizeInput = $('#fittingSizeInput');
        const viberBtn = $('#fittingViberBtn');
        const instaBtn = $('#fittingInstaBtn');
        const clearBtn = $('#fittingClearBtn');

        if (openBtn) {
            openBtn.addEventListener('click', openFittingRoomModal);
        }
        if (closeBtn) {
            closeBtn.addEventListener('click', closeFittingRoomModal);
        }
        if (modal) {
            modal.addEventListener('click', event => {
                if (event.target === modal) {
                    closeFittingRoomModal();
                }
            });
        }
        if (listEl) {
            listEl.addEventListener('click', event => {
                const removeBtn = event.target.closest('[data-remove-src]');
                if (!removeBtn) return;
                const src = removeBtn.dataset.removeSrc;
                const found = wishlistItems.find(item => item.src === src);
                if (found) {
                    toggleWishlistItem(found);
                }
            });
        }
        if (sizeInput) {
            try {
                const savedSize = localStorage.getItem(BRA_SIZE_STORAGE_KEY);
                if (savedSize && !sizeInput.value.trim()) {
                    sizeInput.value = savedSize;
                }
            } catch (error) {
                // ignore storage read errors
            }
            sizeInput.addEventListener('input', updateFittingViberLink);
        }
        if (viberBtn) {
            viberBtn.addEventListener('click', () => {
                updateFittingViberLink();
                track('wishlist_send_viber', {
                    count: wishlistItems.length,
                    has_size: Boolean(sizeInput && sizeInput.value.trim())
                });
            });
        }
        if (instaBtn) {
            instaBtn.addEventListener('click', () => {
                const params = {
                    count: wishlistItems.length,
                    has_size: Boolean(sizeInput && sizeInput.value.trim())
                };
                copyTextSafe(buildWishlistMessage());
                showToast('Текст скопійовано — вставте його в Direct');
                track('fitting_instagram_click', params);
                track('wishlist_copy_insta', params);
            });
        }
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                wishlistItems = [];
                saveWishlist();
                syncWishlistUI();
                closeFittingRoomModal();
                showToast('Примірочну очищено');
            });
        }
    }

    function handleCatalogGridClick(event, gridRoot) {
        const wishlistBtn = event.target.closest('[data-action="toggle-wishlist"]');
        if (wishlistBtn) {
            event.stopPropagation();
            const card = wishlistBtn.closest('.catalog-item');
            if (card) {
                toggleWishlistItem(extractCardItem(card));
            }
            return;
        }

        const item = event.target.closest('.catalog-item');
        if (!item) {
            return;
        }

        const grid = item.closest('.catalog-grid') || gridRoot;
        const cards = $all('.catalog-item', grid).filter(el => el.style.display !== 'none');
        const items = cards.map(extractCardItem);
        const index = cards.indexOf(item);
        const current = extractCardItem(item);

        if (current.src) {
            openProductView(current.src, current.title, current.category, {
                categoryId: current.categoryId,
                price: current.price,
                sizes: current.sizes,
                items,
                index
            });
        }
    }

    function bindCatalogItems() {
        const container = $('#catalog-container');
        if (container && !container.dataset.eventsBound) {
            container.dataset.eventsBound = 'true';

            container.addEventListener('click', event => {
                const closeBtn = event.target.closest('[data-action="close-category"]');
                if (closeBtn) {
                    closeCategory();
                    return;
                }

                const chipBtn = event.target.closest('[data-switch-category]');
                if (chipBtn) {
                    openCategory(chipBtn.dataset.switchCategory);
                    return;
                }

                handleCatalogGridClick(event, container);
            });
        }

        const searchResults = $('#catalog-search-results');
        if (searchResults && !searchResults.dataset.eventsBound) {
            searchResults.dataset.eventsBound = 'true';
            searchResults.addEventListener('click', event => {
                handleCatalogGridClick(event, searchResults);
            });
        }
    }

    function bindCatalogSearch() {
        const input = $('#catalogSearchInput');
        const clearBtn = $('#catalogSearchClear');
        const resultsEl = $('#catalog-search-results');
        const menu = $('#categories-cover-menu');
        const container = $('#catalog-container');

        if (!input || !resultsEl || input.dataset.eventsBound) {
            return;
        }

        input.dataset.eventsBound = 'true';

        const restoreNormalCatalogView = () => {
            resultsEl.hidden = true;
            resultsEl.innerHTML = '';
            if (container) container.style.display = '';
            if (menu) {
                menu.style.display = hasOpenCategory() ? 'none' : 'grid';
            }
        };

        const runSearch = () => {
            const rawQuery = input.value.trim();
            if (clearBtn) {
                clearBtn.hidden = rawQuery.length === 0;
            }

            if (rawQuery.length < 2) {
                restoreNormalCatalogView();
                return;
            }

            const q = rawQuery.toLowerCase();
            const matches = [];
            catalogData.forEach(category => {
                if (category.id === 'shop') return;
                category.items.forEach(item => {
                    const haystack = [
                        item.title,
                        category.title,
                        item.price,
                        formatSizes(item.sizes)
                    ].filter(Boolean).join(' ').toLowerCase();

                    if (haystack.includes(q)) {
                        matches.push({ item, category });
                    }
                });
            });

            if (menu) menu.style.display = 'none';
            if (container) container.style.display = 'none';
            resultsEl.hidden = false;

            if (!matches.length) {
                resultsEl.innerHTML = `<div class="catalog-search-empty">За запитом «${escapeHtml(rawQuery)}» нічого не знайдено. Спробуйте інше слово або напишіть нам у Viber.</div>`;
                return;
            }

            resultsEl.innerHTML = `
                <p class="catalog-search-summary">Знайдено: ${escapeHtml(formatModelsCount(matches.length))}</p>
                <div class="catalog-grid">
                    ${matches.map(({ item, category }) => renderProductCardHtml(item, category)).join('')}
                </div>
            `;
        };

        input.addEventListener('input', runSearch);
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                input.value = '';
                clearBtn.hidden = true;
                restoreNormalCatalogView();
                input.focus();
            });
        }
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

        const prevBtn = $('#modalPrevBtn');
        const nextBtn = $('#modalNextBtn');
        const viberLink = $('#viewViberLink');
        const instaLink = $('#viewInstaLink');
        const wishlistBtn = $('#viewWishlistBtn');

        if (prevBtn) {
            prevBtn.addEventListener('click', () => stepProductModal(-1));
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', () => stepProductModal(1));
        }
        if (viberLink) {
            viberLink.addEventListener('click', () => {
                if (!currentModalProduct) return;
                const fullTitle = currentModalProduct.category
                    ? `${currentModalProduct.title} · ${currentModalProduct.category}`
                    : currentModalProduct.title;
                track('product_viber_click', { product: fullTitle });
            });
        }
        if (instaLink) {
            instaLink.addEventListener('click', () => {
                if (!currentModalProduct) return;
                const copyLabel = currentModalProduct.category
                    ? `${currentModalProduct.title} (${currentModalProduct.category})`
                    : currentModalProduct.title;
                copyTextSafe(copyLabel);
                showToast('Назву скопійовано — просто вставте в Direct');
                track('product_insta_click', { product: copyLabel });
            });
        }
        if (wishlistBtn) {
            wishlistBtn.addEventListener('click', () => {
                if (currentModalProduct) {
                    toggleWishlistItem(currentModalProduct);
                }
            });
        }

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                closeProductView();
                closeFittingRoomModal();
                return;
            }

            if (modal.classList.contains('active')) {
                if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    stepProductModal(-1);
                } else if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    stepProductModal(1);
                }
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
        const formatGroup = $('.cert-formats');
        const viewToggle = $('.cert-view-toggle');
        const previewCard = $('#certPreviewCard');
        const livePhoto = $('#certLivePhoto');
        const previewFormat = $('#certPreviewFormat');
        const previewAmount = $('#certPreviewAmount');
        const previewRecipient = $('#certPreviewRecipient');
        const previewGreeting = $('#certPreviewGreeting');
        const customWrap = $('#certCustomWrap');
        const customInput = $('#certCustomAmount');
        const recipientInput = $('#certRecipientInput');
        const greetingInput = $('#certGreetingInput');
        const chipsGroup = $('.cert-chips');
        const instaBtn = $('#certInstaBtn');

        const amountButtons = $all('.cert-amount-btn', group);
        const formatButtons = formatGroup ? $all('.cert-format-btn', formatGroup) : [];
        const viewButtons = viewToggle ? $all('.cert-view-btn', viewToggle) : [];

        const state = {
            format: 'electronic',
            selectedAmount: '1500 ₴',
            customAmount: '',
            recipient: '',
            greeting: ''
        };

        const formatNumber = num => String(num).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

        const getDisplayAmount = () => {
            if (state.selectedAmount !== 'Інша сума') {
                const digits = parseInt(state.selectedAmount.replace(/\D/g, ''), 10);
                return Number.isFinite(digits) ? `${formatNumber(digits)} ₴` : state.selectedAmount;
            }
            const parsed = parseInt(state.customAmount, 10);
            if (Number.isFinite(parsed) && parsed >= 300 && parsed <= 20000) {
                return `${formatNumber(parsed)} ₴`;
            }
            return 'На обрану суму';
        };

        const getFormatMeta = () => state.format === 'envelope'
            ? { badge: 'Фірмовий конверт • Новоселиця / НП', text: 'У фірмовому конверті (Новоселиця / Нова Пошта)' }
            : { badge: 'Електронний • за 5 хв', text: 'Електронний (за 5 хв)' };

        const getTrackingParams = () => ({
            amount: getDisplayAmount(),
            format: state.format,
            has_recipient: Boolean(state.recipient.trim()),
            has_greeting: Boolean(state.greeting.trim())
        });

        const buildCertMessage = () => {
            const amountLabel = getDisplayAmount();
            const fmt = getFormatMeta();
            const lines = [
                amountLabel === 'На обрану суму'
                    ? 'Добрий день! Хочу замовити подарунковий сертифікат МАНГО на індивідуальну суму.'
                    : `Добрий день! Хочу замовити подарунковий сертифікат МАНГО на ${amountLabel}.`,
                `Формат: ${fmt.text}.`
            ];
            const rec = state.recipient.trim();
            if (rec) {
                lines.push(`Для кого: ${rec}.`);
            }
            const greet = state.greeting.trim();
            if (greet) {
                lines.push(`Побажання: «${greet}».`);
            }
            return lines.join('\n');
        };

        const copyTextSafe = async text => {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                try {
                    await navigator.clipboard.writeText(text);
                    return true;
                } catch {
                    // Fallback below
                }
            }
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            let copied = false;
            try {
                copied = document.execCommand('copy');
            } catch {
                copied = false;
            }
            document.body.removeChild(ta);
            return copied;
        };

        const renderCert = () => {
            const amountLabel = getDisplayAmount();
            const fmt = getFormatMeta();

            if (previewCard) {
                previewCard.dataset.format = state.format;
            }
            if (previewFormat) {
                previewFormat.textContent = fmt.badge;
            }
            if (previewAmount) {
                previewAmount.textContent = amountLabel;
            }
            if (previewRecipient) {
                const rec = state.recipient.trim();
                previewRecipient.textContent = rec ? `Для: ${rec}` : '';
                previewRecipient.hidden = !rec;
            }
            if (previewGreeting) {
                const greet = state.greeting.trim();
                previewGreeting.textContent = greet ? `«${greet}»` : '';
                previewGreeting.hidden = !greet;
            }
            if (customWrap) {
                customWrap.hidden = state.selectedAmount !== 'Інша сума';
            }

            orderBtn.href = buildViberUrl(buildCertMessage());
        };

        if (formatGroup) {
            formatGroup.addEventListener('click', event => {
                const btn = event.target.closest('.cert-format-btn');
                if (!btn || !btn.dataset.format) return;
                state.format = btn.dataset.format;
                formatButtons.forEach(item => {
                    const active = item === btn;
                    item.classList.toggle('active', active);
                    item.setAttribute('aria-pressed', String(active));
                });
                renderCert();
                track('cert_format_select', { format: state.format });
            });
        }

        group.addEventListener('click', event => {
            const btn = event.target.closest('.cert-amount-btn');
            if (!btn || !btn.dataset.amount) return;
            state.selectedAmount = btn.dataset.amount;
            amountButtons.forEach(item => {
                const active = item === btn;
                item.classList.toggle('active', active);
                item.setAttribute('aria-pressed', String(active));
            });
            renderCert();
            if (state.selectedAmount === 'Інша сума' && customInput) {
                customInput.focus();
            }
            track('cert_amount_select', getTrackingParams());
        });

        if (customInput) {
            customInput.addEventListener('input', () => {
                state.customAmount = customInput.value;
                renderCert();
            });
        }

        if (recipientInput) {
            recipientInput.addEventListener('input', () => {
                state.recipient = recipientInput.value;
                renderCert();
            });
        }

        if (greetingInput) {
            greetingInput.addEventListener('input', () => {
                state.greeting = greetingInput.value;
                renderCert();
            });
        }

        if (chipsGroup && greetingInput) {
            chipsGroup.addEventListener('click', event => {
                const chip = event.target.closest('.cert-chip-btn');
                if (!chip || !chip.dataset.greeting) return;
                greetingInput.value = chip.dataset.greeting;
                state.greeting = chip.dataset.greeting;
                renderCert();
            });
        }

        if (viewToggle && previewCard && livePhoto) {
            viewToggle.addEventListener('click', event => {
                const btn = event.target.closest('.cert-view-btn');
                if (!btn || !btn.dataset.view) return;
                const showPhoto = btn.dataset.view === 'photo';
                previewCard.hidden = showPhoto;
                livePhoto.hidden = !showPhoto;
                viewButtons.forEach(item => {
                    const active = item === btn;
                    item.classList.toggle('active', active);
                    item.setAttribute('aria-pressed', String(active));
                });
            });
        }

        orderBtn.addEventListener('click', () => {
            renderCert();
            track('certificate_banner_viber_click', getTrackingParams());
        });

        if (instaBtn) {
            instaBtn.addEventListener('click', async () => {
                const msg = buildCertMessage();
                await copyTextSafe(msg);
                showToast('Текст замовлення скопійовано — вставте його в Direct');
                track('cert_instagram_click', getTrackingParams());
                window.open(INSTAGRAM_URL, '_blank', 'noopener');
            });
        }

        renderCert();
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

    function bindBraFitCalculator() {
        const underbustInput = $('#brafitUnderbust');
        const bustInput = $('#brafitBust');
        const underbustVal = $('#brafitUnderbustVal');
        const bustVal = $('#brafitBustVal');
        const sizeOutput = $('#brafitSizeOutput');
        const warningEl = $('#brafitWarning');
        const sistersEl = $('#brafitSistersOutput');
        const viberBtn = $('#brafitViberBtn');
        const saveBtn = $('#brafitSaveBtn');
        const catalogBtn = $('#brafitCatalogBtn');

        if (!underbustInput || !bustInput || underbustInput.dataset.eventsBound) {
            return;
        }

        underbustInput.dataset.eventsBound = 'true';
        const CUPS = ['AA', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
        const viberLabel = viberBtn ? $('span', viberBtn) : null;
        let currentSize = '75C';

        const recalculate = () => {
            const underbust = Number(underbustInput.value);
            const bust = Number(bustInput.value);

            if (underbustVal) underbustVal.textContent = String(underbust);
            if (bustVal) bustVal.textContent = String(bust);

            const diff = bust - underbust;
            const band = Math.min(110, Math.max(65, Math.round(underbust / 5) * 5));

            if (diff < 10) {
                currentSize = '';
                if (sizeOutput) sizeOutput.textContent = '—';
                if (warningEl) {
                    warningEl.textContent = 'Обхват грудей має бути більшим за обхват під грудьми хоча б на 10 см';
                    warningEl.hidden = false;
                }
                if (sistersEl) sistersEl.textContent = '';
                if (saveBtn) saveBtn.disabled = true;
                if (viberBtn) {
                    viberBtn.href = buildViberUrl(`Добрий день! Допоможіть, будь ласка, визначити розмір бюстгальтера (під грудьми ${underbust} см, груди ${bust} см).`);
                }
                if (viberLabel) {
                    viberLabel.textContent = 'Запитати підбір розміру у Viber';
                }
                return;
            }

            if (warningEl) warningEl.hidden = true;
            if (saveBtn) saveBtn.disabled = false;

            let cup = '';
            let cupIndex = -1;
            if (diff >= 32) {
                cup = 'J+';
            } else {
                cupIndex = Math.floor((diff - 10) / 2);
                cup = CUPS[cupIndex];
            }

            currentSize = `${band}${cup}`;
            if (sizeOutput) sizeOutput.textContent = currentSize;

            if (sistersEl) {
                if (cup === 'J+') {
                    sistersEl.textContent = 'У нас є великі чашки — напишіть Ользі, підберемо ідеальну посадку';
                } else {
                    const sisters = [];
                    if (band - 5 >= 65 && cupIndex + 1 < CUPS.length) {
                        sisters.push(`${band - 5}${CUPS[cupIndex + 1]}`);
                    }
                    if (band + 5 <= 110 && cupIndex - 1 >= 0) {
                        sisters.push(`${band + 5}${CUPS[cupIndex - 1]}`);
                    }
                    if (sisters.length === 2) {
                        sistersEl.innerHTML = `Також може підійти залежно від крою: <strong>${sisters[0]}</strong> або <strong>${sisters[1]}</strong>`;
                    } else if (sisters.length === 1) {
                        sistersEl.innerHTML = `Також може підійти залежно від крою: <strong>${sisters[0]}</strong>`;
                    } else {
                        sistersEl.textContent = '';
                    }
                }
            }

            const viberMessage = `Добрий день! Розрахувала свій розмір на сайті: ${currentSize} (під грудьми ${underbust} см, груди ${bust} см). Підкажіть, які моделі є в наявності?`;
            currentViberMessage = viberMessage;
            if (viberBtn) {
                viberBtn.href = buildViberUrl(viberMessage);
            }
            if (viberLabel) {
                viberLabel.textContent = `Підібрати моделі у розмірі ${currentSize} у Viber`;
            }
        };

        underbustInput.addEventListener('input', recalculate);
        bustInput.addEventListener('input', recalculate);

        $all('[data-brafit-step]').forEach(btn => {
            btn.addEventListener('click', () => {
                const [field, deltaStr] = btn.dataset.brafitStep.split(':');
                const target = field === 'underbust' ? underbustInput : bustInput;
                const delta = Number(deltaStr);
                const min = Number(target.min);
                const max = Number(target.max);
                target.value = String(Math.min(max, Math.max(min, Number(target.value) + delta)));
                recalculate();
            });
        });

        const brafitInstaBtn = $('#brafitInstaBtn');
        let currentViberMessage = '';

        if (viberBtn) {
            viberBtn.addEventListener('click', () => {
                track('brafit_viber_click', { size: currentSize || 'unknown' });
            });
        }

        if (brafitInstaBtn) {
            brafitInstaBtn.addEventListener('click', () => {
                const msg = currentViberMessage || `Добрий день! Розрахувала свій розмір на сайті: ${currentSize || '75C'}. Підкажіть, які моделі є в наявності?`;
                copyTextSafe(msg);
                showToast('Текст скопійовано — вставте його в Direct');
                track('brafit_instagram_click', { size: currentSize || 'unknown' });
                window.open(INSTAGRAM_URL, '_blank', 'noopener');
            });
        }

        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                if (!currentSize) return;
                try {
                    localStorage.setItem(BRA_SIZE_STORAGE_KEY, currentSize);
                } catch (error) {
                    console.warn('Не вдалося зберегти розмір:', error);
                }
                const fittingInput = $('#fittingSizeInput');
                if (fittingInput) {
                    fittingInput.value = currentSize;
                    updateFittingViberLink();
                }
                showToast(`Розмір ${currentSize} збережено для вашої Примірочної`);
                track('brafit_save_size', { size: currentSize });
            });
        }

        if (catalogBtn) {
            catalogBtn.addEventListener('click', () => {
                openCategory('bust');
            });
        }

        recalculate();
    }

    function init() {
        fetchCatalog();
        enhanceModalAccessibility();
        bindCatalogItems();
        bindCatalogSearch();
        bindCategoryCovers();
        bindFittingRoom();
        syncWishlistUI();
        bindYouTubeShorts();
        bindCertAmountSelector();
        bindBraFitCalculator();
        updateShopLiveStatus();
        bindAnalytics();
        bindHistory();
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
    window.openProductView = openProductView;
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

// Логіка для збільшення та гортання фото відгуків
document.addEventListener('DOMContentLoaded', () => {
    const reviews = Array.from(document.querySelectorAll('.review-screen'));
    const reviewItems = reviews.map((el, idx) => ({
        src: el.getAttribute('src') || el.src,
        title: `Відгук клієнтки (${idx + 1} / ${reviews.length})`,
        category: '',
        isReview: true
    }));

    reviews.forEach((img, index) => {
        img.style.cursor = 'zoom-in';
        img.addEventListener('click', () => {
            if (typeof window.openProductView === 'function') {
                const current = reviewItems[index];
                window.openProductView(current.src, current.title, '', {
                    isReview: true,
                    items: reviewItems,
                    index
                });
            }
        });
    });
});