import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelManager from './modelManager.js';
import config from './config.js';
import { soundManager } from './soundManager.js';
import CONFIG from './config.js';
import { initNWC, getNWCBalance, makePayment } from './nwc.js';
import { gemManager } from './gemManager.js';

// Game State
let gems = 0;
let streak = 0;
let highStreak = 0;
let strength = 1;
let bossesDefeated = 0;
let currentItem = null;
let shatterpoint = null;
let statusSlots = [];
let canTap = true;
let time = 0;

// Camera control variables
let cameraAngle = 0;
let targetCameraAngle = 0;
let cameraDistance = 5;
let cameraHeight = 2;
let isDragging = false;
let previousMouseX = 0;
let isBossLevel = false;

// Three.js Setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
document.getElementById('game-container').appendChild(renderer.domElement);

// Input Handling
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// Lighting
const ambientLight = new THREE.AmbientLight(0x404040);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(1, 1, 1);
scene.add(directionalLight);

// Model Loader
class ModelLoader {
    constructor() {
        this.loader = new GLTFLoader();
    }

    async loadModel(name, tier) {
        try {
            const modelPath = `models/${tier.toLowerCase()}/${name.toLowerCase().replace(/\s+/g, '_')}.glb`;
            const model = await this.loader.loadAsync(modelPath);
            return model.scene;
        } catch (error) {
            console.error(`Error loading model ${name}:`, error);
            // Return a fallback geometry if model fails to load
            const geometry = new THREE.BoxGeometry(1, 1, 1);
            const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
            return new THREE.Mesh(geometry, material);
        }
    }
}

export const modelLoader = new ModelLoader();

// Initialize gem manager
async function loadGemModels() {
    const gemModels = {};
    const tiers = ['common', 'rare', 'legendary', 'boss'];
    
    for (const tier of tiers) {
        try {
            const model = await modelLoader.loadAsync(`models/gems/${tier}.glb`);
            gemModels[tier] = model.scene;
        } catch (error) {
            console.warn(`Failed to load ${tier} gem model:`, error);
            // Create a fallback gem model
            const geometry = new THREE.OctahedronGeometry(0.5);
            const material = new THREE.MeshBasicMaterial({ 
                color: tier === 'common' ? 0x00ff00 : 
                       tier === 'rare' ? 0x0000ff : 
                       tier === 'legendary' ? 0xff00ff : 0xff0000 
            });
            gemModels[tier] = new THREE.Mesh(geometry, material);
        }
    }
    
    return gemModels;
}

