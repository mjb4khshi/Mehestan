package ir.mjb4khshi.mehestan;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

@CapacitorPlugin(name = "MehestanIcon")
public class MehestanIconPlugin extends Plugin {
    private static final String TAG = "MehestanIconPlugin";
    private static final String DEFAULT_ICON = "default";
    private static final String PREFS_NAME = "mehestan_icon_prefs";
    private static final String PREF_KEY = "active_icon";

    private static final Map<String, String> ALIAS_MAP;
    static {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("default",   "ir.mjb4khshi.mehestan.MainActivityDefault");
        m.put("dark",      "ir.mjb4khshi.mehestan.MainActivityDark");
        m.put("sapphire",  "ir.mjb4khshi.mehestan.MainActivitySapphire");
        m.put("cyberpunk", "ir.mjb4khshi.mehestan.MainActivityCyberpunk");
        m.put("gold",      "ir.mjb4khshi.mehestan.MainActivityGold");
        m.put("crimson",   "ir.mjb4khshi.mehestan.MainActivityCrimson");
        m.put("violet",    "ir.mjb4khshi.mehestan.MainActivityViolet");
        m.put("sunset",    "ir.mjb4khshi.mehestan.MainActivitySunset");
        m.put("matcha",    "ir.mjb4khshi.mehestan.MainActivityMatcha");
        m.put("rose",      "ir.mjb4khshi.mehestan.MainActivityRose");
        m.put("nordic",    "ir.mjb4khshi.mehestan.MainActivityNordic");
        m.put("stealth",   "ir.mjb4khshi.mehestan.MainActivityStealth");
        m.put("batman",    "ir.mjb4khshi.mehestan.MainActivityBatman");
        m.put("gta6",      "ir.mjb4khshi.mehestan.MainActivityGta6");
        ALIAS_MAP = Collections.unmodifiableMap(m);
    }

    @PluginMethod
    public void getIcon(PluginCall call) {
        try {
            Context ctx = getContext();
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String currentIcon = prefs.getString(PREF_KEY, null);

            if (currentIcon == null) {
                PackageManager pm = ctx.getPackageManager();
                currentIcon = DEFAULT_ICON;
                for (Map.Entry<String, String> entry : ALIAS_MAP.entrySet()) {
                    ComponentName cn = new ComponentName(ctx.getPackageName(), entry.getValue());
                    if (pm.getComponentEnabledSetting(cn) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                        currentIcon = entry.getKey();
                        break;
                    }
                }
            }

            JSObject ret = new JSObject();
            ret.put("iconId", currentIcon);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Failed to get icon", e);
            JSObject ret = new JSObject();
            ret.put("iconId", DEFAULT_ICON);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void setIcon(PluginCall call) {
        String iconId = call.getString("iconId");
        if (iconId == null || !ALIAS_MAP.containsKey(iconId)) {
            iconId = DEFAULT_ICON;
        }

        try {
            Context ctx = getContext();
            PackageManager pm = ctx.getPackageManager();
            String targetAlias = ALIAS_MAP.get(iconId);

            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(PREF_KEY, iconId)
                .apply();

            // ابتدا آیکون جدید را فعال می‌کنیم تا لانچر بی‌آیکون نماند
            ComponentName targetCn = new ComponentName(ctx.getPackageName(), targetAlias);
            pm.setComponentEnabledSetting(
                targetCn,
                PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                PackageManager.DONT_KILL_APP
            );

            // سپس سایر ۱۳ آیکون را غیرفعال می‌کنیم
            for (Map.Entry<String, String> entry : ALIAS_MAP.entrySet()) {
                if (!entry.getKey().equals(iconId)) {
                    ComponentName otherCn = new ComponentName(ctx.getPackageName(), entry.getValue());
                    pm.setComponentEnabledSetting(
                        otherCn,
                        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                        PackageManager.DONT_KILL_APP
                    );
                }
            }

            JSObject ret = new JSObject();
            ret.put("success", true);
            ret.put("iconId", iconId);
            call.resolve(ret);
        } catch (Exception e) {
            Log.e(TAG, "Error changing app icon", e);
            call.reject("خطا در تغییر آیکون لانچر: " + e.getMessage());
        }
    }
}
