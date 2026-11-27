import { useEffect, useMemo, useState } from 'react';

const TASKS_URL = '/api/tasks';
const AUTH_URL = '/api/auth';

const PRIORITIES = {
    0: { label: 'Low', color: '#34d399', background: 'rgba(52, 211, 153, 0.14)' },
    1: { label: 'Medium', color: '#fbbf24', background: 'rgba(251, 191, 36, 0.14)' },
    2: { label: 'High', color: '#f87171', background: 'rgba(248, 113, 113, 0.14)' },
};

const SORT_OPTIONS = {
    alphabetic: 'По алфавиту',
    created: 'По дате создания',
    due: 'По дате дедлайна',
};

const styles = {
    page: {
        minHeight: '100vh',
        boxSizing: 'border-box',
        padding: '32px 20px 56px',
        color: '#e5e7eb',
        background: '#111827',
        fontFamily: 'Inter, system-ui, sans-serif',
    },
    container: { maxWidth: 1120, margin: '0 auto' },
    card: {
        background: '#1f2937',
        border: '1px solid #374151',
        borderRadius: 14,
        boxShadow: '0 12px 30px rgba(0, 0, 0, 0.18)',
    },
    input: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '10px 12px',
        color: '#f3f4f6',
        background: '#111827',
        border: '1px solid #4b5563',
        borderRadius: 8,
        outline: 'none',
    },
    button: {
        padding: '10px 16px',
        color: '#f9fafb',
        background: '#374151',
        border: '1px solid #4b5563',
        borderRadius: 8,
        cursor: 'pointer',
        fontWeight: 600,
    },
};