// Game Functions
async function spawnItem() {
    if (currentItem) scene.remove(currentItem);
    const itemNames = Object.keys(CONFIG.items);
    const itemName = streak > 0 && streak % CONFIG.settings.bossInterval === 0 ? "Boss" : itemNames[Math.floor(Math.random() * itemNames.length)];
    const item = CONFIG.items[itemName];
    const maxSlots = Math.min(CONFIG.settings.maxStatusSlots, 1 + bossesDefeated);
    statusSlots = Array(maxSlots).fill().map(() => 
        Math.random() < CONFIG.settings.statusChance ? 
        Object.keys(CONFIG.statuses)[Math.floor(Math.random() * Object.keys(CONFIG.statuses).length)] : 
        "None"
    );

    try {
        // Load the 3D model
        const model = await loadModel(itemName, item.tier);
        if (model) {
            currentItem = model;
            scene.add(currentItem);

            // Create shatterpoint
            const shatterpointGeometry = new THREE.SphereGeometry(
                item.shatterpointSize * (1 + Math.max(0, strength - 10) * 0.02), 
                16, 
                16
            );
            const shatterpointMaterial = new THREE.MeshBasicMaterial({ 
                color: 0xffff00,
                transparent: true,
                opacity: 0.8
            });
            shatterpoint = new THREE.Mesh(shatterpointGeometry, shatterpointMaterial);
            
            // Set initial position
            shatterpoint.position.set(0, 0, 0);
            
            // Add shatterpoint to the model
            if (currentItem && currentItem.add) {
                currentItem.add(shatterpoint);
            } else {
                console.error("Failed to add shatterpoint to model");
                scene.add(shatterpoint);
            }

            // Apply status effects
            statusSlots.forEach(statusName => {
                const status = CONFIG.statuses[statusName];
                if (status && status.effect) {
                    if (status.effect === "inverted") {
                        currentItem.traverse((child) => {
                            if (child.isMesh) {
                                child.material.color.setRGB(
                                    1 - child.material.color.r,
                                    1 - child.material.color.g,
                                    1 - child.material.color.b
                                );
                            }
                        });
                    }
                    if (status.effect === "upsidedown") currentItem.rotation.x = Math.PI;
                    if (status.effect === "protected" || status.effect === "invisible") shatterpoint.visible = false;
                    if (status.effect === "bankrupt") {
                        currentItem.traverse((child) => {
                            if (child.isMesh) {
                                child.material.opacity = 0.5;
                            }
                        });
                    }
                }
            });

            currentItem.itemName = itemName;
            currentItem.rotationSpeed = CONFIG.modelSettings.rotationSpeed[item.tier] || 0.01;
            canTap = true;

            if (itemName === "Boss") {
                isBossLevel = true;
                cameraAngle = 0;
                targetCameraAngle = 0;
                updateCameraPosition();
            } else {
                isBossLevel = false;
                // Reset object rotation for non-boss items
                if (currentItem) {
                    currentItem.rotation.set(0, 0, 0);
                }
            }
        }
    } catch (error) {
        console.error("Error loading model:", error);
        // Fallback to basic geometry if model loading fails
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
        currentItem = new THREE.Mesh(geometry, material);
        scene.add(currentItem);
        
        // Create shatterpoint for fallback geometry
        const shatterpointGeometry = new THREE.SphereGeometry(item.shatterpointSize, 16, 16);
        const shatterpointMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });
        shatterpoint = new THREE.Mesh(shatterpointGeometry, shatterpointMaterial);
        shatterpoint.position.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
        currentItem.add(shatterpoint);
        
        currentItem.itemName = itemName;
        currentItem.rotationSpeed = 0.01;
        canTap = true;
    }

    // Update status icons
    const statusIconsContainer = document.getElementById('status-icons');
    statusIconsContainer.innerHTML = statusSlots
        .filter(status => status !== "None")
        .map(status => {
            const icon = {
                "Inverted": "🔄",
                "Bankrupt": "💸",
                "Antifragile": "🧱",
                "Protected": "🛡️",
                "Legendary": "💎",
                "Kintsugi": "🏺"
            }[status] || "❓";
            return `<span class="status-icon status-${status.toLowerCase()}" data-tooltip="${status}: ${CONFIG.statuses[status].effect}">${icon}</span>`;
        })
        .join('');

    // Update item name
    document.getElementById('item-name').textContent = itemName;
}

function spawnGems(position, count, type = 'common', value = 1) {
    for (let i = 0; i < count; i++) {
        const gem = gemManager.spawnGem(position, type, value);
        if (gem) {
            scene.add(gem);
        }
    }
}

function shatter() {
    if (!currentItem || !canTap) return;
    
    const item = CONFIG.items[currentItem.itemName];
    const gemMod = item?.gemMod || 1; // Add fallback for missing gemMod
    
    const totalMod = statusSlots.reduce((acc, status) => {
        const statusEffect = CONFIG.statuses[status]?.gemMod || 1; // Add fallback for missing status effects
        return acc * statusEffect;
    }, gemMod);
    
    gems += Math.floor(1 * totalMod);
    updateUI();
    soundManager.playSound('shatter', 1.0, 1.0);
    spawnItem();
}

function tryTap(hitShatterpoint) {
    const intersects = raycaster.intersectObject(shatterpoint);
    if (intersects.length > 0) shatter();
}

function tryMirrorTap(hitShatterpoint) {
    const oppositeMouse = new THREE.Vector2(-mouse.x, -mouse.y);
    raycaster.setFromCamera(oppositeMouse, camera);
    const intersects = raycaster.intersectObject(shatterpoint);
    if (intersects.length > 0) shatter();
}

