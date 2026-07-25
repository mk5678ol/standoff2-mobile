// ===== GAME STATE =====
const gameState = {
    health: 100,
    maxHealth: 100,
    ammo: 12,
    maxAmmo: 12,
    reserve: 120,
    kills: 0,
    score: 0,
    isGameRunning: true,
    isPaused: false,
    weapons: {
        currentWeapon: 'usp',
        usp: { damage: 25, fireRate: 100, ammo: 12, maxAmmo: 12 },
        ak47: { damage: 35, fireRate: 100, ammo: 30, maxAmmo: 30 }
    }
};

// ===== THREE.JS SETUP =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);
scene.fog = new THREE.Fog(0x0a0a0a, 100, 300);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.6, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowShadowMap;
document.getElementById('gameContainer').appendChild(renderer.domElement);

// ===== LIGHTING =====
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
directionalLight.position.set(50, 50, 50);
directionalLight.castShadow = true;
directionalLight.shadow.camera.left = -150;
directionalLight.shadow.camera.right = 150;
directionalLight.shadow.camera.top = 150;
directionalLight.shadow.camera.bottom = -150;
directionalLight.shadow.mapSize.width = 2048;
directionalLight.shadow.mapSize.height = 2048;
directionalLight.shadow.bias = -0.0001;
scene.add(directionalLight);

// ===== MAP CREATION =====
function createMap() {
    // Ground
    const groundGeometry = new THREE.PlaneGeometry(300, 300);
    const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.userData.type = 'ground';
    scene.add(ground);

    // Outer Walls
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 });
    
    // Wall 1 (Front)
    const wall1 = new THREE.Mesh(new THREE.BoxGeometry(300, 15, 2), wallMaterial);
    wall1.position.set(0, 7.5, -150);
    wall1.castShadow = true;
    wall1.receiveShadow = true;
    scene.add(wall1);

    // Wall 2 (Left)
    const wall2 = new THREE.Mesh(new THREE.BoxGeometry(2, 15, 300), wallMaterial);
    wall2.position.set(-150, 7.5, 0);
    wall2.castShadow = true;
    wall2.receiveShadow = true;
    scene.add(wall2);

    // Wall 3 (Right)
    const wall3 = new THREE.Mesh(new THREE.BoxGeometry(2, 15, 300), wallMaterial);
    wall3.position.set(150, 7.5, 0);
    wall3.castShadow = true;
    wall3.receiveShadow = true;
    scene.add(wall3);

    // Wall 4 (Back)
    const wall4 = new THREE.Mesh(new THREE.BoxGeometry(300, 15, 2), wallMaterial);
    wall4.position.set(0, 7.5, 150);
    wall4.castShadow = true;
    wall4.receiveShadow = true;
    scene.add(wall4);

    // Pillars
    const pillarMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2a2a });
    for (let i = -80; i <= 80; i += 40) {
        for (let j = -80; j <= 80; j += 40) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(10, 20, 10), pillarMaterial);
            pillar.position.set(i, 10, j);
            pillar.castShadow = true;
            pillar.receiveShadow = true;
            scene.add(pillar);
        }
    }

    // Platforms
    const platformMaterial = new THREE.MeshStandardMaterial({ color: 0x404040 });
    const platform1 = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 40), platformMaterial);
    platform1.position.set(-60, 5, -60);
    platform1.castShadow = true;
    platform1.receiveShadow = true;
    scene.add(platform1);

    const platform2 = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 40), platformMaterial);
    platform2.position.set(60, 5, 60);
    platform2.castShadow = true;
    platform2.receiveShadow = true;
    scene.add(platform2);
}

// ===== PLAYER CONTROL =====
const playerState = {
    position: new THREE.Vector3(0, 1.6, 50),
    velocity: new THREE.Vector3(0, 0, 0),
    speed: 0.2,
    jumpForce: 0.25,
    isJumping: false,
    yaw: 0,
    pitch: 0,
    isShooting: false,
    lastShotTime: 0
};

// Keyboard controls
const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') e.preventDefault();
});
document.addEventListener('keyup', (e) => keys[e.key.toLowerCase()] = false);

