// ===== GAME STATE - STANDOFF 2 EDITION =====
const gameState = {
    health: 100,
    maxHealth: 100,
    money: 2400,
    kills: 0,
    deaths: 0,
    score: 0,
    killStreak: 0,
    isPaused: false,
    isGameRunning: true,
    round: 1,
    weapons: {
        currentWeapon: 'usp',
        inventory: ['usp'],
        usp: { name: 'USP-S', damage: 25, fireRate: 100, ammo: 12, maxAmmo: 12, reserve: 120, cost: 0, type: 'pistol' },
        p250: { name: 'P250', damage: 38, fireRate: 120, ammo: 13, maxAmmo: 13, reserve: 130, cost: 300, type: 'pistol' },
        ak47: { name: 'AK-47', damage: 35, fireRate: 100, ammo: 30, maxAmmo: 30, reserve: 300, cost: 2500, type: 'rifle' },
        m4a1: { name: 'M4A1', damage: 32, fireRate: 90, ammo: 30, maxAmmo: 30, reserve: 300, cost: 2500, type: 'rifle' },
        awp: { name: 'AWP Dragon Lore', damage: 100, fireRate: 250, ammo: 10, maxAmmo: 10, reserve: 100, cost: 4750, type: 'sniper' },
        nova: { name: 'Nova', damage: 80, fireRate: 600, ammo: 8, maxAmmo: 8, reserve: 80, cost: 1200, type: 'shotgun' },
        grenade: { name: 'HE Grenade', count: 0, cost: 400, type: 'grenade' }
    }
};

// ===== THREE.JS SETUP =====
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a1a);
scene.fog = new THREE.Fog(0x0a0a1a, 80, 250);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.6, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, precision: 'highp' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowShadowMap;
renderer.shadowMap.resolution = 2048;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('gameContainer').appendChild(renderer.domElement);

// ===== ADVANCED LIGHTING =====
const ambientLight = new THREE.AmbientLight(0x8899ff, 0.4);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(100, 80, 60);
directionalLight.castShadow = true;
directionalLight.shadow.camera.left = -200;
directionalLight.shadow.camera.right = 200;
directionalLight.shadow.camera.top = 200;
directionalLight.shadow.camera.bottom = -200;
directionalLight.shadow.mapSize.width = 4096;
directionalLight.shadow.mapSize.height = 4096;
directionalLight.shadow.bias = -0.0005;
scene.add(directionalLight);

const pointLight1 = new THREE.PointLight(0xff0000, 0.3, 100);
pointLight1.position.set(50, 30, -50);
scene.add(pointLight1);

const pointLight2 = new THREE.PointLight(0x00ff00, 0.3, 100);
pointLight2.position.set(-50, 30, 50);
scene.add(pointLight2);

// ===== MAP CREATION =====
function createMap() {
    const groundGeometry = new THREE.PlaneGeometry(300, 300);
    const groundMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a2a3a,
        roughness: 0.7,
        metalness: 0.1
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const wallMaterial = new THREE.MeshStandardMaterial({
        color: 0x2a3a4a,
        roughness: 0.8,
        metalness: 0.2
    });
    
    const walls = [
        { pos: [0, 7.5, -150], size: [300, 15, 2] },
        { pos: [-150, 7.5, 0], size: [2, 15, 300] },
        { pos: [150, 7.5, 0], size: [2, 15, 300] },
        { pos: [0, 7.5, 150], size: [300, 15, 2] }
    ];

    walls.forEach(wall => {
        const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(...wall.size), wallMaterial);
        wallMesh.position.set(...wall.pos);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        scene.add(wallMesh);
    });

    const pillarMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a1a2a,
        roughness: 0.6,
        metalness: 0.3
    });
    for (let i = -80; i <= 80; i += 40) {
        for (let j = -80; j <= 80; j += 40) {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(10, 20, 10), pillarMaterial);
            pillar.position.set(i, 10, j);
            pillar.castShadow = true;
            pillar.receiveShadow = true;
            scene.add(pillar);
        }
    }

    const platformMaterial = new THREE.MeshStandardMaterial({
        color: 0x3a4a5a,
        roughness: 0.5,
        metalness: 0.4
    });
    const platforms = [[-60, 5, -60], [60, 5, 60], [-60, 5, 60], [60, 5, -60]];
    platforms.forEach(pos => {
        const platform = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 40), platformMaterial);
        platform.position.set(...pos);
        platform.castShadow = true;
        platform.receiveShadow = true;
        scene.add(platform);
    });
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
    lastShotTime: 0,
    recoilX: 0,
    recoilY: 0
};