// UI Updates
function updateUI() {
    document.getElementById('gems').textContent = gems;
    document.getElementById('streak').textContent = streak;
    document.getElementById('high-streak').textContent = highStreak;
    document.getElementById('strength').textContent = strength;
    document.getElementById('rank').textContent = "N/A";
    updateProfilePicture();
}

// Update camera position based on angle
function updateCameraPosition() {
    const x = Math.sin(cameraAngle) * cameraDistance;
    const z = Math.cos(cameraAngle) * cameraDistance;
    camera.position.set(x, cameraHeight, z);
    camera.lookAt(0, 0, 0);
}

// Initialize camera position
updateCameraPosition();

// Event Listeners
renderer.domElement.addEventListener('mousedown', (event) => {
    if (!isBossLevel) {
        isDragging = true;
        previousMouseX = event.clientX;
    }
});

renderer.domElement.addEventListener('mousemove', (event) => {
    if (isDragging && !isBossLevel) {
        const deltaX = event.clientX - previousMouseX;
        cameraAngle += deltaX * 0.01;
        updateCameraPosition();
        previousMouseX = event.clientX;
    }
});

renderer.domElement.addEventListener('mouseup', () => {
    isDragging = false;
});

// Window resize handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation Loop
function animate() {
    requestAnimationFrame(animate);
    
    // Update camera angle smoothly
    if (!isDragging) {
        cameraAngle += (targetCameraAngle - cameraAngle) * 0.05;
        updateCameraPosition();
    }
    
    // Only rotate the object in boss level
    if (isBossLevel && currentItem) {
        currentItem.rotation.y += 0.01;
    }
    
    renderer.render(scene, camera);
}

// Start animation loop
animate();
updateUI();

// Game Class
export class Game {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.clock = new THREE.Clock();
        
        // Game state variables
        this.isPinataLevel = false;
        this.pinataTimer = 0;
        this.pinataHits = 0;
        this.pinataGems = 0;
        this.maxPinataGems = 1000; // Maximum gems if pinata is broken
        this.pinataHitGems = 50; // Gems per hit
        this.pinataLevelDuration = 10; // 10 seconds
        
        // Camera control variables
        this.cameraDistance = 5;
        this.cameraHeight = 2;
        this.cameraAngle = 0;
        this.targetCameraAngle = 0;
        this.cameraRotationSpeed = 0.02;
        this.mouseSensitivity = 0.002;
        this.isDragging = false;
        this.previousMousePosition = { x: 0, y: 0 };
        
        // Add sonar effect
        this.sonarActive = false;
        this.sonarPulse = null;
        
        // Add x-ray effect
        this.xrayActive = false;
        this.xrayMaterial = null;
        this.originalMaterials = new Map();
        
        this.setupScene();
        this.setupLights();
        this.setupCamera();
        this.setupRenderer();
        this.setupEventListeners();
        
        // Set the scene in the model manager
        modelManager.setScene(this.scene);
        
        // Start the animation loop
        this.animate();
        
