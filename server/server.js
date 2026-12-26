
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 5000;

// Настройки
app.use(cors());
app.use(express.json());

// Подключение к PostgreSQL
const db = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL
        ? { rejectUnauthorized: false }
        : false,
    max: 5
});

console.log('DATABASE_URL задана:', Boolean(process.env.DATABASE_URL));
console.log('DATABASE_URL начинается с postgresql:', 
    process.env.DATABASE_URL?.startsWith('postgresql://')
);

// Проверка подключения
db.on('error', (error) => {
    console.error('Ошибка PostgreSQL:', error);
});

// Проверка ID
function isPositiveId(value) {
    return Number.isInteger(Number(value)) && Number(value) > 0;
}

// Проверка числовых значений
function isValidNumber(value) {
    return value !== undefined &&
        value !== null &&
        value !== '' &&
        Number.isFinite(Number(value)) &&
        Number(value) >= 0;
}

// Проверка сервера и БД
app.get('/api/health', async (req, res) => {
    try {
        await db.query('SELECT NOW()');

        res.json({
            success: true,
            message: 'Подключение к PostgreSQL успешно!'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: 'Ошибка подключения к базе данных'
        });
    }
});

// Получение всех заказов
app.get('/api/orders', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                o.id_order,
                o.order_date,
                o.cost,
                c.full_name AS client,
                c.phone AS client_phone,
                cr.full_name AS courier,
                a.city,
                a.street,
                a.house,
                s.name AS status,
                sh.weight,
                o.id_client,
                o.id_courier,
                o.id_address,
                o.id_status
            FROM orders o
            JOIN clients c
                ON c.id_client = o.id_client
            LEFT JOIN couriers cr
                ON cr.id_courier = o.id_courier
            JOIN addresses a
                ON a.id_address = o.id_address
            JOIN delivery_statuses s
                ON s.id_status = o.id_status
            JOIN shipments sh
                ON sh.id_order = o.id_order
            ORDER BY o.id_order DESC;
        `);

        res.json(result.rows);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Не удалось получить заказы'
        });
    }
});

// Получение данных для форм
app.get('/api/order-options', async (req, res) => {
    try {
        const [clients, couriers, addresses, statuses] =
            await Promise.all([
                db.query(`
                    SELECT id_client, full_name, phone
                    FROM clients
                    ORDER BY full_name
                `),
                db.query(`
                    SELECT id_courier, full_name
                    FROM couriers
                    ORDER BY full_name
                `),
                db.query(`
                    SELECT id_address, city, street, house
                    FROM addresses
                    ORDER BY city, street
                `),
                db.query(`
                    SELECT id_status, name
                    FROM delivery_statuses
                    ORDER BY id_status
                `)
            ]);

        res.json({
            clients: clients.rows,
            couriers: couriers.rows,
            addresses: addresses.rows,
            statuses: statuses.rows
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Не удалось получить данные для формы'
        });
    }
});

// Добавление клиента
app.post('/api/clients', async (req, res) => {
    const { full_name, phone } = req.body;

    if (
        !full_name ||
        !String(full_name).trim() ||
        !phone ||
        !String(phone).trim()
    ) {
        return res.status(400).json({
            message: 'Укажите ФИО и телефон клиента'
        });
    }

    try {
        const result = await db.query(`
            INSERT INTO clients (full_name, phone)
            VALUES ($1, $2)
            RETURNING id_client, full_name, phone
        `, [
            String(full_name).trim(),
            String(phone).trim()
        ]);

        res.status(201).json({
            success: true,
            message: 'Клиент успешно добавлен',
            client: result.rows[0]
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Не удалось добавить клиента'
        });
    }
});

// Добавление адреса
app.post('/api/addresses', async (req, res) => {
    const { city, street, house } = req.body;

    if (
        !city || !String(city).trim() ||
        !street || !String(street).trim() ||
        !house || !String(house).trim()
    ) {
        return res.status(400).json({
            message: 'Заполните город, улицу и номер дома'
        });
    }

    try {
        const result = await db.query(`
            INSERT INTO addresses (city, street, house)
            VALUES ($1, $2, $3)
            RETURNING id_address, city, street, house
        `, [
            String(city).trim(),
            String(street).trim(),
            String(house).trim()
        ]);

        res.status(201).json({
            success: true,
            message: 'Адрес успешно добавлен',
            address: result.rows[0]
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: 'Не удалось добавить адрес'
        });
    }
});

// Добавление заказа
app.post('/api/orders', async (req, res) => {
    const {
        id_client,
        id_courier,
        id_address,
        id_status,
        order_date,
        cost,
        weight
    } = req.body;

    if (
        !isPositiveId(id_client) ||
        !isPositiveId(id_address) ||
        !isPositiveId(id_status) ||
        (
            id_courier !== null &&
            id_courier !== undefined &&
            id_courier !== '' &&
            !isPositiveId(id_courier)
        ) ||
        !isValidNumber(cost) ||
        !isValidNumber(weight)
    ) {
        return res.status(400).json({
            message: 'Проверьте правильность заполнения полей'
        });
    }

    let client;

    try {
        client = await db.connect();

        await client.query('BEGIN');

        const orderResult = await client.query(`
            INSERT INTO orders (
                id_client,
                id_courier,
                id_address,
                id_status,
                order_date,
                cost
            )
            VALUES (
                $1, $2, $3, $4,
                COALESCE($5::date, CURRENT_DATE),
                $6
            )
            RETURNING id_order
        `, [
            Number(id_client),
            id_courier ? Number(id_courier) : null,
            Number(id_address),
            Number(id_status),
            order_date || null,
            Number(cost)
        ]);

        const newOrderId = orderResult.rows[0].id_order;

        await client.query(`
            INSERT INTO shipments (id_order, weight)
            VALUES ($1, $2)
        `, [
            newOrderId,
            Number(weight)
        ]);

        await client.query('COMMIT');

        res.status(201).json({
            success: true,
            message: 'Заказ успешно добавлен',
            id_order: newOrderId
        });
    } catch (error) {
        if (client) {
            await client.query('ROLLBACK');
        }

        console.error(error);

        res.status(500).json({
            message: 'Не удалось добавить заказ'
        });
    } finally {
        if (client) client.release();
    }
});

// Редактирование заказа
app.put('/api/orders/:id', async (req, res) => {
    const id = Number(req.params.id);

    const {
        id_client,
        id_courier,
        id_address,
        id_status,
        order_date,
        cost,
        weight
    } = req.body;

    if (
        !isPositiveId(id) ||
        !isPositiveId(id_client) ||
        !isPositiveId(id_address) ||
        !isPositiveId(id_status) ||
        !order_date ||
        (
            id_courier !== null &&
            id_courier !== undefined &&
            id_courier !== '' &&
            !isPositiveId(id_courier)
        ) ||
        !isValidNumber(cost) ||
        !isValidNumber(weight)
    ) {
        return res.status(400).json({
            message: 'Проверьте правильность заполнения полей'
        });
    }

    let client;

    try {
        client = await db.connect();

        await client.query('BEGIN');

        const result = await client.query(`
            UPDATE orders
            SET
                id_client = $1,
                id_courier = $2,
                id_address = $3,
                id_status = $4,
                order_date = $5,
                cost = $6
            WHERE id_order = $7
            RETURNING id_order
        `, [
            Number(id_client),
            id_courier ? Number(id_courier) : null,
            Number(id_address),
            Number(id_status),
            order_date,
            Number(cost),
            id
        ]);

        if (result.rowCount === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                message: 'Заказ не найден'
            });
        }

        const shipmentResult = await client.query(`
            UPDATE shipments
            SET weight = $1
            WHERE id_order = $2
        `, [
            Number(weight),
            id
        ]);

        if (shipmentResult.rowCount === 0) {
            throw new Error('Отправление для заказа не найдено');
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Заказ успешно изменён'
        });
    } catch (error) {
        if (client) {
            await client.query('ROLLBACK');
        }

        console.error(error);

        res.status(500).json({
            message: 'Не удалось изменить заказ'
        });
    } finally {
        if (client) client.release();
    }
});

// Удаление заказа
app.delete('/api/orders/:id', async (req, res) => {
    const id = Number(req.params.id);

    if (!isPositiveId(id)) {
        return res.status(400).json({
            message: 'Некорректный номер заказа'
        });
    }

    let client;

    try {
        client = await db.connect();

        await client.query('BEGIN');

        const order = await client.query(`
            SELECT id_order
            FROM orders
            WHERE id_order = $1
            FOR UPDATE
        `, [id]);

        if (order.rowCount === 0) {
            await client.query('ROLLBACK');

            return res.status(404).json({
                message: 'Заказ не найден'
            });
        }

        await client.query(`
            DELETE FROM shipments
            WHERE id_order = $1
        `, [id]);

        await client.query(`
            DELETE FROM orders
            WHERE id_order = $1
        `, [id]);

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Заказ успешно удалён'
        });
    } catch (error) {
        if (client) {
            await client.query('ROLLBACK');
        }

        console.error(error);

        res.status(500).json({
            message: 'Не удалось удалить заказ'
        });
    } finally {
        if (client) client.release();
    }
});

// Запуск сервера
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Сервер запущен на порту ${PORT}`);
});
