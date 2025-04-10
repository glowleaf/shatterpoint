class SoundManager {
    constructor() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.sounds = {};
        this.isMuted = false;
        this.defaultSounds = {
            'shatter': this.createDefaultSound(0.5, 0.2),
            'sonar': this.createDefaultSound(0.3, 0.1),
            'xray': this.createDefaultSound(0.4, 0.3),
            'pinataHit': this.createDefaultSound(0.6, 0.1),
            'pinataBreak': this.createDefaultSound(0.8, 0.2)
        };
    }

    createDefaultSound(frequency, duration) {
        const sampleRate = this.audioContext.sampleRate;
        const buffer = this.audioContext.createBuffer(1, sampleRate * duration, sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < buffer.length; i++) {
            data[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate) * (1 - i / buffer.length);
        }
        
        return buffer;
    }

    async loadSound(name, url) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                console.warn(`Sound file not found: ${url}, using default sound`);
                this.sounds[name] = this.defaultSounds[name] || this.createDefaultSound(0.5, 0.2);
                return;
            }
            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            this.sounds[name] = audioBuffer;
        } catch (error) {
            console.warn(`Error loading sound ${name}:`, error);
            this.sounds[name] = this.defaultSounds[name] || this.createDefaultSound(0.5, 0.2);
        }
    }

    playSound(name, volume = 1.0, pitch = 1.0) {
        if (this.isMuted || !this.sounds[name]) return;

        const source = this.audioContext.createBufferSource();
        const gainNode = this.audioContext.createGain();
        
        source.buffer = this.sounds[name];
        source.playbackRate.value = pitch;
        gainNode.gain.value = volume;
        
        source.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        source.start(0);
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        return this.isMuted;
    }
}

export const soundManager = new SoundManager(); 