        // Load sound effects
        this.loadSounds();
    }

    setupScene() {
        // Set up the scene background
        this.scene.background = new THREE.Color(0x1a1a1a);
        
        // Add a ground plane
        const groundGeometry = new THREE.PlaneGeometry(100, 100);
        const groundMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x333333,
            roughness: 0.8,
            metalness: 0.2
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.5;
        this.scene.add(ground);
    }

    setupLights() {
        // Add ambient light
        const ambientLight = new THREE.AmbientLight(0x404040);
        this.scene.add(ambientLight);
        
        // Add directional light
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
        directionalLight.position.set(5, 5, 5);
        this.scene.add(directionalLight);
        
        // Add point lights for better illumination
        const pointLight1 = new THREE.PointLight(0xffffff, 0.5);
        pointLight1.position.set(-5, 5, -5);
        this.scene.add(pointLight1);
        
        const pointLight2 = new THREE.PointLight(0xffffff, 0.5);
        pointLight2.position.set(5, 5, -5);
        this.scene.add(pointLight2);
    }

    setupCamera() {
        this.updateCameraPosition();
        this.camera.lookAt(0, 0, 0);
    }

    updateCameraPosition() {
        const x = Math.sin(this.cameraAngle) * this.cameraDistance;
        const z = Math.cos(this.cameraAngle) * this.cameraDistance;
        this.camera.position.set(x, this.cameraHeight, z);
        this.camera.lookAt(0, 0, 0);
    }

    setupRenderer() {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        document.body.appendChild(this.renderer.domElement);
    }

    setupEventListeners() {
        // Handle window resize
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        // Handle drag and drop
        const dropZone = document.body;
        dropZone.addEventListener('dragover', (event) => {
            modelManager.handleDragOver(event);
            dropZone.style.border = '2px dashed #ffffff';
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.style.border = 'none';
        });

        dropZone.addEventListener('drop', (event) => {
            modelManager.handleDrop(event)
                .then(() => {
                    console.log('Models loaded successfully');
                })
                .catch((error) => {
                    console.error('Error loading models:', error);
                });
            dropZone.style.border = 'none';
        });

        // Mouse controls for camera
        this.renderer.domElement.addEventListener('mousedown', (event) => {
            this.isDragging = true;
            this.previousMousePosition = {
                x: event.clientX,
                y: event.clientY
            };
        });

        this.renderer.domElement.addEventListener('mousemove', (event) => {
            if (this.isDragging && !this.isBossLevel) {
                const deltaX = event.clientX - this.previousMousePosition.x;
                this.cameraAngle -= deltaX * this.mouseSensitivity;
                this.updateCameraPosition();
                this.previousMousePosition = {
                    x: event.clientX,
                    y: event.clientY
                };
            }
        });

        this.renderer.domElement.addEventListener('mouseup', () => {
            this.isDragging = false;
        });

        // Mouse wheel for zoom
        this.renderer.domElement.addEventListener('wheel', (event) => {
            if (!this.isBossLevel) {
                this.cameraDistance = Math.max(5, Math.min(20, this.cameraDistance - event.deltaY * 0.01));
                this.updateCameraPosition();
            }
        });
    }

    setBossLevel(isBoss) {
        this.isBossLevel = isBoss;
        if (isBoss) {
            this.targetCameraAngle = this.cameraAngle;
        }
    }

    async startPinataLevel() {
        this.isPinataLevel = true;
        this.pinataTimer = this.pinataLevelDuration;
        this.pinataHits = 0;
        this.pinataGems = 0;
        
        // Load pinata model
        try {
            const pinataModel = await modelManager.loadModelFromFile(new File(
                ['pinata'], 
                'models/pinata/pinata.fbx', 
                { type: 'model/fbx' }
            ));
            
            if (pinataModel) {
                // Position and scale the pinata
                pinataModel.position.set(0, 2, 0);
                pinataModel.scale.set(2, 2, 2);
                this.scene.add(pinataModel);
                this.currentPinata = pinataModel;
                
                // Add physics properties
                this.currentPinata.userData = {
                    health: 100,
                    isBroken: false
                };
            }
        } catch (error) {
            console.error('Error loading pinata model:', error);
        }
        
        // Update UI to show pinata level
        this.updatePinataUI();
    }

    endPinataLevel() {
        this.isPinataLevel = false;
        if (this.currentPinata) {
            this.scene.remove(this.currentPinata);
            this.currentPinata = null;
        }
        
        // Add earned gems to total
        gems += this.pinataGems;
        
        // Update UI
        this.updateUI();
    }

    async loadSounds() {
        const soundFiles = {
            'shatter': 'assets/sounds/shatter.mp3',
            'sonar': 'assets/sounds/sonar.mp3',
            'xray': 'assets/sounds/xray.mp3',
            'pinataHit': 'assets/sounds/pinata_hit.mp3',
            'pinataBreak': 'assets/sounds/pinata_break.mp3'
        };

        for (const [name, path] of Object.entries(soundFiles)) {
            await soundManager.loadSound(name, path);
        }
    }

    hitPinata() {
        if (!this.isPinataLevel || !this.currentPinata || this.currentPinata.userData.isBroken) return;
        
        // Play hit sound with slight pitch variation
        soundManager.playSound('pinataHit', 0.7, 0.9 + Math.random() * 0.2);
        
        // Reduce pinata health
        this.currentPinata.userData.health -= 10;
        this.pinataHits++;
        
        // Add gems for hit
        this.pinataGems += this.pinataHitGems;
        
        // Check if pinata is broken
        if (this.currentPinata.userData.health <= 0) {
            this.currentPinata.userData.isBroken = true;
            this.pinataGems = this.maxPinataGems;
            
            // Play break sound
            soundManager.playSound('pinataBreak', 1.0, 1.0);
            
            // Add broken pinata effect
            this.breakPinata();
        }
        
        // Update UI
        this.updatePinataUI();
    }

    breakPinata() {
        // Create particle effect for broken pinata
        const particleCount = 100;
        const particles = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        
        for (let i = 0; i < particleCount; i++) {
            // Random position around pinata
            positions[i * 3] = (Math.random() - 0.5) * 2;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 2;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 2;
            
            // Random color (gold-like)
            colors[i * 3] = 1; // R
            colors[i * 3 + 1] = Math.random() * 0.5 + 0.5; // G
            colors[i * 3 + 2] = 0; // B
        }
        
        particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        particles.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const particleMaterial = new THREE.PointsMaterial({
            size: 0.1,
            vertexColors: true,
            transparent: true,
            opacity: 0.8
        });
        
        const particleSystem = new THREE.Points(particles, particleMaterial);
        this.scene.add(particleSystem);
        
        // Animate particles
        const animateParticles = () => {
            const positions = particleSystem.geometry.attributes.position.array;
            for (let i = 0; i < positions.length; i += 3) {
                positions[i] += (Math.random() - 0.5) * 0.1;
                positions[i + 1] += (Math.random() - 0.5) * 0.1;
                positions[i + 2] += (Math.random() - 0.5) * 0.1;
            }
            particleSystem.geometry.attributes.position.needsUpdate = true;
        };
        
        // Remove particles after 2 seconds
        setTimeout(() => {
            this.scene.remove(particleSystem);
        }, 2000);
    }

    updatePinataUI() {
        const timeLeft = Math.ceil(this.pinataTimer);
        const pinataHealth = this.currentPinata ? this.currentPinata.userData.health : 0;
        
        // Update UI elements
        document.getElementById('pinata-timer').textContent = `Time: ${timeLeft}s`;
        document.getElementById('pinata-hits').textContent = `Hits: ${this.pinataHits}`;
        document.getElementById('pinata-gems').textContent = `Gems: ${this.pinataGems}`;
        document.getElementById('pinata-health').textContent = `Health: ${pinataHealth}%`;
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        const delta = this.clock.getDelta();
        
        // Update pinata level timer
        if (this.isPinataLevel) {
            this.pinataTimer -= delta;
            if (this.pinataTimer <= 0) {
                this.endPinataLevel();
            } else {
                this.updatePinataUI();
            }
        }
        
        // Update camera for boss level
        if (this.isBossLevel) {
            this.targetCameraAngle += this.cameraRotationSpeed * delta;
            this.cameraAngle += (this.targetCameraAngle - this.cameraAngle) * 0.1;
            this.updateCameraPosition();
        }
        
        this.renderer.render(this.scene, this.camera);
    }

    activateSonar() {
        if (this.sonarActive) return;
        this.sonarActive = true;
        shatterpoint.visible = true;
        setTimeout(() => {
            this.sonarActive = false;
            if (currentItem) shatterpoint.visible = statusSlots.includes("Protected");
        }, CONFIG.settings.sonarDuration);
    }

    activateXRay() {
        if (this.xrayActive) return;
        this.xrayActive = true;
        currentItem.traverse((child) => {
            if (child.isMesh) {
                child.material.transparent = true;
                child.material.opacity = 0.5;
            }
        });
        setTimeout(() => {
            this.xrayActive = false;
            currentItem.traverse((child) => {
                if (child.isMesh) {
                    child.material.transparent = false;
                    child.material.opacity = 1;
                }
            });
        }, CONFIG.settings.xrayDuration);
    }
}

