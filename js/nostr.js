// Nostr Integration
export let nostrKey = null;
export let relay = null;

export async function initNostr() {
    if (window.nostr) {
        try {
            nostrKey = await window.nostr.getPublicKey();
            relay = NostrTools.Relay.connect('wss://relay.damus.io');
            return true;
        } catch (error) {
            console.error('Failed to initialize Nostr:', error);
            return false;
        }
    }
    return false;
}

export async function loadAchievements() {
    if (nostrKey && relay) {
        try {
            const events = await relay.list([{ 
                kinds: [1], 
                authors: [NostrTools.getPublicKey(nostrKey)], 
                "#t": ["shatterpoint"] 
            }]);
            return events.reduce((sum, event) => sum + (JSON.parse(event.content).strength || 0), 1);
        } catch (error) {
            console.error('Failed to load achievements:', error);
            return 1;
        }
    }
    return 1;
}

export async function saveAchievement(id, strength = 1) {
    if (nostrKey && relay) {
        try {
            const event = {
                kind: 1,
                content: JSON.stringify({ type: "achievement", id, strength }),
                tags: [["t", "shatterpoint"], ["t", "achievement"]],
                pubkey: NostrTools.getPublicKey(nostrKey),
                created_at: Math.floor(Date.now() / 1000)
            };
            event.id = NostrTools.getEventHash(event);
            event.sig = window.nostr ? await window.nostr.signEvent(event) : NostrTools.signEvent(event, nostrKey);
            await relay.publish(event);
            return true;
        } catch (error) {
            console.error('Failed to save achievement:', error);
            return false;
        }
    }
    return false;
}

export async function shareStreak(streak, gems) {
    if (nostrKey && relay) {
        try {
            const event = {
                kind: 1,
                content: `Shatterpoint: Streak ${streak}, ${gems} gems! #shatterpoint`,
                tags: [["t", "shatterpoint"], ["e", "leaderboard"]],
                pubkey: NostrTools.getPublicKey(nostrKey),
                created_at: Math.floor(Date.now() / 1000)
            };
            event.id = NostrTools.getEventHash(event);
            event.sig = window.nostr ? await window.nostr.signEvent(event) : NostrTools.signEvent(event, nostrKey);
            await relay.publish(event);
            return true;
        } catch (error) {
            console.error('Failed to share streak:', error);
            return false;
        }
    }
    return false;
}

// Encrypt/Decrypt Functions
async function encryptData(data, pubkey) {
    try {
        if (window.nostr) {
            return await window.nostr.nip04.encrypt(pubkey, JSON.stringify(data));
        } else {
            return NostrTools.nip04.encrypt(nostrKey, pubkey, JSON.stringify(data));
        }
    } catch (error) {
        console.error('Encryption failed:', error);
        return null;
    }
}

async function decryptData(encryptedData, pubkey) {
    try {
        if (window.nostr) {
            return JSON.parse(await window.nostr.nip04.decrypt(pubkey, encryptedData));
        } else {
            return JSON.parse(NostrTools.nip04.decrypt(nostrKey, pubkey, encryptedData));
        }
    } catch (error) {
        console.error('Decryption failed:', error);
        return null;
    }
}

// Event Handlers
document.getElementById('share').addEventListener('click', () => {
    if (nostrKey && relay) {
        shareStreak(streak, gems);
    }
}); 