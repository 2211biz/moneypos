package it.moneypos.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/** Contenitore di Mon€yPo$: mostra l'app web inclusa nell'APK, senza accesso alla rete. */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net"; // dominio riservato da Google a questo uso
  private static final int OPEN = 1, SAVE = 2;
  private WebView web;
  private ValueCallback<Uri[]> picker;
  private String pending;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new WebView(this);
    web.setBackgroundColor(getColor(R.color.lcd));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true); // serve a leggere il file scelto dall'utente
    web.addJavascriptInterface(new Bridge(), "Android");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return asset(r.getUrl()); }
      // se il motore web si chiude (poca memoria) l'app riparte: i dati sono già salvati
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picker != null) picker.onReceiveValue(null);
        picker = cb;
        Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
        try { startActivityForResult(i, OPEN); return true; }
        catch (ActivityNotFoundException e) { picker = null; return false; }
      }
    });
    FrameLayout root = new FrameLayout(this);
    root.addView(web);
    if (Build.VERSION.SDK_INT >= 35) root.setOnApplyWindowInsetsListener((v, in) -> { // schermo intero obbligatorio da Android 15
      Insets x = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
      v.setPadding(x.left, x.top, x.right, x.bottom);
      return WindowInsets.CONSUMED;
    });
    root.setBackgroundColor(getColor(R.color.lcd));
    setContentView(root);
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
    web.loadUrl("https://" + HOST + "/index.html");
  }

  private WebResourceResponse asset(Uri u) {
    try {
      if (!HOST.equals(u.getHost()) || u.getPath() == null) throw new IOException("fuori dall'app");
      String p = u.getPath().equals("/") ? "index.html" : u.getPath().substring(1);
      String m = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css"
          : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".png") ? "image/png" : p.endsWith(".webmanifest") ? "application/manifest+json" : "application/octet-stream";
      return new WebResourceResponse(m, m.startsWith("text/") ? "utf-8" : null, getAssets().open("web/" + p));
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
  }

  private void back() { web.evaluateJavascript("!!(window.appBack && window.appBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }

  private class Bridge {
    @JavascriptInterface public void saveFile(String name, String mime, String text) {
      runOnUiThread(() -> {
        pending = text;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name);
        try { startActivityForResult(i, SAVE); } catch (ActivityNotFoundException e) { saved(false); }
      });
    }
  }
  private void saved(boolean ok) { pending = null; web.evaluateJavascript("window.androidSaved&&window.androidSaved(" + ok + ")", null); }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    super.onActivityResult(req, res, data);
    Uri u = res == RESULT_OK && data != null ? data.getData() : null;
    if (req == OPEN && picker != null) { picker.onReceiveValue(res == RESULT_OK ? chosen(data) : null); picker = null; }
    if (req == SAVE) {
      boolean ok = false;
      if (u != null && pending != null) try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(pending.getBytes(StandardCharsets.UTF_8)); ok = true; } catch (Exception e) { ok = false; }
      saved(ok);
    }
  }
  private static Uri[] chosen(Intent d) {
    if (d == null) return null;
    ClipData c = d.getClipData();
    if (c == null) return d.getData() == null ? null : new Uri[] { d.getData() };
    Uri[] r = new Uri[c.getItemCount()];
    for (int i = 0; i < r.length; i++) r[i] = c.getItemAt(i).getUri();
    return r;
  }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