export const game = new Game();

// Add model analysis function
function analyzeModelGeometry(model) {
    const positions = [];
    const normals = [];
    const areas = [];
    let totalArea = 0;
    
    // Traverse the model to collect geometry data
    model.traverse((child) => {
        if (child.isMesh) {
            const geometry = child.geometry;
            const positionAttribute = geometry.getAttribute('position');
            const normalAttribute = geometry.getAttribute('normal');
            
            // For each triangle in the mesh
            for (let i = 0; i < positionAttribute.count; i += 3) {
                // Get triangle vertices
                const v1 = new THREE.Vector3().fromBufferAttribute(positionAttribute, i);
                const v2 = new THREE.Vector3().fromBufferAttribute(positionAttribute, i + 1);
                const v3 = new THREE.Vector3().fromBufferAttribute(positionAttribute, i + 2);
                
                // Calculate triangle center (surface point)
                const center = new THREE.Vector3()
                    .add(v1)
                    .add(v2)
                    .add(v3)
                    .multiplyScalar(1/3);
                
                // Calculate triangle area
                const area = new THREE.Triangle(v1, v2, v3).getArea();
                
                // Get average normal for this triangle
                const n1 = new THREE.Vector3().fromBufferAttribute(normalAttribute, i);
                const n2 = new THREE.Vector3().fromBufferAttribute(normalAttribute, i + 1);
                const n3 = new THREE.Vector3().fromBufferAttribute(normalAttribute, i + 2);
                const normal = new THREE.Vector3()
                    .add(n1)
                    .add(n2)
                    .add(n3)
                    .normalize();
                
                positions.push(center);
                normals.push(normal);
                areas.push(area);
                totalArea += area;
            }
        }
    });
    
    // Find center of mass
    const centerOfMass = new THREE.Vector3();
    positions.forEach((pos, i) => {
        centerOfMass.add(pos.clone().multiplyScalar(areas[i] / totalArea));
    });
    
    // Find fragile points (areas with high curvature) on the surface
    const fragilePoints = [];
    positions.forEach((pos, i) => {
        const normal = normals[i];
        let curvature = 0;
        let neighborCount = 0;
        
        // Check nearby surface points for normal deviation
        positions.forEach((otherPos, j) => {
            if (i !== j && pos.distanceTo(otherPos) < 0.1) {
                const otherNormal = normals[j];
                // Calculate curvature based on normal deviation
                curvature += 1 - normal.dot(otherNormal);
                neighborCount++;
            }
        });
        
        if (neighborCount > 0) {
            curvature /= neighborCount;
            if (curvature > 0.3) { // High curvature threshold
                fragilePoints.push({
                    position: pos,
                    normal: normal,
                    curvature: curvature
                });
            }
        }
    });
    
    // Sort fragile points by curvature and ensure they're on the surface
    const sortedFragilePoints = fragilePoints
        .sort((a, b) => b.curvature - a.curvature)
        .map(point => {
            // Ensure the point is exactly on the surface by moving it slightly along its normal
            const surfacePoint = point.position.clone().add(
                point.normal.clone().multiplyScalar(0.001)
            );
            return {
                position: surfacePoint,
                curvature: point.curvature
            };
        });
    
    return {
        centerOfMass,
        fragilePoints: sortedFragilePoints
    };
}

