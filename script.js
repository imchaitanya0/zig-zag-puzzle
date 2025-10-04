// Main game script (migrated from inline script)
let uploadedImage = null;
let currentDifficulty = 5;
let puzzlePieces = [];
let boardSlots = [];
let timerInterval = null;
let startTime = null;
let isPaused = false;
let elapsedTime = 0;
let draggedPiece = null;
let selectedPiece = null; // declared early to avoid TDZ errors

const imageInput = document.getElementById('imageInput');
const difficultySelect = document.getElementById('difficulty');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const gameArea = document.getElementById('gameArea');
const piecesGrid = document.getElementById('piecesGrid');
const board = document.getElementById('board');
const status = document.getElementById('status');
const timerDisplay = document.getElementById('timer');
const pauseBtn = document.getElementById('pauseBtn');
const exitBtn = document.getElementById('exitBtn');
const referencePanelImage = document.getElementById('referencePanelImage');

// Create difficulty badge element next to the select for visual feedback (if select exists)
let difficultyBadge = null;
if (difficultySelect) {
    difficultyBadge = document.createElement('span');
    difficultyBadge.className = 'difficulty-badge badge-easy';
    difficultyBadge.textContent = 'Easy';
    difficultySelect.insertAdjacentElement('afterend', difficultyBadge);
}

function updateDifficultyBadge(value) {
    if (!difficultyBadge) return;
    const v = parseInt(value, 10);
    difficultyBadge.className = 'difficulty-badge';
    if (v === 5) { difficultyBadge.classList.add('badge-easy'); difficultyBadge.textContent = 'Easy'; }
    else if (v === 20) { difficultyBadge.classList.add('badge-medium'); difficultyBadge.textContent = 'Medium'; }
    else if (v === 40) { difficultyBadge.classList.add('badge-hard'); difficultyBadge.textContent = 'Hard'; }
    else if (v === 80) { difficultyBadge.classList.add('badge-expert'); difficultyBadge.textContent = 'Expert'; }
    else if (v === 100) { difficultyBadge.classList.add('badge-master'); difficultyBadge.textContent = 'Master'; }
}

if (imageInput) imageInput.addEventListener('change', handleImageUpload);
if (difficultySelect) difficultySelect.addEventListener('change', (e) => {
    currentDifficulty = parseInt(e.target.value);
    updateDifficultyBadge(e.target.value);
});
if (startBtn) startBtn.addEventListener('click', startPuzzle);
if (resetBtn) resetBtn.addEventListener('click', resetPuzzle);
if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
if (exitBtn) exitBtn.addEventListener('click', showExitModal);

function togglePause() {
    if (!startTime) return;
    if (!isPaused) {
        isPaused = true;
        clearInterval(timerInterval);
        timerInterval = null;
        piecesGrid.classList.add('pieces-hidden');
        pauseBtn.textContent = "▶️ Resume";
        pauseBtn.classList.add('paused');
        timerDisplay.classList.add('paused');
        elapsedTime = Date.now() - startTime;
    } else {
        isPaused = false;
        startTime = Date.now() - elapsedTime;
        startTimer();
        piecesGrid.classList.remove('pieces-hidden');
        pauseBtn.textContent = "⏸️ Pause";
        pauseBtn.classList.remove('paused');
        timerDisplay.classList.remove('paused');
    }
}

function showExitModal() {
    const modal = document.getElementById('exitModal');
    if (modal) modal.style.display = 'flex';
    timerDisplay.classList.add('paused');
}

function hideExitModal() {
    const modal = document.getElementById('exitModal');
    if (modal) modal.style.display = 'none';
    timerDisplay.classList.remove('paused');
}

function confirmExit() { window.location.href = 'index.html'; }

function resetPuzzle() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    piecesGrid.innerHTML = '';
    board.innerHTML = '';
    elapsedTime = 0;
    startTime = Date.now();
    timerDisplay.textContent = 'Time: 00:00';
    isPaused = false;
    pauseBtn.textContent = "⏸️ Pause";
    pauseBtn.classList.remove('paused');
    piecesGrid.classList.remove('pieces-hidden');
    status.textContent = '';
    // clear any selection state
    selectedPiece = null;
    createPuzzle();
    startTimer();
    resetBtn.disabled = false;
}

function handleImageUpload(e) {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            uploadedImage = new Image();
            uploadedImage.onload = () => {
                startBtn.disabled = false;
                status.textContent = '✅ Image loaded! Select difficulty and click Start Puzzle';
            };
            uploadedImage.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }
}

