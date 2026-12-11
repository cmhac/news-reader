package io.chrishacker.newsreader.articleview;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Spec 029: the publisher page in a native WebView laid over the app's own web view, at the
 * rectangle the client measures. Only https loads here; the platform's own user agent is kept;
 * cookies persist in the app's WebView storage, which is separate from nothing else we keep.
 */
@CapacitorPlugin(name = "ArticleView")
public class ArticleViewPlugin extends Plugin {

    private WebView view;
    private boolean failed;
    private boolean loading;
    private OnBackPressedCallback backCallback;

    static boolean allowed(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        return "https".equals(uri.getScheme()) && uri.getHost() != null && !uri.getHost().isEmpty();
    }

    @Override
    public void load() {
        backCallback = new OnBackPressedCallback(false) {
            @Override
            public void handleOnBackPressed() {
                // Back in the page while it can; then back in the app (to the feed). Capacitor's
                // core has no back handling of its own without @capacitor/app.
                WebView app = getBridge().getWebView();
                if (view != null && view.canGoBack()) view.goBack();
                else if (app.canGoBack()) app.goBack();
                else {
                    setEnabled(false);
                    getActivity().getOnBackPressedDispatcher().onBackPressed();
                }
            }
        };
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), backCallback);
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        CookieManager.getInstance().flush();
    }

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (!allowed(url)) {
            call.reject("Only https pages open in the frame", "UNSUPPORTED_URL");
            return;
        }
        getActivity()
            .runOnUiThread(() -> {
                removeView();
                view = createView();
                // The app's web view sits in a CoordinatorLayout, which only takes its own layout
                // params; the activity's content frame is a FrameLayout over everything.
                content().addView(view, new FrameLayout.LayoutParams(0, 0));
                place(call);
                backCallback.setEnabled(true);
                failed = false;
                loading = true;
                view.loadUrl(url);
                emit();
                call.resolve();
            });
    }

    @PluginMethod
    public void setRect(PluginCall call) {
        getActivity()
            .runOnUiThread(() -> {
                place(call);
                call.resolve();
            });
    }

    @PluginMethod
    public void reload(PluginCall call) {
        getActivity()
            .runOnUiThread(() -> {
                if (view != null) {
                    failed = false;
                    view.reload();
                }
                call.resolve();
            });
    }

    @PluginMethod
    public void back(PluginCall call) {
        getActivity()
            .runOnUiThread(() -> {
                if (view != null && view.canGoBack()) view.goBack();
                call.resolve();
            });
    }

    @PluginMethod
    public void forward(PluginCall call) {
        getActivity()
            .runOnUiThread(() -> {
                if (view != null && view.canGoForward()) view.goForward();
                call.resolve();
            });
    }

    @PluginMethod
    public void close(PluginCall call) {
        getActivity()
            .runOnUiThread(() -> {
                removeView();
                call.resolve();
            });
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        String url = call.getString("url");
        Uri uri = url == null ? null : Uri.parse(url);
        if (uri == null || !("https".equals(uri.getScheme()) || "http".equals(uri.getScheme()))) {
            call.reject("Only web links open in the browser", "UNSUPPORTED_URL");
            return;
        }
        toSystem(uri);
        call.resolve();
    }

    private void toSystem(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
        } catch (ActivityNotFoundException e) {
            // Nothing on the device handles it: the frame stays where it is.
        }
    }

    private void place(PluginCall call) {
        if (view == null) return;
        float density = getActivity().getResources().getDisplayMetrics().density;
        int[] app = new int[2];
        int[] frame = new int[2];
        getBridge().getWebView().getLocationInWindow(app);
        content().getLocationInWindow(frame);
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
            Math.round(call.getFloat("width", 0f) * density),
            Math.round(call.getFloat("height", 0f) * density)
        );
        params.leftMargin = app[0] - frame[0] + Math.round(call.getFloat("x", 0f) * density);
        params.topMargin = app[1] - frame[1] + Math.round(call.getFloat("y", 0f) * density);
        view.setLayoutParams(params);
        view.setVisibility(Boolean.TRUE.equals(call.getBoolean("visible", true)) ? View.VISIBLE : View.INVISIBLE);
    }

    private ViewGroup content() {
        return getActivity().findViewById(android.R.id.content);
    }

    private void removeView() {
        if (view == null) return;
        CookieManager.getInstance().flush();
        ViewGroup parent = (ViewGroup) view.getParent();
        if (parent != null) parent.removeView(view);
        view.stopLoading();
        view.destroy();
        view = null;
        backCallback.setEnabled(false);
    }

    private WebView createView() {
        WebView web = new WebView(getActivity());
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // Without multiple-window support, target=_blank links and window.open load in this view.
        settings.setSupportMultipleWindows(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);
        // No JavaScript interface; downloads are ignored.
        web.setDownloadListener((url, agent, disposition, mime, length) -> {});
        web.setWebViewClient(
            new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                    if (!request.isForMainFrame()) return false;
                    Uri uri = request.getUrl();
                    if (allowed(uri.toString())) return false;
                    toSystem(uri);
                    return true;
                }

                @Override
                public void onPageStarted(WebView v, String url, Bitmap favicon) {
                    failed = false;
                    loading = true;
                    emit();
                }

                @Override
                public void onPageFinished(WebView v, String url) {
                    loading = false;
                    CookieManager.getInstance().flush();
                    emit();
                }

                @Override
                public void doUpdateVisitedHistory(WebView v, String url, boolean isReload) {
                    emit();
                }

                @Override
                public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
                    if (request.isForMainFrame()) {
                        failed = true;
                        emit();
                    }
                }
            }
        );
        web.setWebChromeClient(
            new WebChromeClient() {
                @Override
                public void onPermissionRequest(PermissionRequest request) {
                    request.deny();
                }

                @Override
                public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                    callback.invoke(origin, false, false);
                }
            }
        );
        return web;
    }

    private void emit() {
        if (view == null) return;
        backCallback.setEnabled(true);
        JSObject state = new JSObject();
        String url = view.getUrl();
        state.put("url", url == null ? "" : url);
        state.put("loading", loading);
        state.put("canGoBack", view.canGoBack());
        state.put("canGoForward", view.canGoForward());
        state.put("failed", failed);
        notifyListeners("state", state);
    }
}
