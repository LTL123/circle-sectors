const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score-val');
const modeEl = document.getElementById('mode-val');
const questionEl = document.getElementById('question-text');
const instructionEl = document.getElementById('instruction-text');
const checkBtn = document.getElementById('check-btn');
const nextBtn = document.getElementById('next-btn');
const feedbackEl = document.getElementById('feedback');

// Game Constants
const CENTER_X = canvas.width / 2;
const CENTER_Y = canvas.height / 2;
const PIXELS_PER_UNIT = 30; // Reduced from 40 to fit 8 units (8*30 = 240 < 250)
const MAX_RADIUS = 240; // 8 units

// Game State
let gameState = {
    score: 0,
    currentMode: 'DRAW', // 'DRAW' or 'SHADE'
    targetType: null, // 'AREA', 'CIRCUMFERENCE', 'SECTOR_AREA', 'ARC_LENGTH'
    targetValue: 0,
    
    // User interaction state
    userRadius: 90, // pixels (3 units)
    userAngle: 0, // radians
    
    // For SHADE mode, the fixed radius of the base circle
    fixedRadiusUnits: 4, 
    
    isDragging: false,
    answered: false
};

// Utils
function toUnits(pixels) { return pixels / PIXELS_PER_UNIT; }
function toPixels(units) { return units * PIXELS_PER_UNIT; }

// Initialization
function init() {
    addEventListeners();
    nextQuestion();
    // draw() is called inside nextQuestion -> updateUI -> draw (actually nextQuestion calls draw directly)
}

function addEventListeners() {
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    
    checkBtn.addEventListener('click', checkAnswer);
    nextBtn.addEventListener('click', nextQuestion);
}

function nextQuestion() {
    gameState.answered = false;
    feedbackEl.classList.add('hidden');
    checkBtn.disabled = false;
    nextBtn.disabled = true;

    // Randomly pick a mode
    const modes = ['DRAW', 'SHADE'];
    gameState.currentMode = modes[Math.floor(Math.random() * modes.length)];
    
    if (gameState.currentMode === 'DRAW') {
        setupDrawQuestion();
    } else {
        setupShadeQuestion();
    }
    
    updateUI();
    draw();
}

function setupDrawQuestion() {
    // Randomly pick target type: Area or Circumference
    const types = ['AREA', 'CIRCUMFERENCE'];
    gameState.targetType = types[Math.floor(Math.random() * types.length)];
    
    // Generate a random radius (integer or .5) from 2 to 8
    const targetRadius = (Math.floor(Math.random() * 7) + 2) + (Math.random() > 0.5 ? 0.5 : 0);
    
    if (gameState.targetType === 'AREA') {
        gameState.targetValue = Math.PI * targetRadius * targetRadius;
        questionEl.textContent = `画一个圆，面积 ≈ ${gameState.targetValue.toFixed(1)} 平方单位`;
    } else {
        gameState.targetValue = 2 * Math.PI * targetRadius;
        questionEl.textContent = `画一个圆，周长 ≈ ${gameState.targetValue.toFixed(1)} 单位`;
    }
    
    instructionEl.textContent = "拖动蓝色手柄调整圆的大小。请参考下方的尺子。";
    gameState.userRadius = 60; // Reset start radius (2 units)
}

function setupShadeQuestion() {
    const types = ['SECTOR_AREA', 'ARC_LENGTH'];
    gameState.targetType = types[Math.floor(Math.random() * types.length)];
    
    // Fixed radius for this mode, 3 to 7
    gameState.fixedRadiusUnits = 3 + Math.floor(Math.random() * 5); 
    
    // Target angle (e.g., 30, 45, 60, 90, 120, 180, 270)
    const angles = [30, 45, 60, 90, 120, 135, 180, 270];
    const targetDegrees = angles[Math.floor(Math.random() * angles.length)];
    const targetRadians = targetDegrees * (Math.PI / 180);
    
    if (gameState.targetType === 'SECTOR_AREA') {
        // Area = (theta/2pi) * pi * r^2 = 0.5 * r^2 * theta
        gameState.targetValue = 0.5 * gameState.fixedRadiusUnits * gameState.fixedRadiusUnits * targetRadians;
        questionEl.textContent = `涂色一个扇形，面积 ≈ ${gameState.targetValue.toFixed(1)} 平方单位`;
    } else {
        // Arc = r * theta
        gameState.targetValue = gameState.fixedRadiusUnits * targetRadians;
        questionEl.textContent = `涂色一段弧，弧长 ≈ ${gameState.targetValue.toFixed(1)} 单位`;
    }
    
    instructionEl.textContent = `已知圆半径 = ${gameState.fixedRadiusUnits} 单位。拖动手柄涂色正确的部分。`;
    gameState.userAngle = 0.5; // Reset start angle
}

function updateUI() {
    modeEl.textContent = gameState.currentMode === 'DRAW' ? '画图' : '涂色';
    scoreEl.textContent = gameState.score;
}

