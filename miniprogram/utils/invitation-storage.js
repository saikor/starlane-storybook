const { settings, summary } = require('../core/invitations');
const SETTINGS_KEY = 'starlane_invitation_settings_v1';
const ACTIVITIES_KEY = 'starlane_invitation_activities_v1';
function createInvitationStorage(api) {
  return {
    settings() { try { return settings(api.getStorageSync(SETTINGS_KEY)); } catch (error) { return settings(); } },
    saveSettings(value) { try { api.setStorageSync(SETTINGS_KEY, settings(value)); return true; } catch (error) { return false; } },
    record(session) {
      const item = summary(session);
      if (!item) return { ok: false, reason: 'unfinished' };
      try {
        const raw = api.getStorageSync(ACTIVITIES_KEY);
        const present = raw !== undefined && raw !== null && raw !== '';
        if (present && (!raw || raw.version !== 1 || !Array.isArray(raw.items))) return { ok: false, reason: 'protected' };
        const items = present ? raw.items : [];
        if (items.some((entry) => entry.id === item.id)) return { ok: true };
        api.setStorageSync(ACTIVITIES_KEY, { version: 1, items: [...items, item].slice(-20) });
        return { ok: true };
      } catch (error) { return { ok: false, reason: 'write' }; }
    }
  };
}
module.exports = { SETTINGS_KEY, ACTIVITIES_KEY, createInvitationStorage };
