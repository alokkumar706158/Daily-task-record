document.addEventListener('DOMContentLoaded', async () => {
    // UI Elements
    const navItems = document.querySelectorAll('.nav-item');
    const viewContainers = document.querySelectorAll('.view-container');
    const welcomeText = document.getElementById('welcomeText');
    const userName = document.getElementById('userName');
    const userAvatar = document.getElementById('userAvatar');
    const logoutBtn = document.getElementById('logoutBtn');
    
    // Task & View Elements
    const taskForm = document.getElementById('taskForm');
    const recentTasksList = document.getElementById('recentTasksList');
    const tasksTableBody = document.getElementById('tasksTableBody');
    const kanbanTodo = document.getElementById('kanban-todo');
    const kanbanCompleted = document.getElementById('kanban-completed');
    
    // Modal & Buttons
    const taskModal = document.getElementById('taskModal');
    const createNewBtn = document.getElementById('createNewBtn');
    const closeModal = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelBtn');

    // Task Detail Modal
    const detailModal = document.getElementById('detailModal');
    const closeDetail = document.getElementById('closeDetail');
    const detailTitle = document.getElementById('detailTitle');
    const detailEditor = document.getElementById('detailEditor');
    const saveStatus = document.getElementById('saveStatus');
    const btnBold = document.getElementById('btnBold');
    const btnItalic = document.getElementById('btnItalic');
    const btnHighlight = document.getElementById('btnHighlight');

    // Calendar Elements
    const fullCalendarContainer = document.getElementById('fullCalendarContainer');
    const currentMonthYearDisplay = document.getElementById('currentMonthYear');
    const prevMonthBtn = document.getElementById('prevMonth');
    const nextMonthBtn = document.getElementById('nextMonth');
    const prevYearBtn = document.getElementById('prevYear');
    const nextYearBtn = document.getElementById('nextYear');

    // Date Picker Modal Elements
    const datePickerModal = document.getElementById('datePickerModal');
    const pickerYearDisplay = document.getElementById('pickerYearDisplay');
    const monthsGrid = document.getElementById('monthsGrid');
    const closePicker = document.getElementById('closePicker');
    const pickerPrevYear = document.getElementById('pickerPrevYear');
    const pickerNextYear = document.getElementById('pickerNextYear');
    
    // Stats
    const totalTasksCount = document.getElementById('totalTasksCount');
    const pendingTasksCount = document.getElementById('pendingTasksCount');
    const completedTasksCount = document.getElementById('completedTasksCount');
    const efficiencyRate = document.getElementById('efficiencyRate');
    const statCards = {
        total: document.getElementById('stat-total'),
        pending: document.getElementById('stat-pending'),
        completed: document.getElementById('stat-completed')
    };
    
    let currentUser = null;
    let allTasks = [];
    let charts = {};
    let activeTask = null;
    let currentViewDate = new Date();
    let pickerDate = new Date();

    // Live Clock
    const liveClock = document.getElementById('liveClock');
    function updateClock() {
        if (!liveClock) return;
        const now = new Date();
        liveClock.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
    }
    updateClock();
    setInterval(updateClock, 1000);

    // --- IndexedDB for Custom Sounds ---
    const DB_NAME = 'AlarmSoundsDB';
    const STORE_NAME = 'sounds';
    let soundDb;

    function initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = (e) => {
                soundDb = e.target.result;
                soundDb.createObjectStore(STORE_NAME, { keyPath: 'id' });
            };
            request.onsuccess = (e) => {
                soundDb = e.target.result;
                resolve();
                populateSoundSelect();
            };
            request.onerror = (e) => reject(e);
        });
    }

    function saveSound(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const blob = new Blob([e.target.result], { type: file.type });
                const id = 'sound_' + Date.now();
                const tx = soundDb.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).put({ id, name: file.name, blob });
                tx.oncomplete = () => resolve(id);
                tx.onerror = () => reject(tx.error);
            };
            reader.readAsArrayBuffer(file);
        });
    }

    function getSoundList() {
        return new Promise(resolve => {
            const tx = soundDb.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).getAll();
            req.onsuccess = () => resolve(req.result);
        });
    }

    function getSoundUrl(id) {
        return new Promise((resolve, reject) => {
            if (id === 'default') {
                resolve('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
                return;
            }
            const tx = soundDb.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get(id);
            req.onsuccess = () => {
                if (req.result) {
                    resolve(URL.createObjectURL(req.result.blob));
                } else {
                    resolve('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
                }
            };
            req.onerror = () => reject(req.error);
        });
    }

    initDB();

    const audioUpload = document.getElementById('audioUpload');
    if (audioUpload) {
        audioUpload.addEventListener('change', async (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                try {
                    await saveSound(file);
                    alert('Music uploaded successfully!');
                    populateSoundSelect();
                } catch(err) {
                    alert('Error saving music.');
                }
            }
        });
    }

    const alarmSoundSelect = document.getElementById('alarmSoundSelect');
    async function populateSoundSelect() {
        if (!alarmSoundSelect) return;
        const sounds = await getSoundList();
        
        alarmSoundSelect.innerHTML = '<option value="default">Default Sound</option>';
        sounds.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.id;
            opt.textContent = s.name;
            alarmSoundSelect.appendChild(opt);
        });
    }

    // Alarm Mechanics
    let currentAlarmTaskId = null;
    const alarmAudio = document.getElementById('alarmAudio');
    const alarmModal = document.getElementById('alarmModal');
    const ringingModal = document.getElementById('ringingModal');

    window.openAlarmModal = function(taskId, event) {
        if (event) event.stopPropagation();
        currentAlarmTaskId = taskId;
        const existingData = localStorage.getItem('alarm_data_' + taskId);
        if (existingData) {
            const data = JSON.parse(existingData);
            document.getElementById('alarmTimeInput').value = data.time || '';
            document.getElementById('alarmSoundSelect').value = data.soundId || 'default';
        } else {
            const existingTime = localStorage.getItem('alarm_' + taskId);
            document.getElementById('alarmTimeInput').value = existingTime || '';
            document.getElementById('alarmSoundSelect').value = 'default';
        }
        alarmModal.classList.add('active');
    };

    const closeAlarmModalBtn = document.getElementById('closeAlarmModal');
    if (closeAlarmModalBtn) closeAlarmModalBtn.onclick = () => alarmModal.classList.remove('active');

    const saveAlarmBtn = document.getElementById('saveAlarmBtn');
    if (saveAlarmBtn) saveAlarmBtn.onclick = () => {
        const time = document.getElementById('alarmTimeInput').value;
        const soundId = document.getElementById('alarmSoundSelect').value;
        if (time) {
            localStorage.setItem('alarm_data_' + currentAlarmTaskId, JSON.stringify({ time, soundId }));
            localStorage.setItem('alarm_' + currentAlarmTaskId, time); // UI fallback backward compat
            alarmModal.classList.remove('active');
            renderDailyTasks(); 
        } else {
            alert("Please select a time.");
        }
    };

    const removeAlarmBtn = document.getElementById('removeAlarmBtn');
    if (removeAlarmBtn) removeAlarmBtn.onclick = () => {
        localStorage.removeItem('alarm_' + currentAlarmTaskId);
        localStorage.removeItem('alarm_data_' + currentAlarmTaskId);
        alarmModal.classList.remove('active');
        renderDailyTasks();
    };

    const stopAlarmBtn = document.getElementById('stopAlarmBtn');
    if (stopAlarmBtn) stopAlarmBtn.onclick = () => {
        if (alarmAudio) {
            alarmAudio.pause();
            alarmAudio.currentTime = 0;
        }
        ringingModal.classList.remove('active');
        const ringingTask = ringingModal.dataset.taskId;
        if (ringingTask) {
            localStorage.removeItem('alarm_' + ringingTask);
            renderDailyTasks();
        }
    };

    setInterval(() => {
        const now = new Date();
        const currentHours = String(now.getHours()).padStart(2, '0');
        const currentMins = String(now.getMinutes()).padStart(2, '0');
        const timeString = `${currentHours}:${currentMins}`;
        
        const todayStr = new Date().toLocaleDateString('en-CA');
        const activeDailyTasks = allTasks.filter(t => t.task_date === todayStr && t.status !== 'completed');
        
        activeDailyTasks.forEach(task => {
            const savedTime = localStorage.getItem('alarm_' + task.id);
            const lastRung = localStorage.getItem('last_rung_' + task.id);
            const dataStr = localStorage.getItem('alarm_data_' + task.id);
            const data = dataStr ? JSON.parse(dataStr) : { time: savedTime, soundId: 'default' };
            
            if (savedTime === timeString && lastRung !== timeString) {
                // Ringing Triggered
                localStorage.setItem('last_rung_' + task.id, timeString);
                
                document.getElementById('ringingTaskTitle').textContent = task.title;
                if (ringingModal) {
                    ringingModal.dataset.taskId = task.id;
                    ringingModal.classList.add('active');
                }
                
                if (alarmAudio) {
                    getSoundUrl(data.soundId).then(url => {
                        alarmAudio.src = url;
                        alarmAudio.play().catch(e => console.error('Audio play failed', e));
                    });
                }
            }
        });
    }, 15000); // Check every 15 seconds

    // --- Navigation ---
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const viewId = item.getAttribute('data-view');
            switchView(viewId);
        });
    });

    function switchView(viewId, filter = 'all') {
        navItems.forEach(nav => {
            if (nav.getAttribute('data-view') === viewId) nav.classList.add('active');
            else nav.classList.remove('active');
        });

        viewContainers.forEach(container => {
            if (container.id === viewId) container.classList.add('active');
            else container.classList.remove('active');
        });

        if (viewId === 'dashboard') {
            updateCharts();
            renderCalendar();
        }
        if (viewId === 'task-list') {
            renderTaskTable(filter);
        }
        if (viewId === 'calendar') renderCalendar();
        if (viewId === 'daily-tasks') renderDailyTasks();
    }

    // --- Stats-based Navigation ---
    statCards.total.onclick = () => switchView('task-list', 'all');
    statCards.pending.onclick = () => switchView('task-list', 'pending');
    statCards.completed.onclick = () => switchView('task-list', 'completed');

    // --- Auth ---
    window.supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
            window.location.href = '/';
        } else if (session) {
            setupDashboard(session.user);
        }
    });

    const init = async () => {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) {
            window.location.href = '/';
        } else {
            setupDashboard(session.user);
        }
    };

    function setupDashboard(user) {
        currentUser = user;
        const name = user.email.split('@')[0];
        if (welcomeText) welcomeText.innerHTML = `Welcome back, <span class="gradient-text">${name}</span>!`;
        if (userName) userName.textContent = name;
        if (userAvatar) userAvatar.textContent = name[0].toUpperCase();
        fetchTasks();
    }

    logoutBtn.addEventListener('click', async () => {
        await window.supabaseClient.auth.signOut();
        window.location.href = '/';
    });

    // --- Global Search ---
    const searchInput = document.getElementById('globalSearchInput');
    const searchDropdown = document.getElementById('searchDropdown');
    const searchResultsList = document.getElementById('searchResultsList');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.trim().toLowerCase();
            
            if (!query) {
                searchDropdown.style.display = 'none';
                return;
            }

            const today = new Date();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            const todayStr = today.toLocaleDateString('en-CA');
            const tomorrowStr = tomorrow.toLocaleDateString('en-CA');

            const results = allTasks.filter(task => {
                const titleMatch = task.title.toLowerCase().includes(query);
                let dayMatch = false;

                if (task.task_date) {
                    const dayName = new Date(task.task_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
                    if (dayName.includes(query)) dayMatch = true;
                    if (query === 'today' && task.task_date === todayStr) dayMatch = true;
                    if (query === 'tomorrow' && task.task_date === tomorrowStr) dayMatch = true;
                }

                return titleMatch || dayMatch;
            }).slice(0, 8);

            if (results.length === 0) {
                searchResultsList.innerHTML = `<div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.875rem;">No tasks found</div>`;
            } else {
                searchResultsList.innerHTML = results.map(task => {
                    const isCompleted = task.status === 'completed';
                    return `
                    <div style="padding: 1rem; border-bottom: 1px solid rgba(0,0,0,0.05); cursor: pointer; transition: background 0.2s; display: flex; align-items: center; justify-content: space-between;" onmouseover="this.style.background='rgba(0,0,0,0.02)'" onmouseout="this.style.background='white'" onclick="window.openTaskDetail('${task.id}'); document.getElementById('searchDropdown').style.display='none'; document.getElementById('globalSearchInput').value=''">
                        <div style="display: flex; flex-direction: column;">
                            <span style="font-weight: 600; font-size: 0.875rem; color: var(--text-main); ${isCompleted ? 'text-decoration: line-through;' : ''}">${task.title}</span>
                            <span style="font-size: 0.75rem; color: var(--text-muted);">${new Date(task.task_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                        </div>
                        <span class="badge ${isCompleted ? 'bg-green' : 'bg-orange'}">${task.status}</span>
                    </div>
                `}).join('');
            }
            searchDropdown.style.display = 'flex';
        });

        document.addEventListener('click', (e) => {
            if (searchDropdown && !searchDropdown.contains(e.target) && e.target !== searchInput) {
                searchDropdown.style.display = 'none';
            }
        });
        
        searchInput.addEventListener('focus', () => {
            if (searchInput.value.trim() && searchDropdown) {
                searchDropdown.style.display = 'flex';
            }
        });
    }

    // --- Notification Dropdown ---
    const notificationBtn = document.getElementById('notificationBtn');
    const notificationDropdown = document.getElementById('notificationDropdown');
    const notificationList = document.getElementById('notificationList');
    const notificationDot = document.getElementById('notificationDot');
    const activeAlarmsCount = document.getElementById('activeAlarmsCount');

    if (notificationBtn) {
        notificationBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (notificationDropdown.style.display === 'none') {
                updateNotificationDropdown();
                notificationDropdown.style.display = 'flex';
            } else {
                notificationDropdown.style.display = 'none';
            }
        });

        document.addEventListener('click', (e) => {
            if (notificationDropdown && !notificationDropdown.contains(e.target) && e.target !== notificationBtn) {
                notificationDropdown.style.display = 'none';
            }
        });
    }

    window.updateNotificationDropdown = function() {
        if (!notificationList) return;
        
        let activeAlarms = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith('alarm_data_')) {
                const taskId = key.replace('alarm_data_', '');
                const task = allTasks.find(t => t.id == taskId);
                if (task && task.status !== 'completed') {
                    const data = JSON.parse(localStorage.getItem(key));
                    activeAlarms.push({ task, time: data.time });
                }
            } else if (key.startsWith('alarm_') && !key.startsWith('alarm_data_')) {
                const taskId = key.replace('alarm_', '');
                if (!localStorage.getItem('alarm_data_' + taskId)) {
                    const task = allTasks.find(t => t.id == taskId);
                    if (task && task.status !== 'completed') {
                        const time = localStorage.getItem(key);
                        activeAlarms.push({ task, time });
                    }
                }
            }
        }

        activeAlarms.sort((a, b) => a.time.localeCompare(b.time));

        if (activeAlarmsCount) activeAlarmsCount.textContent = activeAlarms.length;
        if (notificationDot) notificationDot.style.display = activeAlarms.length > 0 ? 'inline-block' : 'none';

        if (activeAlarms.length === 0) {
            notificationList.innerHTML = `<div style="padding: 2rem 1rem; text-align: center; color: var(--text-muted); font-size: 0.875rem;">No active alarms set right now.</div>`;
            return;
        }

        let html = '';
        activeAlarms.forEach(alarm => {
            html += `
                <div style="padding: 1rem; border-bottom: 1px solid rgba(0,0,0,0.05); display: flex; align-items: center; gap: 1rem; cursor: pointer; transition: background 0.2s;" onmouseover="this.style.background='rgba(0,0,0,0.02)'" onmouseout="this.style.background='white'" onclick="window.openTaskDetail('${alarm.task.id}')">
                    <div style="background: rgba(239, 68, 68, 0.1); color: #ef4444; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                        <i class="fas fa-clock"></i>
                    </div>
                    <div style="flex: 1;">
                        <h5 style="margin: 0 0 0.25rem 0; font-size: 0.875rem; font-weight: 600; color: var(--text-main);">${alarm.task.title}</h5>
                        <p style="margin: 0; font-size: 0.75rem; color: #ef4444; font-weight: 600;">Rings at ${alarm.time}</p>
                    </div>
                    <button class="icon-btn" style="color: #94a3b8; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; transition: color 0.2s;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#94a3b8'" onclick="window.cancelAlarm('${alarm.task.id}', event)" title="Cancel Alarm">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;
        });
        notificationList.innerHTML = html;
    };

    window.cancelAlarm = function(taskId, event) {
        if (event) event.stopPropagation();
        localStorage.removeItem('alarm_' + taskId);
        localStorage.removeItem('alarm_data_' + taskId);
        if (typeof window.updateNotificationDropdown === 'function') window.updateNotificationDropdown();
        if (typeof renderDailyTasks === 'function') renderDailyTasks();
    };

    // --- Data Fetching ---
    async function fetchTasks() {
        if (!currentUser) return;
        const { data: tasks, error } = await window.supabaseClient
            .from('tasks')
            .select('*')
            .order('task_date', { ascending: true })
            .order('created_at', { ascending: false });

        if (!error) {
            allTasks = tasks;
            renderAllViews();
            updateStats();
            updateCharts();
            if (typeof window.updateNotificationDropdown === 'function') {
                window.updateNotificationDropdown();
            }
        }
    }

    function renderAllViews() {
        renderRecentTasks();
        renderTaskTable();
        renderKanban();
        renderCalendar();
        renderDailyTasks();
    }

    // --- Date Picker Logic ---
    currentMonthYearDisplay.onclick = () => {
        pickerDate = new Date(currentViewDate);
        updateDatePicker();
        datePickerModal.classList.add('active');
    };

    closePicker.onclick = () => datePickerModal.classList.remove('active');

    pickerPrevYear.onclick = () => {
        pickerDate.setFullYear(pickerDate.getFullYear() - 1);
        updateDatePicker();
    };

    pickerNextYear.onclick = () => {
        pickerDate.setFullYear(pickerDate.getFullYear() + 1);
        updateDatePicker();
    };

    function updateDatePicker() {
        pickerYearDisplay.textContent = pickerDate.getFullYear();
        monthsGrid.innerHTML = '';
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        
        months.forEach((m, i) => {
            const btn = document.createElement('div');
            btn.className = `month-btn ${pickerDate.getMonth() === i ? 'active' : ''}`;
            btn.textContent = m;
            btn.onclick = () => {
                currentViewDate.setFullYear(pickerDate.getFullYear());
                currentViewDate.setMonth(i);
                renderCalendar();
                datePickerModal.classList.remove('active');
            };
            monthsGrid.appendChild(btn);
        });
    }

    // --- Render Logics ---
    function renderRecentTasks() {
        if (!recentTasksList) return;
        recentTasksList.innerHTML = '';
        const recent = allTasks.slice(0, 5);
        
        if (recent.length === 0) {
            recentTasksList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem 0;">No tasks found.</p>';
            return;
        }

        recent.forEach(task => {
            const isCompleted = task.status === 'completed';
            const div = document.createElement('div');
            div.className = 'kanban-task';
            div.style.marginBottom = '1rem';
            div.style.cursor = 'pointer';
            div.onclick = () => openTaskDetail(task.id);
            div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                    <span class="badge ${isCompleted ? 'bg-green' : 'bg-orange'}">${task.status}</span>
                    <span style="font-size: 0.75rem; color: var(--text-muted);">${new Date(task.task_date).toLocaleDateString()}</span>
                </div>
                <h4 style="font-weight: 600; ${isCompleted ? 'text-decoration: line-through; opacity: 0.5;' : ''}">${task.title}</h4>
            `;
            recentTasksList.appendChild(div);
        });
    }

    function renderTaskTable(filter = 'all') {
        if (!tasksTableBody) return;
        tasksTableBody.innerHTML = '';
        
        const filtered = allTasks.filter(t => filter === 'all' || t.status === filter);

        filtered.forEach(task => {
            const isCompleted = task.status === 'completed';
            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.innerHTML = `
                <td style="font-weight: 600;">${task.title}</td>
                <td><span class="badge ${isCompleted ? 'bg-green' : 'bg-orange'}">${task.status}</span></td>
                <td>${new Date(task.task_date).toLocaleDateString()}</td>
                <td>
                    <div style="display: flex; gap: 0.5rem;" onclick="event.stopPropagation()">
                        <button class="icon-btn toggle-task" data-id="${task.id}" data-status="${task.status}" style="color: var(--accent-green);">
                            <i class="${isCompleted ? 'fas fa-undo' : 'fas fa-check'}"></i>
                        </button>
                        <button class="icon-btn delete-task" data-id="${task.id}" style="color: #ef4444;">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            `;
            tr.onclick = () => openTaskDetail(task.id);
            tasksTableBody.appendChild(tr);
        });

        document.querySelectorAll('.toggle-task').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.id;
                const newStatus = btn.dataset.status === 'pending' ? 'completed' : 'pending';
                await window.supabaseClient.from('tasks').update({ status: newStatus }).eq('id', id);
                fetchTasks();
            };
        });

        document.querySelectorAll('.delete-task').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.id;
                if (confirm('Delete this task?')) {
                    await window.supabaseClient.from('tasks').delete().eq('id', id);
                    fetchTasks();
                }
            };
        });
    }

    function renderKanban() {
        if (!kanbanTodo || !kanbanCompleted) return;
        kanbanTodo.innerHTML = '';
        kanbanCompleted.innerHTML = '';
        
        let todoCount = 0;
        let doneCount = 0;

        allTasks.forEach(task => {
            const isCompleted = task.status === 'completed';
            const card = document.createElement('div');
            card.className = 'kanban-task';
            card.draggable = true;
            card.dataset.id = task.id;
            card.style.cursor = 'pointer';
            card.onclick = () => openTaskDetail(task.id);
            
            card.innerHTML = `
                <h4 style="font-weight: 600; margin-bottom: 0.5rem;">${task.title}</h4>
                <p style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.75rem;">${task.description || 'No description'}</p>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 0.75rem; font-weight: 700; color: var(--primary);">${new Date(task.task_date).toLocaleDateString()}</span>
                </div>
            `;

            card.ondragstart = (e) => {
                e.dataTransfer.setData('text/plain', task.id);
                card.style.opacity = '0.5';
            };

            card.ondragend = () => card.style.opacity = '1';
            
            if (isCompleted) {
                kanbanCompleted.appendChild(card);
                doneCount++;
            } else {
                kanbanTodo.appendChild(card);
                todoCount++;
            }
        });

        document.getElementById('count-todo').textContent = todoCount;
        document.getElementById('count-completed').textContent = doneCount;

        [kanbanTodo, kanbanCompleted].forEach(zone => {
            zone.ondragover = (e) => e.preventDefault();
            zone.ondrop = async (e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain');
                const newStatus = zone.id === 'kanban-completed' ? 'completed' : 'pending';
                await window.supabaseClient.from('tasks').update({ status: newStatus }).eq('id', id);
                fetchTasks();
            };
        });
    }

    // --- Calendar Implementation ---
    function renderCalendar() {
        if (!fullCalendarContainer) return;

        const year = currentViewDate.getFullYear();
        const month = currentViewDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        
        if (currentMonthYearDisplay) {
            currentMonthYearDisplay.textContent = currentViewDate.toLocaleString('default', { month: 'long', year: 'numeric' });
        }

        let html = '<div class="calendar-detailed-grid">';
        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(d => html += `<div class="calendar-day-head">${d}</div>`);
        
        for (let i = 0; i < firstDay; i++) {
            html += '<div class="calendar-day-cell" style="background: #f1f5f9; opacity: 0.3;"></div>';
        }

        for (let d = 1; d <= daysInMonth; d++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dayTasks = allTasks.filter(t => t.task_date === dateStr);
            const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();
            
            html += `
                <div class="calendar-day-cell ${isToday ? 'today' : ''}">
                    <div class="day-number">${d}</div>
                    <div class="calendar-tasks-wrapper" style="display: flex; flex-direction: column; gap: 4px;">
                        ${dayTasks.map(t => `
                            <div class="calendar-task-label ${t.status === 'completed' ? 'completed' : ''}" onclick="openTaskDetail('${t.id}')">
                                ${t.title}
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        html += '</div>';
        fullCalendarContainer.innerHTML = html;
        
        // Mini calendar for dashboard (simpler version)
        const mini = document.getElementById('miniCalendar');
        if (mini) {
            mini.innerHTML = html.replace('calendar-detailed-grid', 'calendar-grid').replace(/min-height: 120px;/g, 'min-height: auto; aspect-ratio: 1;');
        }
    }

    // --- Daily Tasks Implementation ---
    function renderDailyTasks() {
        const container = document.getElementById('dailyTasksContainer');
        if (!container) return;
        
        // Match tasks with today's date formatted as YYYY-MM-DD
        const todayStr = new Date().toLocaleDateString('en-CA');
        const dailyTasks = allTasks.filter(t => t.task_date === todayStr);

        if (dailyTasks.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 4rem 2rem; background: var(--bg-glass); border-radius: 1rem; border: 1px solid rgba(255,255,255,0.2);">
                    <div style="font-size: 3rem; color: var(--text-muted); margin-bottom: 1rem;"><i class="fas fa-check-circle"></i></div>
                    <h3 style="color: var(--text-main); margin-bottom: 0.5rem; font-size: 1.5rem; font-weight: 600;">No Daily Tasks Present</h3>
                    <p style="color: var(--text-muted); margin-bottom: 1.5rem;">You have a clear schedule today!</p>
                    <button class="btn btn-primary" onclick="document.getElementById('taskModal').classList.add('active')">
                        <i class="fas fa-plus"></i> Add New Task
                    </button>
                </div>
            `;
            return;
        }

        const colors = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#fed7aa'];

        let html = '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1.5rem;">';
        dailyTasks.forEach((task, index) => {
            const isCompleted = task.status === 'completed';
            const color = isCompleted ? '#f1f5f9' : colors[index % colors.length];
            const opacity = isCompleted ? '0.6' : '1';
            
            const hasAlarm = !!localStorage.getItem('alarm_' + task.id);
            const alarmTimeHtml = hasAlarm ? `<span style="font-size: 0.75rem; font-weight: 700; background: rgba(0,0,0,0.05); padding: 0.25rem 0.5rem; border-radius: 12px; margin-left: 0.5rem;"><i class="far fa-clock" style="margin-right: 0.25rem;"></i>${localStorage.getItem('alarm_' + task.id)}</span>` : '';
            
            html += `
                <div class="glass-card" style="background-color: ${color}; opacity: ${opacity}; cursor: pointer; transition: transform 0.2s; border: 1px solid rgba(0,0,0,0.05);" onclick="window.openTaskDetail('${task.id}')">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <h3 style="font-weight: 700; font-size: 1.25rem; margin-bottom: 0.5rem; color: #1e293b; ${isCompleted ? 'text-decoration: line-through;' : ''}">
                            ${task.title} ${alarmTimeHtml}
                        </h3>
                        <button class="icon-btn" style="color: ${hasAlarm ? 'white' : '#ef4444'}; background: ${hasAlarm ? '#ef4444' : 'white'}; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); border: 2px solid ${hasAlarm ? '#ef4444' : 'transparent'};" onclick="window.openAlarmModal('${task.id}', event)" title="${hasAlarm ? 'Edit Alarm' : 'Set Alarm'}">
                            <i class="${hasAlarm ? 'fas fa-bell' : 'far fa-bell'}"></i>
                        </button>
                    </div>
                    <p style="font-size: 0.875rem; color: #475569; margin-bottom: 1.5rem; line-height: 1.4;">${task.description || 'No description provided.'}</p>
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span class="badge ${isCompleted ? 'bg-green' : 'bg-orange'}" style="background: white; color: ${isCompleted ? 'var(--accent-green)' : 'var(--accent-orange)'}; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">${task.status.toUpperCase()}</span>
                        <div style="display: flex; gap: 0.5rem;" onclick="event.stopPropagation()">
                            <button class="toggle-task btn" data-id="${task.id}" data-status="${task.status}" style="background: white; color: var(--text-main); padding: 0.5rem 1rem; border-radius: 20px; font-weight: 600; font-size: 0.875rem; box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
                                <i class="${isCompleted ? 'fas fa-undo' : 'fas fa-check'}" style="margin-right: 0.25rem; color: ${isCompleted ? 'var(--text-muted)' : 'var(--accent-green)'};"></i> ${isCompleted ? 'Undo' : 'Complete'}
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
        html += '</div>';

        container.innerHTML = html;

        // Re-attach toggle logic specific to this view
        container.querySelectorAll('.toggle-task').forEach(btn => {
            btn.onclick = async () => {
                const id = btn.dataset.id;
                const newStatus = btn.dataset.status === 'pending' ? 'completed' : 'pending';
                await window.supabaseClient.from('tasks').update({ status: newStatus }).eq('id', id);
                fetchTasks(); // this re-renders all views
            };
        });
    }

    // Calendar Navigation
    if(prevMonthBtn) prevMonthBtn.onclick = () => { currentViewDate.setMonth(currentViewDate.getMonth() - 1); renderCalendar(); };
    if(nextMonthBtn) nextMonthBtn.onclick = () => { currentViewDate.setMonth(currentViewDate.getMonth() + 1); renderCalendar(); };
    if(prevYearBtn) prevYearBtn.onclick = () => { currentViewDate.setFullYear(currentViewDate.getFullYear() - 1); renderCalendar(); };
    if(nextYearBtn) nextYearBtn.onclick = () => { currentViewDate.setFullYear(currentViewDate.getFullYear() + 1); renderCalendar(); };

    function updateStats() {
        const total = allTasks.length;
        const pending = allTasks.filter(t => t.status === 'pending').length;
        const completed = allTasks.filter(t => t.status === 'completed').length;
        const efficiency = total > 0 ? Math.round((completed / total) * 100) : 0;

        if (totalTasksCount) totalTasksCount.textContent = total;
        if (pendingTasksCount) pendingTasksCount.textContent = pending;
        if (completedTasksCount) completedTasksCount.textContent = completed;
        if (efficiencyRate) efficiencyRate.textContent = `${efficiency}%`;
    }

    // --- Charts ---
    function updateCharts() {
        const ctxProd = document.getElementById('productivityChart');
        const ctxStatus = document.getElementById('statusChart');
        if (!ctxProd || !ctxStatus) return;

        if (charts.productivity) charts.productivity.destroy();
        if (charts.status) charts.status.destroy();

        const completed = allTasks.filter(t => t.status === 'completed').length;
        const pending = allTasks.filter(t => t.status === 'pending').length;

        charts.status = new Chart(ctxStatus, {
            type: 'doughnut',
            data: {
                labels: ['Pending', 'Completed'],
                datasets: [{
                    data: [pending, completed],
                    backgroundColor: ['#f59e0b', '#10b981'],
                    borderWidth: 0,
                    cutout: '70%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });

        charts.productivity = new Chart(ctxProd, {
            type: 'bar',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [{
                    label: 'Tasks',
                    data: [2, 5, 3, 8, 4, 6, completed],
                    backgroundColor: '#6366f1',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, grid: { display: false } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    // --- Task Detailed Modal & Auto Save ---
    window.openTaskDetail = function(taskId) {
        activeTask = allTasks.find(t => t.id == taskId);
        if (!activeTask) return;

        detailTitle.value = activeTask.title;
        detailEditor.innerHTML = activeTask.description || '';
        detailModal.classList.add('active');
        saveStatus.textContent = 'All changes saved';
    }

    closeDetail.onclick = () => {
        detailModal.classList.remove('active');
        activeTask = null;
    };

    detailEditor.oninput = () => {
        saveStatus.textContent = 'Saving...';
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(saveTaskProgress, 1000);
    };

    detailTitle.oninput = () => {
        saveStatus.textContent = 'Saving...';
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(saveTaskProgress, 1000);
    };

    async function saveTaskProgress() {
        if (!activeTask) return;
        const newTitle = detailTitle.value;
        const newDesc = detailEditor.innerHTML;

        const { error } = await window.supabaseClient.from('tasks').update({
            title: newTitle,
            description: newDesc
        }).eq('id', activeTask.id);

        if (!error) {
            saveStatus.textContent = 'Last saved at ' + new Date().toLocaleTimeString();
            activeTask.title = newTitle;
            activeTask.description = newDesc;
            renderAllViews(); 
        } else {
            saveStatus.textContent = 'Error saving changes';
        }
    }

    // Rich Text Actions
    btnBold.onclick = () => document.execCommand('bold', false, null);
    btnItalic.onclick = () => document.execCommand('italic', false, null);
    btnHighlight.onclick = () => {
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
            document.execCommand('backColor', false, '#fef08a');
        }
    };

    // --- Create Modal ---
    createNewBtn.onclick = () => taskModal.classList.add('active');
    closeModal.onclick = () => taskModal.classList.remove('active');
    cancelBtn.onclick = () => taskModal.classList.remove('active');
    
    taskForm.onsubmit = async (e) => {
        e.preventDefault();
        const title = document.getElementById('taskTitle').value;
        const description = document.getElementById('taskDesc').value;
        const task_date = document.getElementById('taskDate').value;
        const { error } = await window.supabaseClient.from('tasks').insert([{ 
            title, description, task_date, user_id: currentUser.id, status: 'pending' 
        }]);
        if (!error) {
            taskForm.reset();
            taskModal.classList.remove('active');
            fetchTasks();
        }
    };

    init();
});
