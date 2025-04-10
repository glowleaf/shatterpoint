import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

class GemManager {
    constructor() {
        this.gemModels = new Map();
        this.loader = new GLTFLoader();
        this.activeGems = new Set();
    }

    async loadGemModels() {
        try {
            // Load different gem types
            const gemTypes = ['common', 'rare', 'legendary', 'boss'];
            for (const type of gemTypes) {
                const model = await this.loader.loadAsync(`models/gems/${type}.glb`);
                this.gemModels.set(type, model.scene);
            }
        } catch (error) {
            console.error('Error loading gem models:', error);
        }
    }

    spawnGem(position, type = 'common', value = 1) {
        if (!this.gemModels.has(type)) return null;

        const gemModel = this.gemModels.get(type).clone();
        gemModel.position.copy(position);
        gemModel.scale.set(0.2, 0.2, 0.2);
        
        // Add physics-like properties
        gemModel.userData = {
            velocity: new THREE.Vector3(
                (Math.random() - 0.5) * 0.2,
                Math.random() * 0.3 + 0.2,
                (Math.random() - 0.5) * 0.2
            ),
            rotationSpeed: new THREE.Vector3(
                Math.random() * 0.02,
                Math.random() * 0.02,
                Math.random() * 0.02
            ),
            value: value,
            type: type,
            lifetime: 2000 // 2 seconds
        };

        this.activeGems.add(gemModel);
        return gemModel;
    }

    updateGems(deltaTime) {
        for (const gem of this.activeGems) {
            // Apply gravity
            gem.userData.velocity.y -= 0.01 * deltaTime;
            
            // Update position
            gem.position.add(gem.userData.velocity);
            
            // Update rotation
            gem.rotation.x += gem.userData.rotationSpeed.x;
            gem.rotation.y += gem.userData.rotationSpeed.y;
            gem.rotation.z += gem.userData.rotationSpeed.z;
            
            // Check if gem should be removed
            gem.userData.lifetime -= deltaTime;
            if (gem.userData.lifetime <= 0) {
                this.activeGems.delete(gem);
                if (gem.parent) {
                    gem.parent.remove(gem);
                }
            }
        }
    }
}

export const gemManager = new GemManager(); 