// Mobile joystick
let joystickActive = false;
let joystickStart = { x: 0, y: 0 };
let joystickCurrent = { x: 0, y: 0 };

const leftJoystick = document.getElementById('leftJoystick');
const leftJoystickKnob = document.getElementById('leftJoystickKnob');

leftJoystick.addEventListener('touchstart', (e) => {
    joystickActive = true;
    const touch = e.touches[0];
    const rect = leftJoystick.getBoundingClientRect();
    joystickStart.x = touch.clientX - rect.left - rect.width / 2;
    joystickStart.y = touch.clientY - rect.top - rect.height / 2;
});

document.addEventListener('touchmove', (e) => {
    if (!joystickActive) return;
    const touch = e.touches[0];
    const rect = leftJoystick.getBoundingClientRect();
    joystickCurrent.x = touch.clientX - rect.left - rect.width / 2;
    joystickCurrent.y = touch.clientY - rect.top - rect.height / 2;

    const distance = Math.sqrt(joystickCurrent.x ** 2 + joystickCurrent.y ** 2);
    const maxDistance = 50;
    if (distance > maxDistance) {
        const angle = Math.atan2(joystickCurrent.y, joystickCurrent.x);
        joystickCurrent.x = Math.cos(angle) * maxDistance;
        joystickCurrent.y = Math.sin(angle) * maxDistance;
    }

    leftJoystickKnob.style.transform = `translate(calc(-50% + ${joystickCurrent.x}px), calc(-50% + ${joystickCurrent.y}px))`;
}, { passive: true });

document.addEventListener('touchend', () => {
    joystickActive = false;
    joystickCurrent = { x: 0, y: 0 };
    leftJoystickKnob.style.transform = 'translate(-50%, -50%)';
});

// Mouse look for desktop
let lastMouseX = 0;
let lastMouseY = 0;
let isMouseMoving = false;

document.addEventListener('mousemove', (e) => {
    if (isMouseMoving && !gameState.isPaused) {
        const deltaX = e.clientX - lastMouseX;
        const deltaY = e.clientY - lastMouseY;
        playerState.yaw -= deltaX * 0.008;
        playerState.pitch -= deltaY * 0.008;
        playerState.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, playerState.pitch));
    }
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

document.addEventListener('mousedown', () => {
    isMouseMoving = true;
    document.body.requestPointerLock = document.body.requestPointerLock || document.body.mozRequestPointerLock;
    document.body.requestPointerLock();
});

document.addEventListener('mouseup', () => {
    isMouseMoving = false;
});

// ===== TOUCH CONTROLS =====
const shootBtn = document.getElementById('shootBtn');
shootBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    playerState.isShooting = true;
});

shootBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    playerState.isShooting = false;
});

shootBtn.addEventListener('mousedown', () => {
    playerState.isShooting = true;
});

shootBtn.addEventListener('mouseup', () => {
    playerState.isShooting = false;
});

// Reload button
const reloadBtn = document.getElementById('reloadBtn');
reloadBtn.addEventListener('click', reload);

// Pause button
const pauseBtn = document.getElementById('pauseBtn');
pauseBtn.addEventListener('click', togglePause);

function togglePause() {
    gameState.isPaused = !gameState.isPaused;
    document.getElementById('pauseMenu').classList.toggle('active');
}

function resumeGame() {
    gameState.isPaused = false;
    document.getElementById('pauseMenu').classList.remove('active');
}

function restartGame() {
    location.reload();
}

window.resumeGame = resumeGame;
window.restartGame = restartGame;

