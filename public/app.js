// Global Constants
const API_URL = '/api'; // Using relative path since frontend is served by backend in production

// State
let selectedNumber = null;
let isAuthenticated = false;
let adminToken = null;
let activeDate = localStorage.getItem('activeDate') || new Date().toISOString().split('T')[0];
if (!localStorage.getItem('activeDate')) localStorage.setItem('activeDate', activeDate);

// DOM Elements
const gridContainer = document.getElementById('number-grid');
const remainingCounter = document.getElementById('remaining-counter');
const modal = document.getElementById('booking-modal');
const modalContent = document.getElementById('modal-content');
const selectedNumberDisplay = document.getElementById('selected-number-display');
const selectedNumberInput = document.getElementById('selected-number-input');
const bookingForm = document.getElementById('booking-form');

const userView = document.getElementById('user-view');
const adminView = document.getElementById('admin-view');
const toggleAdminBtn = document.getElementById('toggle-admin-btn');
const adminLogin = document.getElementById('admin-login');
const adminDashboard = document.getElementById('admin-dashboard');

let publicBannerInterval = null;

// Helper: Format number (0 -> '00', 5 -> '05')
const formatNumber = (num) => num.toString().padStart(2, '0');

// Generate the 00-99 Grid
async function renderGrid() {
    gridContainer.innerHTML = '';
    let remaining = 100;

    try {
        // Fetch sold numbers from Backend API
        const response = await fetch(`${API_URL}/entries/${activeDate}`);
        if (!response.ok) throw new Error('Failed to fetch entries');
        const entries = await response.json();

        const soldNumbersMap = new Map(entries.map(e => [e.number, e]));

        for (let i = 0; i <= 99; i++) {
            const numStr = formatNumber(i);
            const btn = document.createElement('button');
            btn.className = 'number-btn';
            btn.textContent = numStr;
            btn.dataset.number = numStr;

            if (soldNumbersMap.has(numStr)) {
                btn.classList.add('sold');
                btn.title = `Sold to: ${soldNumbersMap.get(numStr).name}`;
                remaining--;
            } else {
                btn.classList.add('available');
                btn.onclick = () => openBookingModal(numStr);
            }

            gridContainer.appendChild(btn);
        }

        remainingCounter.textContent = `Remaining: ${remaining}/100`;
    } catch (error) {
        console.error("Error loading grid:", error);
        gridContainer.innerHTML = `<div class="col-span-10 text-center text-red-500 py-10">Error loading data. Could not connect to server.</div>`;
    }
}

// Modal Logic
function openBookingModal(numStr) {
    selectedNumber = numStr;
    selectedNumberDisplay.textContent = numStr;
    selectedNumberInput.value = numStr;

    bookingForm.reset();

    modal.classList.remove('hidden');
    // small delay for css transition
    setTimeout(() => {
        modal.classList.add('modal-show');
    }, 10);
}

function closeBookingModal() {
    modal.classList.remove('modal-show');
    setTimeout(() => {
        modal.classList.add('hidden');
        selectedNumber = null;
    }, 300);
}

document.getElementById('close-modal-btn').addEventListener('click', closeBookingModal);

// Handle form submission
bookingForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const number = selectedNumberInput.value;
    const name = document.getElementById('customer-name').value;
    const phone = document.getElementById('customer-phone').value;
    const address = document.getElementById('customer-address').value;
    const date = activeDate;

    try {
        // Send data to backend
        const response = await fetch(`${API_URL}/book`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ number, name, phone, address, date })
        });

        const data = await response.json();

        if (data.success) {
            closeBookingModal();
            await renderGrid();

            Swal.fire({
                title: 'Success!',
                text: `Number ${number} secured for ${name}`,
                icon: 'success',
                confirmButtonColor: '#FFD700'
            });

            // Always update table if admin is logged in
            if (isAuthenticated) loadAdminMetrics();
        } else {
            Swal.fire('Error', data.message || 'Could not save the entry', 'error');
            closeBookingModal();
        }
    } catch (error) {
        console.error("Booking error", error);
        Swal.fire('Error', 'Server connection failed.', 'error');
    }
});


