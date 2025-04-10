import ModelLoader from './modelLoader.js';
import config from './config.js';

class ModelManager {
    constructor() {
        this.loader = new ModelLoader();
        this.loadedModels = new Map();
        this.scene = null;
    }

    setScene(scene) {
        this.scene = scene;
    }

    async loadModelFromFile(file) {
        try {
            // Check if file format is supported
            const extension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
            if (!config.supportedFormats.includes(extension)) {
                throw new Error(`Unsupported file format: ${extension}`);
            }

            // Create a URL for the file
            const fileURL = URL.createObjectURL(file);
            
            // Load the model
            const model = await this.loader.loadModel(fileURL);
            
            // Clean up
            URL.revokeObjectURL(fileURL);

            // Determine model type and status based on directory
            const modelType = this.determineModelType(file);
            const modelStatus = this.determineModelStatus(file);

            // Apply appropriate shader and status effects
            if (modelType) {
                this.loader.applyShader(model, modelType);
            }
            if (modelStatus) {
                this.loader.applyStatus(model, modelStatus);
            }

            // Add to scene if available
            if (this.scene) {
                this.scene.add(model);
            }

            // Cache the model
            this.loadedModels.set(file.name, model);

            return model;
        } catch (error) {
            console.error('Error loading model:', error);
            throw error;
        }
    }

    determineModelType(file) {
        // Determine model type based on file path or name
        const path = file.webkitRelativePath || '';
        if (path.includes('Glass')) return 'glass';
        if (path.includes('Lighthing Crystal')) return 'crystal';
        if (path.includes('mirror')) return 'mirror';
        return null;
    }

    determineModelStatus(file) {
        // Determine model status based on file path or name
        const path = file.webkitRelativePath || '';
        if (path.includes('cursed')) return 'cursed';
        if (path.includes('legendary')) return 'legendary';
        if (path.includes('rare')) return 'rare';
        if (path.includes('boss')) return 'boss';
        return null;
    }

    getModel(name) {
        return this.loadedModels.get(name);
    }

    removeModel(name) {
        const model = this.loadedModels.get(name);
        if (model && this.scene) {
            this.scene.remove(model);
        }
        this.loadedModels.delete(name);
    }

    clearModels() {
        if (this.scene) {
            for (const model of this.loadedModels.values()) {
                this.scene.remove(model);
            }
        }
        this.loadedModels.clear();
    }

    // Handle drag and drop
    handleDrop(event) {
        event.preventDefault();
        event.stopPropagation();

        const files = event.dataTransfer.files;
        const promises = [];

        for (const file of files) {
            promises.push(this.loadModelFromFile(file));
        }

        return Promise.all(promises);
    }

    // Handle drag over
    handleDragOver(event) {
        event.preventDefault();
        event.stopPropagation();
    }
}

// Export a singleton instance
export default new ModelManager(); 