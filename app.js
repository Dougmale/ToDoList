// Инициализация Supabase
const SUPABASE_URL = 'https://drqldczzvezijcxyodro.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_RSi4JdJ6ivtSNAo_PtnQCQ_vMfZTOsL';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentTaskId = null;
let overdueTaskId = null;

// Загрузка задач при старте
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    // Проверка просроченных задач каждые минуту
    setInterval(checkOverdueTasks, 60000);
});

// Расчет приоритета
function calculatePriority(deadline, importance) {
    if (!deadline) {
        if (importance <= 2) return 'low';
        if (importance >= 4) return 'medium';
        return 'low';
    }

    const now = new Date();
    const deadlineDate = new Date(deadline);
    const diffTime = deadlineDate - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'high'; // Просрочено
    if (diffDays <= 2 || importance >= 4) return 'high';
    if (diffDays <= 7 || importance >= 3) return 'medium';
    return 'low';
}

// Определение статуса (цвета точки)
function getStatus(deadline, completed) {
    if (completed) return 'completed';
    if (!deadline) return 'normal';
    
    const now = new Date();
    const deadlineDate = new Date(deadline);
    const diffTime = deadlineDate - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'overdue';
    if (diffDays <= 3) return 'soon';
    return 'normal';
}

// Загрузка задач
async function loadTasks() {
    const { data, error } = await supabaseClient
        .from('tasks')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error loading tasks:', error);
        return;
    }

    renderTasks(data);
    checkOverdueTasks();
}

// Отрисовка задач
function renderTasks(tasks) {
    const taskList = document.getElementById('taskList');
    taskList.innerHTML = '';

    tasks.forEach(task => {
        const priority = calculatePriority(task.deadline, task.importance);
        const status = getStatus(task.deadline, task.completed);
        
        const card = document.createElement('div');
        card.className = 'task-card';
        card.onclick = (e) => {
            if (!e.target.closest('.action-btn')) {
                viewTask(task);
            }
        };

        const dateStr = task.deadline ? new Date(task.deadline).toLocaleDateString('ru-RU') : 'Нет дедлайна';
        
        card.innerHTML = `
            <div class="task-left">
                <div class="status-dot status-${status}"></div>
                <div class="task-info">
                    <div class="task-title">
                        ${task.title}
                        <span class="task-priority priority-${priority}">
                            ${priority === 'high' ? 'ВЫСОКИЙ' : priority === 'medium' ? 'СРЕДНИЙ' : 'НИЗКИЙ'}
                        </span>
                    </div>
                    <div class="task-date">${dateStr}</div>
                </div>
            </div>
            <div class="task-actions">
                <button class="action-btn complete-btn-action" onclick="completeTask('${task.id}')" title="Выполнено">
                    ✓
                </button>
                <button class="action-btn delete-btn-action" onclick="deleteTask('${task.id}')" title="Удалить">
                    ✕
                </button>
            </div>
        `;

        taskList.appendChild(card);
    });
}

// Открытие модального окна добавления
function openAddModal() {
    currentTaskId = null;
    document.getElementById('modalTitle').textContent = 'Новая задача';
    document.getElementById('taskForm').reset();
    document.getElementById('taskModal').style.display = 'block';
}

// Закрытие модального окна
function closeModal() {
    document.getElementById('taskModal').style.display = 'none';
}

// Сохранение задачи
async function saveTask(event) {
    event.preventDefault();

    const taskData = {
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDescription').value,
        deadline: document.getElementById('taskDeadline').value || null,
        importance: parseInt(document.getElementById('taskImportance').value)
    };

    if (currentTaskId) {
        // Обновление
        const { error } = await supabaseClient
            .from('tasks')
            .update(taskData)
            .eq('id', currentTaskId);
        
        if (error) console.error('Error updating task:', error);
    } else {
        // Создание
        const { error } = await supabaseClient
            .from('tasks')
            .insert([taskData]);
        
        if (error) console.error('Error creating task:', error);
    }

    closeModal();
    loadTasks();
}

