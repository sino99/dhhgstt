const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: 'safar-secret-key-2025-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// База данных SQLite
const db = new sqlite3.Database('database.db', (err) => {
  if (err) console.error('Ошибка подключения к БД:', err);
  else console.log('База данных подключена');
});

// Создание таблиц и добавление админа по умолчанию
db.serialize(async () => {
  // Таблица пользователей
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      login TEXT UNIQUE NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Таблица заказов
  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      order_type TEXT NOT NULL,
      address TEXT,
      payment_method TEXT NOT NULL,
      comments TEXT,
      items TEXT NOT NULL,
      total_price REAL NOT NULL,
      status TEXT DEFAULT 'новый',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Таблица уведомлений для админа
  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      message TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    )
  `);

  // Проверяем существует ли админ
  db.get("SELECT * FROM users WHERE login = 'safar'", async (err, row) => {
    if (err) {
      console.error('Ошибка при проверке админа:', err);
      return;
    }
    
    if (!row) {
      try {
        const hash = await bcrypt.hash('123456', 10);
        db.run(
          `INSERT INTO users (login, phone, password, role) VALUES (?, ?, ?, ?)`,
          ['safar', '928082552', hash, 'admin'],
          function(err) {
            if (err) {
              console.error('Ошибка при создании админа:', err);
            } else {
              console.log('Администратор создан: login: safar, password: 123456');
            }
          }
        );
      } catch (e) {
        console.error('Ошибка хэширования пароля:', e);
      }
    }
  });
});

// Статические файлы
app.use(express.static(__dirname));

// Главная страница
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Страница администратора
app.get('/admin', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.redirect('/admin-login.html');
  }
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// Страница входа для админа
app.get('/admin-login.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin-login.html'));
});

// API для сохранения заказа
app.post('/api/order', (req, res) => {
  const { 
    customer_name, 
    customer_phone, 
    order_type, 
    address, 
    payment_method, 
    comments, 
    items, 
    total_price 
  } = req.body;

  if (!customer_name || !customer_phone || !items || !total_price) {
    return res.json({ success: false, error: 'Недостаточно данных' });
  }

  const itemsJson = JSON.stringify(items);
  
  db.run(
    `INSERT INTO orders (customer_name, customer_phone, order_type, address, payment_method, comments, items, total_price, status) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [customer_name, customer_phone, order_type, address, payment_method, comments, itemsJson, total_price, 'новый'],
    function(err) {
      if (err) {
        console.error('Ошибка сохранения заказа:', err);
        return res.json({ success: false, error: 'Ошибка сохранения заказа' });
      }
      
      const orderId = this.lastID;
      
      // Создаем уведомление для админа
      const message = `Новый заказ #${orderId} от ${customer_name} на сумму ${total_price} TJS`;
      db.run(
        `INSERT INTO notifications (order_id, message) VALUES (?, ?)`,
        [orderId, message],
        function(notifErr) {
          if (notifErr) console.error('Ошибка создания уведомления:', notifErr);
        }
      );
      
      res.json({ success: true, orderId: orderId });
    }
  );
});

// API для получения заказов (только для админа)
app.get('/api/orders', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const status = req.query.status || 'все';
  let query = 'SELECT * FROM orders';
  const params = [];

  if (status !== 'все') {
    query += ' WHERE status = ?';
    params.push(status);
  }

  query += ' ORDER BY created_at DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Ошибка получения заказов:', err);
      return res.status(500).json({ error: 'Ошибка сервера' });
    }
    
    // Парсим JSON items
    const orders = rows.map(row => ({
      ...row,
      items: JSON.parse(row.items)
    }));
    
    res.json({ orders });
  });
});

// API для обновления статуса заказа
app.put('/api/order/:id/status', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const orderId = req.params.id;
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({ error: 'Статус не указан' });
  }

  db.run(
    `UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [status, orderId],
    function(err) {
      if (err) {
        console.error('Ошибка обновления статуса:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }
      
      // Создаем уведомление об изменении статуса
      const message = `Статус заказа #${orderId} изменен на "${status}"`;
      db.run(
        `INSERT INTO notifications (order_id, message) VALUES (?, ?)`,
        [orderId, message]
      );
      
      res.json({ success: true });
    }
  );
});