// Input Handling
function onMouseDown(e) {
    if (gameState.answered) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Simple hit detection for the handle
    // We'll calculate handle position in draw() or store it
    // For now, just assume clicking anywhere starts interaction if near handle
    gameState.isDragging = true;
    updateFromMouse(mouseX, mouseY);
}

function onMouseMove(e) {
    if (!gameState.isDragging || gameState.answered) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    updateFromMouse(mouseX, mouseY);
}

function onMouseUp() {
    gameState.isDragging = false;
}

function updateFromMouse(x, y) {
    const dx = x - CENTER_X;
    const dy = y - CENTER_Y;
    
    if (gameState.currentMode === 'DRAW') {
        // Distance from center determines radius
        let dist = Math.sqrt(dx*dx + dy*dy);
        gameState.userRadius = Math.max(10, Math.min(dist, MAX_RADIUS));
    } else {
        // Angle determines sector
        // atan2(y, x) gives -PI to PI
        let angle = Math.atan2(dy, dx);
        if (angle < 0) angle += 2 * Math.PI;
        gameState.userAngle = angle;
    }
    draw();
}

// Drawing
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    drawGrid();
    drawRuler();
    
    if (gameState.currentMode === 'DRAW') {
        drawCircleMode();
    } else {
        drawShadeMode();
    }
}

function drawGrid() {
    ctx.strokeStyle = '#eee';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // Vertical lines
    for(let x = CENTER_X; x < canvas.width; x += PIXELS_PER_UNIT) {
        ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height);
    }
    for(let x = CENTER_X; x > 0; x -= PIXELS_PER_UNIT) {
        ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height);
    }
    // Horizontal lines
    for(let y = CENTER_Y; y < canvas.height; y += PIXELS_PER_UNIT) {
        ctx.moveTo(0, y); ctx.lineTo(canvas.width, y);
    }
    for(let y = CENTER_Y; y > 0; y -= PIXELS_PER_UNIT) {
        ctx.moveTo(0, y); ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();

    // Draw axes
    ctx.strokeStyle = '#ddd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CENTER_X, 0); ctx.lineTo(CENTER_X, canvas.height);
    ctx.moveTo(0, CENTER_Y); ctx.lineTo(canvas.width, CENTER_Y);
    ctx.stroke();
}

function drawRuler() {
    const rulerY = canvas.height - 40;
    ctx.strokeStyle = '#333';
    ctx.fillStyle = '#333';
    ctx.lineWidth = 2;
    
    ctx.beginPath();
    ctx.moveTo(0, rulerY); // Start from left edge
    ctx.lineTo(canvas.width, rulerY); // Go to right edge
    ctx.stroke();
    
    // Center tick
    ctx.beginPath();
    ctx.moveTo(CENTER_X, rulerY);
    ctx.lineTo(CENTER_X, rulerY + 15);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '14px Arial';
    ctx.fillText("0", CENTER_X - 4, rulerY + 30);
    ctx.lineWidth = 2;

    // Right side
    let unit = 1;
    for (let x = CENTER_X + PIXELS_PER_UNIT; x < canvas.width; x += PIXELS_PER_UNIT) {
        // Major tick
        ctx.beginPath();
        ctx.moveTo(x, rulerY);
        ctx.lineTo(x, rulerY + 10);
        ctx.stroke();
        ctx.fillText(unit++, x - 3, rulerY + 25);

        // Minor tick (0.5)
        const halfX = x - PIXELS_PER_UNIT / 2;
        if (halfX > CENTER_X) {
            ctx.beginPath();
            ctx.moveTo(halfX, rulerY);
            ctx.lineTo(halfX, rulerY + 5);
            ctx.stroke();
        }
    }

    // Left side
    unit = 1;
    for (let x = CENTER_X - PIXELS_PER_UNIT; x > 0; x -= PIXELS_PER_UNIT) {
        // Major tick
        ctx.beginPath();
        ctx.moveTo(x, rulerY);
        ctx.lineTo(x, rulerY + 10);
        ctx.stroke();
        ctx.fillText(unit++, x - 3, rulerY + 25);

        // Minor tick (0.5)
        const halfX = x + PIXELS_PER_UNIT / 2;
        if (halfX < CENTER_X) {
            ctx.beginPath();
            ctx.moveTo(halfX, rulerY);
            ctx.lineTo(halfX, rulerY + 5);
            ctx.stroke();
        }
    }
    
    ctx.fillText("单位", canvas.width - 40, rulerY + 5);
}