function formatDate(value, includeTime = true) {
    if (!value) return '';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    return new Intl.DateTimeFormat('ru-RU', includeTime
        ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
        : { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

function toDateTimeLocal(value) {
    const date = value ? new Date(value) : new Date();
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - offset * 60 * 1000);
    return localDate.toISOString().slice(0, 16);
}

function dateKey(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function startOfDay(date) {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
}

function getCalendarDays(weekOffset) {
    const today = startOfDay(new Date());
    today.setDate(today.getDate() + weekOffset * 7);

    return Array.from({ length: 7 }, (_, index) => {
        const day = new Date(today);
        day.setDate(today.getDate() + index);
        return day;
    });
}

export default function App() {
    const [token, setToken] = useState(() => localStorage.getItem('token') || '');
    const [username, setUsername] = useState(() => localStorage.getItem('username') || '');

    const [isRegisterMode, setIsRegisterMode] = useState(false);
    const [authLogin, setAuthLogin] = useState('');
    const [authPassword, setAuthPassword] = useState('');
    const [authMessage, setAuthMessage] = useState('');

    const [tasks, setTasks] = useState([]);
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [pendingTaskId, setPendingTaskId] = useState(null);
    const [completedAtByTaskId, setCompletedAtByTaskId] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('completedAtByTaskId') || '{}');
        } catch {
            return {};
        }
    });
    const [selectedTaskId, setSelectedTaskId] = useState(null);
    const [isTaskEditing, setIsTaskEditing] = useState(false);
    const [editTitle, setEditTitle] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editPriority, setEditPriority] = useState(0);
    const [editDueDate, setEditDueDate] = useState('');

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [taskTitle, setTaskTitle] = useState('');
    const [taskDescription, setTaskDescription] = useState('');
    const [taskPriority, setTaskPriority] = useState(0);
    const [taskDueDate, setTaskDueDate] = useState('');

    const [priorityFilter, setPriorityFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState('created');
    const [view, setView] = useState('list');
    const [weekOffset, setWeekOffset] = useState(0);

    const authHeaders = () => ({
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    });

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        setToken('');
        setUsername('');
        setTasks([]);
    };

    const startEditingTask = (task) => {
        setEditTitle(task.title || '');
        setEditDescription(task.description || '');
        setEditPriority(Number(task.priority ?? 0));
        setEditDueDate(task.dueDate ? toDateTimeLocal(task.dueDate) : '');
        setIsTaskEditing(true);
    };

    const cancelEditingTask = () => {
        setIsTaskEditing(false);
    };

    const fetchTasks = async () => {
        if (!token) return;

        setIsLoading(true);
        try {
            const response = await fetch(TASKS_URL, { headers: authHeaders() });
            if (response.status === 401) {
                logout();
                return false;
            }
            if (!response.ok) throw new Error('Не удалось загрузить задачи.');

            setTasks(await response.json());
            setError('');
        } catch (requestError) {
            if (requestError.name !== 'AbortError') {
                setError(requestError.message || 'Нет связи с сервером.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchTasks();
    }, [token]);

    const handleAuthSubmit = async (event) => {
        event.preventDefault();
        setError('');
        setAuthMessage('');

        const endpoint = isRegisterMode ? `${AUTH_URL}/register` : `${AUTH_URL}/login`;

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: authLogin.trim(), password: authPassword }),
            });

            if (!response.ok) {
                setError((await response.text()) || 'Ошибка авторизации.');
                return;
            }

            if (isRegisterMode) {
                setIsRegisterMode(false);
                setAuthPassword('');
                setAuthMessage('Аккаунт создан. Теперь войдите со своим логином и паролем.');
                return;
            }

            const data = await response.json();
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            setToken(data.token);
            setUsername(data.username);
            setAuthLogin('');
            setAuthPassword('');
        } catch {
            setError('Сервер недоступен.');
        }
    };

    const resetTaskForm = () => {
        setTaskTitle('');
        setTaskDescription('');
        setTaskPriority(0);
        setTaskDueDate('');
    };

    const closeCreateModal = () => {
        setIsCreateOpen(false);
        resetTaskForm();
    };

    const addTimeToDeadline = (hours) => {
        const baseDate = taskDueDate ? new Date(taskDueDate) : new Date();
        baseDate.setHours(baseDate.getHours() + hours);
        setTaskDueDate(toDateTimeLocal(baseDate));
    };

    const handleAdd = async (event) => {
        event.preventDefault();

        if (!taskTitle.trim()) {
            setError('Введите название задачи.');
            return;
        }

        setIsSaving(true);
        setError('');

        try {
            const response = await fetch(TASKS_URL, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({
                    title: taskTitle.trim(),
                    description: taskDescription.trim() || null,
                    priority: Number(taskPriority),
                    dueDate: taskDueDate ? new Date(taskDueDate).toISOString() : null,
                }),
            });

            if (response.status === 401) {
                logout();
                return false;
            }
            if (!response.ok) throw new Error((await response.text()) || 'Не удалось создать задачу.');

            closeCreateModal();
            await fetchTasks();
        } catch (requestError) {
            setError(requestError.message || 'Не удалось создать задачу.');
        } finally {
            setIsSaving(false);
        }
    };

    const updateTask = async (task, changes) => {
        setPendingTaskId(task.id);
        setError('');

        try {
            const response = await fetch(`${TASKS_URL}/${task.id}`, {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify({
                    title: changes.title ?? task.title,
                    description: changes.description ?? task.description,
                    isCompleted: changes.isCompleted ?? task.isCompleted,
                    priority: Number(changes.priority ?? task.priority ?? 0),
                    dueDate: changes.dueDate === undefined ? task.dueDate : changes.dueDate,
                    createdAt: task.createdAt,
                }),
            });

            if (response.status === 401) {
                logout();
                return false;
            }
            if (!response.ok) throw new Error((await response.text()) || 'Не удалось обновить задачу.');

            if (changes.isCompleted !== undefined) {
                setCompletedAtByTaskId((current) => {
                    const next = { ...current };

                    if (changes.isCompleted) {
                        next[task.id] = new Date().toISOString();
                    } else {
                        delete next[task.id];
                    }

                    localStorage.setItem('completedAtByTaskId', JSON.stringify(next));
                    return next;
                });
            }

            await fetchTasks();
            return true;
        } catch (requestError) {
            setError(requestError.message || 'Не удалось обновить задачу.');
            return false;
        } finally {
            setPendingTaskId(null);
        }
    };

    const toggleComplete = (task) => updateTask(task, { isCompleted: !task.isCompleted });

    const saveTaskEdit = async () => {
        if (!selectedTask || !editTitle.trim()) {
            setError('Название задачи не может быть пустым.');
            return;
        }

        const saved = await updateTask(selectedTask, {
            title: editTitle.trim(),
            description: editDescription.trim() || null,
            priority: Number(editPriority),
            dueDate: editDueDate ? new Date(editDueDate).toISOString() : null,
        });

        if (saved) setIsTaskEditing(false);
    };

    const handleDelete = async (task) => {
        if (!window.confirm(`Удалить задачу «${task.title}»?`)) return;

        setPendingTaskId(task.id);
        setError('');
        try {
            const response = await fetch(`${TASKS_URL}/${task.id}`, {
                method: 'DELETE',
                headers: authHeaders(),
            });

            if (response.status === 401) {
                logout();
                return;
            }
            if (!response.ok) throw new Error('Не удалось удалить задачу.');

            setCompletedAtByTaskId((current) => {
                const next = { ...current };
                delete next[task.id];
                localStorage.setItem('completedAtByTaskId', JSON.stringify(next));
                return next;
            });
            setSelectedTaskId(null);
            await fetchTasks();
        } catch (requestError) {
            setError(requestError.message || 'Не удалось удалить задачу.');
        } finally {
            setPendingTaskId(null);
        }
    };

    const visibleTasks = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return tasks
            .filter((task) => priorityFilter === 'all' || Number(task.priority) === Number(priorityFilter))
            .filter((task) => statusFilter === 'all'
                || (statusFilter === 'active' && !task.isCompleted)
                || (statusFilter === 'completed' && task.isCompleted))
            .filter((task) => !normalizedSearch
                || task.title.toLowerCase().includes(normalizedSearch)
                || (task.description || '').toLowerCase().includes(normalizedSearch))
            .sort((first, second) => {
                if (sortBy === 'alphabetic') return first.title.localeCompare(second.title, 'ru');
                if (sortBy === 'due') {
                    if (!first.dueDate) return 1;
                    if (!second.dueDate) return -1;
                    return new Date(first.dueDate) - new Date(second.dueDate);
                }
                return new Date(second.createdAt || 0) - new Date(first.createdAt || 0);
            });
    }, [tasks, priorityFilter, statusFilter, search, sortBy]);

    const calendarDays = useMemo(() => getCalendarDays(weekOffset), [weekOffset]);
    const withoutDeadline = visibleTasks.filter((task) => !task.dueDate);
    const selectedTask = selectedTaskId === null
        ? null
        : tasks.find((task) => task.id === selectedTaskId) || null;

    if (!token) {
        return (
            <main style={styles.page}>
                <div style={{ ...styles.card, maxWidth: 400, margin: '70px auto', padding: 28 }}>
                    <h1 style={{ textAlign: 'center', marginTop: 0 }}>{isRegisterMode ? 'Регистрация' : 'Вход в Task Tracker'}</h1>
                    {error && <div role="alert" style={{ ...styles.alert, marginBottom: 16 }}>{error}</div>}
                    {authMessage && <div style={{ ...styles.alert, color: '#6ee7b7', background: 'rgba(52, 211, 153, .12)', marginBottom: 16 }}>{authMessage}</div>}

                    <form onSubmit={handleAuthSubmit} style={{ display: 'grid', gap: 12 }}>
                        <input aria-label="Логин" placeholder="Логин" value={authLogin} onChange={(event) => setAuthLogin(event.target.value)} required style={styles.input} />
                        <input aria-label="Пароль" type="password" placeholder="Пароль" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required style={styles.input} />
                        <button type="submit" style={{ ...styles.button, background: '#2563eb', borderColor: '#2563eb' }}>{isRegisterMode ? 'Зарегистрироваться' : 'Войти'}</button>
                    </form>

                    <button type="button" onClick={() => { setIsRegisterMode(!isRegisterMode); setError(''); setAuthMessage(''); }} style={{ display: 'block', margin: '18px auto 0', color: '#93c5fd', background: 'none', border: 0, cursor: 'pointer' }}>
                        {isRegisterMode ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'}
                    </button>
                </div>
            </main>
        );
    }

    return (
        <main style={styles.page}>
            <style>{`
                .task-card {
                    transition: border-color 140ms ease, background 140ms ease, transform 140ms ease;
                }
                .task-card:hover,
                .task-card:focus-visible {
                    background: #263548 !important;
                    border-color: #60a5fa !important;
                    outline: none;
                    transform: translateY(-1px);
                }
            `}</style>
            <div style={styles.container}>
                <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 20, marginBottom: 28, flexWrap: 'wrap' }}>
                    <div>
                        <div style={{ color: '#60a5fa', fontSize: 13, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>Workspace</div>
                        <h1 style={{ margin: '4px 0 0', color: '#f9fafb' }}>Мои задачи</h1>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ color: '#9ca3af' }}>Привет, <strong style={{ color: '#e5e7eb' }}>{username}</strong></span>
                        <button type="button" onClick={logout} style={styles.button}>Выйти</button>
                    </div>
                </header>

                {error && <div role="alert" style={{ ...styles.alert, marginBottom: 18 }}>{error}</div>}

                <section style={{ ...styles.card, padding: 18, marginBottom: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <div>
                            <h2 style={{ margin: 0, fontSize: 18 }}>Задачи</h2>
                            <span style={{ color: '#9ca3af', fontSize: 13 }}>{visibleTasks.length} из {tasks.length}</span>
                        </div>
                        <button type="button" onClick={() => setIsCreateOpen(true)} style={{ ...styles.button, background: '#2563eb', borderColor: '#2563eb' }}>＋ Создать задачу</button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 18 }}>
                        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по задачам..." style={styles.input} />
                        <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} style={styles.input}>
                            <option value="all">Все приоритеты</option><option value="0">Low</option><option value="1">Medium</option><option value="2">High</option>
                        </select>
                        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} style={styles.input}>
                            <option value="all">Все статусы</option><option value="active">Активные</option><option value="completed">Выполненные</option>
                        </select>
                        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} style={styles.input}>
                            {Object.entries(SORT_OPTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </div>

                    <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                        <button type="button" onClick={() => setView('list')} style={{ ...styles.button, background: view === 'list' ? '#2563eb' : '#374151', borderColor: view === 'list' ? '#2563eb' : '#4b5563' }}>☷ Список</button>
                        <button type="button" onClick={() => setView('calendar')} style={{ ...styles.button, background: view === 'calendar' ? '#2563eb' : '#374151', borderColor: view === 'calendar' ? '#2563eb' : '#4b5563' }}>▦ Календарь</button>
                    </div>
                </section>

                {isLoading ? <p style={{ color: '#9ca3af' }}>Загрузка задач...</p> : view === 'list' ? (
                    <div style={{ display: 'grid', gap: 10 }}>
                        {visibleTasks.length === 0 && <div style={{ ...styles.card, padding: 32, textAlign: 'center', color: '#9ca3af' }}>Задачи не найдены.</div>}
                        {visibleTasks.map((task) => <TaskCard key={task.id} task={task} pending={pendingTaskId === task.id} onOpen={() => setSelectedTaskId(task.id)} />)}
                    </div>
                ) : (
                    <CalendarView days={calendarDays} tasks={visibleTasks} withoutDeadline={withoutDeadline} pendingTaskId={pendingTaskId} onOpen={(task) => setSelectedTaskId(task.id)} weekOffset={weekOffset} setWeekOffset={setWeekOffset} />
                )}
            </div>

            {isCreateOpen && (
                <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCreateModal(); }} style={styles.modalBackdrop}>
                    <form onSubmit={handleAdd} style={{ ...styles.card, width: 'min(540px, calc(100vw - 32px))', padding: 24 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <h2 style={{ margin: 0 }}>Новая задача</h2>
                            <button type="button" onClick={closeCreateModal} style={styles.iconButton}>×</button>
                        </div>
                        <label style={styles.field}>Название задачи *<input autoFocus value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} required style={styles.input} /></label>
                        <label style={styles.field}>Описание<textarea value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} rows={4} style={{ ...styles.input, resize: 'vertical' }} /></label>
                        <label style={styles.field}>Приоритет<select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)} style={styles.input}><option value={0}>Low</option><option value={1}>Medium</option><option value={2}>High</option></select></label>
                        <label style={styles.field}>Дедлайн<input type="datetime-local" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} style={styles.input} /></label>
                        <DeadlineQuickButtons onChange={setTaskDueDate} value={taskDueDate} />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 24 }}>
                            <button type="button" onClick={closeCreateModal} style={styles.button}>Отмена</button>
                            <button type="submit" disabled={isSaving} style={{ ...styles.button, background: '#2563eb', borderColor: '#2563eb' }}>{isSaving ? 'Сохранение...' : 'Сохранить'}</button>
                        </div>
                    </form>
                </div>
            )}

            {selectedTask && (
                <TaskDetailsModal
                    task={selectedTask}
                    completedAt={selectedTask.completedAt || completedAtByTaskId[selectedTask.id]}
                    pending={pendingTaskId === selectedTask.id}
                    isEditing={isTaskEditing}
                    editTitle={editTitle}
                    editDescription={editDescription}
                    editPriority={editPriority}
                    editDueDate={editDueDate}
                    onEditTitleChange={setEditTitle}
                    onEditDescriptionChange={setEditDescription}
                    onEditPriorityChange={setEditPriority}
                    onEditDueDateChange={setEditDueDate}
                    onStartEditing={() => startEditingTask(selectedTask)}
                    onSaveEdit={saveTaskEdit}
                    onCancelEdit={cancelEditingTask}
                    onToggle={() => toggleComplete(selectedTask)}
                    onDelete={() => handleDelete(selectedTask)}
                    onClose={() => { setSelectedTaskId(null); setIsTaskEditing(false); }}
                />
            )}
        </main>
    );
}

