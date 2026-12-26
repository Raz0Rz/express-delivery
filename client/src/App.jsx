
import { useEffect, useState } from 'react';

import {
  Search,
  RefreshCw,
  Package,
  Truck,
  CheckCircle,
  ArrowUpDown,
  Plus,
  Pencil,
  Trash2,
  X
} from 'lucide-react';

import './App.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const emptyForm = {
  id_client: '',
  id_courier: '',
  id_address: '',
  id_status: '',
  order_date: new Date().toISOString().slice(0, 10),
  cost: '',
  weight: ''
};

function App() {
  const [orders, setOrders] = useState([]);

  const [options, setOptions] = useState({
    clients: [],
    couriers: [],
    addresses: [],
    statuses: []
  });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('Все');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [sortBy, setSortBy] = useState('id_order');
  const [sortDirection, setSortDirection] = useState('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Создание клиента
  const [newClientMode, setNewClientMode] = useState(false);

  const [newClient, setNewClient] = useState({
    full_name: '',
    phone: ''
  });

  const [creatingClient, setCreatingClient] = useState(false);

  // Создание адреса
  const [newAddressMode, setNewAddressMode] = useState(false);

  const [newAddress, setNewAddress] = useState({
    city: '',
    street: '',
    house: ''
  });

  const [creatingAddress, setCreatingAddress] = useState(false);

  // Загрузка заказов
  async function getOrders() {
    try {
      setLoading(true);
      setError('');

      const response = await fetch(`${API}/orders`);

      if (!response.ok) {
        throw new Error('Не удалось загрузить заказы');
      }

      const data = await response.json();
      setOrders(data);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Загрузка данных для форм
  async function getOptions() {
    try {
      const response = await fetch(`${API}/order-options`);

      if (!response.ok) {
        throw new Error('Не удалось загрузить данные для форм');
      }

      const data = await response.json();
      setOptions(data);

    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    getOrders();
    getOptions();
  }, []);

  // Поиск и фильтрация
  const filteredOrders = orders.filter(order => {
    const text = search.toLowerCase();

    const matchesSearch =
      String(order.id_order).includes(text) ||
      String(order.client || '').toLowerCase().includes(text) ||
      String(order.street || '').toLowerCase().includes(text);

    const matchesStatus =
      status === 'Все' || order.status === status;

    return matchesSearch && matchesStatus;
  });

  // Сортировка
  const sortedOrders = [...filteredOrders].sort((a, b) => {
    let first = a[sortBy];
    let second = b[sortBy];

    if (['id_order', 'cost', 'weight'].includes(sortBy)) {
      first = Number(first);
      second = Number(second);

      if (Number.isNaN(first)) first = 0;
      if (Number.isNaN(second)) second = 0;
    } else {
      first = String(first || '').toLowerCase();
      second = String(second || '').toLowerCase();
    }

    if (first < second) {
      return sortDirection === 'asc' ? -1 : 1;
    }

    if (first > second) {
      return sortDirection === 'asc' ? 1 : -1;
    }

    return 0;
  });

  function handleSort(field) {
    if (sortBy === field) {
      setSortDirection(prev =>
        prev === 'asc' ? 'desc' : 'asc'
      );
    } else {
      setSortBy(field);
      setSortDirection('asc');
    }
  }

  function renderSortButton(field, label) {
    const active = sortBy === field;

    return (
      <button
        className={`sort-button ${active ? 'active' : ''}`}
        onClick={() => handleSort(field)}
      >
        {label}

        <span>
          {active
            ? sortDirection === 'asc' ? '↑' : '↓'
            : <ArrowUpDown size={12} />
          }
        </span>
      </button>
    );
  }

  // Сброс дополнительных форм
  function resetAdditionalForms() {
    setNewClientMode(false);
    setNewAddressMode(false);

    setNewClient({
      full_name: '',
      phone: ''
    });

    setNewAddress({
      city: '',
      street: '',
      house: ''
    });

    setCreatingClient(false);
    setCreatingAddress(false);
    setFormError('');
  }

  // Открытие формы добавления
  function openAddModal() {
    setEditingId(null);
    setForm({ ...emptyForm });

    resetAdditionalForms();
    setModalOpen(true);
  }

  // Открытие формы редактирования
  function openEditModal(order) {
    setEditingId(order.id_order);

    setForm({
      id_client: String(order.id_client),
      id_courier: order.id_courier
        ? String(order.id_courier)
        : '',
      id_address: String(order.id_address),
      id_status: String(order.id_status),
      order_date: String(order.order_date).slice(0, 10),
      cost: String(order.cost),
      weight: String(order.weight)
    });

    resetAdditionalForms();
    setModalOpen(true);
  }

  function closeModal() {
    if (saving || creatingClient || creatingAddress) return;

    setModalOpen(false);
    setEditingId(null);
    resetAdditionalForms();
  }

  // Изменение полей заказа
  function handleChange(e) {
    const { name, value } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: value
    }));
  }

  // Создание нового клиента
  async function createClient() {
    setFormError('');

    if (
      !newClient.full_name.trim() ||
      !newClient.phone.trim()
    ) {
      setFormError('Укажите ФИО и телефон клиента');
      return;
    }

    try {
      setCreatingClient(true);

      const response = await fetch(`${API}/clients`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newClient)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Ошибка создания клиента');
      }

      setOptions(prev => ({
        ...prev,
        clients: [...prev.clients, data.client]
      }));

      setForm(prev => ({
        ...prev,
        id_client: String(data.client.id_client)
      }));

      setNewClient({
        full_name: '',
        phone: ''
      });

      setNewClientMode(false);
      setFormError('');

    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreatingClient(false);
    }
  }

  // Создание нового адреса
  async function createAddress() {
    setFormError('');

    if (
      !newAddress.city.trim() ||
      !newAddress.street.trim() ||
      !newAddress.house.trim()
    ) {
      setFormError('Заполните все поля адреса');
      return;
    }

    try {
      setCreatingAddress(true);

      const response = await fetch(`${API}/addresses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newAddress)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Ошибка создания адреса');
      }

      setOptions(prev => ({
        ...prev,
        addresses: [...prev.addresses, data.address]
      }));

      setForm(prev => ({
        ...prev,
        id_address: String(data.address.id_address)
      }));

      setNewAddress({
        city: '',
        street: '',
        house: ''
      });

      setNewAddressMode(false);
      setFormError('');

    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreatingAddress(false);
    }
  }

  // Добавление или редактирование заказа
  async function saveOrder(e) {
    e.preventDefault();
    setFormError('');

    if (
      !form.id_client ||
      !form.id_address ||
      !form.id_status ||
      !form.order_date ||
      form.cost === '' ||
      form.weight === '' ||
      !Number.isFinite(Number(form.cost)) ||
      !Number.isFinite(Number(form.weight)) ||
      Number(form.cost) < 0 ||
      Number(form.weight) < 0
    ) {
      setFormError('Проверьте правильность заполнения всех полей');
      return;
    }

    const payload = {
      ...form,
      id_client: Number(form.id_client),
      id_courier: form.id_courier
        ? Number(form.id_courier)
        : null,
      id_address: Number(form.id_address),
      id_status: Number(form.id_status),
      cost: Number(form.cost),
      weight: Number(form.weight)
    };

    try {
      setSaving(true);

      const url = editingId
        ? `${API}/orders/${editingId}`
        : `${API}/orders`;

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Ошибка сохранения заказа');
      }

      setModalOpen(false);
      setEditingId(null);
      resetAdditionalForms();

      await getOrders();

    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Удаление заказа
  async function deleteOrder(order) {
    const confirmed = window.confirm(
      `Удалить заказ №${order.id_order}? Это действие нельзя отменить.`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API}/orders/${order.id_order}`,
        {
          method: 'DELETE'
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Не удалось удалить заказ');
      }

      await getOrders();

    } catch (err) {
      alert(err.message);
    }
  }

  const delivered = orders.filter(
    order => order.status === 'Доставлен'
  ).length;

  const inProgress = orders.filter(
    order => order.status === 'В пути'
  ).length;

  function formatDate(date) {
    if (!date) return '—';

    const datePart = String(date).slice(0, 10);
    const [year, month, day] = datePart.split('-');

    if (!year || !month || !day) return '—';

    return `${day}.${month}.${year}`;
  }

  function formatPrice(price) {
    return Number(price).toLocaleString('ru-RU') + ' ₽';
  }

  return (
    <div className="container">

      {/* Шапка */}
      <header className="header">

        <div>
          <h1>Express Delivery</h1>
          <p>Система управления экспресс-доставкой</p>
        </div>

        <button
          className="refresh-btn"
          onClick={getOrders}
          disabled={loading}
        >
          <RefreshCw
            size={17}
            className={loading ? 'spinning' : ''}
          />

          {loading ? 'Загрузка...' : 'Обновить'}
        </button>

      </header>

      <main>

        {/* Статистика */}
        <section className="statistics">

          <div className="stat-card">
            <Package size={23} />

            <div>
              <span>Всего заказов</span>
              <strong>{orders.length}</strong>
            </div>
          </div>

          <div className="stat-card">
            <CheckCircle size={23} />

            <div>
              <span>Доставлено</span>
              <strong>{delivered}</strong>
            </div>
          </div>

          <div className="stat-card">
            <Truck size={23} />

            <div>
              <span>В пути</span>
              <strong>{inProgress}</strong>
            </div>
          </div>

        </section>

        {/* Таблица заказов */}
        <section className="orders">

          <div className="orders-heading">

            <div>
              <h2>Заказы</h2>
              <p>Список заказов из базы данных</p>
            </div>

            <span className="records-count">
              {filteredOrders.length} записей
            </span>

          </div>

          {/* Поиск и добавление */}
          <div className="toolbar">

            <div className="filters">

              <div className="search">
                <Search size={18} />

                <input
                  type="text"
                  placeholder="Поиск по номеру, клиенту или улице..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
              >
                <option value="Все">Все статусы</option>

                {options.statuses.map(item => (
                  <option
                    key={item.id_status}
                    value={item.name}
                  >
                    {item.name}
                  </option>
                ))}

              </select>

            </div>

            <button
              className="add-btn"
              onClick={openAddModal}
            >
              <Plus size={18} />
              Добавить заказ
            </button>

          </div>

          {error && (
            <div className="error">
              <span>{error}</span>

              <button onClick={() => {
                getOrders();
                getOptions();
              }}>
                Повторить
              </button>
            </div>
          )}

          {/* Таблица */}
          <div className="table-container">

            <table>

              <thead>
                <tr>
                  <th>{renderSortButton('id_order', '№ заказа')}</th>
                  <th>Дата</th>
                  <th>Клиент</th>
                  <th>Адрес доставки</th>
                  <th>Курьер</th>
                  <th>{renderSortButton('weight', 'Вес')}</th>
                  <th>{renderSortButton('cost', 'Стоимость')}</th>
                  <th>{renderSortButton('status', 'Статус')}</th>
                  <th>Действия</th>
                </tr>
              </thead>

              <tbody>

                {loading ? (
                  <tr>
                    <td colSpan="9" className="empty">
                      Загрузка заказов...
                    </td>
                  </tr>
                ) : sortedOrders.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="empty">
                      Заказы не найдены
                    </td>
                  </tr>
                ) : (

                  sortedOrders.map(order => (
                    <tr key={order.id_order}>

                      <td className="order-id">
                        #{order.id_order}
                      </td>

                      <td>{formatDate(order.order_date)}</td>

                      <td>{order.client}</td>

                      <td>
                        {order.city}, {order.street}, {order.house}
                      </td>

                      <td>
                        {order.courier || 'Не назначен'}
                      </td>

                      <td>{order.weight} кг</td>

                      <td className="price">
                        {formatPrice(order.cost)}
                      </td>

                      <td>
                        <span
                          className={`status ${getStatusClass(order.status)}`}
                        >
                          {order.status}
                        </span>
                      </td>

                      <td>
                        <div className="action-buttons">

                          <button
                            className="edit-btn"
                            title="Редактировать"
                            onClick={() => openEditModal(order)}
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            className="delete-btn"
                            title="Удалить"
                            onClick={() => deleteOrder(order)}
                          >
                            <Trash2 size={16} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  ))

                )}

              </tbody>

            </table>

          </div>

        </section>

      </main>

      <footer>
        Express Delivery · Система управления заказами
      </footer>

      {/* Модальное окно */}
      {modalOpen && (

        <div
          className="modal-overlay"
          onMouseDown={e => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >

          <div className="modal">

            <div className="modal-header">

              <div>
                <h2>
                  {editingId
                    ? 'Редактирование заказа'
                    : 'Новый заказ'}
                </h2>

                <p>
                  {editingId
                    ? `Изменение заказа №${editingId}`
                    : 'Заполните данные нового заказа'}
                </p>
              </div>

              <button
                type="button"
                className="close-btn"
                onClick={closeModal}
                disabled={saving || creatingClient || creatingAddress}
              >
                <X size={21} />
              </button>

            </div>

            <form onSubmit={saveOrder}>

              <div className="modal-body">

                {/* Клиент */}
                <div className="form-group">

                  <div className="field-heading">
                    <label>Клиент *</label>

                    <button
                      type="button"
                      className="add-small-btn"
                      onClick={() => {
                        setNewClientMode(!newClientMode);
                        setFormError('');
                      }}
                    >
                      <Plus size={14} />
                      Новый клиент
                    </button>
                  </div>

                  {!newClientMode ? (

                    <select
                      name="id_client"
                      value={form.id_client}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Выберите клиента</option>

                      {options.clients.map(item => (
                        <option
                          key={item.id_client}
                          value={item.id_client}
                        >
                          {item.full_name} — {item.phone}
                        </option>
                      ))}

                    </select>

                  ) : (

                    <div className="nested-form">

                      <input
                        type="text"
                        placeholder="ФИО нового клиента"
                        value={newClient.full_name}
                        onChange={e => setNewClient(prev => ({
                          ...prev,
                          full_name: e.target.value
                        }))}
                      />

                      <input
                        type="tel"
                        placeholder="Телефон клиента"
                        value={newClient.phone}
                        onChange={e => setNewClient(prev => ({
                          ...prev,
                          phone: e.target.value
                        }))}
                      />

                      <div className="nested-actions">

                        <button
                          type="button"
                          className="cancel-small-btn"
                          onClick={() => {
                            setNewClientMode(false);
                            setNewClient({
                              full_name: '',
                              phone: ''
                            });
                          }}
                        >
                          Отмена
                        </button>

                        <button
                          type="button"
                          className="confirm-small-btn"
                          onClick={createClient}
                          disabled={creatingClient}
                        >
                          {creatingClient
                            ? 'Добавление...'
                            : 'Добавить клиента'}
                        </button>

                      </div>

                    </div>

                  )}

                </div>

                {/* Адрес */}
                <div className="form-group">

                  <div className="field-heading">
                    <label>Адрес доставки *</label>

                    <button
                      type="button"
                      className="add-small-btn"
                      onClick={() => {
                        setNewAddressMode(!newAddressMode);
                        setFormError('');
                      }}
                    >
                      <Plus size={14} />
                      Новый адрес
                    </button>
                  </div>

                  {!newAddressMode ? (

                    <select
                      name="id_address"
                      value={form.id_address}
                      onChange={handleChange}
                      required
                    >
                      <option value="">Выберите адрес</option>

                      {options.addresses.map(item => (
                        <option
                          key={item.id_address}
                          value={item.id_address}
                        >
                          {item.city}, {item.street}, {item.house}
                        </option>
                      ))}

                    </select>

                  ) : (

                    <div className="nested-form">

                      <input
                        type="text"
                        placeholder="Город"
                        value={newAddress.city}
                        onChange={e => setNewAddress(prev => ({
                          ...prev,
                          city: e.target.value
                        }))}
                      />

                      <input
                        type="text"
                        placeholder="Улица"
                        value={newAddress.street}
                        onChange={e => setNewAddress(prev => ({
                          ...prev,
                          street: e.target.value
                        }))}
                      />

                      <input
                        type="text"
                        placeholder="Номер дома"
                        value={newAddress.house}
                        onChange={e => setNewAddress(prev => ({
                          ...prev,
                          house: e.target.value
                        }))}
                      />

                      <div className="nested-actions">

                        <button
                          type="button"
                          className="cancel-small-btn"
                          onClick={() => {
                            setNewAddressMode(false);
                            setNewAddress({
                              city: '',
                              street: '',
                              house: ''
                            });
                          }}
                        >
                          Отмена
                        </button>

                        <button
                          type="button"
                          className="confirm-small-btn"
                          onClick={createAddress}
                          disabled={creatingAddress}
                        >
                          {creatingAddress
                            ? 'Добавление...'
                            : 'Добавить адрес'}
                        </button>

                      </div>

                    </div>

                  )}

                </div>

                {/* Курьер */}
                <div className="form-group">
                  <label>Курьер</label>

                  <select
                    name="id_courier"
                    value={form.id_courier}
                    onChange={handleChange}
                  >
                    <option value="">Не назначен</option>

                    {options.couriers.map(item => (
                      <option
                        key={item.id_courier}
                        value={item.id_courier}
                      >
                        {item.full_name}
                      </option>
                    ))}

                  </select>
                </div>

                {/* Статус */}
                <div className="form-group">
                  <label>Статус *</label>

                  <select
                    name="id_status"
                    value={form.id_status}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Выберите статус</option>

                    {options.statuses.map(item => (
                      <option
                        key={item.id_status}
                        value={item.id_status}
                      >
                        {item.name}
                      </option>
                    ))}

                  </select>
                </div>

                {/* Дата и вес */}
                <div className="form-row">

                  <div className="form-group">
                    <label>Дата заказа *</label>

                    <input
                      type="date"
                      name="order_date"
                      value={form.order_date}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Вес (кг) *</label>

                    <input
                      type="number"
                      name="weight"
                      min="0"
                      step="0.01"
                      placeholder="Например, 2.5"
                      value={form.weight}
                      onChange={handleChange}
                      required
                    />
                  </div>

                </div>

                {/* Стоимость */}
                <div className="form-group">
                  <label>Стоимость (₽) *</label>

                  <input
                    type="number"
                    name="cost"
                    min="0"
                    step="0.01"
                    placeholder="Введите стоимость"
                    value={form.cost}
                    onChange={handleChange}
                    required
                  />
                </div>

                {formError && (
                  <div className="form-error">
                    {formError}
                  </div>
                )}

              </div>

              {/* Кнопки */}
              <div className="modal-footer">

                <button
                  type="button"
                  className="cancel-btn"
                  onClick={closeModal}
                  disabled={saving || creatingClient || creatingAddress}
                >
                  Отмена
                </button>

                <button
                  type="submit"
                  className="save-btn"
                  disabled={
                    saving ||
                    creatingClient ||
                    creatingAddress ||
                    newClientMode ||
                    newAddressMode
                  }
                >
                  {saving
                    ? 'Сохранение...'
                    : editingId
                      ? 'Сохранить изменения'
                      : 'Добавить заказ'}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}

// Оформление статусов
function getStatusClass(status) {
  switch (status) {
    case 'Доставлен':
      return 'delivered';

    case 'В пути':
      return 'in-progress';

    case 'Принят в обработку':
      return 'processing';

    default:
      return 'new';
  }
}

export default App;
