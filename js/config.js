// Game Configuration
const CONFIG = {
    settings: {
        tuningForkCost: 12,
        tuningForkDuration: 5000,
        skipCost: 5,
        sonarCost: 15,
        xrayCost: 20,
        sonarDuration: 10000,
        xrayDuration: 5000,
        bossInterval: 5,
        maxStatusSlots: 3,
        statusChance: 0.3,
        strengthThresholds: {
            doubleTap: 50,
            tripleTap: 100,
            mirrorTap: 150,
            oneInchTap: 250
        },
        tapDelays: {
            double: 200,
            triple: 400
        }
    },
    modelSettings: {
        rotationSpeed: {
            common: 0.01,
            rare: 0.015,
            legendary: 0.02,
            boss: 0.025,
            pinata: 0.03
        }
    },
    items: {
        "Teapot": {
            scale: 1,
            shatterpointSize: 0.2,
            baseGems: [10, 20],
            tier: "common"
        },
        "Vase": {
            scale: 1.2,
            shatterpointSize: 0.15,
            baseGems: [15, 25],
            tier: "common"
        },
        "Bottle": {
            scale: 0.8,
            shatterpointSize: 0.1,
            baseGems: [5, 15],
            tier: "common"
        },
        "Crystal": {
            scale: 1.5,
            shatterpointSize: 0.1,
            baseGems: [30, 50],
            tier: "rare"
        },
        "Diamond": {
            scale: 1.3,
            shatterpointSize: 0.05,
            baseGems: [50, 100],
            tier: "legendary"
        },
        "Knight": {
            scale: 2,
            shatterpointSize: 0.1,
            baseGems: [100, 200],
            tier: "boss",
            strengthCheck: true,
            modelFile: "Knight.obj",
            statuses: ["Legendary", "Antifragile", "Protected"]
        }
    },
    statuses: {
        "Inverted": {
            effect: "Drag is reversed",
            gemMod: 0.2
        },
        "Bankrupt": {
            effect: "No gems on hit",
            gemMod: -1
        },
        "Antifragile": {
            effect: "Higher strength required",
            gemMod: 0.5
        },
        "Protected": {
            effect: "Shatterpoint hidden",
            gemMod: 0.1
        },
        "Legendary": {
            effect: "Double gems",
            gemMod: 1
        }
    }
};

export default CONFIG; 