function TaskCard({ task, pending, onOpen }) {
    const priority = PRIORITIES[Number(task.priority)] || PRIORITIES[0];
    const overdue = task.dueDate && new Date(task.dueDate) < new Date() && !task.isCompleted;

    return (
        <article
            className="task-card"
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') onOpen();
            }}
            style={{ ...styles.card, minWidth: 0, padding: 16, cursor: 'pointer', opacity: pending ? 0.65 : 1 }}
        >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ minWidth: 0, overflowWrap: 'anywhere', wordBreak: 'break-word', color: task.isCompleted ? '#6b7280' : '#f3f4f6', textDecoration: task.isCompleted ? 'line-through' : 'none' }}>{task.title}</strong>
                        <span style={{ color: priority.color, background: priority.background, border: `1px solid ${priority.color}55`, borderRadius: 999, padding: '3px 8px', fontSize: 12, fontWeight: 700 }}>{priority.label}</span>
                    </div>
                    {task.description && <p style={{ minWidth: 0, margin: '7px 0', color: '#9ca3af', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{task.description}</p>}
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 9, color: overdue ? '#f87171' : '#9ca3af', fontSize: 13 }}>
                        <span>{task.dueDate ? `${overdue ? 'Просрочено: ' : 'Дедлайн: '}${formatDate(task.dueDate)}` : 'Без дедлайна'}</span>
                        <span>Создано: {formatDate(task.createdAt)}</span>
                    </div>
                </div>
            </div>
        </article>
    );
}

