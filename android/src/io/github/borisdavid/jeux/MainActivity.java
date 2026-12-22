package io.github.borisdavid.jeux;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import org.json.JSONObject;

/**
 * Le site des jeux dans une appli : les pages viennent toujours de borisdavid.github.io/jeux,
 * donc un nouveau jeu ou une correction arrive sans réinstaller l'APK.
 * Ce que la WebView ne sait pas faire passe par « AppliJeux » (voir la fin de config.js).
 */
public class MainActivity extends Activity {
  static final String HOTE = "borisdavid.github.io", CHEMIN = "/jeux/", ACCUEIL = "https://" + HOTE + CHEMIN;
  static final int PERM_GPS = 1, PERM_MICRO = 2, CHOIX_FICHIER = 3;

  private FrameLayout racine;
  private WebView web;
  private View plein;
  private WebChromeClient.CustomViewCallback pleinFin;
  private ValueCallback<Uri[]> attenteFichier;
  private File photo;
  private String gpsOrigine;
  private GeolocationPermissions.Callback gpsReponse;
  private SpeechRecognizer voix;
  private String aRecharger = ACCUEIL;

  static boolean duSite(Uri u) {
    return u != null && "https".equals(u.getScheme()) && HOTE.equals(u.getHost()) && u.getPath() != null && (u.getPath() + "/").startsWith(CHEMIN);
  }

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    racine = new FrameLayout(this);
    racine.setBackgroundColor(Color.parseColor("#16131c"));
    setContentView(racine);
    creerWeb();
    if (b == null || web.restoreState(b) == null) web.loadUrl(adresse(getIntent()));
  }

  private String adresse(Intent i) { Uri u = i == null ? null : i.getData(); return duSite(u) ? u.toString() : ACCUEIL; }

  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    if (!duSite(i.getData())) return;
    String u = i.getData().toString(), ici = web.getUrl();
    // même jeu, autre code : changer le # ne relancerait pas la page, il faut la recharger
    if (ici != null && ici.split("#")[0].equals(u.split("#")[0])) js("location.href=" + JSONObject.quote(u) + ";location.reload()");
    else web.loadUrl(u);
  }

  private void creerWeb() {
    web = new WebView(this);
    web.setBackgroundColor(Color.parseColor("#16131c"));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setGeolocationEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setSupportMultipleWindows(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Pont(), "AppliJeux");
    web.setWebViewClient(new Pages());
    web.setWebChromeClient(new Fenetre());
    racine.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
  }

  private void dehors(Uri u) {
    String p = u.getScheme();
    if (!"https".equals(p) && !"http".equals(p) && !"geo".equals(p) && !"mailto".equals(p) && !"tel".equals(p)) return;
    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { dire("Aucune appli pour ouvrir ce lien."); }
  }
  private void dire(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }
  private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

  /* ---------- pages ---------- */
  private class Pages extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
      if (!r.isForMainFrame() || duSite(r.getUrl())) return false;
      dehors(r.getUrl());
      return true;
    }
    @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
      if (!r.isForMainFrame()) return;
      aRecharger = duSite(r.getUrl()) ? r.getUrl().toString() : ACCUEIL;
      v.loadDataWithBaseURL(ACCUEIL, "<!DOCTYPE html><meta name=viewport content='width=device-width'><body style='margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#16131c;color:#f6efe6;font:18px/1.5 sans-serif;text-align:center'><div style='padding:24px'><div style='font-size:56px'>📡</div><h1 style='font-size:26px;margin:8px 0'>Pas de connexion</h1><p style='color:#b7a8bf;margin:0 0 24px'>Les jeux ont besoin d’Internet pour relier les téléphones.</p><button onclick='AppliJeux.recharger()' style='font:700 18px sans-serif;border:0;border-radius:16px;padding:16px 28px;background:#f2c063;color:#16131c'>Réessayer</button></div>", "text/html", "utf-8", aRecharger);
    }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
      String u = v.getUrl();
      racine.removeView(v);
      v.destroy();
      creerWeb();
      web.loadUrl(u != null && duSite(Uri.parse(u)) ? u : ACCUEIL);
      return true;
    }
  }

  /* ---------- fenêtres, plein écran, fichiers, GPS ---------- */
  private class Fenetre extends WebChromeClient {
    @Override public boolean onCreateWindow(WebView v, boolean dialogue, boolean geste, Message m) {
      if (!geste) return false;
      // fenêtre provisoire : elle sert seulement à connaître l'adresse demandée
      final WebView w = new WebView(MainActivity.this);
      w.setWebViewClient(new WebViewClient() {
        private boolean fait;
        private void suivre(Uri u) {
          if (fait || u == null || "about".equals(u.getScheme())) return;
          fait = true;
          if (duSite(u)) startActivity(new Intent(MainActivity.this, FenetreActivity.class).setData(u)); else dehors(u);
          w.post(new Runnable() { @Override public void run() { w.destroy(); } });
        }
        @Override public boolean shouldOverrideUrlLoading(WebView x, WebResourceRequest r) { suivre(r.getUrl()); return true; }
        @Override public void onPageStarted(WebView x, String u, Bitmap i) { if (!fait && !u.startsWith("about:")) { x.stopLoading(); suivre(Uri.parse(u)); } }
      });
      ((WebView.WebViewTransport) m.obj).setWebView(w);
      m.sendToTarget();
      return true;
    }

    @Override public void onShowCustomView(View v, CustomViewCallback fin) {
      if (plein != null) { fin.onCustomViewHidden(); return; }
      plein = v; pleinFin = fin;
      racine.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
      barres(false);
    }
    @Override public void onHideCustomView() {
      if (plein == null) return;
      racine.removeView(plein);
      plein = null;
      if (pleinFin != null) pleinFin.onCustomViewHidden();
      pleinFin = null;
      barres(true);
    }

    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (attenteFichier != null) attenteFichier.onReceiveValue(null);
      attenteFichier = cb;
      photo = null;
      Intent i;
      if (p.isCaptureEnabled()) {
        File[] vieux = Fichiers.dossier(MainActivity.this).listFiles();
        if (vieux != null) for (File f : vieux) f.delete();
        photo = new File(Fichiers.dossier(MainActivity.this), "photo-" + System.currentTimeMillis() + ".jpg");
        Uri u = Fichiers.uri(photo);
        i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u);
        i.setClipData(ClipData.newRawUri("", u));
        i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
      } else i = p.createIntent();
      try { startActivityForResult(i, CHOIX_FICHIER); }
      catch (ActivityNotFoundException e) { attenteFichier = null; dire("Aucune appli pour choisir une photo."); return false; }
      return true;
    }

    @Override public void onGeolocationPermissionsShowPrompt(String origine, GeolocationPermissions.Callback cb) {
      if (!HOTE.equals(Uri.parse(origine).getHost())) { cb.invoke(origine, false, false); return; }
      if (gpsPermis()) { cb.invoke(origine, true, false); return; }
      gpsOrigine = origine; gpsReponse = cb;
      requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, PERM_GPS);
    }
  }

  private boolean permis(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
  private boolean gpsPermis() { return permis(Manifest.permission.ACCESS_FINE_LOCATION) || permis(Manifest.permission.ACCESS_COARSE_LOCATION); }

  @SuppressWarnings("deprecation")
  private void barres(boolean visibles) {
    getWindow().getDecorView().setSystemUiVisibility(visibles ? 0 : View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
  }

  @Override protected void onActivityResult(int q, int res, Intent d) {
    super.onActivityResult(q, res, d);
    if (q != CHOIX_FICHIER || attenteFichier == null) return;
    Uri[] r = null;
    if (res == RESULT_OK) {
      if (photo != null) { if (photo.length() > 0) r = new Uri[] { Fichiers.uri(photo) }; }
      else r = WebChromeClient.FileChooserParams.parseResult(res, d);
    }
    attenteFichier.onReceiveValue(r);
    attenteFichier = null;
  }

  @Override public void onRequestPermissionsResult(int q, String[] p, int[] r) {
    super.onRequestPermissionsResult(q, p, r);
    if (q == PERM_GPS && gpsReponse != null) { gpsReponse.invoke(gpsOrigine, gpsPermis(), false); gpsReponse = null; }
    if (q == PERM_MICRO) { if (permis(Manifest.permission.RECORD_AUDIO)) ecouter(); else voixFin("not-allowed"); }
  }

  /* ---------- réponse à la voix ---------- */
  private void voixTexte(String t, boolean fini) { js("window.__appli&&__appli.texte(" + JSONObject.quote(t) + "," + fini + ")"); }
  private void voixFin(String erreur) { js("window.__appli&&__appli.fin(" + (erreur == null ? "null" : JSONObject.quote(erreur)) + ")"); }
  private void couperVoix() { if (voix != null) { voix.destroy(); voix = null; } }

  private void ecouter() {
    couperVoix();
    voix = SpeechRecognizer.createSpeechRecognizer(this);
    voix.setRecognitionListener(new RecognitionListener() {
      private String premier(Bundle b) { ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return l == null || l.isEmpty() ? "" : l.get(0); }
      @Override public void onPartialResults(Bundle b) { String t = premier(b); if (!t.isEmpty()) voixTexte(t, false); }
      @Override public void onResults(Bundle b) { voixTexte(premier(b), true); voixFin(null); }
      @Override public void onError(int e) {
        voixFin(e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
            : e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "no-speech" : "network");
      }
      @Override public void onReadyForSpeech(Bundle b) { }
      @Override public void onBeginningOfSpeech() { }
      @Override public void onRmsChanged(float f) { }
      @Override public void onBufferReceived(byte[] b) { }
      @Override public void onEndOfSpeech() { }
      @Override public void onEvent(int t, Bundle b) { }
    });
    voix.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR")
        .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName()));
  }

  /* ---------- pont appelé par config.js ---------- */
  private class Pont {
    @JavascriptInterface public int version() { return 1; }

    @JavascriptInterface public void partager(final String titre, final String texte) {
      runOnUiThread(new Runnable() { @Override public void run() {
        startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, titre).putExtra(Intent.EXTRA_TEXT, texte), null));
      } });
    }

    @JavascriptInterface public void copier(final String texte) {
      runOnUiThread(new Runnable() { @Override public void run() {
        ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("", texte));
      } });
    }

    @JavascriptInterface public void eveil(final boolean oui) {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (oui) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      } });
    }

    @JavascriptInterface public void recharger() {
      runOnUiThread(new Runnable() { @Override public void run() { web.loadUrl(aRecharger); } });
    }

    @JavascriptInterface public boolean voixDispo() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }
    @JavascriptInterface public void voixDebut() {
      runOnUiThread(new Runnable() { @Override public void run() {
        if (permis(Manifest.permission.RECORD_AUDIO)) ecouter(); else requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, PERM_MICRO);
      } });
    }
    @JavascriptInterface public void voixArret() { runOnUiThread(new Runnable() { @Override public void run() { couperVoix(); } }); }

    @JavascriptInterface public void enregistrerPng(String nom, String base64) {
      final String n = nom.replaceAll("[^\\p{L}\\p{N}._-]", "-").replaceAll("^\\.+", "");
      try {
        byte[] o = Base64.decode(base64, Base64.DEFAULT);
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues v = new ContentValues();
          v.put(MediaStore.Images.Media.DISPLAY_NAME, n);
          v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
          v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Jeux de soirée");
          Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
          OutputStream s = getContentResolver().openOutputStream(u);
          s.write(o);
          s.close();
          runOnUiThread(new Runnable() { @Override public void run() { dire("Image enregistrée dans la galerie."); } });
        } else {
          File f = new File(Fichiers.dossier(MainActivity.this), n);
          OutputStream s = new FileOutputStream(f);
          s.write(o);
          s.close();
          Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, Fichiers.uri(f)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
          i.setClipData(ClipData.newRawUri("", Fichiers.uri(f)));
          startActivity(Intent.createChooser(i, null));
        }
      } catch (Exception e) {
        runOnUiThread(new Runnable() { @Override public void run() { dire("Impossible d’enregistrer l’image."); } });
      }
    }
  }

  /* ---------- vie de l'écran ---------- */
  @Override @SuppressWarnings("deprecation") public void onBackPressed() {
    if (plein != null) js("document.exitFullscreen&&document.exitFullscreen()");
    else if (web.canGoBack()) web.goBack();
    else super.onBackPressed();
  }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onDestroy() { couperVoix(); racine.removeAllViews(); web.destroy(); web = null; super.onDestroy(); }
}
