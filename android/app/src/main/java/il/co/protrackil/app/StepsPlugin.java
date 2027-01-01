package il.co.protrackil.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.fitness.FitnessLocal;
import com.google.android.gms.fitness.LocalRecordingClient;
import com.google.android.gms.fitness.data.LocalBucket;
import com.google.android.gms.fitness.data.LocalDataPoint;
import com.google.android.gms.fitness.data.LocalDataSet;
import com.google.android.gms.fitness.data.LocalDataType;
import com.google.android.gms.fitness.data.LocalField;
import com.google.android.gms.fitness.request.LocalDataReadRequest;
import java.util.Calendar;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;

/**
 * The phone's own step sensor, through Google Play services (Recording API on mobile).
 * One system question, no Google account and no other app. Counting starts when the trainee connects;
 * Play services keeps up to ten days on the phone. Steps only: nothing else is asked for or read.
 */
@CapacitorPlugin(
    name = "Steps",
    permissions = @Permission(alias = "steps", strings = { Manifest.permission.ACTIVITY_RECOGNITION })
)
public class StepsPlugin extends Plugin {

    /** Before Android 10 there was no question to ask. */
    private boolean allowed() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || getPermissionState("steps") == PermissionState.GRANTED;
    }

    private LocalRecordingClient client() {
        return FitnessLocal.getLocalRecordingClient(getContext());
    }

    /** connect() -> { state: "on" | "denied" | "update" } */
    @PluginMethod
    public void connect(PluginCall call) {
        int found = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(
            getContext(),
            LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE
        );
        if (found != ConnectionResult.SUCCESS) {
            state(call, "update");
        } else if (allowed()) {
            subscribe(call);
        } else {
            requestPermissionForAlias("steps", call, "asked");
        }
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        if (allowed()) subscribe(call);
        else state(call, "denied");
    }

    private void subscribe(PluginCall call) {
        client()
            .subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .addOnSuccessListener((x) -> state(call, "on"))
            .addOnFailureListener((e) -> call.reject("subscribe", e));
    }

    private void state(PluginCall call, String s) {
        JSObject o = new JSObject();
        o.put("state", s);
        call.resolve(o);
    }

    /** read() -> { allowed, days: { "2027-01-01": 6420 } }: whole local days, today and the nine before it */
    @PluginMethod
    public void read(PluginCall call) {
        if (!allowed()) {
            JSObject o = new JSObject();
            o.put("allowed", false);
            o.put("days", new JSObject());
            call.resolve(o);
            return;
        }
        long now = System.currentTimeMillis();
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        c.add(Calendar.DATE, -9);
        /* by the hour, then summed by the local date, so a clock change does not move steps between days */
        LocalDataReadRequest q = new LocalDataReadRequest.Builder()
            .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .bucketByTime(1, TimeUnit.HOURS)
            .setTimeRange(c.getTimeInMillis() / 1000, now / 1000, TimeUnit.SECONDS)
            .build();
        client()
            .readData(q)
            .addOnSuccessListener((r) -> {
                Map<String, Integer> sum = new TreeMap<>();
                for (LocalBucket b : r.getBuckets()) {
                    Calendar d = Calendar.getInstance();
                    d.setTimeInMillis(b.getStartTime(TimeUnit.MILLISECONDS));
                    String key = String.format(
                        Locale.US,
                        "%04d-%02d-%02d",
                        d.get(Calendar.YEAR),
                        d.get(Calendar.MONTH) + 1,
                        d.get(Calendar.DATE)
                    );
                    int n = 0;
                    for (LocalDataSet s : b.getDataSets()) for (LocalDataPoint p : s.getDataPoints()) n += p
                        .getValue(LocalField.FIELD_STEPS)
                        .asInt();
                    if (n > 0) sum.merge(key, n, Integer::sum);
                }
                JSObject days = new JSObject();
                for (Map.Entry<String, Integer> e : sum.entrySet()) days.put(e.getKey(), (int) e.getValue());
                JSObject o = new JSObject();
                o.put("allowed", true);
                o.put("days", days);
                /* renewing after the read keeps the count going after a restart or an update */
                client()
                    .subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
                    .addOnCompleteListener((x) -> call.resolve(o));
            })
            .addOnFailureListener((e) -> call.reject("read", e));
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        client()
            .unsubscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .addOnSuccessListener((x) -> call.resolve())
            .addOnFailureListener((e) -> call.reject("unsubscribe", e));
    }

    /** ProTrack's own page in the phone's settings, for someone who said no and changed their mind */
    @PluginMethod
    public void settings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        getActivity().startActivity(i);
        call.resolve();
    }
}
