// State Management
const state = {
    timeLeft: 25 * 60,
    timerId: null,
    currentMode: 'pomodoro',
    tasks: JSON.parse(localStorage.getItem('kpss-tasks')) || [],
    currentSubject: 'all'
};

const MODES = {
    pomodoro: 25 * 60,
    shortBreak: 5 * 60,
    longBreak: 15 * 60,
    exam: 120 * 60
};

const SUBJECT_COLORS = {
    tarih: '#f59e0b',
    cografya: '#10b981',
    vatandaslik: '#3b82f6',
    turkce: '#ef4444',
    matematik: '#8b5cf6',
    egitim: '#ec4899',
    guncel: '#6366f1'
};

// DOM Elements
const minutesDisplay = document.getElementById('timer-minutes');
const secondsDisplay = document.getElementById('timer-seconds');
const startBtn = document.getElementById('start-btn');
const resetBtn = document.getElementById('reset-btn');
const modeBtns = document.querySelectorAll('.mode-btn');
const taskList = document.getElementById('task-list');
const addTaskBtn = document.getElementById('add-task-btn');
const taskInputContainer = document.getElementById('task-input-container');
const saveTaskBtn = document.getElementById('save-task-btn');
const taskInput = document.getElementById('task-input');
const taskSubjectSelect = document.getElementById('task-subject-select');
const subjectItems = document.querySelectorAll('#subject-list li');
const currentSubjectTitle = document.getElementById('current-subject-title');
const currentDateEl = document.getElementById('current-date');

// Initialization
function init() {
    updateTimerDisplay();
    renderTasks();
    setCurrentDate();
    setupEventListeners();
    
    // Register Service Worker for PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(() => console.log('Service Worker Registered'))
            .catch(err => console.log('SW Registration Failed', err));
    }
}

function setCurrentDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.innerText = new Date().toLocaleDateString('tr-TR', options);
}

// Timer Logic
function updateTimerDisplay() {
    const minutes = Math.floor(state.timeLeft / 60);
    const seconds = state.timeLeft % 60;
    minutesDisplay.innerText = minutes.toString().padStart(2, '0');
    secondsDisplay.innerText = seconds.toString().padStart(2, '0');
    document.title = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')} - KPSS Pomodoro`;
}

// Notification Sound
function playNotification() {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(440, audioCtx.currentTime); // A4 note
    oscillator.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.5);
    
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.5);
}

function startTimer() {
    if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
        startBtn.innerText = 'DEVAM ET';
        startBtn.style.background = 'linear-gradient(135deg, #10b981, #34d399)';
    } else {
        state.timerId = setInterval(() => {
            state.timeLeft--;
            updateTimerDisplay();
            if (state.timeLeft <= 0) {
                clearInterval(state.timerId);
                state.timerId = null;
                playNotification();
                alert('Süre doldu! Mola verme zamanı.');
                switchMode(state.currentMode === 'pomodoro' ? 'shortBreak' : 'pomodoro');
            }
        }, 1000);
        startBtn.innerText = 'DURDUR';
        startBtn.style.background = 'linear-gradient(135deg, #f43f5e, #fb7185)';
    }
}

function resetTimer() {
    clearInterval(state.timerId);
    state.timerId = null;
    state.timeLeft = MODES[state.currentMode];
    updateTimerDisplay();
    startBtn.innerText = 'BAŞLAT';
    startBtn.style.background = 'linear-gradient(135deg, var(--primary), var(--primary-light))';
}

function switchMode(mode) {
    state.currentMode = mode;
    
    // Toggle Exam Setup visibility
    const examSetup = document.getElementById('exam-setup');
    if (mode === 'exam') {
        examSetup.classList.remove('hidden');
        document.body.classList.add('exam-active');
        const customMins = document.getElementById('custom-exam-mins').value;
        state.timeLeft = customMins * 60;
    } else {
        examSetup.classList.add('hidden');
        document.body.classList.remove('exam-active');
        state.timeLeft = MODES[mode];
    }

    modeBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    resetTimer();
}

// Task Logic
function renderTasks() {
    taskList.innerHTML = '';
    const filteredTasks = state.currentSubject === 'all' 
        ? state.tasks 
        : state.tasks.filter(t => t.subject === state.currentSubject);

    filteredTasks.forEach((task, index) => {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        li.innerHTML = `
            <div class="task-checkbox ${task.completed ? 'checked' : ''}" onclick="toggleTask(${task.id})">
                ${task.completed ? '<i data-lucide="check" style="width:14px; color:white"></i>' : ''}
            </div>
            <div class="task-info">
                <span class="task-tag" style="background: ${SUBJECT_COLORS[task.subject] || 'var(--primary)'}">${task.subject}</span>
                <p>${task.text}</p>
            </div>
            <div class="delete-task" onclick="deleteTask(${task.id})">
                <i data-lucide="trash-2"></i>
            </div>
        `;
        taskList.appendChild(li);
    });
    lucide.createIcons();
    localStorage.setItem('kpss-tasks', JSON.stringify(state.tasks));
    calculateProgress();
}

function calculateProgress() {
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter(t => t.completed).length;
    const percentage = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
    
    const progressBar = document.querySelector('.progress');
    const progressText = document.querySelector('.stats-card p');
    
    if (progressBar) progressBar.style.width = `${percentage}%`;
    if (progressText) progressText.innerText = `${completedTasks} / ${totalTasks} Görev Tamamlandı`;
}

window.toggleTask = function(id) {
    const task = state.tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        renderTasks();
    }
};

window.deleteTask = function(id) {
    state.tasks = state.tasks.filter(t => t.id !== id);
    renderTasks();
};

function addTask() {
    const text = taskInput.value.trim();
    if (text) {
        state.tasks.push({
            id: Date.now(),
            text: text,
            subject: taskSubjectSelect.value,
            completed: false
        });
        taskInput.value = '';
        taskInputContainer.classList.add('hidden');
        renderTasks();
    }
}

// Event Listeners
function setupEventListeners() {
    const focusModeBtn = document.getElementById('focus-mode-btn');
    focusModeBtn.addEventListener('click', () => {
        document.body.classList.toggle('focus-active');
        const icon = focusModeBtn.querySelector('i');
        if (document.body.classList.contains('focus-active')) {
            icon.setAttribute('data-lucide', 'minimize');
        } else {
            icon.setAttribute('data-lucide', 'maximize');
        }
        lucide.createIcons();
    });

    startBtn.addEventListener('click', startTimer);
    resetBtn.addEventListener('click', resetTimer);

    modeBtns.forEach(btn => {
        btn.addEventListener('click', () => switchMode(btn.dataset.mode));
    });

    // Exam Setup Listeners
    const customExamMins = document.getElementById('custom-exam-mins');
    customExamMins.addEventListener('change', () => {
        if (state.currentMode === 'exam') {
            state.timeLeft = customExamMins.value * 60;
            updateTimerDisplay();
        }
    });

    const presetBtns = document.querySelectorAll('.preset-btn');
    presetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            customExamMins.value = btn.dataset.mins;
            if (state.currentMode === 'exam') {
                state.timeLeft = btn.dataset.mins * 60;
                updateTimerDisplay();
            }
        });
    });

    addTaskBtn.addEventListener('click', () => {
        taskInputContainer.classList.toggle('hidden');
        taskInput.focus();
    });

    saveTaskBtn.addEventListener('click', addTask);
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    subjectItems.forEach(item => {
        item.addEventListener('click', () => {
            subjectItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            state.currentSubject = item.dataset.subject;
            currentSubjectTitle.innerText = item.innerText;
            renderTasks();
        });
    });
}

init();