// API для получения уведомлений
app.get('/api/notifications', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const limit = req.query.limit || 10;
  
  db.all(
    `SELECT n.*, o.customer_name, o.total_price 
     FROM notifications n 
     LEFT JOIN orders o ON n.order_id = o.id 
     ORDER BY n.created_at DESC 
     LIMIT ?`,
    [limit],
    (err, rows) => {
      if (err) {
        console.error('Ошибка получения уведомлений:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }
      
      res.json({ notifications: rows });
    }
  );
});

// API для отметки уведомлений как прочитанных
app.put('/api/notifications/read', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  db.run(
    `UPDATE notifications SET is_read = 1 WHERE is_read = 0`,
    function(err) {
      if (err) {
        console.error('Ошибка обновления уведомлений:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }
      
      res.json({ success: true, updated: this.changes });
    }
  );
});

// API для статистики
app.get('/api/stats', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const today = new Date().toISOString().split('T')[0];
  
  db.get(
    `SELECT 
      COUNT(*) as total_orders,
      SUM(total_price) as total_revenue,
      AVG(total_price) as avg_order_value
     FROM orders 
     WHERE DATE(created_at) = ?`,
    [today],
    (err, dailyStats) => {
      if (err) {
        console.error('Ошибка получения статистики:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      db.all(
        `SELECT status, COUNT(*) as count 
         FROM orders 
         GROUP BY status`,
        (err, statusStats) => {
          if (err) {
            console.error('Ошибка получения статистики по статусам:', err);
            return res.status(500).json({ error: 'Ошибка сервера' });
          }

          db.get(
            `SELECT COUNT(*) as unread_notifications 
             FROM notifications 
             WHERE is_read = 0`,
            (err, notifStats) => {
              if (err) {
                console.error('Ошибка получения статистики уведомлений:', err);
                return res.status(500).json({ error: 'Ошибка сервера' });
              }

              res.json({
                daily: dailyStats,
                byStatus: statusStats,
                notifications: notifStats
              });
            }
          );
        }
      );
    }
  );
});

// Вход для админа
app.post('/admin/login', (req, res) => {
  const { login, password } = req.body;

  db.get(
    `SELECT * FROM users WHERE login = ? AND role = 'admin'`,
    [login],
    async (err, user) => {
      if (err || !user) {
        return res.json({ success: false, error: 'Неверные учетные данные' });
      }

      const match = await bcrypt.compare(password, user.password);
      if (!match) {
        return res.json({ success: false, error: 'Неверные учетные данные' });
      }

      req.session.user = { 
        id: user.id, 
        login: user.login, 
        phone: user.phone,
        role: user.role 
      };
      
      res.json({ success: true });
    }
  );
});

// Проверка статуса админа
app.get('/api/admin/check', (req, res) => {
  if (req.session.user && req.session.user.role === 'admin') {
    res.json({ loggedIn: true, user: req.session.user });
  } else {
    res.json({ loggedIn: false });
  }
});

// Выход
app.get('/admin/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/admin-login.html');
  });
});

// Регистрация пользователя
app.post('/register', async (req, res) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.json({ success: false, error: 'Пустые данные формы' });
  }

  const { login, phone, password, password_confirm } = req.body;

  if (!login || !phone || !password || password !== password_confirm) {
    return res.json({ success: false, error: 'Неверные данные или пароли не совпадают' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);

    db.run(
      `INSERT INTO users (login, phone, password) VALUES (?, ?, ?)`,
      [login.trim(), phone.trim(), hash],
      function (err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.json({ success: false, error: 'Логин или телефон уже заняты' });
          }
          return res.json({ success: false, error: 'Ошибка сервера' });
        }

        // Автоматический вход после регистрации
        req.session.user = { id: this.lastID, login: login.trim(), phone: phone.trim() };
        res.json({ success: true });
      }
    );
  } catch (e) {
    console.error(e);
    res.json({ success: false, error: 'Ошибка сервера' });
  }
});

// Вход пользователя
app.post('/login', (req, res) => {
  if (!req.body || Object.keys(req.body).length === 0) {
    return res.json({ success: false, error: 'Пустые данные формы' });
  }

  const { login: input, password } = req.body;

  if (!input || !password) {
    return res.json({ success: false, error: 'Заполните все поля' });
  }

  db.get(
    `SELECT * FROM users WHERE login = ? OR phone = ?`,
    [input.trim(), input.trim()],
    async (err, user) => {
      if (err) {
        console.error(err);
        return res.json({ success: false, error: 'Ошибка сервера' });
      }
      if (!user) {
        return res.json({ success: false, error: 'Неверный логин/телефон или пароль' });
      }

      const match = await bcrypt.compare(password, user.password);
      if (!match) {
        return res.json({ success: false, error: 'Неверный логин/телефон или пароль' });
      }

      req.session.user = { 
        id: user.id, 
        login: user.login, 
        phone: user.phone,
        role: user.role || 'user'
      };
      res.json({ success: true });
    }
  );
});