function startPuzzle() {
    if (!uploadedImage) {
        status.textContent = 'Please upload an image first.';
        return;
    }
    // ensure badge reflects the difficulty when starting
    updateDifficultyBadge(difficultySelect.value);
    gameArea.style.display = 'grid';
    resetBtn.disabled = false;
    // Show controls early so user can interact even if puzzle creation fails
    if (pauseBtn) { pauseBtn.style.display = 'inline-block'; pauseBtn.disabled = false; }
    if (exitBtn) { exitBtn.style.display = 'inline-block'; }
    status.textContent = '';
    referencePanelImage.src = uploadedImage.src;
    document.getElementById('referencePanel').style.display = 'block';
    // show timer and reset any paused state
    if (timerDisplay) {
        timerDisplay.style.display = 'block';
        timerDisplay.classList.remove('paused');
    }
    // create puzzle safely and report errors without breaking UI
    try {
        createPuzzle();
        startTimer();
    } catch (err) {
        console.error('Error creating puzzle:', err);
        status.textContent = 'Error: could not create puzzle. Check image size or try another image.';
    }
    isPaused = false;
    piecesGrid.classList.remove('pieces-hidden');
    pauseBtn.textContent = "⏸️ Pause";
    pauseBtn.classList.remove('paused');
    timerDisplay.classList.remove('paused');
    startBtn.style.display = 'none';
    if (difficultySelect) difficultySelect.style.display = 'none';
    const fileWrapper = document.getElementById('fileInputWrapper');
    if (fileWrapper) fileWrapper.style.display = 'none';
    if (resetBtn) { resetBtn.style.display = 'inline-block'; resetBtn.disabled = false; }
}

function createPuzzle() {
    // defensive checks
    if (!board || !piecesGrid) {
        throw new Error('Missing board or piecesGrid element');
    }
    // clear previous content and state
    piecesGrid.innerHTML = '';
    board.innerHTML = '';
    selectedPiece = null;
    puzzlePieces = [];
    boardSlots = [];
    const gridSize = getGridSize(currentDifficulty);
    const cols = gridSize.cols;
    const rows = gridSize.rows;
    const boardSize = 500;
    const pieceWidth = boardSize / cols;
    const pieceHeight = boardSize / rows;
    board.style.width = boardSize + 'px';
    board.style.height = boardSize + 'px';
    board.style.gridTemplateColumns = `repeat(${cols}, ${pieceWidth}px)`;
    board.style.gridTemplateRows = `repeat(${rows}, ${pieceHeight}px)`;
    for (let i = 0; i < currentDifficulty; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        slot.dataset.position = i;
        slot.style.width = pieceWidth + 'px';
        slot.style.height = pieceHeight + 'px';
        slot.addEventListener('dragover', handleDragOver);
        slot.addEventListener('drop', handleDrop);
        slot.addEventListener('dragleave', handleDragLeave);
        // click-to-place support
        slot.addEventListener('click', handleSlotClick);
        board.appendChild(slot);
        boardSlots.push(slot);
    }
    const pieces = [];
    for (let i = 0; i < currentDifficulty; i++) { pieces.push(i); }
    pieces.sort(() => Math.random() - 0.5);
    pieces.forEach((pieceIndex) => {
        const row = Math.floor(pieceIndex / cols);
        const col = pieceIndex % cols;
        const piece = document.createElement('div');
        piece.className = 'piece';
        piece.draggable = true;
        piece.dataset.position = pieceIndex;
        const scaleX = uploadedImage.width / boardSize;
        const scaleY = uploadedImage.height / boardSize;
        piece.style.width = pieceWidth + 'px';
        piece.style.height = pieceHeight + 'px';
        piece.style.backgroundImage = `url(${uploadedImage.src})`;
        piece.style.backgroundPosition = `-${col * pieceWidth}px -${row * pieceHeight}px`;
        piece.style.backgroundSize = `${boardSize}px ${boardSize}px`;
        piece.addEventListener('dragstart', handleDragStart);
        piece.addEventListener('dragend', handleDragEnd);
        // click-to-place support
        piece.addEventListener('click', handlePieceClick);
        piecesGrid.appendChild(piece);
        puzzlePieces.push(piece);
    });
}

function getGridSize(numPieces) {
    const sqrt = Math.sqrt(numPieces);
    if (numPieces === 5) return { rows: 1, cols: 5 };
    if (numPieces === 20) return { rows: 4, cols: 5 };
    if (numPieces === 40) return { rows: 5, cols: 8 };
    if (numPieces === 80) return { rows: 8, cols: 10 };
    if (numPieces === 100) return { rows: 10, cols: 10 };
}

