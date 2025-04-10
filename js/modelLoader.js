import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gameConfig from './config.js';
import * as JSZip from 'jszip';

class ModelLoader {
    constructor() {
        this.supportedFormats = {
            '.fbx': this.loadFBX.bind(this),
            '.obj': this.loadOBJ.bind(this),
            '.blend': this.loadBlender.bind(this),
            '.3ds': this.load3DS.bind(this),
            '.c4d': this.loadC4D.bind(this),
            '.zip': this.loadZIP.bind(this),
            '.rar': this.loadRAR.bind(this)
        };
        
        this.modelCache = new Map();
        this.defaultScale = 1.0;
        this.defaultPosition = { x: 0, y: 0, z: 0 };
    }

    async loadModel(filePath) {
        const extension = filePath.substring(filePath.lastIndexOf('.')).toLowerCase();
        const loader = this.supportedFormats[extension];
        
        if (!loader) {
            console.error(`Unsupported file format: ${extension}`);
            return null;
        }

        try {
            const model = await loader(filePath);
            return this.processModel(model);
        } catch (error) {
            console.error(`Error loading model ${filePath}:`, error);
            return null;
        }
    }

    async loadFBX(filePath) {
        // FBX loader implementation
        const loader = new THREE.FBXLoader();
        return new Promise((resolve, reject) => {
            loader.load(filePath, 
                (object) => resolve(object),
                (xhr) => console.log((xhr.loaded / xhr.total * 100) + '% loaded'),
                (error) => reject(error)
            );
        });
    }

    async loadOBJ(filePath) {
        // OBJ loader implementation
        const loader = new THREE.OBJLoader();
        return new Promise((resolve, reject) => {
            loader.load(filePath,
                (object) => resolve(object),
                (xhr) => console.log((xhr.loaded / xhr.total * 100) + '% loaded'),
                (error) => reject(error)
            );
        });
    }

    async loadBlender(filePath) {
        // Blender file loader implementation
        const loader = new THREE.BlenderLoader();
        return new Promise((resolve, reject) => {
            loader.load(filePath,
                (object) => resolve(object),
                (xhr) => console.log((xhr.loaded / xhr.total * 100) + '% loaded'),
                (error) => reject(error)
            );
        });
    }

    async load3DS(filePath) {
        // 3DS loader implementation
        const loader = new THREE.TDSLoader();
        return new Promise((resolve, reject) => {
            loader.load(filePath,
                (object) => resolve(object),
                (xhr) => console.log((xhr.loaded / xhr.total * 100) + '% loaded'),
                (error) => reject(error)
            );
        });
    }

    async loadC4D(filePath) {
        // Cinema 4D loader implementation
        const loader = new THREE.C4DLoader();
        return new Promise((resolve, reject) => {
            loader.load(filePath,
                (object) => resolve(object),
                (xhr) => console.log((xhr.loaded / xhr.total * 100) + '% loaded'),
                (error) => reject(error)
            );
        });
    }

    async loadZIP(filePath) {
        // ZIP file handling - extract and load the first supported model
        const response = await fetch(filePath);
        const zipData = await response.arrayBuffer();
        const zip = await JSZip.loadAsync(zipData);
        
        for (const [filename, file] of Object.entries(zip.files)) {
            const extension = filename.substring(filename.lastIndexOf('.')).toLowerCase();
            if (this.supportedFormats[extension]) {
                const content = await file.async('arraybuffer');
                const blob = new Blob([content], { type: 'application/octet-stream' });
                const url = URL.createObjectURL(blob);
                const model = await this.loadModel(url);
                URL.revokeObjectURL(url);
                return model;
            }
        }
        throw new Error('No supported model format found in ZIP file');
    }

    async loadRAR(filePath) {
        // RAR file handling - similar to ZIP but using RAR-specific library
        // Implementation would depend on the RAR library used
        throw new Error('RAR file support not implemented yet');
    }

    processModel(model) {
        // Calculate bounding box
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        
        // Calculate scale to fit the game screen
        const maxDimension = Math.max(size.x, size.y, size.z);
        const scale = this.defaultScale / maxDimension;
        
        // Apply transformations
        model.scale.set(scale, scale, scale);
        model.position.set(
            this.defaultPosition.x,
            this.defaultPosition.y,
            this.defaultPosition.z
        );
        
        // Center the model
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center.multiplyScalar(scale));
        
        // Add default material if none exists
        this.ensureMaterial(model);
        
        return model;
    }

    ensureMaterial(object) {
        object.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                if (!child.material) {
                    child.material = new THREE.MeshStandardMaterial({
                        color: 0xffffff,
                        roughness: 0.5,
                        metalness: 0.5
                    });
                }
            }
        });
    }

    applyShader(model, shaderName) {
        // Apply custom shader based on the shader name
        const shader = this.getShader(shaderName);
        if (shader) {
            model.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    child.material = shader;
                }
            });
        }
    }

    getShader(shaderName) {
        // Return appropriate shader based on name
        switch (shaderName) {
            case 'glass':
                return new THREE.MeshPhysicalMaterial({
                    color: 0xffffff,
                    transmission: 0.9,
                    roughness: 0.1,
                    metalness: 0.0,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.1
                });
            case 'crystal':
                return new THREE.MeshPhysicalMaterial({
                    color: 0xffffff,
                    transmission: 0.9,
                    roughness: 0.1,
                    metalness: 0.9,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.1,
                    ior: 1.5
                });
            case 'mirror':
                return new THREE.MeshPhysicalMaterial({
                    color: 0xffffff,
                    roughness: 0.0,
                    metalness: 1.0,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.0
                });
            default:
                return null;
        }
    }

    applyStatus(model, status) {
        // Apply status effects to the model
        switch (status) {
            case 'cursed':
                this.applyCursedEffect(model);
                break;
            case 'legendary':
                this.applyLegendaryEffect(model);
                break;
            case 'rare':
                this.applyRareEffect(model);
                break;
            case 'boss':
                this.applyBossEffect(model);
                break;
        }
    }

    applyCursedEffect(model) {
        // Add dark aura and particle effects
        const particles = new THREE.Points(
            new THREE.BufferGeometry(),
            new THREE.PointsMaterial({
                color: 0x000000,
                size: 0.1,
                transparent: true,
                opacity: 0.5
            })
        );
        model.add(particles);
    }

    applyLegendaryEffect(model) {
        // Add golden aura and particle effects
        const particles = new THREE.Points(
            new THREE.BufferGeometry(),
            new THREE.PointsMaterial({
                color: 0xffd700,
                size: 0.1,
                transparent: true,
                opacity: 0.5
            })
        );
        model.add(particles);
    }

    applyRareEffect(model) {
        // Add blue aura and particle effects
        const particles = new THREE.Points(
            new THREE.BufferGeometry(),
            new THREE.PointsMaterial({
                color: 0x0000ff,
                size: 0.1,
                transparent: true,
                opacity: 0.5
            })
        );
        model.add(particles);
    }

    applyBossEffect(model) {
        // Add red aura and particle effects
        const particles = new THREE.Points(
            new THREE.BufferGeometry(),
            new THREE.PointsMaterial({
                color: 0xff0000,
                size: 0.1,
                transparent: true,
                opacity: 0.5
            })
        );
        model.add(particles);
    }
}

// Export the ModelLoader class
export default ModelLoader; 