const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') e.preventDefault();
    if (e.key === 'b' || e.key === 'B') toggleShop();
    if (e.key === 'Escape') { if (shopOpen) toggleShop(); }
});
document.addEventListener('keyup', (e) => keys[e.key.toLowerCase()] = false);

// ===== MOUSE LOOK =====
let lastMouseX = 0;
let lastMouseY = 0;

document.addEventListener('mousemove', (e) => {
    if (!gameState.isPaused) {
        const deltaX = e.movementX || (e.clientX - lastMouseX);
        const deltaY = e.movementY || (e.clientY - lastMouseY);
        
        playerState.yaw -= deltaX * 0.008;
        playerState.pitch -= deltaY * 0.008;
        playerState.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, playerState.pitch));
    }
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
});

// ===== MULTI-TOUCH SUPPORT =====
let activeTouches = new Map();

function getTouchData(touch) {
    return { x: touch.clientX, y: touch.clientY, id: touch.identifier };
}

document.addEventListener('touchstart', (e) => {
    for (let touch of e.touches) {
        activeTouches.set(touch.identifier, getTouchData(touch));
    }
    handleTouchInput();
}, { passive: true });

document.addEventListener('touchmove', (e) => {
    for (let touch of e.touches) {
        activeTouches.set(touch.identifier, getTouchData(touch));
    }
    handleTouchInput();
}, { passive: true });

document.addEventListener('touchend', (e) => {
    for (let touch of e.changedTouches) {
        activeTouches.delete(touch.identifier);
    }
    handleTouchInput();
}, { passive: true });

// ===== JOYSTICK =====
let joystickActive = false;
let joystickCurrent = { x: 0, y: 0 };
const leftJoystick = document.getElementById('leftJoystick');
const leftJoystickKnob = document.getElementById('leftJoystickKnob');

leftJoystick.addEventListener('touchstart', (e) => {
    joystickActive = true;
    e.preventDefault();
}, { passive: false });

leftJoystick.addEventListener('touchmove', (e) => {
    if (!joystickActive) return;
    const touch = e.touches[0];
    const rect = leftJoystick.getBoundingClientRect();
    joystickCurrent.x = touch.clientX - rect.left - rect.width / 2;
    joystickCurrent.y = touch.clientY - rect.top - rect.height / 2;
    const distance = Math.sqrt(joystickCurrent.x ** 2 + joystickCurrent.y ** 2);
    const maxDistance = 40;
    if (distance > maxDistance) {
        const angle = Math.atan2(joystickCurrent.y, joystickCurrent.x);
        joystickCurrent.x = Math.cos(angle) * maxDistance;
        joystickCurrent.y = Math.sin(angle) * maxDistance;
    }
    leftJoystickKnob.style.transform = `translate(calc(-50% + ${joystickCurrent.x}px), calc(-50% + ${joystickCurrent.y}px))`;
    e.preventDefault();
}, { passive: false });

leftJoystick.addEventListener('touchend', (e) => {
    joystickActive = false;
    joystickCurrent = { x: 0, y: 0 };
    leftJoystickKnob.style.transform = 'translate(-50%, -50%)';
    e.preventDefault();
}, { passive: false });

// ===== MULTI-TOUCH INPUT =====
function handleTouchInput() {
    const touches = Array.from(activeTouches.values());
    const rightTouches = touches.filter(t => t.x > (window.innerWidth * 2) / 3);
    const centerTouches = touches.filter(t => t.x >= window.innerWidth / 3 && t.x <= (window.innerWidth * 2) / 3);

    if (rightTouches.length > 0) playerState.isShooting = true;
    if (centerTouches.length > 0 && !gameState.isPaused) {
        const centerTouch = centerTouches[0];
        playerState.pitch -= (centerTouch.y - (window.innerHeight / 2)) * 0.001;
        playerState.yaw -= (centerTouch.x - (window.innerWidth / 2)) * 0.001;
        playerState.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, playerState.pitch));
    }
}

document.addEventListener('touchend', () => {
    if (activeTouches.size === 0) playerState.isShooting = false;
}, { passive: true });

// ===== BUTTONS =====
const shootBtn = document.getElementById('shootBtn');
shootBtn.addEventListener('touchstart', (e) => { e.preventDefault(); playerState.isShooting = true; }, { passive: false });
shootBtn.addEventListener('touchend', (e) => { e.preventDefault(); playerState.isShooting = false; }, { passive: false });
shootBtn.addEventListener('mousedown', () => { playerState.isShooting = true; });
shootBtn.addEventListener('mouseup', () => { playerState.isShooting = false; });

