package app.dirkstodo;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Reports the permission states Capacitor does not expose (exact alarms and
 * background location) and opens the matching system screens.
 *
 * <p>Every state is read from the OS at call time: the user can revoke any of
 * these permissions between launches, so nothing is cached here.
 */
@CapacitorPlugin(name = "NativeAccess")
public class NativeAccessPlugin extends Plugin {

    private static final String GRANTED = "granted";
    private static final String DENIED = "denied";
    private static final String PROMPT = "prompt";
    private static final String UNKNOWN = "unknown";

    @PluginMethod
    public void status(PluginCall call) {
        try {
            JSObject result = new JSObject();
            result.put("notifications", notificationsState());
            result.put("exactAlarms", exactAlarmState());
            result.put("backgroundLocation", backgroundLocationState());
            call.resolve(result);
        } catch (Exception exception) {
            call.reject("Could not read the permission state", exception);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            if (!launch(appDetailsIntent())) {
                call.reject("No app settings screen is available on this device");
                return;
            }
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not open the app settings", exception);
        }
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Intent exactAlarm = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                exactAlarm.setData(packageUri());
                if (launch(exactAlarm)) {
                    call.resolve();
                    return;
                }
            }
            // Older Androids have no such screen, and some OEM builds omit it.
            if (!launch(appDetailsIntent())) {
                call.reject("No exact-alarm settings screen is available on this device");
                return;
            }
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not open the exact-alarm settings", exception);
        }
    }

    /**
     * Matches the system bars to the app theme: the bars paint the same paper
     * or ink as the page and the icons switch between dark-on-light and
     * light-on-dark. Called from the theme effect; never required for boot.
     */
    @PluginMethod
    public void setTheme(PluginCall call) {
        try {
            Activity activity = getActivity();
            if (activity == null) {
                call.reject("No activity is attached");
                return;
            }
            boolean light = "light".equals(call.getString("theme", "dark"));
            int background = light ? 0xFFF3F4F7 : 0xFF0E1116;
            activity.runOnUiThread(() -> {
                android.view.Window window = activity.getWindow();
                window.setStatusBarColor(background);
                window.setNavigationBarColor(background);
                WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(window, window.getDecorView());
                controller.setAppearanceLightStatusBars(light);
                controller.setAppearanceLightNavigationBars(light);
            });
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not update the system bar appearance", exception);
        }
    }

    /**
     * Notifications need both the runtime grant (API 33+) and the app-level
     * switch; either one being off means nothing is delivered.
     */
    private String notificationsState() {
        Context context = getContext();
        boolean enabled = NotificationManagerCompat.from(context).areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean granted = isGranted(context, Manifest.permission.POST_NOTIFICATIONS);
            return enabled && granted ? GRANTED : DENIED;
        }
        return enabled ? GRANTED : DENIED;
    }

    private String exactAlarmState() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            // Exact alarms are always allowed before Android 12.
            return GRANTED;
        }
        AlarmManager alarms = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) {
            return UNKNOWN;
        }
        return alarms.canScheduleExactAlarms() ? GRANTED : DENIED;
    }

    private String backgroundLocationState() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return UNKNOWN;
        }
        Context context = getContext();
        boolean hasBackground = isGranted(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION);
        boolean hasForeground =
            isGranted(context, Manifest.permission.ACCESS_FINE_LOCATION)
            || isGranted(context, Manifest.permission.ACCESS_COARSE_LOCATION);
        if (!hasForeground) {
            // Android only offers the background step after the foreground grant.
            return PROMPT;
        }
        return hasBackground ? GRANTED : DENIED;
    }

    private static boolean isGranted(Context context, String permission) {
        return ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED;
    }

    private Uri packageUri() {
        return Uri.fromParts("package", getContext().getPackageName(), null);
    }

    private Intent appDetailsIntent() {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        intent.setData(packageUri());
        return intent;
    }

    /**
     * Starts a system screen only when something can handle it, so a stripped
     * OEM build cannot crash the WebView's plugin call.
     */
    private boolean launch(Intent intent) {
        Context context = getContext();
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (intent.resolveActivity(context.getPackageManager()) == null) {
            return false;
        }
        context.startActivity(intent);
        return true;
    }
}