// API для проверки статуса входа (для index.html)
app.get('/api/me', (req, res) => {
  if (req.session.user) {
    res.json({ loggedIn: true, user: req.session.user });
  } else {
    res.json({ loggedIn: false });
  }
});

// Выход из аккаунта
app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
});

// API для получения заказа по ID
app.get('/api/order/:id', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const orderId = req.params.id;

  db.get(
    `SELECT * FROM orders WHERE id = ?`,
    [orderId],
    (err, row) => {
      if (err) {
        console.error('Ошибка получения заказа:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      if (!row) {
        return res.status(404).json({ error: 'Заказ не найден' });
      }

      // Парсим JSON items
      const order = {
        ...row,
        items: JSON.parse(row.items)
      };

      res.json({ order });
    }
  );
});

// ================== НОВЫЕ МАРШРУТЫ ДЛЯ ПОЛЬЗОВАТЕЛЬСКОГО ПРОФИЛЯ ==================

// API для получения заказов пользователя
app.get('/api/my-orders', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Не авторизован' });
  }

  const userPhone = req.session.user.phone;

  db.all(
    `SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC`,
    [userPhone],
    (err, rows) => {
      if (err) {
        console.error('Ошибка получения заказов пользователя:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      const orders = rows.map(row => ({
        ...row,
        items: JSON.parse(row.items)
      }));

      res.json({ orders });
    }
  );
});

// API для смены пароля пользователя
app.post('/api/change-password', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Не авторизован' });
  }

  const { oldPassword, newPassword, confirmPassword } = req.body;
  const userId = req.session.user.id;

  if (!oldPassword || !newPassword || !confirmPassword) {
    return res.json({ success: false, error: 'Заполните все поля' });
  }

  if (newPassword !== confirmPassword) {
    return res.json({ success: false, error: 'Новые пароли не совпадают' });
  }

  if (newPassword.length < 6) {
    return res.json({ success: false, error: 'Пароль должен содержать минимум 6 символов' });
  }

  try {
    // Получаем текущего пользователя
    db.get(
      `SELECT * FROM users WHERE id = ?`,
      [userId],
      async (err, user) => {
        if (err || !user) {
          return res.json({ success: false, error: 'Пользователь не найден' });
        }

        // Проверяем старый пароль
        const match = await bcrypt.compare(oldPassword, user.password);
        if (!match) {
          return res.json({ success: false, error: 'Неверный старый пароль' });
        }

        // Хешируем новый пароль
        const hash = await bcrypt.hash(newPassword, 10);

        // Обновляем пароль
        db.run(
          `UPDATE users SET password = ? WHERE id = ?`,
          [hash, userId],
          function(err) {
            if (err) {
              console.error('Ошибка обновления пароля:', err);
              return res.json({ success: false, error: 'Ошибка сервера' });
            }

            res.json({ success: true });
          }
        );
      }
    );
  } catch (e) {
    console.error('Ошибка смены пароля:', e);
    res.json({ success: false, error: 'Ошибка сервера' });
  }
});

// API для получения деталей заказа пользователя
app.get('/api/my-order/:id', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Не авторизован' });
  }

  const orderId = req.params.id;
  const userPhone = req.session.user.phone;

  db.get(
    `SELECT * FROM orders WHERE id = ? AND customer_phone = ?`,
    [orderId, userPhone],
    (err, row) => {
      if (err) {
        console.error('Ошибка получения заказа:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      if (!row) {
        return res.status(404).json({ error: 'Заказ не найден' });
      }

      const order = {
        ...row,
        items: JSON.parse(row.items)
      };

      res.json({ order });
    }
  );
});