const reloadBtn = document.getElementById('reloadBtn');
reloadBtn.addEventListener('click', reload);
reloadBtn.addEventListener('touchstart', (e) => { e.preventDefault(); reload(); }, { passive: false });

const pauseBtn = document.getElementById('pauseBtn');
pauseBtn.addEventListener('click', togglePause);
pauseBtn.addEventListener('touchstart', (e) => { e.preventDefault(); togglePause(); }, { passive: false });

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

// ===== WEAPON SHOP =====
let shopOpen = false;

function toggleShop() {
    shopOpen = !shopOpen;
    document.getElementById('shopMenu').classList.toggle('active');
    if (shopOpen) {
        document.getElementById('shopMoney').textContent = '$' + gameState.money;
    }
}

function buyWeapon(weaponName) {
    const weapon = gameState.weapons[weaponName];
    if (!weapon) return;
    if (gameState.money < weapon.cost) {
        alert('💰 Not enough money!');
        return;
    }
    if (gameState.weapons.inventory.includes(weaponName)) {
        alert('Already owned!');
        return;
    }
    gameState.money -= weapon.cost;
    gameState.weapons.inventory.push(weaponName);
    gameState.weapons[weaponName].ammo = weapon.maxAmmo;
    gameState.weapons[weaponName].reserve = weapon.maxAmmo * 5;
    updateHUD();
    updateShopUI();
    switchWeapon(weaponName);
}

function switchWeapon(weaponName) {
    if (!gameState.weapons.inventory.includes(weaponName)) return;
    gameState.weapons.currentWeapon = weaponName;
    updateHUD();
}

function updateShopUI() {
    const shopItems = document.getElementById('shopItems');
    shopItems.innerHTML = '';
    const weaponList = ['p250', 'ak47', 'm4a1', 'awp', 'nova'];
    weaponList.forEach(wName => {
        const w = gameState.weapons[wName];
        const owned = gameState.weapons.inventory.includes(wName);
        const canBuy = gameState.money >= w.cost && !owned;
        shopItems.innerHTML += `
            <div class="shop-item ${owned ? 'owned' : ''} ${canBuy ? 'buyable' : 'locked'}">
                <div class="weapon-name">${w.name}</div>
                <div class="weapon-damage">DMG: ${w.damage}</div>
                <div class="weapon-price">$${w.cost}</div>
                <button onclick="buyWeapon('${wName}')" ${owned || !canBuy ? 'disabled' : ''}>
                    ${owned ? '✓ Owned' : canBuy ? 'Buy' : 'Locked'}
                </button>
            </div>
        `;
    });
}

// ===== ENEMY CLASS =====
class Enemy {
    constructor(x, z) {
        this.health = 100;
        this.maxHealth = 100;
        this.position = new THREE.Vector3(x, 1.8, z);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.speed = 0.08;
        this.isAlive = true;
        this.bounty = 300;

        const bodyGeometry = new THREE.BoxGeometry(0.6, 1.8, 0.6);
        const bodyMaterial = new THREE.MeshStandardMaterial({
            color: 0xcc0000,
            roughness: 0.6,
            metalness: 0.2,
            emissive: 0x330000,
            emissiveIntensity: 0.3
        });
        this.mesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.mesh.position.copy(this.position);

        const headGeometry = new THREE.SphereGeometry(0.35, 16, 16);
        const headMaterial = new THREE.MeshStandardMaterial({
            color: 0xff6666,
            roughness: 0.5,
            metalness: 0.3,
            emissive: 0xff3333,
            emissiveIntensity: 0.2
        });
        this.head = new THREE.Mesh(headGeometry, headMaterial);
        this.head.castShadow = true;
        this.head.receiveShadow = true;
        this.head.position.y = 0.8;
        this.mesh.add(this.head);

        this.healthBarGeometry = new THREE.BoxGeometry(0.8, 0.1, 0.1);
        this.healthBarMaterial = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
        this.healthBar = new THREE.Mesh(this.healthBarGeometry, this.healthBarMaterial);
        this.healthBar.position.y = 1.2;
        this.mesh.add(this.healthBar);

        scene.add(this.mesh);
    }