// ===== ENEMY CLASS =====
class Enemy {
    constructor(x, z) {
        this.health = 50;
        this.maxHealth = 50;
        this.position = new THREE.Vector3(x, 1.8, z);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.speed = 0.08;
        this.lastAttackTime = 0;
        this.attackCooldown = 1000;
        this.isAlive = true;

        // Body
        const bodyGeometry = new THREE.BoxGeometry(0.6, 1.8, 0.6);
        const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xcc0000 });
        this.mesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.position.copy(this.position);

        // Head
        const headGeometry = new THREE.SphereGeometry(0.35, 8, 8);
        const headMaterial = new THREE.MeshStandardMaterial({ color: 0xff6666 });
        this.head = new THREE.Mesh(headGeometry, headMaterial);
        this.head.castShadow = true;
        this.head.receiveShadow = true;
        this.head.position.y = 0.8;
        this.mesh.add(this.head);

        // Health bar
        this.healthBarGeometry = new THREE.BoxGeometry(0.8, 0.1, 0.1);
        this.healthBarMaterial = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
        this.healthBar = new THREE.Mesh(this.healthBarGeometry, this.healthBarMaterial);
        this.healthBar.position.y = 1.2;
        this.mesh.add(this.healthBar);

        scene.add(this.mesh);
    }

    update() {
        if (!this.isAlive) return;

        // AI behavior - follow player
        const direction = playerState.position.clone().sub(this.position);
        const distance = direction.length();

        if (distance > 1) {
            direction.normalize();
            this.position.add(direction.clone().multiplyScalar(this.speed));
        }

        // Gravity
        this.velocity.y -= 0.01;
        this.position.y += this.velocity.y;

        // Ground collision
        if (this.position.y <= 1.8) {
            this.position.y = 1.8;
            this.velocity.y = 0;
        }

        this.mesh.position.copy(this.position);

        // Update health bar
        const healthPercent = Math.max(0, this.health / this.maxHealth);
        this.healthBar.scale.x = healthPercent;
        this.healthBar.position.x = (1 - healthPercent) * 0.4 - 0.4;
    }

    takeDamage(damage) {
        this.health -= damage;
        if (this.health <= 0) {
            this.isAlive = false;
        }
    }

    isDead() {
        return this.health <= 0;
    }

    remove() {
        scene.remove(this.mesh);
    }
}

// ===== ENEMY MANAGER =====
const enemies = [];
const maxEnemies = 5;
let spawnCounter = 0;

function spawnEnemy() {
    if (enemies.length >= maxEnemies) return;

    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 50;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;

    // Keep enemy within map bounds
    const boundX = Math.max(-140, Math.min(140, x));
    const boundZ = Math.max(-140, Math.min(140, z));

    enemies.push(new Enemy(boundX, boundZ));
}

// ===== SHOOTING SYSTEM =====
function shoot() {
    const now = Date.now();
    if (now - playerState.lastShotTime < gameState.weapons[gameState.currentWeapon].fireRate) {
        return;
    }

    if (gameState.ammo <= 0) {
        return;
    }

    playerState.lastShotTime = now;
    gameState.ammo--;

    // Raycasting
    const raycaster = new THREE.Raycaster(camera.position, camera.getWorldDirection(new THREE.Vector3()));
    const intersects = raycaster.intersectObjects(scene.children, true);

    for (let i = 0; i < intersects.length; i++) {
        const object = intersects[i].object;
        
        // Check if hit is an enemy
        for (let j = 0; j < enemies.length; j++) {
            if (enemies[j].mesh === object || enemies[j].mesh.children.includes(object)) {
                const damage = gameState.weapons[gameState.currentWeapon].damage;
                enemies[j].takeDamage(damage);

                if (enemies[j].isDead()) {
                    enemies[j].remove();
                    enemies.splice(j, 1);
                    gameState.kills++;
                    gameState.score += 100;
                }
                return;
            }
        }
    }
}

function reload() {
    if (gameState.reserve > 0) {
        const ammoNeeded = gameState.maxAmmo - gameState.ammo;
        const ammoToAdd = Math.min(ammoNeeded, gameState.reserve);
        gameState.ammo += ammoToAdd;
        gameState.reserve -= ammoToAdd;
    }
}

// ===== UPDATE HUD =====
function updateHUD() {
    document.getElementById('health').textContent = Math.max(0, gameState.health);
    document.getElementById('maxHealth').textContent = gameState.maxHealth;
    document.getElementById('ammo').textContent = gameState.ammo;
    document.getElementById('reserve').textContent = gameState.reserve;
    document.getElementById('kills').textContent = gameState.kills;
    document.getElementById('score').textContent = gameState.score;
}

