import * as THREE from 'three';
import { NostrTools } from 'nostr-tools';
import gameConfig from './config.js';

class SponsorManager {
    constructor() {
        this.sponsors = new Map();
        this.currentSponsor = null;
        this.sponsorText = null;
        this.sponsorMesh = null;
        this.relay = null;
        this.nostrKey = null;
    }

    async init(scene) {
        // Create sponsor text mesh
        const geometry = new THREE.PlaneGeometry(5, 1);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0xffff00,
            transparent: true,
            opacity: 0.8
        });
        this.sponsorMesh = new THREE.Mesh(geometry, material);
        this.sponsorMesh.position.set(0, 3, -5);
        scene.add(this.sponsorMesh);

        // Load existing sponsors from relay
        this.relay = NostrTools.Relay.connect('wss://relay.damus.io');
        await this.loadSponsors();
    }

    async loadSponsors() {
        const events = await this.relay.list([{ 
            kinds: [1], 
            "#t": ["shatterpoint-sponsor"] 
        }]);

        events.forEach(event => {
            const data = JSON.parse(event.content);
            if (data.type === "sponsor") {
                this.sponsors.set(data.pubkey, {
                    message: data.message,
                    amount: data.amount,
                    startTime: data.startTime,
                    endTime: data.startTime + (21 * 24 * 60 * 60) // 21 days in seconds
                });
            }
        });

        this.updateCurrentSponsor();
    }

    updateCurrentSponsor() {
        const now = Math.floor(Date.now() / 1000);
        let highestBid = 0;
        let currentSponsor = null;

        this.sponsors.forEach((sponsor, pubkey) => {
            if (now >= sponsor.startTime && now <= sponsor.endTime) {
                if (sponsor.amount > highestBid) {
                    highestBid = sponsor.amount;
                    currentSponsor = { pubkey, ...sponsor };
                }
            }
        });

        this.currentSponsor = currentSponsor;
        this.updateSponsorText();
    }

    updateSponsorText() {
        if (this.currentSponsor) {
            const text = `${this.currentSponsor.message} (${this.currentSponsor.amount} sats)`;
            
            // Create text texture
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.width = 1024;
            canvas.height = 256;
            
            context.fillStyle = 'rgba(0, 0, 0, 0.5)';
            context.fillRect(0, 0, canvas.width, canvas.height);
            
            context.font = '48px Arial';
            context.fillStyle = 'white';
            context.textAlign = 'center';
            context.fillText(text, canvas.width/2, canvas.height/2);
            
            const texture = new THREE.CanvasTexture(canvas);
            this.sponsorMesh.material.map = texture;
            this.sponsorMesh.material.needsUpdate = true;
            this.sponsorMesh.visible = true;
        } else {
            this.sponsorMesh.visible = false;
        }
    }

    async becomeSponsor(message, amount) {
        if (!this.nostrKey) {
            if (window.nostr) {
                this.nostrKey = await window.nostr.getPublicKey();
            } else {
                const nsec = localStorage.getItem('nsec') || prompt("Enter nsec or leave blank to generate:");
                if (!nsec) {
                    this.nostrKey = NostrTools.generatePrivateKey();
                    localStorage.setItem('nsec', this.nostrKey);
                    alert(`Nostr Key Generated: ${this.nostrKey} (Save this!)`);
                } else {
                    this.nostrKey = nsec;
                }
            }
        }

        const event = {
            kind: 1,
            content: JSON.stringify({
                type: "sponsor",
                message,
                amount,
                startTime: Math.floor(Date.now() / 1000)
            }),
            tags: [["t", "shatterpoint-sponsor"]],
            pubkey: NostrTools.getPublicKey(this.nostrKey),
            created_at: Math.floor(Date.now() / 1000)
        };

        event.id = NostrTools.getEventHash(event);
        event.sig = window.nostr ? await window.nostr.signEvent(event) : NostrTools.signEvent(event, this.nostrKey);

        await this.relay.publish(event);
        await this.loadSponsors();
    }

    async handleZap(amount, message) {
        if (window.webln) {
            try {
                await window.webln.sendPayment({ amount });
                await this.becomeSponsor(message, amount);
                return true;
            } catch (error) {
                console.error("Zap failed:", error);
                return false;
            }
        }
        return false;
    }
}

export default new SponsorManager(); 