    update() {
        if (!this.isAlive) return;
        const direction = playerState.position.clone().sub(this.position);
        const distance = direction.length();
        if (distance > 1) {
            direction.normalize();
            this.position.add(direction.clone().multiplyScalar(this.speed));
        }
        this.velocity.y -= 0.01;
        this.position.y += this.velocity.y;
        if (this.position.y <= 1.8) {
            this.position.y = 1.8;
            this.velocity.y = 0;
        }
        this.mesh.position.copy(this.position);
        const healthPercent = Math.max(0, this.health / this.maxHealth);
        this.healthBar.scale.x = healthPercent;
        this.healthBar.position.x = (1 - healthPercent) * 0.4 - 0.4;
    }

    takeDamage(damage, isHeadshot = false) {
        if (isHeadshot) damage *= 2.5;
        this.health -= damage;
        if (this.health <= 0) this.isAlive = false;
        return isHeadshot;
    }

    isDead() { return this.health <= 0; }
    remove() { scene.remove(this.mesh); }
}

const enemies = [];
const maxEnemies = 8;
let spawnCounter = 0;

function spawnEnemy() {
    if (enemies.length >= maxEnemies) return;
    const angle = Math.random() * Math.PI * 2;
    const distance = 50 + Math.random() * 50;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const boundX = Math.max(-140, Math.min(140, x));
    const boundZ = Math.max(-140, Math.min(140, z));
    enemies.push(new Enemy(boundX, boundZ));
}

// ===== SHOOTING SYSTEM =====
function shoot() {
    const now = Date.now();
    const weapon = gameState.weapons[gameState.weapons.currentWeapon];
    if (now - playerState.lastShotTime < weapon.fireRate) return;
    if (weapon.ammo <= 0) return;

    playerState.lastShotTime = now;
    weapon.ammo--;

    // Recoil
    playerState.recoilY -= Math.random() * 0.05 + 0.02;
    playerState.recoilX += (Math.random() - 0.5) * 0.02;

    const raycaster = new THREE.Raycaster(camera.position, camera.getWorldDirection(new THREE.Vector3()));
    const intersects = raycaster.intersectObjects(scene.children, true);

    for (let i = 0; i < intersects.length; i++) {
        const object = intersects[i].object;
        for (let j = 0; j < enemies.length; j++) {
            if (enemies[j].mesh === object || enemies[j].mesh.children.includes(object)) {
                const isHeadshot = enemies[j].head === object || (object.parent && object.parent === enemies[j].head);
                enemies[j].takeDamage(weapon.damage, isHeadshot);

                // Bonus for headshot
                if (isHeadshot) {
                    gameState.score += 300;
                    showDamageIndicator('HEADSHOT!', 0xff0000);
                } else {
                    gameState.score += 100;
                }

                if (enemies[j].isDead()) {
                    enemies[j].remove();
                    enemies.splice(j, 1);
                    gameState.kills++;
                    gameState.killStreak++;
                    gameState.money += 300;
                    gameState.score += 500;
                    
                    if (gameState.killStreak % 5 === 0) {
                        showDamageIndicator(`🔥 ${gameState.killStreak} Kill Streak!`, 0xff9900);
                    }
                }
                return;
            }
        }
    }
}

function reload() {
    const weapon = gameState.weapons[gameState.weapons.currentWeapon];
    if (weapon.reserve > 0) {
        const ammoNeeded = weapon.maxAmmo - weapon.ammo;
        const ammoToAdd = Math.min(ammoNeeded, weapon.reserve);
        weapon.ammo += ammoToAdd;
        weapon.reserve -= ammoToAdd;
    }
}

function switchWeaponKey(num) {
    if (num >= 1 && num <= gameState.weapons.inventory.length) {
        switchWeapon(gameState.weapons.inventory[num - 1]);
    }
}

// Weapon switching with number keys
for (let i = 1; i <= 9; i++) {
    document.addEventListener('keydown', (e) => {
        if (e.key === i.toString()) switchWeaponKey(i);
    });
}

// ===== DAMAGE INDICATOR =====
const damageIndicators = [];

function showDamageIndicator(text, color) {
    const indicator = document.createElement('div');
    indicator.textContent = text;
    indicator.style.position = 'fixed';
    indicator.style.left = window.innerWidth / 2 + 'px';
    indicator.style.top = window.innerHeight / 2 + 'px';
    indicator.style.color = '#' + color.toString(16).padStart(6, '0');
    indicator.style.fontSize = '24px';
    indicator.style.fontWeight = 'bold';
    indicator.style.textShadow = '0 0 10px rgba(0,0,0,0.8)';
    indicator.style.pointerEvents = 'none';
    indicator.style.zIndex = '50';
    document.body.appendChild(indicator);

    damageIndicators.push({
        element: indicator,
        life: 1000,
        createdAt: Date.now()
    });
}