// ...existing code...

function handleDragStart(e) {
    draggedPiece = e.target;
    e.target.classList.add('dragging');
    // Some browsers require dataTransfer data to allow drops
    try {
        if (e.dataTransfer) {
            e.dataTransfer.setData('text/plain', e.target.dataset.position || '');
            e.dataTransfer.effectAllowed = 'move';
            // set a drag image so it looks smooth
            if (e.dataTransfer.setDragImage) {
                e.dataTransfer.setDragImage(e.target, 10, 10);
            }
        }
    } catch (err) {
        // ignore - non-critical
    }
}

function handleDragEnd(e) { 
    if (e && e.target) e.target.classList.remove('dragging');
    // clear draggedPiece to avoid stale reference
    draggedPiece = null;
}
function handleDragOver(e) { e.preventDefault(); e.currentTarget.classList.add('drag-over'); }
function handleDragLeave(e) { e.currentTarget.classList.remove('drag-over'); }

function handleDrop(e) {
    e.preventDefault();
    const slot = e.currentTarget;
    slot.classList.remove('drag-over');
    // support both drag-and-drop (draggedPiece) and HTML5 dataTransfer
    if (slot.classList.contains('filled')) return;
    let piece = null;
    if (draggedPiece) piece = draggedPiece;
    else if (e.dataTransfer) {
        const pos = e.dataTransfer.getData('text/plain');
        if (pos) piece = Array.from(document.querySelectorAll('.piece')).find(p => p.dataset.position === pos);
    }
    if (!piece) return;
    const piecePosition = piece.dataset.position;
    const slotPosition = slot.dataset.position;
    if (piecePosition === slotPosition) {
        slot.appendChild(piece);
        slot.classList.add('filled');
        piece.draggable = false;
        piece.style.cursor = 'default';
        piece.classList.remove('selected');
        // if this was the selected piece, clear selection
        if (selectedPiece === piece) selectedPiece = null;
        // clear draggedPiece if it was used
        draggedPiece = null;
        checkCompletion();
    } else {
        slot.style.background = '#feb2b2';
        setTimeout(() => { slot.style.background = ''; }, 300);
    }
}

// click-to-place handlers (touch-friendly)
function handlePieceClick(e) {
    const piece = e.currentTarget;
    // toggle selection
    if (selectedPiece && selectedPiece !== piece) {
        selectedPiece.classList.remove('selected');
    }
    if (piece.classList.contains('selected')) {
        piece.classList.remove('selected');
        selectedPiece = null;
    } else {
        piece.classList.add('selected');
        selectedPiece = piece;
    }
}

function handleSlotClick(e) {
    const slot = e.currentTarget;
    if (!selectedPiece) return;
    if (slot.classList.contains('filled')) return;
    const piecePosition = selectedPiece.dataset.position;
    const slotPosition = slot.dataset.position;
    if (piecePosition === slotPosition) {
        slot.appendChild(selectedPiece);
        slot.classList.add('filled');
        selectedPiece.draggable = false;
        selectedPiece.style.cursor = 'default';
        selectedPiece.classList.remove('selected');
        selectedPiece = null;
        checkCompletion();
    } else {
        slot.style.background = '#feb2b2';
        setTimeout(() => { slot.style.background = ''; }, 300);
    }
}

function checkCompletion() { const filled = document.querySelectorAll('.slot.filled').length; if (filled === currentDifficulty) { stopTimer(); status.textContent = `🎉 Congratulations! Puzzle completed in ${timerDisplay.textContent.split(': ')[1]}!`; status.classList.add('success'); setTimeout(() => status.classList.remove('success'), 500); } }

function startTimer() { startTime = Date.now(); timerInterval = setInterval(updateTimer, 1000); }
function stopTimer() { if (timerInterval) { clearInterval(timerInterval); timerInterval = null; } }
function updateTimer() { const elapsed = Math.floor((Date.now() - startTime) / 1000); const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0'); const seconds = (elapsed % 60).toString().padStart(2, '0'); timerDisplay.textContent = `Time: ${minutes}:${seconds}`; }

// Modal button hookups (ensure elements exist when script runs)
document.addEventListener('DOMContentLoaded', () => {
    const cancel = document.getElementById('exitCancel');
    const confirm = document.getElementById('exitConfirm');
    if (cancel) cancel.addEventListener('click', hideExitModal);
    if (confirm) confirm.addEventListener('click', confirmExit);
    // Hide timer until the game starts
    if (timerDisplay) timerDisplay.style.display = 'none';
});