function drawCircleMode() {
    // Draw the circle
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, gameState.userRadius, 0, 2 * Math.PI);
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(52, 152, 219, 0.1)';
    ctx.fill();
    
    // Draw radius line
    ctx.beginPath();
    ctx.moveTo(CENTER_X, CENTER_Y);
    ctx.lineTo(CENTER_X + gameState.userRadius, CENTER_Y);
    ctx.strokeStyle = '#e74c3c';
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // Draw Handle
    ctx.beginPath();
    ctx.arc(CENTER_X + gameState.userRadius, CENTER_Y, 8, 0, 2 * Math.PI);
    ctx.fillStyle = '#e74c3c';
    ctx.fill();
    
    // Show current radius text only if answered (feedback)
    if (gameState.answered) {
        const rUnits = toUnits(gameState.userRadius);
        ctx.fillStyle = '#000';
        ctx.font = '16px Arial';
        ctx.fillText(`半径 = ${rUnits.toFixed(2)}`, CENTER_X + gameState.userRadius / 2, CENTER_Y - 10);
    }
}

function drawShadeMode() {
    const rPixels = toPixels(gameState.fixedRadiusUnits);
    
    // Draw base circle
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, rPixels, 0, 2 * Math.PI);
    ctx.strokeStyle = '#bdc3c7';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Draw shaded sector
    ctx.beginPath();
    ctx.moveTo(CENTER_X, CENTER_Y);
    ctx.arc(CENTER_X, CENTER_Y, rPixels, 0, gameState.userAngle);
    ctx.lineTo(CENTER_X, CENTER_Y);
    ctx.fillStyle = 'rgba(46, 204, 113, 0.4)';
    ctx.fill();
    ctx.strokeStyle = '#2ecc71';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // Draw Handle
    const handleX = CENTER_X + Math.cos(gameState.userAngle) * rPixels;
    const handleY = CENTER_Y + Math.sin(gameState.userAngle) * rPixels;
    
    ctx.beginPath();
    ctx.arc(handleX, handleY, 8, 0, 2 * Math.PI);
    ctx.fillStyle = '#2ecc71';
    ctx.fill();
    
    // Draw Text
    ctx.fillStyle = '#000';
    ctx.font = '16px Arial';
    ctx.fillText(`半径 = ${gameState.fixedRadiusUnits}`, CENTER_X + 10, CENTER_Y - 10);

    // Display Angle
    const degrees = (gameState.userAngle * 180 / Math.PI).toFixed(1);
    ctx.fillStyle = '#2c3e50';
    ctx.font = 'bold 14px Arial';
    // Position the angle text slightly offset from center in the direction of half the angle
    const halfAngle = gameState.userAngle / 2;
    const textDist = 40;
    const textX = CENTER_X + Math.cos(halfAngle) * textDist;
    const textY = CENTER_Y + Math.sin(halfAngle) * textDist;
    ctx.fillText(`${degrees}°`, textX, textY);
}


function checkAnswer() {
    gameState.answered = true;
    checkBtn.disabled = true;
    nextBtn.disabled = false;
    
    let userValue, errorMargin, actualValue;
    let message = "";
    
    if (gameState.currentMode === 'DRAW') {
        const r = toUnits(gameState.userRadius);
        if (gameState.targetType === 'AREA') {
            userValue = Math.PI * r * r;
        } else {
            userValue = 2 * Math.PI * r;
        }
        
        // Calculate the ideal radius needed
        let idealRadius;
        if (gameState.targetType === 'AREA') idealRadius = Math.sqrt(gameState.targetValue / Math.PI);
        else idealRadius = gameState.targetValue / (2 * Math.PI);

        message = `你的半径: ${r.toFixed(2)}. 目标半径: ${idealRadius.toFixed(2)}. `;
        
    } else { // SHADE
        const r = gameState.fixedRadiusUnits;
        const theta = gameState.userAngle;
        
        if (gameState.targetType === 'SECTOR_AREA') {
            userValue = 0.5 * r * r * theta;
        } else {
            userValue = r * theta;
        }
        
        // Calculate ideal angle
        let idealTheta;
        if (gameState.targetType === 'SECTOR_AREA') idealTheta = gameState.targetValue / (0.5 * r * r);
        else idealTheta = gameState.targetValue / r;
        
        const idealDeg = idealTheta * (180/Math.PI);
        const userDeg = theta * (180/Math.PI);
        
        message = `你的角度: ${userDeg.toFixed(1)}°. 目标角度: ${idealDeg.toFixed(1)}°. `;
    }
    
    // Allow 10% error
    const error = Math.abs(userValue - gameState.targetValue);
    const tolerance = gameState.targetValue * 0.1; 
    
    if (error <= tolerance) {
        gameState.score += 10;
        feedbackEl.className = "feedback success";
        feedbackEl.innerHTML = `回答正确! ${message} <br> 你的值: ${userValue.toFixed(2)} vs 目标值: ${gameState.targetValue.toFixed(2)}`;
    } else {
        feedbackEl.className = "feedback error";
        feedbackEl.innerHTML = `请再试一次! ${message} <br> 你的值: ${userValue.toFixed(2)} vs 目标值: ${gameState.targetValue.toFixed(2)}`;
    }
    
    feedbackEl.classList.remove('hidden');
    updateUI();
    draw(); // Redraw to show extra info if any
}

// Start
init();
