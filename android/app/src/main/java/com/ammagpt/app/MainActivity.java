package com.ammagpt.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabsIntent;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;


import java.net.URISyntaxException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;

/** AmmaGPT for Android: the ammagpt.com app in a WebView. No ads. */
public class MainActivity extends Activity {
    private static final String HOME = "https://ammagpt.com";
    private static final String START = HOME + "/learn";
    private static final int FILE_REQUEST = 41;
    /** AmmaGPT's Google web client: the ID token is issued for it, and the server checks that. */
    private static final String WEB_CLIENT_ID = "626630858418-f3skat8ah6l1oerf8v22mlt13nj1um2s.apps.googleusercontent.com";

    private WebView web;
    private TextView offline;
    /** True while a connected app's sign-in pages (Canva, Notion…) are open inside the app. */
    private boolean inConnectorSignIn;
    private ValueCallback<Uri[]> fileCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        web = findViewById(R.id.web);
        offline = findViewById(R.id.offline);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " AmmaGPTApp/1.1");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true); // Razorpay checkout

        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_REQUEST);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        offline.setOnClickListener(v -> {
            offline.setVisibility(View.GONE);
            web.reload();
        });

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else if (!handleIntent(getIntent())) web.loadUrl(START);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleIntent(intent);
    }

    /** ammagpt://auth?code=… after Google sign-in in Chrome, or an ammagpt.com link. */
    private boolean handleIntent(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null) return false;
        if ("ammagpt".equals(data.getScheme()) && "auth".equals(data.getHost())) {
            String code = data.getQueryParameter("code");
            String verifier = prefs().getString("verifier", null);
            prefs().edit().remove("verifier").apply();
            if (code == null || verifier == null) return false;
            web.loadUrl(HOME + "/api/app-session?code=" + Uri.encode(code) + "&verifier=" + Uri.encode(verifier));
            return true;
        }
        if ("https".equals(data.getScheme()) && isOurs(data.getHost())) {
            web.loadUrl(data.toString());
            return true;
        }
        return false;
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("amma", MODE_PRIVATE);
    }

    private static boolean isOurs(String host) {
        return "ammagpt.com".equals(host) || "www.ammagpt.com".equals(host);
    }

    /**
     * Google doesn't allow its sign-in page inside apps' WebViews. Sign in with Google's own account picker
     * (Android Credential Manager) and hand the ID token to ammagpt.com; if that isn't available, use Chrome.
     */
    private void startGoogleSignIn() {
        GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(WEB_CLIENT_ID).build())
                .build();
        CredentialManager.create(this).getCredentialAsync(this, request, null, getMainExecutor(),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse result) {
                        Credential c = result.getCredential();
                        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            String idToken = GoogleIdTokenCredential.createFrom(c.getData()).getIdToken();
                            String body = "id_token=" + URLEncoder.encode(idToken, StandardCharsets.UTF_8);
                            web.postUrl(HOME + "/api/app-session", body.getBytes(StandardCharsets.UTF_8));
                        } else {
                            startChromeSignIn();
                        }
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) return; // the learner closed the picker
                        startChromeSignIn();
                    }
                });
    }

    /** Fallback: Google sign-in in Chrome, then back to the app with a one-time code. */
    private void startChromeSignIn() {
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        String verifier = b64(raw);
        prefs().edit().putString("verifier", verifier).apply();
        try {
            String challenge = b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes("US-ASCII")));
            openInChrome(Uri.parse(HOME + "/app-login?challenge=" + challenge));
        } catch (Exception e) {
            Toast.makeText(this, "Couldn't start sign-in. Please try again.", Toast.LENGTH_LONG).show();
        }
    }

    private static String b64(byte[] b) {
        return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
    }

    private void openInChrome(Uri uri) {
        try {
            new CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(this, uri);
        } catch (ActivityNotFoundException e) {
            openExternally(uri);
        }
    }

    private void openExternally(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No app found to open this.", Toast.LENGTH_SHORT).show();
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String scheme = uri.getScheme() == null ? "" : uri.getScheme();
            String host = uri.getHost() == null ? "" : uri.getHost();

            if (scheme.equals("intent")) {
                try {
                    Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                    intent.addCategory(Intent.CATEGORY_BROWSABLE);
                    intent.setComponent(null);
                    intent.setSelector(null);
                    startActivity(intent);
                } catch (URISyntaxException | ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "The app for this isn't installed.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
            if (!scheme.equals("http") && !scheme.equals("https")) {
                openExternally(uri); // upi:, tel:, mailto:, whatsapp:, …
                return true;
            }
            if (host.equals("accounts.google.com")) {
                String redirect = uri.getQueryParameter("redirect_uri");
                if (redirect != null && redirect.contains("/api/connectors/callback")) openInChrome(uri); // Google Docs / Slides connectors
                else startGoogleSignIn();
                return true;
            }
            if (isOurs(host)) {
                inConnectorSignIn = false;
                return false;
            }
            // Payments stay in the app.
            if (host.endsWith("razorpay.com")) return false;
            // A connector's sign-in (an OAuth page that returns to ammagpt.com) stays in the app until it comes back.
            String redirect = uri.getQueryParameter("redirect_uri");
            if (redirect != null && redirect.startsWith(HOME + "/api/connectors/callback")) {
                inConnectorSignIn = true;
                return false;
            }
            if (inConnectorSignIn) return false;
            // Any other website opens in the browser.
            openExternally(uri);
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) offline.setVisibility(View.VISIBLE);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_REQUEST && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