// ==========================================
// ADMIN LOGIC
// ==========================================

toggleAdminBtn.addEventListener('click', () => {
    if (userView.classList.contains('active')) {
        userView.classList.remove('active');
        userView.classList.add('hidden');
        adminView.classList.remove('hidden');
        adminView.classList.add('active');
        toggleAdminBtn.textContent = "Back to Board";
        toggleAdminBtn.classList.add('text-gold');

        if (isAuthenticated) {
            loadAdminMetrics();
        }
    } else {
        adminView.classList.remove('active');
        adminView.classList.add('hidden');
        userView.classList.remove('hidden');
        userView.classList.add('active');
        toggleAdminBtn.textContent = "Admin";
        toggleAdminBtn.classList.remove('text-gold');
        renderGrid(); // Refresh grid state 
    }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('admin-user').value.trim();
    const pass = document.getElementById('admin-pass').value.trim();

    try {
        const response = await fetch(`${API_URL}/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ user, pass })
        });

        const data = await response.json();

        if (data.success) {
            isAuthenticated = true;
            adminToken = data.token; // In a real app, store this in sessionStorage
            adminLogin.classList.add('hidden');
            adminDashboard.classList.remove('hidden');
            document.getElementById('login-form').reset();
            loadAdminMetrics();
        } else {
            Swal.fire('Login Failed', 'Invalid credentials', 'error');
        }
    } catch (error) {
        console.error("Login error", error);
        Swal.fire('Login Failed', 'Could not connect to the server for authentication.', 'error');
    }
});

document.getElementById('logout-btn').addEventListener('click', () => {
    isAuthenticated = false;
    adminToken = null;
    adminDashboard.classList.add('hidden');
    adminLogin.classList.remove('hidden');
});

// Load Admin Dashboard
async function loadAdminMetrics() {
    // 1. Load Entries Table via API
    const tbody = document.getElementById('entries-table-body');
    tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-gray-500">Loading data...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/entries/${activeDate}`);
        const entries = await response.json();

        tbody.innerHTML = '';
        entries.forEach(entry => {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-gray-800 transition-colors';
            tr.innerHTML = `
                <td class="px-4 py-3 font-mono text-gold font-bold">${entry.number}</td>
                <td class="px-4 py-3">${entry.name}</td>
                <td class="px-4 py-3">${entry.phone}</td>
                <td class="px-4 py-3 text-gray-400">${entry.address}</td>
                <td class="px-4 py-3">
                    <button onclick="deleteEntry('${entry.number}')" class="text-red-500 hover:text-red-400" title="Delete Entry"><i class="fas fa-trash"></i> Cancel</button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        if (entries.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-gray-500">No entries yet today.</td></tr>`;
        }
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-red-500">Failed to load entries</td></tr>`;
    }

    // 2. Load History via API
    const historyList = document.getElementById('history-list');
    historyList.innerHTML = '';

    try {
        const histResponse = await fetch(`${API_URL}/history`);
        const history = await histResponse.json();

        history.forEach(h => {
            const li = document.createElement('li');
            li.className = 'flex justify-between items-center bg-dark p-3 rounded-lg border border-gray-700';
            li.innerHTML = `
                <div class="flex items-center gap-3">
                    <span class="bg-gold text-dark font-bold px-2 py-1 rounded w-8 text-center">${h.winningNumber}</span>
                    <span class="font-medium">${h.winnerName}</span>
                </div>
                <span class="text-xs text-gray-500">${h.date}</span>
            `;
            historyList.appendChild(li);
        });
    } catch (error) {
        historyList.innerHTML = '<li class="text-red-500 text-sm">Failed to load history</li>';
    }
}

// Global scope function for HTML inline onClick
window.deleteEntry = async function (number) {
    const result = await Swal.fire({
        title: 'Cancel Entry?',
        text: `Are you sure you want to cancel the entry for number ${number}? It will be available again.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Yes, cancel it!'
    });

    if (result.isConfirmed) {
        try {
            await fetch(`${API_URL}/entries/${number}/${activeDate}`, { method: 'DELETE' });
            loadAdminMetrics();
            Swal.fire('Cancelled!', 'Number is available again.', 'success');
        } catch (error) {
            Swal.fire('Error', 'Failed to cancel the entry.', 'error');
        }
    }
}

// Winner Selection Logic
async function handleDrawWinner(forceNumber = null) {
    try {
        const response = await fetch(`${API_URL}/entries/${activeDate}`);
        const entries = await response.json();

        if (entries.length === 0) {
            Swal.fire('No Entries', 'Cannot draw a winner. The board is empty!', 'warning');
            return;
        }

        let winnerEntry;

        if (forceNumber) {
            winnerEntry = entries.find(e => e.number === forceNumber);
            if (!winnerEntry) {
                Swal.fire('Invalid', `Number ${forceNumber} has not been sold yet!`, 'error');
                return;
            }
        } else {
            // Random Draw
            const randomIndex = Math.floor(Math.random() * entries.length);
            winnerEntry = entries[randomIndex];
        }

        // Show nice animation
        let countdownStr = "Drawing...";

        Swal.fire({
            title: 'Drawing Winner...',
            html: `Drumroll please... <h2><strong id="swal-draw-num" style="color:#FFD700; font-size:48px;">??</strong></h2>`,
            allowOutsideClick: false,
            showConfirmButton: false,
            didOpen: () => {
                const el = document.getElementById('swal-draw-num');
                let jumbles = 0;
                const limit = 20; // 2 seconds of anim

                const interval = setInterval(() => {
                    const rand = entries[Math.floor(Math.random() * entries.length)].number;
                    el.innerText = rand;
                    jumbles++;

                    if (jumbles >= limit) {
                        clearInterval(interval);
                        el.innerText = winnerEntry.number;

                        setTimeout(async () => {
                            // Save winner to DB
                            await fetch(`${API_URL}/winner`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    winningNumber: winnerEntry.number,
                                    winnerName: winnerEntry.name,
                                    date: activeDate
                                })
                            });

                            localStorage.setItem('currentWinner', JSON.stringify({
                                number: winnerEntry.number,
                                name: winnerEntry.name,
                                phone: winnerEntry.phone,
                                date: activeDate
                            }));

                            loadAdminMetrics();
                            updateWinnerCard();

                            Swal.fire({
                                title: '🎉 WINNER! 🎉',
                                html: `Winning Number: <b>${winnerEntry.number}</b><br><br>Customer: <b>${winnerEntry.name}</b><br>Phone: ${winnerEntry.phone}`,
                                icon: 'success',
                                confirmButtonText: 'Awesome!'
                            });
                        }, 500);
                    }
                }, 100);
            }
        });
    } catch (err) {
        Swal.fire('Error', 'Database error during draw.', 'error');
    }
}

document.getElementById('draw-winner-btn').addEventListener('click', () => handleDrawWinner());

document.getElementById('manual-winner-btn').addEventListener('click', () => {
    let num = document.getElementById('manual-winner-input').value;
    if (num === "") return;
    num = formatNumber(parseInt(num, 10)); // normalize to '00' format
    handleDrawWinner(num);
});

// Export Excel functionality
document.getElementById('export-btn').addEventListener('click', async () => {
    try {
        const response = await fetch(`${API_URL}/entries/${activeDate}`);
        const entries = await response.json();

        if (entries.length === 0) {
            Swal.fire('Empty', 'Nothing to export', 'info');
            return;
        }

        // Prepare JSON for Worksheet
        const data = entries.map(e => ({
            "Number": e.number,
            "Customer Name": e.name,
            "Phone": e.phone,
            "Address/City": e.address,
            "Date": e.date
        }));

        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Today Entries");

        const dateStr = activeDate.replace(/[^a-zA-Z0-9-]/g, '_');
        XLSX.writeFile(wb, `WinToWin_Entries_${dateStr}.xlsx`);
    } catch (err) {
        Swal.fire('Error', 'Failed to fetch data for export.', 'error');
    }
});

// Daily Reset
document.getElementById('daily-reset-btn').addEventListener('click', async () => {
    const result = await Swal.fire({
        title: 'DANGER ZONE: End Day?',
        text: 'This will wipe the current board completely! Have you exported the data?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Yes, Wipe Board',
        cancelButtonText: 'Cancel'
    });

    if (result.isConfirmed) {
        // Warning 2
        const confirm2 = await Swal.fire({
            title: 'Setup New Session',
            text: 'Enter the date or session name for the new board:',
            input: 'text',
            inputValue: new Date().toISOString().split('T')[0],
            showCancelButton: true,
            confirmButtonText: 'Start New Session',
            preConfirm: (inputValue) => {
                if (!inputValue) {
                    Swal.showValidationMessage(`Please enter a date or name`);
                }
                return inputValue;
            }
        });

        if (confirm2.isConfirmed && confirm2.value) {
            try {
                // Technically we just point to a new date, but if we want to physically wipe the current date from DB:
                // For safety in a real app, you might just switch 'activeDate' and keep old records, 
                // but the prompt asked to clear the grid. Let's delete them from DB.
                await fetch(`${API_URL}/clear-board/${activeDate}`, { method: 'DELETE' });

                activeDate = confirm2.value.trim();
                localStorage.setItem('activeDate', activeDate);
                document.getElementById('header-date').textContent = `📅 Event Date: ${activeDate}`;

                localStorage.removeItem('currentWinner');
                updateWinnerCard();

                loadAdminMetrics();
                Swal.fire('Reset Complete', `New session started for ${activeDate}!`, 'success');
            } catch (err) {
                Swal.fire('Error', 'Failed to clear the database.', 'error');
            }
        }
    }
});

async function updateWinnerCard() {
    const winnerJson = localStorage.getItem('currentWinner');
    const card = document.getElementById('winner-announcement');

    // 1. Admin Dashboard Today's Winner Card
    if (winnerJson) {
        const winner = JSON.parse(winnerJson);
        if (winner.date === activeDate) {
            document.getElementById('winner-num-display').textContent = winner.number;
            document.getElementById('winner-name-display').textContent = winner.name;
            document.getElementById('winner-phone-display').textContent = winner.phone;
            card.classList.remove('hidden');
        } else {
            card.classList.add('hidden');
        }
    } else {
        card.classList.add('hidden');
    }

    try {
        // 2. Public Rotating Winner Announcement (Last known winner from DB History)
        const histResponse = await fetch(`${API_URL}/history`);
        const history = await histResponse.json();

        // Clear existing interval if any
        if (publicBannerInterval) {
            clearInterval(publicBannerInterval);
            publicBannerInterval = null;
        }

        const normalMsg = document.getElementById('public-normal-msg');
        const winnerMsg = document.getElementById('public-winner-msg');

        // Reset positions
        normalMsg.classList.remove('-translate-y-full');
        winnerMsg.classList.add('translate-y-full');
        winnerMsg.classList.remove('translate-y-0');

        if (history && history.length > 0) {
            const lastWinner = history[0];
            document.getElementById('public-winner-num').textContent = lastWinner.winningNumber;
            document.getElementById('public-winner-name').textContent = lastWinner.winnerName;

            let showWinner = false;

            // Start Rotation (Toggle every 3 seconds)
            publicBannerInterval = setInterval(() => {
                if (showWinner) {
                    // Show Normal
                    normalMsg.classList.remove('-translate-y-full');
                    winnerMsg.classList.remove('translate-y-0');
                    winnerMsg.classList.add('translate-y-full');
                } else {
                    // Show Winner
                    normalMsg.classList.add('-translate-y-full');
                    winnerMsg.classList.add('translate-y-0');
                    winnerMsg.classList.remove('translate-y-full');
                }
                showWinner = !showWinner;
            }, 3000); // 3 seconds per slide
        }
    } catch (err) {
        console.error("Failed to load public history banner.");
    }
}

// Initialization
window.onload = async () => {
    document.getElementById('header-date').textContent = `📅 Event Date: ${activeDate}`;
    renderGrid();
    await updateWinnerCard();
};
