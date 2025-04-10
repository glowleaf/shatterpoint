import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';

class GemConverter {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        document.body.appendChild(this.renderer.domElement);
    }

    async convertGem(inputPath, outputPath, color) {
        try {
            const loader = new OBJLoader();
            const obj = await loader.loadAsync(inputPath);
            
            // Create material with the specified color
            const material = new THREE.MeshPhongMaterial({
                color: new THREE.Color(color),
                shininess: 100,
                specular: new THREE.Color(0xffffff)
            });

            // Apply material to all meshes in the object
            obj.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    child.material = material;
                }
            });

            // Add to scene
            this.scene.add(obj);

            // Center the object
            const box = new THREE.Box3().setFromObject(obj);
            const center = box.getCenter(new THREE.Vector3());
            obj.position.sub(center);

            // Set up lighting
            const light = new THREE.DirectionalLight(0xffffff, 1);
            light.position.set(1, 1, 1);
            this.scene.add(light);
            this.scene.add(new THREE.AmbientLight(0x404040));

            // Position camera
            this.camera.position.z = 5;

            // Export to GLB
            const exporter = new GLTFExporter();
            const options = {
                binary: true,
                onlyVisible: true,
                maxTextureSize: 4096
            };

            const gltf = await exporter.parseAsync(this.scene, options);
            
            // Save the file
            const blob = new Blob([gltf], { type: 'application/octet-stream' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = outputPath;
            link.click();
            URL.revokeObjectURL(url);

            // Clean up
            this.scene.remove(obj);
            console.log(`Successfully converted ${inputPath} to ${outputPath}`);
        } catch (error) {
            console.error(`Error converting ${inputPath}:`, error);
        }
    }
}

// Define gem colors for different tiers
const gemColors = {
    common: '#2ecc71',    // Green
    rare: '#3498db',      // Blue
    legendary: '#9b59b6', // Purple
    boss: '#e74c3c'       // Red
};

// Make the conversion function available globally
window.convertGems = async () => {
    const converter = new GemConverter();
    const basePath = 'models/gems/diamonds1.obj';
    
    for (const [tier, color] of Object.entries(gemColors)) {
        const outputPath = `models/gems/gem_${tier}.glb`;
        await converter.convertGem(basePath, outputPath, color);
    }
}; 