// Просмотр задачи
function viewTask(task) {
    currentTaskId = task.id;
    const dateStr = task.deadline ? new Date(task.deadline).toLocaleString('ru-RU') : 'Нет дедлайна';
    const priority = calculatePriority(task.deadline, task.importance);
    
    document.getElementById('viewContent').innerHTML = `
        <h2>${task.title}</h2>
        <div class="view-meta">
            <p><strong>Приоритет:</strong> ${priority.toUpperCase()}</p>
            <p><strong>Важность:</strong> ${task.importance}/5</p>
            <p><strong>Дедлайн:</strong> ${dateStr}</p>
            <p><strong>Статус:</strong> ${task.completed ? '✓ Выполнено' : '○ В процессе'}</p>
        </div>
        <div class="view-description">${task.description || 'Нет описания'}</div>
    `;
    
    document.getElementById('viewModal').style.display = 'block';
}

function closeViewModal() {
    document.getElementById('viewModal').style.display = 'none';
}

// Выполнение задачи
async function completeTask(id) {
    const { error } = await supabaseClient
        .from('tasks')
        .update({ completed: true })
        .eq('id', id);
    
    if (error) console.error('Error completing task:', error);
    loadTasks();
}

async function completeCurrentTask() {
    if (currentTaskId) {
        await completeTask(currentTaskId);
        closeViewModal();
    }
}

// Удаление задачи
async function deleteTask(id) {
    if (confirm('Удалить задачу?')) {
        const { error } = await supabaseClient
            .from('tasks')
            .delete()
            .eq('id', id);
        
        if (error) console.error('Error deleting task:', error);
        loadTasks();
    }
}

// Редактирование задачи
async function editCurrentTask() {
    closeViewModal();
    
    const { data, error } = await supabaseClient
        .from('tasks')
        .select('*')
        .eq('id', currentTaskId)
        .single();
    
    if (error) {
        console.error('Error loading task:', error);
        return;
    }

    currentTaskId = data.id;
    document.getElementById('modalTitle').textContent = 'Редактировать задачу';
    document.getElementById('taskTitle').value = data.title;
    document.getElementById('taskDescription').value = data.description || '';
    document.getElementById('taskDeadline').value = data.deadline ? data.deadline.slice(0, 16) : '';
    document.getElementById('taskImportance').value = data.importance;
    document.getElementById('importanceValue').textContent = data.importance;
    
    document.getElementById('taskModal').style.display = 'block';
}

// Проверка просроченных задач
async function checkOverdueTasks() {
    const now = new Date().toISOString();
    
    const { data, error } = await supabaseClient
        .from('tasks')
        .select('*')
        .lt('deadline', now)
        .eq('completed', false);
    
    if (error) {
        console.error('Error checking overdue:', error);
        return;
    }

    if (data && data.length > 0) {
        // Показываем первую просроченную задачу
        overdueTaskId = data[0].id;
        document.getElementById('overdueTaskTitle').textContent = data[0].title;
        document.getElementById('overdueModal').style.display = 'block';
    }
}

function handleOverdueComplete() {
    if (overdueTaskId) {
        completeTask(overdueTaskId);
        document.getElementById('overdueModal').style.display = 'none';
    }
}

function handleOverduePostpone() {
    document.getElementById('overdueModal').style.display = 'none';
    
    // Открываем редактирование для установки нового дедлайна
    editCurrentTaskFromOverdue();
}

async function editCurrentTaskFromOverdue() {
    const { data, error } = await supabaseClient
        .from('tasks')
        .select('*')
        .eq('id', overdueTaskId)
        .single();
    
    if (error) {
        console.error('Error loading task:', error);
        return;
    }

    currentTaskId = data.id;
    document.getElementById('modalTitle').textContent = 'Новый дедлайн для: ' + data.title;
    document.getElementById('taskTitle').value = data.title;
    document.getElementById('taskDescription').value = data.description || '';
    document.getElementById('taskDeadline').value = ''; // Сбрасываем дедлайн для выбора нового
    document.getElementById('taskImportance').value = data.importance;
    document.getElementById('importanceValue').textContent = data.importance;
    
    document.getElementById('taskModal').style.display = 'block';
    overdueTaskId = null;
}

// Закрытие модалок при клике вне их
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}