// Update loadModel function to handle missing models better
async function loadModel(itemName, tier) {
    try {
        // Convert item name to lowercase and replace spaces with underscores
        const formattedName = itemName.toLowerCase().replace(/\s+/g, '_');
        const modelPath = `models/${tier}/${formattedName}.glb`;
        console.log(`Loading model from: ${modelPath}`);
        
        const model = await modelLoader.loadAsync(modelPath);
        return model.scene;
    } catch (error) {
        console.warn(`Error loading model ${itemName}:`, error);
        // Return a fallback geometry if model fails to load
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshBasicMaterial({ 
            color: tier === 'common' ? 0x00ff00 : 
                   tier === 'rare' ? 0x0000ff : 
                   tier === 'legendary' ? 0xff00ff : 0xff0000 
        });
        const fallbackModel = new THREE.Mesh(geometry, material);
        
        // Add some basic geometry analysis for the fallback model
        // Ensure shatterpoints are on the surface
        const analysis = {
            centerOfMass: new THREE.Vector3(0, 0, 0),
            fragilePoints: [
                { position: new THREE.Vector3(0.5, 0, 0), curvature: 0.5 },
                { position: new THREE.Vector3(-0.5, 0, 0), curvature: 0.5 },
                { position: new THREE.Vector3(0, 0.5, 0), curvature: 0.5 },
                { position: new THREE.Vector3(0, -0.5, 0), curvature: 0.5 },
                { position: new THREE.Vector3(0, 0, 0.5), curvature: 0.5 },
                { position: new THREE.Vector3(0, 0, -0.5), curvature: 0.5 }
            ]
        };
        
        fallbackModel.userData.analysis = analysis;
        return fallbackModel;
    }
}