// ===== FPS COUNTER =====
let frameCount = 0;
let lastTime = Date.now();

function updateFPS() {
    const currentTime = Date.now();
    if (currentTime - lastTime >= 1000) {
        document.getElementById('fps').textContent = frameCount;
        frameCount = 0;
        lastTime = currentTime;
    }
    frameCount++;
}

// ===== MAIN GAME LOOP =====
function animate() {
    requestAnimationFrame(animate);

    if (gameState.isPaused) {
        renderer.render(scene, camera);
        return;
    }

    // Player movement with joystick or keyboard
    const forward = new THREE.Vector3(Math.sin(playerState.yaw), 0, Math.cos(playerState.yaw));
    const right = new THREE.Vector3(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));

    // Keyboard input
    if (keys['w'] || keys['arrowup']) playerState.position.add(forward.clone().multiplyScalar(playerState.speed));
    if (keys['s'] || keys['arrowdown']) playerState.position.add(forward.clone().multiplyScalar(-playerState.speed));
    if (keys['a'] || keys['arrowleft']) playerState.position.add(right.clone().multiplyScalar(-playerState.speed));
    if (keys['d'] || keys['arrowright']) playerState.position.add(right.clone().multiplyScalar(playerState.speed));

    // Joystick input (mobile)
    if (joystickActive || (joystickCurrent.x !== 0 || joystickCurrent.y !== 0)) {
        const magnitude = Math.sqrt(joystickCurrent.x ** 2 + joystickCurrent.y ** 2) / 50;
        const joystickAngle = Math.atan2(joystickCurrent.y, joystickCurrent.x);
        const adjustedAngle = joystickAngle - playerState.yaw;
        
        const moveX = Math.cos(adjustedAngle) * magnitude;
        const moveZ = Math.sin(adjustedAngle) * magnitude;
        
        playerState.position.x += moveX * playerState.speed;
        playerState.position.z += moveZ * playerState.speed;
    }

    // Jump
    if ((keys[' '] || keys['w']) && !playerState.isJumping) {
        playerState.velocity.y = playerState.jumpForce;
        playerState.isJumping = true;
    }

    // Gravity
    playerState.velocity.y -= 0.015;
    playerState.position.y += playerState.velocity.y;

    // Ground collision
    if (playerState.position.y <= 1.6) {
        playerState.position.y = 1.6;
        playerState.velocity.y = 0;
        playerState.isJumping = false;
    }

    // Map boundary
    playerState.position.x = Math.max(-145, Math.min(145, playerState.position.x));
    playerState.position.z = Math.max(-145, Math.min(145, playerState.position.z));

    // Update camera
    camera.position.copy(playerState.position);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = playerState.yaw;
    camera.rotation.x = playerState.pitch;

    // Shooting
    if (playerState.isShooting || keys['click']) {
        shoot();
    }

    // Update enemies
    enemies.forEach(enemy => enemy.update());

    // Remove dead enemies
    for (let i = enemies.length - 1; i >= 0; i--) {
        if (enemies[i].isDead()) {
            enemies[i].remove();
            enemies.splice(i, 1);
        }
    }

    // Spawn new enemies
    spawnCounter++;
    if (spawnCounter > 120) {
        spawnEnemy();
        spawnCounter = 0;
    }

    // Keep at least 3 enemies
    while (enemies.length < 3) {
        spawnEnemy();
    }

    // Update UI
    updateHUD();
    updateFPS();

    // Render
    renderer.render(scene, camera);
}

// ===== HANDLE WINDOW RESIZE =====
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ===== PREVENT DOUBLE TAP ZOOM =====
let lastTouchEnd = 0;
document.addEventListener('touchend', function(event) {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, false);

// ===== INITIALIZE GAME =====
console.log('Initializing Standoff 2 Mobile Game...');
createMap();

// Spawn initial enemies
for (let i = 0; i < 3; i++) {
    spawnEnemy();
}

animate();
console.log('Game started!');