// API для удаления уведомления
app.delete('/api/notification/:id', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const notificationId = req.params.id;

  db.run(
    `DELETE FROM notifications WHERE id = ?`,
    [notificationId],
    function(err) {
      if (err) {
        console.error('Ошибка удаления уведомления:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      res.json({ success: true });
    }
  );
});

// API для получения аналитики за период
app.get('/api/analytics', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const { startDate, endDate } = req.query;

  if (!startDate || !endDate) {
    return res.status(400).json({ error: 'Не указан период' });
  }

  // Общая статистика за период
  db.get(
    `SELECT 
      COUNT(*) as total_orders,
      SUM(total_price) as total_revenue,
      AVG(total_price) as avg_order_value
     FROM orders 
     WHERE DATE(created_at) BETWEEN ? AND ?`,
    [startDate, endDate],
    (err, stats) => {
      if (err) {
        console.error('Ошибка получения аналитики:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      // Продажи по дням
      db.all(
        `SELECT 
          DATE(created_at) as date,
          COUNT(*) as order_count,
          SUM(total_price) as daily_revenue
         FROM orders 
         WHERE DATE(created_at) BETWEEN ? AND ?
         GROUP BY DATE(created_at)
         ORDER BY date`,
        [startDate, endDate],
        (err, dailyStats) => {
          if (err) {
            console.error('Ошибка получения ежедневной статистики:', err);
            return res.status(500).json({ error: 'Ошибка сервера' });
          }

          // Популярные товары
          // Это более сложный запрос, так как товары хранятся в JSON
          // Для простоты возьмем последние 100 заказов за период
          db.all(
            `SELECT items FROM orders 
             WHERE DATE(created_at) BETWEEN ? AND ?
             ORDER BY created_at DESC 
             LIMIT 100`,
            [startDate, endDate],
            (err, orderRows) => {
              if (err) {
                console.error('Ошибка получения товаров:', err);
                return res.status(500).json({ error: 'Ошибка сервера' });
              }

              // Анализ популярных товаров
              const itemStats = {};
              orderRows.forEach(row => {
                const items = JSON.parse(row.items);
                items.forEach(item => {
                  if (itemStats[item.name]) {
                    itemStats[item.name].quantity += item.quantity;
                    itemStats[item.name].revenue += item.price * item.quantity;
                  } else {
                    itemStats[item.name] = {
                      quantity: item.quantity,
                      revenue: item.price * item.quantity,
                      price: item.price
                    };
                  }
                });
              });

              // Преобразуем в массив и сортируем
              const popularItems = Object.entries(itemStats)
                .map(([name, stats]) => ({ name, ...stats }))
                .sort((a, b) => b.quantity - a.quantity)
                .slice(0, 10);

              res.json({
                periodStats: stats,
                dailyStats: dailyStats,
                popularItems: popularItems
              });
            }
          );
        }
      );
    }
  );
});

// API для получения количества заказов по часам (для графика)
app.get('/api/orders-by-hour', (req, res) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ запрещен' });
  }

  const today = new Date().toISOString().split('T')[0];

  db.all(
    `SELECT 
      strftime('%H', created_at) as hour,
      COUNT(*) as count
     FROM orders 
     WHERE DATE(created_at) = ?
     GROUP BY strftime('%H', created_at)
     ORDER BY hour`,
    [today],
    (err, rows) => {
      if (err) {
        console.error('Ошибка получения статистики по часам:', err);
        return res.status(500).json({ error: 'Ошибка сервера' });
      }

      // Создаем полный массив часов (0-23)
      const hoursData = Array.from({ length: 24 }, (_, i) => {
        const hour = i.toString().padStart(2, '0');
        const existing = rows.find(r => r.hour === hour);
        return {
          hour: `${hour}:00`,
          count: existing ? existing.count : 0
        };
      });

      res.json({ hoursData });
    }
  );
});

app.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(`Сервер запущен: http://localhost:${PORT}`);
  console.log(`Панель администратора: http://localhost:${PORT}/admin`);
  console.log(`Логин админа: safar`);
  console.log(`Пароль админа: 123456`);
  console.log(`Телефон админа: 928082552`);
  console.log(`=========================================`);
  console.log(`Доступные маршруты:`);
  console.log(`  /                 - Главная страница`);
  console.log(`  /admin            - Панель администратора`);
  console.log(`  /admin-login.html - Вход в админку`);
  console.log(`  /login.html       - Вход пользователя`);
  console.log(`  /register.html    - Регистрация пользователя`);
  console.log(`  /profil.html      - Профиль пользователя`);
  console.log(`=========================================`);
});