function CalendarView({ days, tasks, withoutDeadline, pendingTaskId, onOpen, weekOffset, setWeekOffset }) {
    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <button type="button" onClick={() => setWeekOffset(weekOffset - 1)} style={styles.button}>Предыдущая неделя</button>
                <strong>{formatDate(days[0], false)} — {formatDate(days[6], false)}</strong>
                <button type="button" onClick={() => setWeekOffset(weekOffset + 1)} style={styles.button}>Следующая неделя</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, overflow: 'hidden', paddingBottom: 8 }}>
                {days.map((day) => {
                    const tasksForDay = tasks.filter((task) => dateKey(task.dueDate) === dateKey(day));
                    return <div key={dateKey(day)} style={{ ...styles.card, minHeight: 180, minWidth: 0, overflow: 'hidden', padding: 10 }}>
                        <div style={{ paddingBottom: 10, marginBottom: 10, color: dateKey(day) === dateKey(new Date()) ? '#60a5fa' : '#d1d5db', borderBottom: '1px solid #374151', fontWeight: 700 }}>{formatDate(day, false)}</div>
                        <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>{tasksForDay.length ? tasksForDay.map((task) => <CalendarTaskCard key={task.id} task={task} pending={pendingTaskId === task.id} onOpen={() => onOpen(task)} />) : <span style={{ color: '#6b7280', fontSize: 13 }}>Нет задач</span>}</div>
                    </div>;
                })}
            </div>
            <section style={{ ...styles.card, padding: 14, marginTop: 12 }}>
                <h3 style={{ margin: '0 0 10px' }}>Бэклог</h3>
                {withoutDeadline.length ? <div style={{ display: 'grid', gap: 8 }}>{withoutDeadline.map((task) => <CalendarTaskCard key={task.id} task={task} pending={pendingTaskId === task.id} onOpen={() => onOpen(task)} />)}</div> : <span style={{ color: '#6b7280' }}>Нет задач без дедлайна</span>}
            </section>
        </div>
    );
}

