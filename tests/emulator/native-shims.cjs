const { randomBytes } = require('node:crypto');

const values = new Map();
const listeners = new Set();
let losePaidAcknowledgement = false;
let network = { isConnected: true, isInternetReachable: true };

const shims = {
  '@react-native-async-storage/async-storage': {
    getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => { values.set(key, value); },
    removeItem: async key => { values.delete(key); },
    multiGet: async keys => keys.map(key => [key, values.get(key) ?? null]),
    async multiSet(entries) {
      if (losePaidAcknowledgement && entries.some(([key, value]) => key.includes('/orders/') && value.includes('"status":"paid"'))) {
        losePaidAcknowledgement = false;
        throw new Error('Lost local payment acknowledgement');
      }
      entries.forEach(([key, value]) => values.set(key, value));
    },
  },
  'expo-crypto': { getRandomBytes: count => randomBytes(count) },
  'expo-network': {
    getNetworkStateAsync: async () => network,
    addNetworkStateListener(listener) {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  },
};

function setOnline(online) {
  network = { isConnected: online, isInternetReachable: online };
  for (const listener of listeners) listener(network);
}

function loseNextPaidAcknowledgement() { losePaidAcknowledgement = true; }

module.exports = { shims, setOnline, loseNextPaidAcknowledgement };
