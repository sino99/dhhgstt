document.addEventListener("DOMContentLoaded", function() {
    // Элементы интерфейса
    const navItems = document.querySelectorAll('.nav-item');
    const contentSections = document.querySelectorAll('.content-section');
    const menuToggle = document.querySelector('.menu-toggle');
    const sidebar = document.querySelector('.sidebar');
    const currentTimeElement = document.getElementById('currentTime');
    const notificationBell = document.getElementById('notificationBell');
    const adminNameElement = document.getElementById('adminName');
    const pageTitleElement = document.getElementById('pageTitle');
    
    // Элементы статистики
    const todayOrdersElement = document.getElementById('todayOrders');
    const todayRevenueElement = document.getElementById('todayRevenue');
    const newOrdersElement = document.getElementById('newOrders');
    const unreadNotificationsElement = document.getElementById('unreadNotifications');
    const newOrdersBadge = document.getElementById('newOrdersBadge');
    const unreadBadge = document.getElementById('unreadBadge');
    const notificationCount = document.querySelector('.notification-count');
    
    // Элементы для заказов
    const statusFilter = document.getElementById('statusFilter');
    const refreshOrdersBtn = document.getElementById('refreshOrders');
    const ordersTableBody = document.getElementById('ordersTableBody');
    const recentOrdersList = document.getElementById('recentOrders');
    
    // Элементы для уведомлений
    const notificationsList = document.getElementById('notificationsList');
    const markAllReadBtn = document.getElementById('markAllRead');
    
    // Модальное окно
    const orderDetailsModal = document.getElementById('orderDetailsModal');
    const closeModalBtn = document.querySelector('.close-modal');
    
    // Пагинация
    const prevPageBtn = document.getElementById('prevPage');
    const nextPageBtn = document.getElementById('nextPage');
    const currentPageElement = document.getElementById('currentPage');
    
    // ========== ЗВУКОВОЕ УВЕДОМЛЕНИЕ ==========
    let soundEnabled = true;
    let notificationSound;
    let lastProcessedOrderId = 0;
    let lastNotificationId = 0;
    let isFirstLoad = true;
    let soundCooldown = false;
    
    // Глобальный обработчик ошибок fetch
    (function() {
        const originalFetch = window.fetch;
        window.fetch = function(...args) {
            return originalFetch.apply(this, args)
                .then(response => {
                    if (!response.ok) {
                        console.error('Fetch error:', response.status, response.statusText, args[0]);
                    }
                    return response;
                })
                .catch(error => {
                    console.error('Fetch request failed:', error, args[0]);
                    throw error;
                });
        };
    })();
    
    // Инициализация звука
    function initNotificationSound() {
        try {
            notificationSound = new Audio('/sino.mp3');
            notificationSound.preload = 'auto';
            notificationSound.load();
            createSoundToggleButton();
            console.log('Звуковое уведомление инициализировано');
        } catch (error) {
            console.error('Ошибка инициализации звука:', error);
        }
    }
    
    // Создание кнопки переключения звука
    function createSoundToggleButton() {
        const headerRight = document.querySelector('.header-right');
        if (!headerRight) return;
        
        const soundToggle = document.createElement('div');
        soundToggle.className = 'sound-toggle';
        soundToggle.innerHTML = `
            <button id="soundToggleBtn" class="sound-toggle-btn">
                <i class="fas fa-volume-up"></i>
                <span>Звук включен</span>
            </button>
        `;
        
        headerRight.insertBefore(soundToggle, notificationBell);
        
        const soundToggleBtn = document.getElementById('soundToggleBtn');
        soundToggleBtn.addEventListener('click', toggleSound);
        
        const savedSoundSetting = localStorage.getItem('adminSoundEnabled');
        if (savedSoundSetting !== null) {
            soundEnabled = savedSoundSetting === 'true';
            updateSoundButton();
        }
    }
    
    // Переключение звука
    function toggleSound() {
        soundEnabled = !soundEnabled;
        localStorage.setItem('adminSoundEnabled', soundEnabled);
        updateSoundButton();
        showToast(soundEnabled ? 'Звук включен' : 'Звук выключен', soundEnabled ? 'success' : 'info');
    }
    
    // Обновление кнопки звука
    function updateSoundButton() {
        const btn = document.getElementById('soundToggleBtn');
        if (!btn) return;
        
        const icon = btn.querySelector('i');
        const text = btn.querySelector('span');
        
        if (soundEnabled) {
            icon.className = 'fas fa-volume-up';
            text.textContent = 'Звук включен';
            btn.classList.add('sound-on');
            btn.classList.remove('sound-off');
        } else {
            icon.className = 'fas fa-volume-mute';
            text.textContent = 'Звук выключен';
            btn.classList.add('sound-off');
            btn.classList.remove('sound-on');
        }
    }
    
    // Воспроизведение звукового уведомления
    function playNotificationSound() {
        if (!soundEnabled || !notificationSound || soundCooldown) return;
        
        try {
            soundCooldown = true;
            setTimeout(() => {
                soundCooldown = false;
            }, 3000);
            
            notificationSound.currentTime = 0;
            createSoundAnimation();
            
            notificationSound.play()
                .then(() => {
                    console.log('Звуковое уведомление о новом заказе воспроизведено');
                })
                .catch(error => {
                    console.warn('Не удалось воспроизвести звук:', error);
                    soundEnabled = true;
                    updateSoundButton();
                });
        } catch (error) {
            console.error('Ошибка воспроизведения звука:', error);
        }
    }
    
    // Создание визуальной анимации звука
    function createSoundAnimation() {
        const existingAnimation = document.querySelector('.sound-wave-animation');
        if (existingAnimation) {
            existingAnimation.remove();
        }
        
        const animationContainer = document.createElement('div');
        animationContainer.className = 'sound-wave-animation';
        animationContainer.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 9999;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        
        for (let i = 0; i < 3; i++) {
            const wave = document.createElement('div');
            wave.style.cssText = `
                position: absolute;
                width: 100px;
                height: 100px;
                border: 3px solid #e74c3c;
                border-radius: 50%;
                opacity: 0;
                animation: soundWave 1.5s ease-out ${i * 0.2}s;
            `;
            animationContainer.appendChild(wave);
        }
        
        const icon = document.createElement('div');
        icon.innerHTML = '<i class="fas fa-cart-plus" style="color: #e74c3c; font-size: 50px;"></i>';
        icon.style.cssText = `
            position: absolute;
            animation: bellRing 1s ease-in-out;
        `;
        animationContainer.appendChild(icon);
        
        const text = document.createElement('div');
        text.innerHTML = 'НОВЫЙ ЗАКАЗ!';
        text.style.cssText = `
            position: absolute;
            top: 60%;
            color: #e74c3c;
            font-size: 24px;
            font-weight: bold;
            text-shadow: 0 2px 4px rgba(0,0,0,0.3);
            animation: fadeInOut 2s ease-in-out;
            font-family: 'Outfit', 'Roboto', sans-serif;
        `;
        animationContainer.appendChild(text);
        
        document.body.appendChild(animationContainer);
        
        if (!document.querySelector('#sound-wave-styles')) {
            const style = document.createElement('style');
            style.id = 'sound-wave-styles';
            style.textContent = `
                @keyframes soundWave {
                    0% { transform: scale(0.1); opacity: 1; }
                    70% { opacity: 0.5; }
                    100% { transform: scale(2); opacity: 0; }
                }
                
                @keyframes bellRing {
                    0%, 100% { transform: rotate(0deg) scale(1); }
                    10%, 30%, 50%, 70%, 90% { transform: rotate(-10deg) scale(1.1); }
                    20%, 40%, 60%, 80% { transform: rotate(10deg) scale(1.1); }
                }
                
                @keyframes fadeInOut {
                    0%, 100% { opacity: 0; transform: translateY(20px); }
                    20%, 80% { opacity: 1; transform: translateY(0); }
                }
                
                .sound-toggle { position: relative; }
                
                .sound-toggle-btn {
                    background: transparent;
                    border: none;
                    color: var(--dark-color);
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    gap: 5px;
                    padding: 8px 12px;
                    border-radius: 5px;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                    font-size: 0.9rem;
                    transition: all 0.3s;
                }
                
                .sound-toggle-btn:hover { background: #f0f0f0; }
                .sound-toggle-btn.sound-on { color: #27ae60; }
                .sound-toggle-btn.sound-off { color: #95a5a6; }
                .sound-toggle-btn i { font-size: 1.2rem; }
            `;
            document.head.appendChild(style);
        }
        
        setTimeout(() => {
            animationContainer.remove();
        }, 3000);
    }
    
    // Проверка новых заказов с воспроизведением звука
    function checkForNewOrders(currentOrders) {
        if (!currentOrders || currentOrders.length === 0) return;
        
        const latestOrder = currentOrders[0];
        
        if (latestOrder && latestOrder.id > lastProcessedOrderId) {
            if (!isFirstLoad) {
                console.log(`Новый заказ обнаружен! ID: ${latestOrder.id}, предыдущий ID: ${lastProcessedOrderId}`);
                playNotificationSound();
                showNewOrderPopup(latestOrder);
            }
            
            lastProcessedOrderId = latestOrder.id;
        }
        
        isFirstLoad = false;
    }
    
    // Проверка новых уведомлений
    function checkForNewNotifications(currentNotifications) {
        if (!currentNotifications || currentNotifications.length === 0) return;
        
        const latestNotification = currentNotifications[0];
        
        if (latestNotification && latestNotification.id > lastNotificationId) {
            lastNotificationId = latestNotification.id;
        }
    }
    
    // Всплывающее уведомление о новом заказе
    function showNewOrderPopup(order) {
        const popup = document.createElement('div');
        popup.className = 'new-order-popup';
        popup.innerHTML = `
            <div class="popup-header">
                <i class="fas fa-cart-plus"></i>
                <h4>НОВЫЙ ЗАКАЗ #${order.id}</h4>
                <button class="close-popup">&times;</button>
            </div>
            <div class="popup-body">
                <div class="order-summary">
                    <p><strong>Клиент:</strong> ${order.customer_name}</p>
                    <p><strong>Телефон:</strong> ${order.customer_phone}</p>
                    <p><strong>Тип:</strong> ${order.order_type === 'delivery' ? 'Доставка' : 'Самовывоз'}</p>
                    <p><strong>Сумма:</strong> ${order.total_price} TJS</p>
                    <p><strong>Товаров:</strong> ${order.items.length} шт.</p>
                </div>
                <div class="order-items">
                    <p><strong>Товары:</strong></p>
                    <ul>
                        ${order.items.slice(0, 3).map(item => 
                            `<li>${item.name} × ${item.quantity}</li>`
                        ).join('')}
                        ${order.items.length > 3 ? `<li>...и еще ${order.items.length - 3} товаров</li>` : ''}
                    </ul>
                </div>
                <small class="order-time">${formatOrderTime(order.created_at)}</small>
            </div>
            <div class="popup-footer">
                <button class="btn-view-order" onclick="viewOrderDetails(${order.id})">
                    <i class="fas fa-eye"></i> Подробнее
                </button>
                <button class="btn-mark-processed" onclick="updateOrderStatus(${order.id}, 'в обработке')">
                    <i class="fas fa-check"></i> В обработку
                </button>
            </div>
        `;
        
        document.body.appendChild(popup);
        
        if (!document.querySelector('#new-order-popup-styles')) {
            const style = document.createElement('style');
            style.id = 'new-order-popup-styles';
            style.textContent = `
                .new-order-popup {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    width: 380px;
                    background: linear-gradient(135deg, #fff, #f9f9f9);
                    border-radius: 15px;
                    box-shadow: 0 15px 40px rgba(231, 76, 60, 0.3);
                    z-index: 10000;
                    animation: newOrderSlideIn 0.5s ease-out;
                    overflow: hidden;
                    border: 3px solid #e74c3c;
                }
                
                @keyframes newOrderSlideIn {
                    from { transform: translateX(100%) scale(0.8); opacity: 0; }
                    to { transform: translateX(0) scale(1); opacity: 1; }
                }
                
                .popup-header {
                    background: linear-gradient(135deg, #e74c3c, #c0392b);
                    color: white;
                    padding: 15px 20px;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }
                
                .popup-header h4 {
                    margin: 0;
                    flex: 1;
                    font-size: 1.1rem;
                    font-weight: bold;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }
                
                .popup-header i {
                    font-size: 1.3rem;
                    animation: pulse 1s infinite;
                }
                
                @keyframes pulse {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.2); }
                }
                
                .close-popup {
                    background: rgba(255,255,255,0.2);
                    border: none;
                    color: white;
                    font-size: 1.5rem;
                    cursor: pointer;
                    line-height: 1;
                    padding: 0;
                    width: 30px;
                    height: 30px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: background 0.3s;
                }
                
                .close-popup:hover { background: rgba(255,255,255,0.3); }
                
                .popup-body { padding: 20px; }
                
                .order-summary {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 10px;
                    margin-bottom: 15px;
                }
                
                .order-summary p {
                    margin: 0;
                    font-size: 0.9rem;
                    color: #333;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }
                
                .order-summary strong { color: #555; }
                
                .order-items {
                    background: #f8f9fa;
                    border-radius: 8px;
                    padding: 12px;
                    margin-bottom: 10px;
                }
                
                .order-items ul {
                    margin: 5px 0 0 0;
                    padding-left: 20px;
                }
                
                .order-items li {
                    font-size: 0.85rem;
                    color: #666;
                    margin-bottom: 3px;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }
                
                .order-time {
                    display: block;
                    text-align: center;
                    color: #95a5a6;
                    font-size: 0.8rem;
                    margin-top: 10px;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }
                
                .popup-footer {
                    padding: 15px 20px;
                    background: #f8f9fa;
                    display: flex;
                    gap: 10px;
                    justify-content: space-between;
                }
                
                .btn-view-order {
                    background: #3498db;
                    color: white;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 5px;
                    cursor: pointer;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                    font-size: 0.9rem;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    transition: background 0.3s;
                    flex: 1;
                    justify-content: center;
                }
                
                .btn-view-order:hover { background: #2980b9; }
                
                .btn-mark-processed {
                    background: #27ae60;
                    color: white;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 5px;
                    cursor: pointer;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                    font-size: 0.9rem;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    transition: background 0.3s;
                    flex: 1;
                    justify-content: center;
                }
                
                .btn-mark-processed:hover { background: #219653; }
            `;
            document.head.appendChild(style);
        }
        
        popup.querySelector('.close-popup').addEventListener('click', () => {
            popup.style.animation = 'newOrderSlideOut 0.5s ease-out';
            setTimeout(() => popup.remove(), 500);
        });
        
        if (!document.querySelector('#new-order-slide-out')) {
            const slideOutStyle = document.createElement('style');
            slideOutStyle.id = 'new-order-slide-out';
            slideOutStyle.textContent = `
                @keyframes newOrderSlideOut {
                    from { transform: translateX(0) scale(1); opacity: 1; }
                    to { transform: translateX(100%) scale(0.8); opacity: 0; }
                }
            `;
            document.head.appendChild(slideOutStyle);
        }
        
        setTimeout(() => {
            if (popup.parentNode) {
                popup.style.animation = 'newOrderSlideOut 0.5s ease-out';
                setTimeout(() => popup.remove(), 500);
            }
        }, 15000);
    }
    
    // Форматирование времени заказа
    function formatOrderTime(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        
        if (diffMins < 1) return 'только что';
        if (diffMins < 60) return `${diffMins} мин. назад`;
        
        return date.toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
        }) + ', ' + date.toLocaleDateString('ru-RU', {
            day: '2-digit',
            month: '2-digit'
        });
    }
    
    // Переменные состояния
    let currentPage = 1;
    let itemsPerPage = 10;
    let totalOrders = 0;
    let allOrders = [];
    let currentFilter = 'все';
    let adminUser = null;
    let autoRefreshInterval;
    
    // Проверка авторизации
    checkAdminAuth();
    
    // Инициализация звука
    initNotificationSound();
    
    // Обновление времени
    updateTime();
    setInterval(updateTime, 60000);
    
    // Навигация
    navItems.forEach(item => {
        item.addEventListener('click', function() {
            const sectionId = this.dataset.section;
            switchSection(sectionId);
        });
    });
    
    // Мобильное меню
    menuToggle.addEventListener('click', function() {
        sidebar.classList.toggle('active');
    });
    
    // Фильтрация заказов
    statusFilter.addEventListener('change', function() {
        currentFilter = this.value;
        currentPage = 1;
        loadOrders();
    });
    
    // Обновление заказов
    refreshOrdersBtn.addEventListener('click', function() {
        loadOrders();
        loadRecentOrders();
        this.classList.add('pulse');
        setTimeout(() => this.classList.remove('pulse'), 500);
    });
    
    // Уведомления
    notificationBell.addEventListener('click', function() {
        switchSection('notifications');
    });
    
    // Отметить все как прочитанные
    markAllReadBtn.addEventListener('click', markAllNotificationsAsRead);
    
    // Пагинация
    prevPageBtn.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            renderOrdersTable();
        }
    });
    
    nextPageBtn.addEventListener('click', () => {
        const maxPage = Math.ceil(totalOrders / itemsPerPage);
        if (currentPage < maxPage) {
            currentPage++;
            renderOrdersTable();
        }
    });
    
    // Модальное окно
    closeModalBtn.addEventListener('click', () => {
        orderDetailsModal.style.display = 'none';
    });
    
    window.addEventListener('click', (e) => {
        if (e.target === orderDetailsModal) {
            orderDetailsModal.style.display = 'none';
        }
    });
    
    // ========== МОБИЛЬНЫЕ ФУНКЦИИ ==========
    
    // Создание мобильного футера
    function createMobileFooter() {
        if (window.innerWidth > 480) return;
        
        const mobileFooter = document.createElement('div');
        mobileFooter.className = 'mobile-footer';
        mobileFooter.innerHTML = `
            <a href="#" class="mobile-footer-item active" data-section="dashboard">
                <i class="fas fa-tachometer-alt"></i>
                <span>Дашборд</span>
            </a>
            <a href="#" class="mobile-footer-item" data-section="orders">
                <i class="fas fa-shopping-cart"></i>
                <span>Заказы</span>
                <span class="mobile-footer-badge" id="mobileOrdersBadge">0</span>
            </a>
            <a href="#" class="mobile-footer-item" data-section="notifications">
                <i class="fas fa-bell"></i>
                <span>Уведом.</span>
                <span class="mobile-footer-badge" id="mobileNotificationsBadge">0</span>
            </a>
            <a href="#" class="mobile-footer-item" data-section="analytics">
                <i class="fas fa-chart-line"></i>
                <span>Анализ</span>
            </a>
        `;
        
        document.body.appendChild(mobileFooter);
        
        mobileFooter.querySelectorAll('.mobile-footer-item').forEach(item => {
            item.addEventListener('click', function(e) {
                e.preventDefault();
                const sectionId = this.dataset.section;
                
                mobileFooter.querySelectorAll('.mobile-footer-item').forEach(i => {
                    i.classList.remove('active');
                });
                this.classList.add('active');
                
                switchSection(sectionId);
            });
        });
        
        function updateMobileBadges() {
            const ordersBadge = document.getElementById('mobileOrdersBadge');
            const notificationsBadge = document.getElementById('mobileNotificationsBadge');
            
            if (ordersBadge) {
                const newOrders = parseInt(newOrdersElement.textContent) || 0;
                ordersBadge.textContent = newOrders;
                ordersBadge.style.display = newOrders > 0 ? 'block' : 'none';
            }
            
            if (notificationsBadge) {
                const unread = parseInt(unreadNotificationsElement.textContent) || 0;
                notificationsBadge.textContent = unread;
                notificationsBadge.style.display = unread > 0 ? 'block' : 'none';
            }
        }
        
        const originalLoadStats = loadStats;
        window.loadStats = function() {
            return originalLoadStats()
                .then(() => {
                    updateMobileBadges();
                    return true;
                })
                .catch(error => {
                    console.error('Ошибка в loadStats:', error);
                    updateMobileBadges();
                    return false;
                });
        };
        
        updateMobileBadges();
    }
    
    // Адаптация таблицы для мобильных
    function adaptTableForMobile() {
        if (window.innerWidth > 480) return;
        
        const tableCells = document.querySelectorAll('#ordersTableBody td');
        const headers = ['ID', 'Клиент', 'Телефон', 'Тип', 'Товары', 'Сумма', 'Статус', 'Дата', 'Действия'];
        
        tableCells.forEach((cell, index) => {
            const headerIndex = index % headers.length;
            cell.setAttribute('data-label', headers[headerIndex]);
        });
    }
    
    // Инициализация мобильных функций
    function initMobileFeatures() {
        createMobileFooter();
        
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 1024 && 
                sidebar.classList.contains('active') && 
                !sidebar.contains(e.target) && 
                !menuToggle.contains(e.target)) {
                sidebar.classList.remove('active');
            }
        });
        
        let touchStartX = 0;
        let touchEndX = 0;
        
        document.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        });
        
        document.addEventListener('touchend', (e) => {
            touchEndX = e.changedTouches[0].screenX;
            handleSwipe();
        });
        
        function handleSwipe() {
            const swipeThreshold = 50;
            const swipeDistance = touchEndX - touchStartX;
            
            if (Math.abs(swipeDistance) > swipeThreshold) {
                if (swipeDistance > 0 && touchStartX < 50) {
                    sidebar.classList.add('active');
                } else if (swipeDistance < 0 && sidebar.classList.contains('active')) {
                    sidebar.classList.remove('active');
                }
            }
        }
    }
    
    // Инициализируем мобильные функции
    initMobileFeatures();
    
    // Ресайз окна
    window.addEventListener('resize', function() {
        adaptTableForMobile();
        
        if (window.innerWidth > 1024) {
            sidebar.classList.remove('active');
        }
        
        const mobileFooter = document.querySelector('.mobile-footer');
        if (window.innerWidth <= 480 && !mobileFooter) {
            createMobileFooter();
        } else if (window.innerWidth > 480 && mobileFooter) {
            mobileFooter.remove();
        }
    });
    
    // Функции
    function checkAdminAuth() {
        fetch('/api/admin/check')
            .then(res => {
                if (!res.ok) throw new Error('Auth failed');
                return res.json();
            })
            .then(data => {
                if (data.loggedIn) {
                    adminUser = data.user;
                    adminNameElement.textContent = adminUser.login;
                    
                    loadStats();
                    loadOrders();
                    loadNotifications();
                    loadRecentOrders();
                    
                    startAutoRefresh();
                } else {
                    window.location.href = '/admin-login.html';
                }
            })
            .catch(() => {
                window.location.href = '/admin-login.html';
            });
    }
    
    function updateTime() {
        const now = new Date();
        const timeString = now.toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
        });
        currentTimeElement.textContent = timeString;
    }
    
    function switchSection(sectionId) {
        navItems.forEach(item => {
            item.classList.remove('active');
            if (item.dataset.section === sectionId) {
                item.classList.add('active');
            }
        });
        
        contentSections.forEach(section => {
            section.classList.remove('active');
            if (section.id === `${sectionId}Section`) {
                section.classList.add('active');
                
                const titleMap = {
                    'dashboard': 'Дашборд',
                    'orders': 'Заказы',
                    'notifications': 'Уведомления',
                    'analytics': 'Аналитика'
                };
                pageTitleElement.textContent = titleMap[sectionId];
            }
        });
        
        if (window.innerWidth <= 1024) {
            sidebar.classList.remove('active');
        }
        
        if (sectionId === 'notifications') {
            loadNotifications();
        }
        
        if (window.innerWidth <= 480) {
            const mobileItems = document.querySelectorAll('.mobile-footer-item');
            mobileItems.forEach(item => {
                item.classList.remove('active');
                if (item.dataset.section === sectionId) {
                    item.classList.add('active');
                }
            });
        }
    }
    
    function loadStats() {
        return fetch('/api/stats')
            .then(res => {
                if (!res.ok) throw new Error('Stats load failed');
                return res.json();
            })
            .then(data => {
                todayOrdersElement.textContent = data.daily?.total_orders || 0;
                todayRevenueElement.textContent = `${data.daily?.total_revenue || 0} TJS`;
                
                const newOrdersCount = data.byStatus?.find(s => s.status === 'новый')?.count || 0;
                newOrdersElement.textContent = newOrdersCount;
                newOrdersBadge.textContent = newOrdersCount;
                
                const unreadCount = data.notifications?.unread_notifications || 0;
                unreadNotificationsElement.textContent = unreadCount;
                unreadBadge.textContent = unreadCount;
                notificationCount.textContent = unreadCount;
                
                updateStatusChart(data.byStatus || []);
                
                return data;
            })
            .catch(error => {
                console.error('Ошибка загрузки статистики:', error);
                showToast('Ошибка загрузки статистики', 'error');
                return {};
            });
    }
    
    function updateStatusChart(statusData) {
        const chartElement = document.getElementById('statusChart');
        
        if (statusData.length === 0) {
            chartElement.innerHTML = `
                <div class="chart-placeholder">
                    <i class="fas fa-chart-pie"></i>
                    <p>Нет данных для отображения</p>
                </div>
            `;
            return;
        }
        
        let chartHTML = '<div class="status-chart">';
        const total = statusData.reduce((sum, item) => sum + item.count, 0);
        
        statusData.forEach(item => {
            const percentage = total > 0 ? (item.count / total) * 100 : 0;
            const color = getStatusColor(item.status);
            
            chartHTML += `
                <div class="status-bar">
                    <div class="status-label">
                        <span class="status-dot" style="background: ${color}"></span>
                        ${item.status}
                    </div>
                    <div class="status-bar-container">
                        <div class="status-bar-fill" style="width: ${percentage}%; background: ${color}"></div>
                        <span class="status-count">${item.count}</span>
                    </div>
                </div>
            `;
        });
        
        chartHTML += '</div>';
        chartElement.innerHTML = chartHTML;
        
        const style = document.createElement('style');
        style.textContent = `
            .status-chart { padding: 20px; }
            .status-bar { margin-bottom: 15px; }
            .status-label {
                display: flex;
                align-items: center;
                margin-bottom: 5px;
                font-size: 0.9rem;
                color: #555;
                font-family: 'Outfit', 'Roboto', sans-serif;
            }
            .status-dot {
                width: 10px;
                height: 10px;
                border-radius: 50%;
                margin-right: 10px;
            }
            .status-bar-container {
                height: 20px;
                background: #f0f0f0;
                border-radius: 10px;
                position: relative;
                overflow: hidden;
            }
            .status-bar-fill {
                height: 100%;
                border-radius: 10px;
                transition: width 0.5s ease;
            }
            .status-count {
                position: absolute;
                right: 10px;
                top: 50%;
                transform: translateY(-50%);
                font-size: 0.8rem;
                font-weight: 600;
                color: #333;
                font-family: 'Outfit', 'Roboto', sans-serif;
            }
        `;
        chartElement.appendChild(style);
    }
    
    function getStatusColor(status) {
        const colors = {
            'новый': '#FF9800',
            'в обработке': '#2196F3',
            'готовится': '#9C27B0',
            'в пути': '#00BCD4',
            'доставлен': '#4CAF50',
            'отменен': '#F44336'
        };
        return colors[status] || '#95a5a6';
    }
    
    // Основная функция загрузки заказов с проверкой на новые
    function loadOrders() {
        const statusParam = currentFilter === 'все' ? '' : `?status=${currentFilter}`;
        
        fetch(`/api/orders${statusParam}`)
            .then(res => {
                if (!res.ok) throw new Error('Ошибка загрузки заказов');
                return res.json();
            })
            .then(data => {
                const previousOrdersCount = allOrders.length;
                allOrders = data.orders || [];
                totalOrders = allOrders.length;
                
                if (previousOrdersCount > 0 && allOrders.length > 0) {
                    checkForNewOrders(allOrders);
                } else if (previousOrdersCount === 0 && allOrders.length > 0 && !isFirstLoad) {
                    checkForNewOrders(allOrders);
                }
                
                renderOrdersTable();
                loadStats();
            })
            .catch(error => {
                console.error('Ошибка загрузки заказов:', error);
                ordersTableBody.innerHTML = `
                    <tr>
                        <td colspan="9" style="text-align: center; padding: 40px; color: #e74c3c;">
                            <i class="fas fa-exclamation-triangle"></i>
                            <p>Ошибка загрузки заказов</p>
                        </td>
                    </tr>
                `;
            });
    }
    
    // Модифицированная функция renderOrdersTable с поддержкой мобильных
    function renderOrdersTable() {
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const pageOrders = allOrders.slice(startIndex, endIndex);
        
        if (pageOrders.length === 0) {
            ordersTableBody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 40px; color: #95a5a6;">
                        <i class="fas fa-shopping-cart"></i>
                        <p>Заказов не найдено</p>
                    </td>
                </tr>
            `;
            return;
        }
        
        let tableHTML = '';
        
        pageOrders.forEach(order => {
            const itemsPreview = order.items
                .slice(0, 2)
                .map(item => `${item.name} (${item.quantity})`)
                .join(', ');
            
            const moreItems = order.items.length > 2 ? ` +${order.items.length - 2} еще` : '';
            
            const orderDate = new Date(order.created_at).toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            
            const isMobile = window.innerWidth <= 480;
            
            tableHTML += `
                <tr>
                    <td data-label="ID">#${order.id}</td>
                    <td data-label="Клиент">${order.customer_name}</td>
                    <td data-label="Телефон">${order.customer_phone}</td>
                    ${!isMobile ? `<td data-label="Тип">${order.order_type === 'delivery' ? 'Доставка' : 'Самовывоз'}</td>` : ''}
                    <td data-label="Товары" class="order-items-preview" title="${order.items.map(i => i.name).join(', ')}">
                        ${itemsPreview}${moreItems}
                    </td>
                    <td data-label="Сумма">${order.total_price} TJS</td>
                    <td data-label="Статус">
                        <select class="status-select" data-order-id="${order.id}" 
                                style="background: ${getStatusColor(order.status)}20; color: ${getStatusColor(order.status)}; border-color: ${getStatusColor(order.status)}">
                            <option value="новый" ${order.status === 'новый' ? 'selected' : ''}>Новый</option>
                            <option value="в обработке" ${order.status === 'в обработке' ? 'selected' : ''}>В обработке</option>
                            <option value="готовится" ${order.status === 'готовится' ? 'selected' : ''}>Готовится</option>
                            <option value="в пути" ${order.status === 'в пути' ? 'selected' : ''}>В пути</option>
                            <option value="доставлен" ${order.status === 'доставлен' ? 'selected' : ''}>Доставлен</option>
                            <option value="отменен" ${order.status === 'отменен' ? 'selected' : ''}>Отменен</option>
                        </select>
                    </td>
                    ${!isMobile ? `<td data-label="Дата">${orderDate}</td>` : ''}
                    <td data-label="Действия">
                        <button class="view-details-btn" onclick="viewOrderDetails(${order.id})">
                            <i class="fas fa-eye"></i> Подробнее
                        </button>
                    </td>
                </tr>
            `;
        });
        
        ordersTableBody.innerHTML = tableHTML;
        
        document.querySelectorAll('.status-select').forEach(select => {
            select.addEventListener('change', function() {
                updateOrderStatus(this.dataset.orderId, this.value);
            });
        });
        
        updatePagination();
        
        if (window.innerWidth <= 480) {
            adaptTableForMobile();
        }
    }
    
    function updatePagination() {
        const maxPage = Math.ceil(totalOrders / itemsPerPage);
        currentPageElement.textContent = currentPage;
        
        prevPageBtn.disabled = currentPage === 1;
        nextPageBtn.disabled = currentPage === maxPage || maxPage === 0;
    }
    
    function updateOrderStatus(orderId, newStatus) {
        fetch(`/api/order/${orderId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status: newStatus })
        })
        .then(res => {
            if (!res.ok) throw new Error('Ошибка обновления статуса');
            return res.json();
        })
        .then(data => {
            if (data.success) {
                showToast(`Статус заказа #${orderId} обновлен на "${newStatus}"`);
                
                const select = document.querySelector(`select[data-order-id="${orderId}"]`);
                if (select) {
                    const color = getStatusColor(newStatus);
                    select.style.background = `${color}20`;
                    select.style.color = color;
                    select.style.borderColor = color;
                }
                
                return loadStats();
            }
        })
        .catch(error => {
            console.error('Ошибка обновления статуса:', error);
            showToast('Ошибка обновления статуса', 'error');
        });
    }
    
    function loadRecentOrders() {
        fetch('/api/orders?status=новый')
            .then(res => res.json())
            .then(data => {
                const recentOrders = data.orders?.slice(0, 5) || [];
                
                if (recentOrders.length === 0) {
                    recentOrdersList.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-shopping-cart"></i>
                            <p>Нет новых заказов</p>
                        </div>
                    `;
                    return;
                }
                
                let ordersHTML = '';
                
                recentOrders.forEach(order => {
                    const orderTime = new Date(order.created_at).toLocaleTimeString('ru-RU', {
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                    
                    ordersHTML += `
                        <div class="order-item">
                            <div class="order-info">
                                <h4>#${order.id} - ${order.customer_name}</h4>
                                <p>${order.items.length} товара • ${order.total_price} TJS</p>
                                <small>${orderTime}</small>
                            </div>
                            <span class="order-status status-new">Новый</span>
                        </div>
                    `;
                });
                
                recentOrdersList.innerHTML = ordersHTML;
            })
            .catch(error => {
                console.error('Ошибка загрузки последних заказов:', error);
                recentOrdersList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <p>Ошибка загрузки</p>
                    </div>
                `;
            });
    }
    
    function loadNotifications() {
        fetch('/api/notifications?limit=20')
            .then(res => res.json())
            .then(data => {
                const notifications = data.notifications || [];
                
                checkForNewNotifications(notifications);
                
                if (notifications.length === 0) {
                    notificationsList.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-bell-slash"></i>
                            <p>Уведомлений нет</p>
                        </div>
                    `;
                    return;
                }
                
                let notificationsHTML = '';
                
                notifications.forEach(notification => {
                    const time = formatNotificationTime(notification.created_at);
                    
                    const icon = notification.message.includes('Новый заказ') ? 'fa-cart-plus' : 
                                notification.message.includes('Статус') ? 'fa-exchange-alt' : 'fa-bell';
                    
                    notificationsHTML += `
                        <div class="notification-item ${notification.is_read ? '' : 'unread'}">
                            <div class="notification-icon-circle">
                                <i class="fas ${icon}"></i>
                            </div>
                            <div class="notification-content">
                                <p class="notification-message">${notification.message}</p>
                                <small class="notification-time">${time}</small>
                            </div>
                            <div class="notification-actions">
                                ${!notification.is_read ? `
                                    <button class="btn-mark-read" onclick="markNotificationAsRead(${notification.id})">
                                        <i class="fas fa-check"></i>
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    `;
                });
                
                notificationsList.innerHTML = notificationsHTML;
            })
            .catch(error => {
                console.error('Ошибка загрузки уведомлений:', error);
            });
    }
    
    function formatNotificationTime(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffMins < 1) return 'только что';
        if (diffMins < 60) return `${diffMins} мин. назад`;
        if (diffHours < 24) return `${diffHours} ч. назад`;
        if (diffDays < 7) return `${diffDays} дн. назад`;
        
        return date.toLocaleDateString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    function markAllNotificationsAsRead() {
        fetch('/api/notifications/read', {
            method: 'PUT'
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                showToast(`${data.updated} уведомлений отмечено как прочитанные`);
                loadNotifications();
                loadStats();
            }
        })
        .catch(error => {
            console.error('Ошибка отметки уведомлений:', error);
            showToast('Ошибка отметки уведомлений', 'error');
        });
    }
    
    window.markNotificationAsRead = function(notificationId) {
        markAllNotificationsAsRead();
    };
    
    window.viewOrderDetails = function(orderId) {
        const order = allOrders.find(o => o.id == orderId);
        
        if (!order) {
            showToast('Заказ не найден', 'error');
            return;
        }
        
        const orderDate = new Date(order.created_at).toLocaleString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        const itemsHTML = order.items.map(item => `
            <div class="admin-order-item-with-image">
                <div class="admin-order-item-image-container">
                    <img src="${item.img}" alt="${item.name}" 
                         class="admin-order-item-image"
                         onerror="this.src='https://via.placeholder.com/80x80/cccccc/ffffff?text=No+Image'">
                </div>
                <div class="admin-order-item-details">
                    <div class="admin-order-item-name">
                        <strong>${item.name}</strong>
                    </div>
                    <div class="admin-order-item-info">
                        <div class="admin-order-item-quantity">
                            Количество: <span class="item-quantity-badge">${item.quantity}</span>
                        </div>
                        <div class="admin-order-item-price">
                            Цена: ${item.price} TJS
                        </div>
                        <div class="admin-order-item-total">
                            Итого: <strong>${item.price * item.quantity} TJS</strong>
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
        
        document.getElementById('modalOrderId').textContent = orderId;
        document.getElementById('orderDetailsContent').innerHTML = `
            <div class="order-details-grid">
                <div class="detail-group">
                    <h4><i class="fas fa-user"></i> Информация о клиенте</h4>
                    <p><strong>Имя:</strong> ${order.customer_name}</p>
                    <p><strong>Телефон:</strong> ${order.customer_phone}</p>
                    <p><strong>Тип заказа:</strong> ${order.order_type === 'delivery' ? 'Доставка' : 'Самовывоз'}</p>
                </div>
                
                <div class="detail-group">
                    <h4><i class="fas fa-truck"></i> Детали доставки</h4>
                    <p><strong>Адрес:</strong> ${order.address || 'Не указан'}</p>
                    <p><strong>Способ оплаты:</strong> ${getPaymentMethodName(order.payment_method)}</p>
                    <p><strong>Статус:</strong> <span class="status-badge" style="background: ${getStatusColor(order.status)}20; color: ${getStatusColor(order.status)}; border: 1px solid ${getStatusColor(order.status)}">${order.status}</span></p>
                </div>
                
                <div class="detail-group">
                    <h4><i class="fas fa-info-circle"></i> Информация о заказе</h4>
                    <p><strong>ID заказа:</strong> <span class="order-id">#${order.id}</span></p>
                    <p><strong>Дата создания:</strong> ${orderDate}</p>
                    <p><strong>Комментарий:</strong> ${order.comments || 'Нет комментариев'}</p>
                </div>
            </div>
            
            <div class="order-items-list-with-images">
                <div class="order-items-header">
                    <h4><i class="fas fa-shopping-basket"></i> Состав заказа</h4>
                    <span class="total-items-count">${order.items.length} товара</span>
                </div>
                <div class="order-items-container">
                    ${itemsHTML}
                </div>
                <div class="order-summary-total">
                    <div class="summary-row">
                        <span>Сумма товаров:</span>
                        <span>${order.total_price - (order.order_type === 'delivery' ? 10 : 0)} TJS</span>
                    </div>
                    ${order.order_type === 'delivery' ? `
                        <div class="summary-row">
                            <span>Доставка:</span>
                            <span>10 TJS</span>
                        </div>
                    ` : ''}
                    <div class="summary-row grand-total">
                        <span>ИТОГО:</span>
                        <span><strong>${order.total_price} TJS</strong></span>
                    </div>
                </div>
            </div>
        `;
        
        if (!document.querySelector('#admin-order-item-styles')) {
            const style = document.createElement('style');
            style.id = 'admin-order-item-styles';
            style.textContent = `
                .admin-order-item-with-image {
                    display: flex;
                    align-items: center;
                    padding: 15px;
                    border-bottom: 1px solid #eee;
                    transition: background-color 0.3s;
                }

                .admin-order-item-with-image:hover { background-color: #f9f9f9; }
                .admin-order-item-with-image:last-child { border-bottom: none; }

                .admin-order-item-image-container {
                    flex-shrink: 0;
                    margin-right: 15px;
                }

                .admin-order-item-image {
                    width: 80px;
                    height: 80px;
                    border-radius: 8px;
                    object-fit: cover;
                    border: 2px solid #f0f0f0;
                    box-shadow: 0 2px 5px rgba(0,0,0,0.1);
                }

                .admin-order-item-details { flex: 1; }

                .admin-order-item-name {
                    margin-bottom: 8px;
                    font-size: 1rem;
                    color: #333;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                .admin-order-item-info {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 10px;
                    font-size: 0.9rem;
                }

                .admin-order-item-quantity,
                .admin-order-item-price,
                .admin-order-item-total {
                    color: #666;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                .admin-order-item-total {
                    color: #e74c3c;
                    font-weight: 500;
                }

                .item-quantity-badge {
                    display: inline-block;
                    background: #e74c3c;
                    color: white;
                    width: 25px;
                    height: 25px;
                    border-radius: 50%;
                    text-align: center;
                    line-height: 25px;
                    font-weight: bold;
                    margin-right: 5px;
                }

                .order-items-list-with-images { margin-top: 30px; }

                .order-items-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #f0f0f0;
                }

                .order-items-header h4 {
                    margin: 0;
                    color: #333;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                .order-items-header h4 i { color: #e74c3c; }

                .total-items-count {
                    background: #f0f0f0;
                    padding: 5px 10px;
                    border-radius: 15px;
                    font-size: 0.9rem;
                    color: #666;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                .order-items-container {
                    max-height: 400px;
                    overflow-y: auto;
                    margin-bottom: 20px;
                    border: 1px solid #eee;
                    border-radius: 8px;
                }

                .order-summary-total {
                    background: #f8f9fa;
                    padding: 20px;
                    border-radius: 8px;
                    margin-top: 20px;
                }

                .summary-row {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 10px;
                    padding-bottom: 10px;
                    border-bottom: 1px dashed #ddd;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                .summary-row:last-child { border-bottom: none; }
                .summary-row.grand-total {
                    font-size: 1.2rem;
                    color: #333;
                    padding-top: 10px;
                    border-top: 2px solid #ddd;
                    margin-top: 10px;
                }

                .detail-group h4 {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    margin-bottom: 15px;
                    color: #333;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                .detail-group h4 i { color: #3498db; }
                .detail-group p {
                    margin-bottom: 8px;
                    line-height: 1.5;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }
                .detail-group strong { color: #555; min-width: 120px; display: inline-block; }
                .status-badge {
                    padding: 3px 10px;
                    border-radius: 12px;
                    font-size: 0.85rem;
                    font-weight: 500;
                    display: inline-block;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }
                .order-id {
                    background: #e74c3c;
                    color: white;
                    padding: 3px 8px;
                    border-radius: 4px;
                    font-weight: bold;
                    font-family: 'Outfit', 'Roboto', sans-serif;
                }

                @media (max-width: 768px) {
                    .admin-order-item-with-image { flex-direction: column; text-align: center; }
                    .admin-order-item-image-container { margin-right: 0; margin-bottom: 10px; }
                    .admin-order-item-image { width: 100px; height: 100px; }
                    .admin-order-item-info { grid-template-columns: 1fr; gap: 5px; }
                    .order-details-grid { grid-template-columns: 1fr; }
                    .order-items-header { flex-direction: column; gap: 10px; text-align: center; }
                }
            `;
            document.head.appendChild(style);
        }
        
        orderDetailsModal.style.display = 'flex';
    };
    
    function getPaymentMethodName(method) {
        const methods = {
            'cash': 'Наличные',
            'ds': 'Душанбе Сити',
            'alif': 'Алиф'
        };
        return methods[method] || method;
    }
    
    function showToast(message, type = 'success') {
        document.querySelectorAll('.toast').forEach(toast => toast.remove());
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        `;
        
        document.body.appendChild(toast);
        
        if (window.innerWidth <= 480) {
            toast.style.cssText = `
                position: fixed;
                bottom: 80px;
                left: 15px;
                right: 15px;
                background: ${type === 'success' ? 'var(--success-color)' : type === 'error' ? 'var(--danger-color)' : 'var(--secondary-color)'};
                color: white;
                padding: 15px 20px;
                border-radius: 5px;
                box-shadow: 0 5px 15px rgba(0,0,0,0.2);
                z-index: 3000;
                display: flex;
                align-items: center;
                gap: 10px;
                animation: toastSlideIn 0.3s;
                justify-content: center;
                font-family: 'Outfit', 'Roboto', sans-serif;
            `;
        } else {
            toast.style.fontFamily = "'Outfit', 'Roboto', sans-serif";
        }
        
        setTimeout(() => {
            toast.style.animation = 'toastSlideOut 0.3s';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.remove();
                }
            }, 300);
        }, 3000);
        
        if (!document.querySelector('#toast-out-animation')) {
            const style = document.createElement('style');
            style.id = 'toast-out-animation';
            style.textContent = `
                @keyframes toastSlideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
    }
    
    function startAutoRefresh() {
        if (autoRefreshInterval) {
            clearInterval(autoRefreshInterval);
        }
        
        autoRefreshInterval = setInterval(() => {
            if (!document.hidden) {
                loadStats();
                loadOrders();
                
                if (document.querySelector('#notificationsSection.active')) {
                    loadNotifications();
                }
            }
        }, 10000);
    }
    
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            if (autoRefreshInterval) {
                clearInterval(autoRefreshInterval);
                autoRefreshInterval = null;
            }
        } else {
            startAutoRefresh();
        }
    });
    
    window.updateOrderStatus = updateOrderStatus;
    window.viewOrderDetails = viewOrderDetails;
    window.markNotificationAsRead = markNotificationAsRead;
    window.loadStats = loadStats;
});