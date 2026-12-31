import { CONFIG } from './config.js';

export const accuracy = (hits, shots) => (shots ? hits / shots : 0);

/** Every extra miss lowers the score, so spamming cannot beat aiming. */
export const score = (hits, shots) => Math.round(hits * CONFIG.scoring.pointsPerHit * accuracy(hits, shots));
