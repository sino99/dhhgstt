document.addEventListener('DOMContentLoaded', function() {
    // Элементы DOM
    const elements = {
        userAvatar: document.getElementById('mobileAvatar'),
        dropdownMenu: document.querySelector('.dropdown-menu'),
        tabButtons: document.querySelectorAll('.tab-btn'),
        contentSections: document.querySelectorAll('.content-section'),
        logoutBtn: document.getElementById('logoutBtn'),
        mobileLogout: document.getElementById('mobileLogout'),
        refreshBtn: document.getElementById('refreshBtn'),
        changePasswordForm: document.getElementById('changePasswordForm'),
        ordersList: document.getElementById('ordersList'),
        trackingList: document.getElementById('trackingList'),
        modalOverlay: document.getElementById('orderModal'),
        modalBody: document.getElementById('modalBody'),
        modalClose: document.querySelector('.modal-close'),
        bottomNavItems: document.querySelectorAll('.bottom-nav .nav-item'),
        dropdownItems: document.querySelectorAll('.dropdown-item[data-section]')
    };

    // Данные
    let currentUser = null;
    let userOrders = [];
    let isDropdownOpen = false;

    // Инициализация
    initProfile();

    // Инициализация профиля
    async function initProfile() {
        await checkAuth();
        await loadUserData();
        setupEventListeners();
        updateUI();
    }

    // Проверка авторизации
    async function checkAuth() {
        try {
            const response = await fetch('/api/me');
            const data = await response.json();
            
            if (!data.loggedIn) {
                window.location.href = '/login.html';
                return;
            }
            
            currentUser = data.user;
        } catch (error) {
            console.error('Ошибка авторизации:', error);
            window.location.href = '/login.html';
        }
    }

    // Загрузка данных пользователя
    async function loadUserData() {
        await loadUserOrders();
        updateUserInfo();
    }

    // Загрузка заказов
    async function loadUserOrders() {
        try {
            showLoading(elements.ordersList, 'Загружаем заказы...');
            
            const response = await fetch('/api/my-orders');
            const data = await response.json();
            
            if (data.orders) {
                userOrders = data.orders;
                renderOrders();
                renderTracking();
                updateStats();
            } else {
                showEmptyState(elements.ordersList, 'Нет заказов', 'Сделайте свой первый заказ!');
            }
        } catch (error) {
            console.error('Ошибка загрузки заказов:', error);
            showError(elements.ordersList, 'Ошибка загрузки');
            showToast('Ошибка загрузки заказов', 'error');
        }
    }

    // Обновление информации пользователя
    function updateUserInfo() {
        if (!currentUser) return;

        // Основная информация
        document.getElementById('userName').textContent = currentUser.login;
        document.getElementById('userPhone').textContent = currentUser.phone;
        document.getElementById('displayLogin').textContent = currentUser.login;
        document.getElementById('displayPhone').textContent = currentUser.phone;

        // Год регистрации
        if (currentUser.created_at) {
            const year = new Date(currentUser.created_at).getFullYear();
            document.getElementById('memberSince').textContent = year;
        }
    }

    // Обновление статистики
    function updateStats() {
        const totalOrders = userOrders.length;
        const totalSpent = userOrders.reduce((sum, order) => sum + order.total_price, 0);
        const activeOrders = userOrders.filter(order => 
            ['новый', 'processing', 'в процессе'].includes(order.status.toLowerCase())
        ).length;

        // Обновляем значения
        document.getElementById('totalOrders').textContent = totalOrders;
        document.getElementById('totalSpent').textContent = totalSpent.toFixed(0);
        document.getElementById('trackBadge').textContent = activeOrders;
        document.getElementById('mobileBadge').textContent = activeOrders;

        // Обновляем аватар с числом активных заказов
        updateAvatarBadge(activeOrders);
    }

    // Обновление бейджа на аватаре
    function updateAvatarBadge(count) {
        const avatar = elements.userAvatar;
        if (count > 0) {
            avatar.innerHTML = `<span class="avatar-badge">${count}</span><i class="fas fa-user"></i>`;
        } else {
            avatar.innerHTML = '<i class="fas fa-user"></i>';
        }
    }

    // Рендер заказов
    function renderOrders() {
        if (userOrders.length === 0) {
            showEmptyState(elements.ordersList, 'Нет заказов', 'Сделайте свой первый заказ!');
            return;
        }

        // Сортируем по дате
        const sortedOrders = [...userOrders].sort((a, b) => 
            new Date(b.created_at) - new Date(a.created_at)
        );

        elements.ordersList.innerHTML = sortedOrders.map(order => `
            <div class="order-card status-${getStatusClass(order.status)}">
                <div class="order-header">
                    <div class="order-id">Заказ #${order.id}</div>
                    <div class="order-date">${formatDate(order.created_at)}</div>
                </div>
                <div class="order-info">
                    <div class="order-items">${getItemsPreview(order.items)}</div>
                    <div class="order-total">${order.total_price} TJS</div>
                </div>
                <div class="order-footer">
                    <span class="order-status ${getStatusClass(order.status)}">
                        ${getStatusText(order.status)}
                    </span>
                    <button class="view-btn" onclick="showOrderDetails(${order.id})">
                        <i class="fas fa-eye"></i>
                        Подробнее
                    </button>
                </div>
            </div>
        `).join('');
    }

    // Рендер отслеживания
    function renderTracking() {
        const activeOrders = userOrders.filter(order => 
            ['новый', 'processing', 'в процессе'].includes(order.status.toLowerCase())
        );

        if (activeOrders.length === 0) {
            elements.trackingList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-truck-loading"></i>
                    </div>
                    <h3>Нет активных заказов</h3>
                    <p>Здесь будут отображаться ваши текущие заказы</p>
                </div>
            `;
            return;
        }

        elements.trackingList.innerHTML = activeOrders.map(order => `
            <div class="tracking-card">
                <div class="order-header">
                    <div class="order-id">Заказ #${order.id}</div>
                    <div class="order-date">${formatTime(order.created_at)}</div>
                </div>
                <div class="tracking-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${getProgressWidth(order.status)}%"></div>
                    </div>
                    <div class="progress-steps">
                        <div class="progress-step">
                            <div class="step-icon ${getProgressStep(1, order.status)}">
                                <i class="fas fa-clipboard-check"></i>
                            </div>
                            <div class="step-label ${getProgressStep(1, order.status)}">Принят</div>
                        </div>
                        <div class="progress-step">
                            <div class="step-icon ${getProgressStep(2, order.status)}">
                                <i class="fas fa-utensils"></i>
                            </div>
                            <div class="step-label ${getProgressStep(2, order.status)}">Готовится</div>
                        </div>
                        <div class="progress-step">
                            <div class="step-icon ${getProgressStep(3, order.status)}">
                                <i class="fas fa-truck"></i>
                            </div>
                            <div class="step-label ${getProgressStep(3, order.status)}">В пути</div>
                        </div>
                        <div class="progress-step">
                            <div class="step-icon ${getProgressStep(4, order.status)}">
                                <i class="fas fa-home"></i>
                            </div>
                            <div class="step-label ${getProgressStep(4, order.status)}">Доставлен</div>
                        </div>
                    </div>
                </div>
                <div class="order-footer">
                    <div class="order-total">${order.total_price} TJS</div>
                    <button class="view-btn" onclick="showOrderDetails(${order.id})">
                        <i class="fas fa-eye"></i>
                        Подробнее
                    </button>
                </div>
            </div>
        `).join('');
    }

    // Показать детали заказа
    window.showOrderDetails = async function(orderId) {
        try {
            const response = await fetch(`/api/my-order/${orderId}`);
            const data = await response.json();
            
            if (data.order) {
                showOrderModal(data.order);
            }
        } catch (error) {
            console.error('Ошибка:', error);
            showToast('Не удалось загрузить детали', 'error');
        }
    };

    // Показать модальное окно с деталями заказа
    function showOrderModal(order) {
        const deliveryCost = order.order_type === 'delivery' ? 10 : 0;
        const itemsTotal = order.total_price - deliveryCost;
        
        elements.modalBody.innerHTML = `
            <div class="modal-order-info">
                <div class="info-row">
                    <span>Номер заказа</span>
                    <strong>#${order.id}</strong>
                </div>
                <div class="info-row">
                    <span>Статус</span>
                    <span class="order-status ${getStatusClass(order.status)}">
                        ${getStatusText(order.status)}
                    </span>
                </div>
                <div class="info-row">
                    <span>Дата</span>
                    <span>${formatFullDate(order.created_at)}</span>
                </div>
                <div class="info-row">
                    <span>Тип</span>
                    <span>${order.order_type === 'delivery' ? 'Доставка' : 'Самовывоз'}</span>
                </div>
                <div class="info-row">
                    <span>Адрес</span>
                    <span>${order.address || 'Не указан'}</span>
                </div>
                <div class="info-row">
                    <span>Оплата</span>
                    <span>${getPaymentMethod(order.payment_method)}</span>
                </div>
            </div>
            
            <div class="modal-items">
                <h4>Состав заказа</h4>
                ${order.items.map(item => `
                    <div class="modal-item">
                        <div class="item-name">${item.name}</div>
                        <div class="item-quantity">${item.quantity} × ${item.price} TJS</div>
                        <div class="item-total">${item.quantity * item.price} TJS</div>
                    </div>
                `).join('')}
            </div>
            
            <div class="modal-total">
                <div class="total-row">
                    <span>Товары:</span>
                    <span>${itemsTotal} TJS</span>
                </div>
                ${deliveryCost > 0 ? `
                <div class="total-row">
                    <span>Доставка:</span>
                    <span>${deliveryCost} TJS</span>
                </div>
                ` : ''}
                <div class="total-row grand-total">
                    <span>Итого:</span>
                    <span>${order.total_price} TJS</span>
                </div>
            </div>
            
            ${order.comments ? `
            <div class="modal-comments">
                <h4>Комментарий</h4>
                <p>${order.comments}</p>
            </div>
            ` : ''}
        `;
        
        elements.modalOverlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }

    // Настройка обработчиков событий
    function setupEventListeners() {
        // Выпадающее меню
        if (elements.userAvatar) {
            elements.userAvatar.addEventListener('click', toggleDropdown);
        }

        // Закрытие выпадающего меню при клике вне
        document.addEventListener('click', (e) => {
            if (isDropdownOpen && !elements.userAvatar.contains(e.target) && 
                !elements.dropdownMenu.contains(e.target)) {
                closeDropdown();
            }
        });

        // Переключение табов
        elements.tabButtons.forEach(btn => {
            btn.addEventListener('click', () => switchTab(btn.dataset.tab));
        });

        // Навигация в выпадающем меню
        elements.dropdownItems.forEach(item => {
            item.addEventListener('click', () => {
                switchTab(item.dataset.section);
                closeDropdown();
            });
        });

        // Нижняя навигация
        elements.bottomNavItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.getAttribute('href').substring(1);
                switchTab(section);
                
                // Обновляем активный элемент
                elements.bottomNavItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');
            });
        });

        // Выход из аккаунта
        [elements.logoutBtn, elements.mobileLogout].forEach(btn => {
            if (btn) {
                btn.addEventListener('click', async () => {
                    if (confirm('Вы уверены, что хотите выйти?')) {
                        try {
                            await fetch('/logout');
                            window.location.href = '/';
                        } catch (error) {
                            showToast('Ошибка при выходе', 'error');
                        }
                    }
                });
            }
        });

        // Обновление заказов
        if (elements.refreshBtn) {
            elements.refreshBtn.addEventListener('click', async () => {
                const icon = elements.refreshBtn.querySelector('i');
                icon.classList.add('fa-spin');
                await loadUserData();
                setTimeout(() => icon.classList.remove('fa-spin'), 500);
                showToast('Заказы обновлены', 'success');
            });
        }

        // Смена пароля
        if (elements.changePasswordForm) {
            elements.changePasswordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                
                const oldPassword = document.getElementById('oldPassword').value;
                const newPassword = document.getElementById('newPassword').value;
                const confirmPassword = document.getElementById('confirmPassword').value;

                if (newPassword.length < 6) {
                    showToast('Пароль должен содержать минимум 6 символов', 'error');
                    return;
                }

                if (newPassword !== confirmPassword) {
                    showToast('Пароли не совпадают', 'error');
                    return;
                }

                try {
                    const response = await fetch('/api/change-password', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ oldPassword, newPassword, confirmPassword })
                    });

                    const data = await response.json();
                    
                    if (data.success) {
                        showToast('Пароль успешно изменен', 'success');
                        elements.changePasswordForm.reset();
                    } else {
                        showToast(data.error || 'Ошибка', 'error');
                    }
                } catch (error) {
                    showToast('Ошибка соединения', 'error');
                }
            });

            // Показать/скрыть пароль
            document.querySelectorAll('.toggle-password').forEach(btn => {
                btn.addEventListener('click', function() {
                    const input = this.parentElement.querySelector('input');
                    const icon = this;
                    
                    if (input.type === 'password') {
                        input.type = 'text';
                        icon.classList.remove('fa-eye');
                        icon.classList.add('fa-eye-slash');
                    } else {
                        input.type = 'password';
                        icon.classList.remove('fa-eye-slash');
                        icon.classList.add('fa-eye');
                    }
                });
            });
        }

        // Закрытие модального окна
        if (elements.modalClose) {
            elements.modalClose.addEventListener('click', () => {
                elements.modalOverlay.style.display = 'none';
                document.body.style.overflow = 'auto';
            });
        }

        elements.modalOverlay.addEventListener('click', (e) => {
            if (e.target === elements.modalOverlay) {
                elements.modalOverlay.style.display = 'none';
                document.body.style.overflow = 'auto';
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && elements.modalOverlay.style.display === 'flex') {
                elements.modalOverlay.style.display = 'none';
                document.body.style.overflow = 'auto';
            }
        });
    }

    // Переключение табов
    function switchTab(tabName) {
        // Обновляем кнопки табов
        elements.tabButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Показываем соответствующую секцию
        elements.contentSections.forEach(section => {
            section.classList.toggle('active', section.id === tabName);
        });

        // Обновляем нижнюю навигацию
        elements.bottomNavItems.forEach(item => {
            const href = item.getAttribute('href').substring(1);
            item.classList.toggle('active', href === tabName);
        });
    }

    // Выпадающее меню
    function toggleDropdown() {
        if (isDropdownOpen) {
            closeDropdown();
        } else {
            openDropdown();
        }
    }

    function openDropdown() {
        elements.dropdownMenu.classList.add('show');
        isDropdownOpen = true;
        
        // Добавляем затемнение фона
        const overlay = document.createElement('div');
        overlay.className = 'dropdown-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 60px;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0,0,0,0.1);
            z-index: 999;
        `;
        overlay.addEventListener('click', closeDropdown);
        document.body.appendChild(overlay);
    }

    function closeDropdown() {
        elements.dropdownMenu.classList.remove('show');
        isDropdownOpen = false;
        
        // Удаляем затемнение
        const overlay = document.querySelector('.dropdown-overlay');
        if (overlay) overlay.remove();
    }

    // Обновление UI
    function updateUI() {
        // Автоматическое обновление отслеживания каждые 30 секунд
        setInterval(async () => {
            if (document.querySelector('#track').classList.contains('active')) {
                await loadUserOrders();
            }
        }, 30000);
    }

    // Вспомогательные функции
    function formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function formatTime(dateString) {
        const date = new Date(dateString);
        return date.toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function formatFullDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function getItemsPreview(items) {
        const firstItem = items[0];
        const count = items.length;
        
        if (count === 1) {
            return firstItem.name;
        } else if (count === 2) {
            return `${firstItem.name} и еще 1 товар`;
        } else {
            return `${firstItem.name} и еще ${count - 1} товара`;
        }
    }

    function getStatusClass(status) {
        status = status.toLowerCase();
        if (status === 'новый' || status === 'new') return 'new';
        if (status === 'в процессе' || status === 'processing') return 'processing';
        if (status === 'доставлен' || status === 'delivered') return 'delivered';
        if (status === 'отменен' || status === 'cancelled') return 'cancelled';
        return 'new';
    }

    function getStatusText(status) {
        const map = {
            'новый': 'Новый',
            'new': 'Новый',
            'processing': 'В процессе',
            'в процессе': 'В процессе',
            'delivered': 'Доставлен',
            'доставлен': 'Доставлен',
            'cancelled': 'Отменен',
            'отменен': 'Отменен'
        };
        return map[status.toLowerCase()] || status;
    }

    function getProgressWidth(status) {
        const progress = {
            'новый': 25,
            'new': 25,
            'processing': 50,
            'в процессе': 50,
            'delivered': 100,
            'доставлен': 100,
            'cancelled': 0
        };
        return progress[status.toLowerCase()] || 0;
    }

    function getProgressStep(step, status) {
        const currentStep = getProgressWidth(status) / 25;
        return step <= currentStep ? 'active' : '';
    }

    function getPaymentMethod(method) {
        const methods = {
            'cash': 'Наличные',
            'ds': 'Душанбе Сити',
            'alif': 'Алиф'
        };
        return methods[method] || method;
    }

    // Функции для состояний
    function showLoading(container, message) {
        if (container) {
            container.innerHTML = `
                <div class="loading-state">
                    <div class="spinner"></div>
                    <p>${message}</p>
                </div>
            `;
        }
    }

    function showEmptyState(container, title, message) {
        if (container) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-inbox"></i>
                    </div>
                    <h3>${title}</h3>
                    <p>${message}</p>
                    <a href="/" class="view-btn" style="margin-top: 20px;">
                        <i class="fas fa-utensils"></i>
                        Сделать заказ
                    </a>
                </div>
            `;
        }
    }

    function showError(container, message) {
        if (container) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <i class="fas fa-exclamation-triangle"></i>
                    </div>
                    <h3>Ошибка</h3>
                    <p>${message}</p>
                    <button class="view-btn" onclick="location.reload()" style="margin-top: 20px;">
                        <i class="fas fa-redo"></i>
                        Попробовать снова
                    </button>
                </div>
            `;
        }
    }

    function showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check' : type === 'error' ? 'times' : 'exclamation'}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
});