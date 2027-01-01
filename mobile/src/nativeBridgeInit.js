// Native runtime bootstrap for the isolated Capacitor wrapper.
// Register this script from the native shell index before app boot so `src/`
// never imports any Capacitor package directly.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Share } from "@capacitor/share";
import { StatusBar, Style } from "@capacitor/status-bar";

const SakinaTts = registerPlugin("SakinaTts");
const SakinaOrtTts = registerPlugin("SakinaOrtTts");

const PRAYER_CHANNEL_ID = "sakina-prayer-alerts";
const IOS_NOTIFICATION_CAP = 64;

export async function initSakinaNativeBridge() {
  if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return;

  if (Capacitor.getPlatform() === "android") {
    try {
      await LocalNotifications.createChannel({
        id: PRAYER_CHANNEL_ID,
        name: "Prayer Times",
        description: "Exact daily prayer time reminders and short Azan alerts",
        importance: 4,
        visibility: 1,
        sound: "azan_short.wav",
      });
    } catch {
      /* channel creation failed or unsupported */
    }
  }

  window.SakinaNative = {
    platform: Capacitor.getPlatform(),

    async haptic(kind = "light") {
      if (kind === "success") {
        await Haptics.notification({ type: NotificationType.Success });
      } else if (kind === "medium") {
        await Haptics.impact({ style: ImpactStyle.Medium });
      } else {
        await Haptics.impact({ style: ImpactStyle.Light });
      }
    },

    async share({ title, text, url }) {
      await Share.share({ title, text, url });
      return true;
    },

    async setStatusBar({ color, style }) {
      await StatusBar.setStyle({ style: style === "dark" ? Style.Light : Style.Dark });
      if (Capacitor.getPlatform() === "android" && color) {
        await StatusBar.setBackgroundColor({ color });
      }
    },

    async checkExactAlarmPermission() {
      const display = await LocalNotifications.checkPermissions();
      let exactAlarm = "granted";
      if (Capacitor.getPlatform() === "android" && LocalNotifications.checkExactNotificationSetting) {
        const setting = await LocalNotifications.checkExactNotificationSetting();
        exactAlarm = setting?.exact_alarm || "denied";
      }
      return {
        supported: true,
        granted: display.display === "granted",
        exactAlarmGranted: exactAlarm === "granted",
      };
    },

    // Schedule upcoming prayers with a rolling cap of 64 entries on iOS.
    async schedulePrayerAlerts(events = []) {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== "granted") {
        return { scheduled: 0, native: true, permission: perm.display };
      }
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }
      const cap = Capacitor.getPlatform() === "ios" ? IOS_NOTIFICATION_CAP : 140;
      const notifications = events
        .filter((event) => event?.at && new Date(event.at).getTime() > Date.now())
        .slice(0, cap)
        .map((event, idx) => ({
          id: idx + 1001,
          title: event.title || "Sakina",
          body: event.body || "It is time for prayer.",
          channelId: PRAYER_CHANNEL_ID,
          sound: "azan_short.wav",
          schedule: {
            at: new Date(event.at),
            allowWhileIdle: true,
          },
        }));
      if (notifications.length) {
        await LocalNotifications.schedule({ notifications });
      }
      return { scheduled: notifications.length, native: true };
    },

    // Native Android TextToSpeech fallback (since Android WebView lacks window.speechSynthesis)
    tts: {
      async listVoices() {
        return SakinaTts.listVoices();
      },
      async speak(options) {
        return SakinaTts.speak(options);
      },
      async stop() {
        return SakinaTts.stop();
      },
    },

    // Native Android ONNX Runtime TTS plugin (multi-threaded CPU / XNNPACK / NNAPI)
    ortTts: {
      async getCapabilities() {
        return SakinaOrtTts.getCapabilities();
      },
      async getModelState(options) {
        return SakinaOrtTts.getModelState(options);
      },
      async downloadModel(options) {
        return SakinaOrtTts.downloadModel(options);
      },
      async cancelDownload(options) {
        return SakinaOrtTts.cancelDownload(options);
      },
      async deleteModel(options) {
        return SakinaOrtTts.deleteModel(options);
      },
      async synthesize(options) {
        return SakinaOrtTts.synthesize(options);
      },
      async cancel(options) {
        return SakinaOrtTts.cancel(options);
      },
      async dispose() {
        return SakinaOrtTts.dispose();
      },
      onProgress(callback) {
        const handlePromise = SakinaOrtTts.addListener("progress", callback);
        return () => {
          handlePromise?.then?.((h) => h.remove?.())?.catch?.(() => {});
        };
      },
    },

    resolveAudioPath: null,
  };
}