// Update damage indicators
function updateDamageIndicators() {
    for (let i = damageIndicators.length - 1; i >= 0; i--) {
        const ind = damageIndicators[i];
        const elapsed = Date.now() - ind.createdAt;
        if (elapsed > ind.life) {
            ind.element.remove();
            damageIndicators.splice(i, 1);
        } else {
            const progress = elapsed / ind.life;
            ind.element.style.opacity = 1 - progress;
            ind.element.style.transform = `translate(-50%, -50%) translateY(${-progress * 50}px) scale(${1 + progress * 0.5})`;
        }
    }
}

// ===== UPDATE HUD =====
function updateHUD() {
    const weapon = gameState.weapons[gameState.weapons.currentWeapon];
    document.getElementById('health').textContent = Math.max(0, gameState.health);
    document.getElementById('money').textContent = '$' + gameState.money;
    document.getElementById('kills').textContent = gameState.kills;
    document.getElementById('deaths').textContent = gameState.deaths;
    document.getElementById('killStreak').textContent = gameState.killStreak;
    document.getElementById('weaponName').textContent = weapon.name;
    document.getElementById('weaponDamage').textContent = `${weapon.ammo}/${weapon.reserve}`;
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

    // Recoil recovery
    playerState.recoilY *= 0.95;
    playerState.recoilX *= 0.95;
    playerState.pitch += playerState.recoilY;
    playerState.yaw += playerState.recoilX;

    // Player movement
    const forward = new THREE.Vector3(Math.sin(playerState.yaw), 0, Math.cos(playerState.yaw));
    const right = new THREE.Vector3(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));

    if (keys['w'] || keys['arrowup']) playerState.position.add(forward.clone().multiplyScalar(playerState.speed));
    if (keys['s'] || keys['arrowdown']) playerState.position.add(forward.clone().multiplyScalar(-playerState.speed));
    if (keys['a'] || keys['arrowleft']) playerState.position.add(right.clone().multiplyScalar(-playerState.speed));
    if (keys['d'] || keys['arrowright']) playerState.position.add(right.clone().multiplyScalar(playerState.speed));

    if (joystickActive || (joystickCurrent.x !== 0 || joystickCurrent.y !== 0)) {
        const magnitude = Math.sqrt(joystickCurrent.x ** 2 + joystickCurrent.y ** 2) / 40;
        const joystickAngle = Math.atan2(joystickCurrent.y, joystickCurrent.x);
        const adjustedAngle = joystickAngle - playerState.yaw;
        playerState.position.x += Math.cos(adjustedAngle) * magnitude * playerState.speed;
        playerState.position.z += Math.sin(adjustedAngle) * magnitude * playerState.speed;
    }

    if ((keys[' '] || keys['w']) && !playerState.isJumping) {
        playerState.velocity.y = playerState.jumpForce;
        playerState.isJumping = true;
    }

    playerState.velocity.y -= 0.015;
    playerState.position.y += playerState.velocity.y;

    if (playerState.position.y <= 1.6) {
        playerState.position.y = 1.6;
        playerState.velocity.y = 0;
        playerState.isJumping = false;
    }

    playerState.position.x = Math.max(-145, Math.min(145, playerState.position.x));
    playerState.position.z = Math.max(-145, Math.min(145, playerState.position.z));

    camera.position.copy(playerState.position);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = playerState.yaw + playerState.recoilX;
    camera.rotation.x = playerState.pitch + playerState.recoilY;

    if (playerState.isShooting) shoot();

    enemies.forEach(enemy => enemy.update());

    for (let i = enemies.length - 1; i >= 0; i--) {
        if (enemies[i].isDead()) {
            enemies[i].remove();
            enemies.splice(i, 1);
        }
    }

    spawnCounter++;
    if (spawnCounter > 80) {
        spawnEnemy();
        spawnCounter = 0;
    }

    while (enemies.length < 3) spawnEnemy();

    updateHUD();
    updateFPS();
    updateDamageIndicators();

    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTouchEnd = 0;
document.addEventListener('touchend', function(event) {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) event.preventDefault();
    lastTouchEnd = now;
}, false);

console.log('🎮 Standoff 2 Mobile - Premium Edition');
createMap();
for (let i = 0; i < 3; i++) spawnEnemy();
updateShopUI();
animate();
console.log('⚡ Game started!');