// Update UI with Nostr profile picture
async function updateProfilePicture() {
    try {
        const profilePicture = document.getElementById('profile-picture');
        const nostrProfile = await window.nostr.getPublicKey();
        
        if (nostrProfile) {
            // Get the profile picture URL from Nostr metadata
            const metadata = await window.nostr.getMetadata(nostrProfile);
            if (metadata && metadata.picture) {
                profilePicture.src = metadata.picture;
                profilePicture.style.display = 'inline-block';
            } else {
                profilePicture.style.display = 'none';
            }
        } else {
            profilePicture.style.display = 'none';
        }
    } catch (error) {
        console.warn('Error loading Nostr profile picture:', error);
        document.getElementById('profile-picture').style.display = 'none';
    }
}

// Abilities
document.getElementById('tuning-fork').addEventListener('click', async () => {
    if (gems >= CONFIG.settings.tuningForkCost) {
        gems -= CONFIG.settings.tuningForkCost;
        shatterpoint.visible = true;
        setTimeout(() => { if (currentItem) shatterpoint.visible = statusSlots.includes("Protected"); }, CONFIG.settings.tuningForkDuration);
    } else if (window.webln && window.webln.enabled) {
        try {
            await window.webln.enable();
            await window.webln.sendPayment({ amount: CONFIG.settings.tuningForkCost });
            shatterpoint.visible = true;
            setTimeout(() => { if (currentItem) shatterpoint.visible = statusSlots.includes("Protected"); }, CONFIG.settings.tuningForkDuration);
        } catch (error) {
            console.warn('Error with WebLN payment:', error);
        }
    }
    updateUI();
});

document.getElementById('skip').addEventListener('click', async () => {
    if (gems >= CONFIG.settings.skipCost) {
        gems -= CONFIG.settings.skipCost;
        spawnItem();
    } else if (window.webln && window.webln.enabled) {
        try {
            await window.webln.enable();
            await window.webln.sendPayment({ amount: CONFIG.settings.skipCost });
            spawnItem();
        } catch (error) {
            console.warn('Error with WebLN payment:', error);
        }
    }
    updateUI();
});

document.getElementById('sonar').addEventListener('click', async () => {
    if (gems >= CONFIG.settings.sonarCost) {
        gems -= CONFIG.settings.sonarCost;
        activateSonar();
    } else if (window.webln && window.webln.enabled) {
        try {
            await window.webln.enable();
            await window.webln.sendPayment({ amount: CONFIG.settings.sonarCost });
            activateSonar();
        } catch (error) {
            console.warn('Error with WebLN payment:', error);
        }
    }
    updateUI();
});

document.getElementById('xray').addEventListener('click', async () => {
    if (gems >= CONFIG.settings.xrayCost) {
        gems -= CONFIG.settings.xrayCost;
        game.activateXRay();
    } else if (window.webln && window.webln.enabled) {
        try {
            await window.webln.enable();
            await window.webln.sendPayment({ amount: CONFIG.settings.xrayCost });
            game.activateXRay();
        } catch (error) {
            console.warn('Error with WebLN payment:', error);
        }
    }
    updateUI();
});