function CalendarTaskCard({ task, pending, onOpen }) {
    const priority = PRIORITIES[Number(task.priority)] || PRIORITIES[0];
    const deadline = task.dueDate ? new Date(task.dueDate) : null;
    const overdue = deadline && deadline < new Date() && !task.isCompleted;
    const time = deadline && !Number.isNaN(deadline.getTime())
        ? new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(deadline)
        : '—';

    return (
        <article
            className="task-card"
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') onOpen();
            }}
            style={{ ...styles.card, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 145, overflow: 'hidden', padding: 10, cursor: 'pointer', opacity: pending ? 0.65 : 1 }}
        >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 0, marginBottom: 8 }}>
                <span style={{ minWidth: 0, color: overdue ? '#f87171' : '#d1d5db', fontSize: 12, fontWeight: 700 }}>{time}</span>
                <span style={{ flexShrink: 0, color: priority.color, background: priority.background, border: `1px solid ${priority.color}55`, borderRadius: 999, padding: '2px 6px', fontSize: 10, fontWeight: 700 }}>{priority.label}</span>
            </div>
            <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                <strong style={{ display: 'block', minWidth: 0, color: task.isCompleted ? '#6b7280' : '#f3f4f6', textDecoration: task.isCompleted ? 'line-through' : 'none', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{task.title}</strong>
                {task.description && <p style={{ minWidth: 0, margin: '6px 0 0', color: '#9ca3af', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{task.description}</p>}
            </div>
        </article>
    );
}

function DeadlineQuickButtons({ value, onChange }) {
    const shiftDate = (hours) => {
        const baseDate = value ? new Date(value) : new Date();
        baseDate.setHours(baseDate.getHours() + hours);
        onChange(toDateTimeLocal(baseDate));
    };

    const hourButtons = [[-1, '-1ч'], [-2, '-2ч'], [-6, '-6ч'], [1, '+1ч'], [2, '+2ч'], [6, '+6ч']];
    const dayButtons = [[-24, '-1д'], [-48, '-2д'], [-168, '-1нед'], [24, '+1д'], [48, '+2д'], [168, '+1нед']];

    const renderRow = (buttons) => (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {buttons.map(([hours, label]) => (
                <button key={label} type="button" onClick={() => shiftDate(hours)} style={styles.quickButton}>
                    {label}
                </button>
            ))}
        </div>
    );

    return <div style={{ display: 'grid', gap: 6, marginTop: -4 }}>{renderRow(hourButtons)}{renderRow(dayButtons)}</div>;
}

function TaskDetailsModal({
    task,
    completedAt,
    pending,
    isEditing,
    editTitle,
    editDescription,
    editPriority,
    editDueDate,
    onEditTitleChange,
    onEditDescriptionChange,
    onEditPriorityChange,
    onEditDueDateChange,
    onStartEditing,
    onSaveEdit,
    onCancelEdit,
    onToggle,
    onDelete,
    onClose,
}) {
    const priority = PRIORITIES[Number(task.priority)] || PRIORITIES[0];

    return (
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} style={styles.modalBackdrop}>
            <section role="dialog" aria-modal="true" aria-labelledby="task-details-title" style={{ ...styles.card, width: 'min(560px, calc(100vw - 32px))', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
                    <h2 id="task-details-title" style={{ minWidth: 0, margin: 0, color: '#f9fafb', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{isEditing ? 'Изменение задачи' : task.title}</h2>
                    <div style={{ display: 'flex', gap: 6 }}>
                        {!isEditing && <button type="button" onClick={onStartEditing} style={styles.iconButton} aria-label="Изменить задачу" title="Изменить задачу">✎</button>}
                        <button type="button" onClick={onClose} style={styles.iconButton} aria-label="Закрыть">×</button>
                    </div>
                </div>

                {isEditing ? (
                    <div style={{ marginTop: 20 }}>
                        <label style={styles.field}>Название задачи *<input value={editTitle} onChange={(event) => onEditTitleChange(event.target.value)} required style={styles.input} /></label>
                        <label style={styles.field}>Описание<textarea value={editDescription} onChange={(event) => onEditDescriptionChange(event.target.value)} rows={5} style={{ ...styles.input, resize: 'vertical' }} /></label>
                        <label style={styles.field}>Приоритет<select value={editPriority} onChange={(event) => onEditPriorityChange(Number(event.target.value))} style={styles.input}><option value={0}>Low</option><option value={1}>Medium</option><option value={2}>High</option></select></label>
                        <label style={styles.field}>Дедлайн<input type="datetime-local" value={editDueDate} onChange={(event) => onEditDueDateChange(event.target.value)} style={styles.input} /></label>
                        <DeadlineQuickButtons value={editDueDate} onChange={onEditDueDateChange} />
                    </div>
                ) : (
                    <>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
                            <span style={{ color: priority.color, background: priority.background, border: `1px solid ${priority.color}55`, borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700 }}>{priority.label}</span>
                            <span style={{ color: task.isCompleted ? '#6ee7b7' : '#93c5fd', background: task.isCompleted ? 'rgba(52, 211, 153, .12)' : 'rgba(96, 165, 250, .12)', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 700 }}>{task.isCompleted ? 'Выполнена' : 'Активна'}</span>
                        </div>

                        <p style={{ minHeight: 48, margin: '22px 0', color: '#d1d5db', textAlign: 'left', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{task.description || 'Описание отсутствует.'}</p>

                        <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(130px, auto) 1fr', gap: '10px 16px', margin: 0, color: '#9ca3af', fontSize: 14, textAlign: 'left' }}>
                            <dt>Создана</dt><dd style={{ margin: 0, color: '#e5e7eb' }}>{formatDate(task.createdAt) || '—'}</dd>
                            <dt>Дедлайн</dt><dd style={{ margin: 0, color: '#e5e7eb' }}>{formatDate(task.dueDate) || 'Не задан'}</dd>
                            <dt>Выполнена</dt><dd style={{ margin: 0, color: '#e5e7eb' }}>{task.isCompleted ? (formatDate(completedAt) || 'Время недоступно') : '—'}</dd>
                        </dl>
                    </>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap', marginTop: 28 }}>
                    {isEditing ? (
                        <>
                            <button type="button" disabled={pending} onClick={onSaveEdit} style={{ ...styles.button, background: '#2563eb', borderColor: '#2563eb' }}>Сохранить изменения</button>
                            <button type="button" disabled={pending} onClick={onCancelEdit} style={styles.button}>Отмена</button>
                        </>
                    ) : (
                        <>
                            <button type="button" disabled={pending} onClick={onToggle} style={{ ...styles.button, background: '#2563eb', borderColor: '#2563eb' }}>{task.isCompleted ? 'Вернуть в работу' : 'Выполнить задачу'}</button>
                            <button type="button" disabled={pending} onClick={onDelete} style={{ ...styles.button, color: '#fecaca', background: '#991b1b', borderColor: '#b91c1c' }}>Удалить задачу</button>
                            <button type="button" onClick={onClose} style={styles.button}>Закрыть</button>
                        </>
                    )}
                </div>
            </section>
        </div>
    );
}

styles.alert = { padding: 12, color: '#fca5a5', background: 'rgba(248, 113, 113, .12)', border: '1px solid rgba(248, 113, 113, .3)', borderRadius: 8 };
styles.field = { display: 'grid', gap: 7, marginBottom: 14, color: '#d1d5db', fontSize: 14, fontWeight: 600 };
styles.modalBackdrop = { position: 'fixed', inset: 0, zIndex: 10, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(3, 7, 18, .78)' };
styles.iconButton = { color: '#9ca3af', background: 'none', border: 0, fontSize: 28, lineHeight: 1, cursor: 'pointer' };
styles.quickButton = { padding: '6px 9px', color: '#bfdbfe', background: '#1e3a8a', border: '1px solid #2563eb', borderRadius: 6, cursor: 'pointer', fontSize: 12 };
