// NWC State
let nwcEnabled = false;
let nwcBalance = 0;

// Initialize NWC
export async function initNWC() {
    if (window.webln) {
        try {
            await window.webln.enable();
            nwcEnabled = true;
            updateNWCBalance();
        } catch (error) {
            console.error('Failed to enable WebLN:', error);
        }
    }
}

// Update NWC Balance
async function updateNWCBalance() {
    if (window.webln) {
        try {
            // Check if getBalance exists
            if (typeof window.webln.getBalance === 'function') {
                const balance = await window.webln.getBalance();
                nwcBalance = balance.balance;
            } else {
                // Fallback if getBalance is not available
                nwcBalance = 0;
            }
        } catch (error) {
            console.error('Failed to get NWC balance:', error);
            nwcBalance = 0;
        }
    }
}

export function getNWCBalance() {
    return nwcBalance;
}

// Send Zap
async function sendZap(amount, message = '') {
    if (!nwcEnabled) {
        alert('Please enable NWC first');
        return false;
    }

    try {
        const zap = {
            amount,
            message,
            metadata: {
                game: 'shatterpoint',
                timestamp: Date.now()
            }
        };

        const response = await window.webln.sendPayment({
            amount,
            metadata: JSON.stringify(zap.metadata)
        });

        if (response.preimage) {
            await updateNWCBalance();
            return true;
        }
        return false;
    } catch (error) {
        console.error('Zap failed:', error);
        return false;
    }
}

// Tuning Fork Ability
document.getElementById('tuning-fork').addEventListener('click', async () => {
    if (gems >= CONFIG.settings.tuningForkCost) {
        gems -= CONFIG.settings.tuningForkCost;
        shatterpoint.visible = true;
        setTimeout(() => {
            if (currentItem) {
                shatterpoint.visible = statusSlots.includes("Protected");
            }
        }, CONFIG.settings.tuningForkDuration);
    } else if (nwcEnabled) {
        const success = await sendZap(CONFIG.settings.tuningForkCost, 'Tuning Fork');
        if (success) {
            shatterpoint.visible = true;
            setTimeout(() => {
                if (currentItem) {
                    shatterpoint.visible = statusSlots.includes("Protected");
                }
            }, CONFIG.settings.tuningForkDuration);
        }
    }
    updateUI();
});

// Skip Ability
document.getElementById('skip').addEventListener('click', async () => {
    if (gems >= CONFIG.settings.skipCost) {
        gems -= CONFIG.settings.skipCost;
        spawnItem();
    } else if (nwcEnabled) {
        const success = await sendZap(CONFIG.settings.skipCost, 'Skip');
        if (success) {
            spawnItem();
        }
    }
    updateUI();
});

// Streak Share with Zap
async function shareStreakWithZap(streakValue, gemsValue) {
    if (nwcEnabled) {
        const zapAmount = Math.min(5, Math.floor(streakValue / 10));
        if (zapAmount > 0) {
            const success = await sendZap(zapAmount, `Shatterpoint Streak ${streakValue}`);
            if (success) {
                gems += zapAmount;
                updateUI();
            }
        }
    }
}

// Initialize NWC on load
document.addEventListener('DOMContentLoaded', initNWC);

export async function makePayment(amount) {
    if (window.webln) {
        try {
            await window.webln.sendPayment({ amount });
            return true;
        } catch (error) {
            console.error('Payment failed:', error);
            return false;
        }
    }
    return false;
} 