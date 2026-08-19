const API_BASE = 'https://superagent-02ccfade.base44.app/functions';

export async function generateProposal(params) {
  try {
    const response = await fetch(`${API_BASE}/aiProposal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function generatePitchQuestions(params) {
  try {
    const response = await fetch(`${API_BASE}/aiPitchQuestions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function generatePitchFeedback(params) {
  try {
    const response = await fetch(`${API_BASE}/aiPitchFeedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function generateVoice(text, voice = 'nova') {
  try {
    const response = await fetch(`${API_BASE}/aiVoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice }),
    });
    const data = await response.json();
    return data;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Storage keys
export const STORAGE_KEYS = {
  IS_SUBSCRIBED: 'proposalai_subscribed',
  GENERATIONS_USED: 'proposalai_generations_used',
  CLIENT_PROFILE: 'proposalai_client',
  SAVED_PROPOSALS: 'proposalai_saved_proposals',
  USER_EMAIL: 'proposalai_user_email',
  AI_CONSENT: 'proposalai_ai_consent',
  SAVED_AUDIO: 'proposalai_saved_audio',
  SAVED_VIDEOS: 'proposalai_saved_videos',
};

const FREE_TIER_LIMIT = 3;

import AsyncStorage from '@react-native-async-storage/async-storage';

export async function getGenerationsUsed() {
  const val = await AsyncStorage.getItem(STORAGE_KEYS.GENERATIONS_USED);
  return val ? parseInt(val) : 0;
}

export async function incrementGenerationsUsed() {
  const current = await getGenerationsUsed();
  await AsyncStorage.setItem(STORAGE_KEYS.GENERATIONS_USED, String(current + 1));
  return current + 1;
}

export async function isSubscribed() {
  try {
    const Purchases = require('react-native-purchases').default;
    const customerInfo = await Purchases.getCustomerInfo();
    if (customerInfo.entitlements.active['pro']) {
      await AsyncStorage.setItem(STORAGE_KEYS.IS_SUBSCRIBED, 'true');
      return true;
    }
  } catch (e) {
    console.log('RevenueCat check failed, falling back to local:', e);
  }
  const val = await AsyncStorage.getItem(STORAGE_KEYS.IS_SUBSCRIBED);
  return val === 'true';
}

export async function setSubscribed(value) {
  await AsyncStorage.setItem(STORAGE_KEYS.IS_SUBSCRIBED, value ? 'true' : 'false');
}

export async function canGenerate() {
  const subscribed = await isSubscribed();
  if (subscribed) return true;
  const used = await getGenerationsUsed();
  return used < FREE_TIER_LIMIT;
}

export async function getRemainingFreeGenerations() {
  const subscribed = await isSubscribed();
  if (subscribed) return Infinity;
  const used = await getGenerationsUsed();
  return Math.max(0, FREE_TIER_LIMIT - used);
}

export async function hasAIConsent() {
  const val = await AsyncStorage.getItem(STORAGE_KEYS.AI_CONSENT);
  return val === 'true';
}

export async function setAIConsent(value) {
  await AsyncStorage.setItem(STORAGE_KEYS.AI_CONSENT, value ? 'true' : 'false');
}

export async function saveClientProfile(profile) {
  await AsyncStorage.setItem(STORAGE_KEYS.CLIENT_PROFILE, JSON.stringify(profile));
}

export async function getClientProfile() {
  const val = await AsyncStorage.getItem(STORAGE_KEYS.CLIENT_PROFILE);
  return val ? JSON.parse(val) : null;
}

export async function saveProposal(proposal) {
  const existing = await getSavedProposals();
  const newProposal = { id: Date.now().toString(), ...proposal, savedAt: new Date().toISOString() };
  const updated = [newProposal, ...existing].slice(0, 50);
  await AsyncStorage.setItem(STORAGE_KEYS.SAVED_PROPOSALS, JSON.stringify(updated));
  return newProposal;
}

export async function getSavedProposals() {
  const val = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_PROPOSALS);
  return val ? JSON.parse(val) : [];
}

export async function deleteSavedProposal(id) {
  const existing = await getSavedProposals();
  const updated = existing.filter(item => item.id !== id);
  await AsyncStorage.setItem(STORAGE_KEYS.SAVED_PROPOSALS, JSON.stringify(updated));
}

export async function getUserEmail() {
  return await AsyncStorage.getItem(STORAGE_KEYS.USER_EMAIL);
}

export async function setUserEmail(email) {
  await AsyncStorage.setItem(STORAGE_KEYS.USER_EMAIL, email);
}

export async function saveAudioRecord(record) {
  const existing = await getSavedAudio();
  const newRecord = { id: Date.now().toString(), ...record, savedAt: new Date().toISOString() };
  const updated = [newRecord, ...existing].slice(0, 30);
  await AsyncStorage.setItem(STORAGE_KEYS.SAVED_AUDIO, JSON.stringify(updated));
  return newRecord;
}

export async function getSavedAudio() {
  const val = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_AUDIO);
  return val ? JSON.parse(val) : [];
}

export async function deleteSavedAudio(id) {
  const existing = await getSavedAudio();
  const updated = existing.filter(item => item.id !== id);
  await AsyncStorage.setItem(STORAGE_KEYS.SAVED_AUDIO, JSON.stringify(updated));
}

export async function saveVideoRecord(record) {
  const existing = await getSavedVideos();
  const newRecord = { id: Date.now().toString(), ...record, savedAt: new Date().toISOString() };
  const updated = [newRecord, ...existing].slice(0, 30);
  await AsyncStorage.setItem(STORAGE_KEYS.SAVED_VIDEOS, JSON.stringify(updated));
  return newRecord;
}

export async function getSavedVideos() {
  const val = await AsyncStorage.getItem(STORAGE_KEYS.SAVED_VIDEOS);
  return val ? JSON.parse(val) : [];
}

export const FREE_LIMIT = FREE_TIER_LIMIT;
