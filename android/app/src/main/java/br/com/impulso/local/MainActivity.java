package br.com.impulso.local;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import org.json.JSONObject;
import android.accounts.AccountManager;
import android.content.SharedPreferences;
import com.google.android.gms.auth.api.identity.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ORIGIN = "https://" + HOST;
    private static final String HOME = ORIGIN + "/assets/index.html";
    private static final int IMPORT = 701, EXPORT = 702, NOTIFICATION_PERMISSION = 703;
    private static final int MAX_IMPORT = 7 * 1024 * 1024, MAX_EXPORT = 12 * 1024 * 1024;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView web;
    private SecureVaultBridge vaultBridge;
    private final Object lock = new Object();
    private StringBuilder exportText;
    private String exportName, exportId;
    private volatile boolean pickerBusy, closed;
    private byte[] importBytes;
    private String importToken;
    private static final int CLOUD_ACCOUNT=711,CLOUD_AUTH=712;
    private String cloudAccount,cloudStageId,cloudStageSession,cloudToken;
    private StringBuilder cloudStage;
    private byte[] cloudBytes;
    private boolean cloudConnecting;
    private volatile long cloudAuthEpoch;
    private boolean cloudConsentOpen;
    private final SharedPreferences.OnSharedPreferenceChangeListener cloudListener=(p,k)->runOnUiThread(this::cloudStatus);

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(8, 12, 22));
        getWindow().setStatusBarColor(Color.rgb(8,12,22));getWindow().setNavigationBarColor(Color.rgb(12,18,32));
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        CookieManager.getInstance().setAcceptCookie(false);
        web.addJavascriptInterface(new Bridge(), "ImpulsoAndroid");
        if (BuildConfig.DEBUG && getPackageName().endsWith(".sandbox")) {
            vaultBridge = SecureVaultBridge.install(this, web, ORIGIN, MainActivity::trusted,
                view -> view == web && validPage());
        }
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return localResponse(r.getUrl(), r.getMethod());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (r.isForMainFrame() && trusted(u) && "/assets/index.html".equals(u.getPath()) && u.getQuery() == null) return false;
                if (r.isForMainFrame() && r.hasGesture() && "https".equalsIgnoreCase(u.getScheme()) && !HOST.equalsIgnoreCase(u.getHost()) && u.getHost() != null && u.getUserInfo() == null) {
                    new AlertDialog.Builder(MainActivity.this).setTitle("Abrir link externo?")
                        .setMessage("Este link será aberto fora do Impulso.").setNegativeButton("Cancelar", null)
                        .setPositiveButton("Abrir", (d,w) -> { try { startActivity(new Intent(Intent.ACTION_VIEW,u)); } catch (Exception e) { Toast.makeText(MainActivity.this,"Nenhum navegador disponível.",Toast.LENGTH_SHORT).show(); }}).show();
                }
                return true;
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                closeVaultBridge();
                if (web != null) { web.removeJavascriptInterface("ImpulsoAndroid"); if(web.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)web.getParent()).removeView(web); web.destroy(); web=null; }
                new AlertDialog.Builder(MainActivity.this).setTitle("O Impulso precisou ser reaberto")
                    .setMessage("Os registros já salvos permanecem no dispositivo. Alterações ainda não gravadas podem ter sido perdidas.")
                    .setCancelable(false).setPositiveButton("Reabrir", (d,w)->recreate()).show();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView v,String url,String message,JsResult result) {
                if(!trusted(Uri.parse(url))){result.cancel();return true;}
                new AlertDialog.Builder(MainActivity.this).setMessage(message).setPositiveButton("OK",(d,w)->result.confirm()).setOnCancelListener(d->result.cancel()).show();return true;
            }
            @Override public boolean onJsConfirm(WebView v,String url,String message,JsResult result) {
                if(!trusted(Uri.parse(url))){result.cancel();return true;}
                new AlertDialog.Builder(MainActivity.this).setMessage(message).setPositiveButton("Confirmar",(d,w)->result.confirm()).setNegativeButton("Cancelar",(d,w)->result.cancel()).setOnCancelListener(d->result.cancel()).show();return true;
            }
        });
        // Insets are applied to the native view; web content uses the remaining window.
        web.setOnApplyWindowInsetsListener((v,insets)->{
            if(android.os.Build.VERSION.SDK_INT>=30){
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                android.graphics.Insets ime=insets.getInsets(WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,ime.bottom));
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(web); web.requestApplyInsets();
        CloudSync.prefs(this).registerOnSharedPreferenceChangeListener(cloudListener);
        web.loadUrl(HOME+("br.com.impulso.local.OPEN_REMINDERS".equals(getIntent().getAction())?"#lembretes":""));
    }

    private static boolean trusted(Uri u) {
        return u != null && "https".equalsIgnoreCase(u.getScheme()) && HOST.equalsIgnoreCase(u.getHost()) && (u.getPort()==-1 || u.getPort()==443) && u.getUserInfo()==null;
    }
    private WebResourceResponse localResponse(Uri u,String method) {
        if(!"GET".equals(method)||!trusted(u)||u.getQuery()!=null) return denied();
        String path=u.getPath();
        if(path==null)return denied();
        if(path.startsWith("/cloud/")){
            synchronized(lock){
                if(cloudToken!=null&&path.equals("/cloud/"+cloudToken)&&cloudBytes!=null){
                    byte[] data=cloudBytes;cloudBytes=null;cloudToken=null;
                    return response("application/json",new ByteArrayInputStream(data));
                }
            }
            return denied();
        }
        if(path.startsWith("/import/")) {
            synchronized(lock) {
                if(importToken!=null && path.equals("/import/"+importToken) && importBytes!=null) {
                    byte[] bytes=importBytes;importBytes=null;importToken=null;
                    return response("application/json",new ByteArrayInputStream(bytes));
                }
            }
            return denied();
        }
        if(!path.matches("/assets/(index\\.html|[a-z][a-z0-9-]*\\.(js|css))"))return denied();
        String name=path.substring("/assets/".length());
        try {
            return response(name.endsWith(".js")?"application/javascript":name.endsWith(".css")?"text/css":"text/html",getAssets().open(name));
        }catch(IOException e){return denied();}
    }
    private WebResourceResponse response(String type,InputStream stream) {
        Map<String,String> headers=new HashMap<>();
        headers.put("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
        headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
        return new WebResourceResponse(type,"UTF-8",200,"OK",headers,stream);
    }
    private WebResourceResponse denied(){return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    private boolean validPage(){if(closed||web==null||web.getUrl()==null)return false;Uri u=Uri.parse(web.getUrl());return trusted(u)&&"/assets/index.html".equals(u.getPath())&&u.getQuery()==null;}
    private void closeVaultBridge() {
        if (vaultBridge != null) {
            vaultBridge.close(web);
            vaultBridge = null;
        }
    }
    private void callback(String id,boolean ok,String message) {
        runOnUiThread(()->{if(validPage())web.evaluateJavascript("window.impulsoNativeResult?.("+JSONObject.quote(id)+","+ok+","+JSONObject.quote(message)+")",null);});
    }
    private void reminderStatus(boolean ok){
        if(validPage()){
            boolean allowed=ReminderReceiver.allowed(this),scheduled=ok&&allowed&&ReminderReceiver.hasScheduled(this);
            String message=!ok?"Não foi possível sincronizar os lembretes.":!allowed?"Notificações do sistema desativadas. Avisos internos continuam disponíveis.":scheduled?"Lembretes agendados no Android. O sistema pode atrasar a entrega.":"Notificações permitidas. Cadastre horários ativos.";
            web.evaluateJavascript("window.impulsoNativeReminderStatus?.("+ok+","+scheduled+","+JSONObject.quote(message)+")",null);
        }
    }
    private void refreshReminders(boolean rearm){
        try{ReminderReceiver.schedule(this,rearm);reminderStatus(true);}catch(Exception e){reminderStatus(false);}
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);setIntent(intent);
        if(validPage()&&"br.com.impulso.local.OPEN_REMINDERS".equals(intent.getAction()))
            web.evaluateJavascript("window.impulsoNavigate?.('lembretes')",null);
    }
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==NOTIFICATION_PERMISSION)refreshReminders(true);
    }
    private void cloudStatus(){
        if(!validPage())return;
        try{web.evaluateJavascript("window.impulsoCloudStatus?.("+CloudSync.status(this).toString()+")",null);}catch(Exception ignored){}
    }
    private void cloudMessage(String message){
        if(validPage())web.evaluateJavascript("window.impulsoCloudMessage?.("+JSONObject.quote(message)+")",null);
    }
    private void cloudConnect(){
        if(cloudConnecting||cloudConsentOpen||!validPage()||!CloudSync.available(this))return;
        if(CloudSync.connected(this)){cloudAuthorize(CloudSync.prefs(this).getString("email",""));return;}
        cloudConsentOpen=true;
        new AlertDialog.Builder(this).setTitle("Backup automático no Google")
            .setMessage("O Impulso poderá copiar seus registros, inclusive finanças, diário e compromisso pessoal, para a pasta privada do app no Google Drive. Esses arquivos usam a proteção da sua conta Google, mas não a criptografia adicional por senha. Você poderá desconectar quando quiser.")
            .setNegativeButton("Cancelar",null).setPositiveButton("Escolher conta",(d,w)->{
                try{cloudConnecting=true;startActivityForResult(AccountManager.newChooseAccountIntent(null,null,new String[]{"com.google"},null,null,null,null),CLOUD_ACCOUNT);}
                catch(Exception e){cloudConnecting=false;cloudMessage("Não foi possível abrir o seletor de contas Google.");}
            }).setOnDismissListener(d->cloudConsentOpen=false).show();
    }
    private void cloudAuthorize(String email){
        if(!CloudSync.available(this)||email==null||email.isEmpty()){cloudConnecting=false;return;}
        cloudConnecting=true;cloudAccount=email;final long epoch=++cloudAuthEpoch;
        Identity.getAuthorizationClient(this).authorize(CloudSync.request(email)).addOnSuccessListener(r->{
            if(closed||epoch!=cloudAuthEpoch||!cloudConnecting)return;
            try{
                if(r.hasResolution()){startIntentSenderForResult(r.getPendingIntent().getIntentSender(),CLOUD_AUTH,null,0,0,0);}
                else cloudAuthorized(r);
            }catch(Exception e){cloudConnecting=false;cloudMessage("Autorização Google não concluída.");}
        }).addOnFailureListener(e->{cloudConnecting=false;cloudMessage("Não foi possível autorizar. Confira a conta, a conexão e a configuração OAuth do Impulso.");});
    }
    private void cloudAuthorized(AuthorizationResult r){
        final String email=cloudAccount,expectedSession=CloudSync.session(this);final long epoch=cloudAuthEpoch;
        if(email==null||closed||!cloudConnecting){cloudConnecting=false;return;}
        io.execute(()->{
            try{CloudSync.connect(this,email,CloudSync.access(r),expectedSession,()->!closed&&epoch==cloudAuthEpoch);runOnUiThread(()->{if(epoch==cloudAuthEpoch){cloudConnecting=false;cloudStatus();}});}
            catch(Exception e){runOnUiThread(()->{if(epoch==cloudAuthEpoch){cloudConnecting=false;cloudMessage("Não foi possível conectar ao Drive. Confira a autorização e a configuração Google Cloud.");cloudStatus();}});}
        });
    }
    private void cloudQueueResult(String id,boolean ok){
        runOnUiThread(()->{if(validPage())web.evaluateJavascript("window.impulsoCloudQueueResult?.("+JSONObject.quote(id)+","+ok+")",null);cloudStatus();});
    }
    private void cloudDownload(String id,String file,String signature){
        if(!validPage()||id==null||!id.matches("[a-zA-Z0-9-]{1,100}"))return;
        io.execute(()->{
            try{
                byte[] bytes=CloudSync.download(this,file,signature);
                synchronized(lock){if(closed)return;cloudBytes=bytes;cloudToken=id;}
                runOnUiThread(()->{if(validPage())web.evaluateJavascript("window.impulsoCloudDownloadResult?.("+JSONObject.quote(id)+",true,"+JSONObject.quote("/cloud/"+id)+")",null);cloudStatus();});
            }catch(Exception e){runOnUiThread(()->{if(validPage())web.evaluateJavascript("window.impulsoCloudDownloadResult?.("+JSONObject.quote(id)+",false,"+JSONObject.quote("Não foi possível recuperar esta cópia. Confira a conexão e a autorização.")+")",null);cloudStatus();});}
        });
    }
    private final class Bridge {
        @JavascriptInterface public boolean isSandbox(){return CloudSync.sandbox(MainActivity.this);}
        @JavascriptInterface public boolean cloudAvailable(){return CloudSync.available(MainActivity.this);}
        @JavascriptInterface public void cloudStatus(){runOnUiThread(()->MainActivity.this.cloudStatus());}
        @JavascriptInterface public void cloudConnect(){runOnUiThread(()->MainActivity.this.cloudConnect());}
        @JavascriptInterface public void cloudSyncNow(){runOnUiThread(()->{if(validPage()){CloudSync.schedule(MainActivity.this,true);MainActivity.this.cloudStatus();}});}
        @JavascriptInterface public void cloudDisconnect(){
            runOnUiThread(()->{if(!validPage())return;new AlertDialog.Builder(MainActivity.this).setTitle("Desconectar Google?")
                .setMessage("Novos envios serão interrompidos. Os dados locais e as cópias já enviadas ao Drive permanecem.")
                .setNegativeButton("Cancelar",null).setPositiveButton("Desconectar",(d,w)->{cloudAuthEpoch++;cloudConnecting=false;cloudAccount=null;if(!CloudSync.disconnect(MainActivity.this)){cloudMessage("Desconexão não confirmada. Revogue o acesso nas configurações Google e tente novamente.");return;}synchronized(lock){cloudStage=null;cloudStageId=null;cloudStageSession=null;cloudBytes=null;cloudToken=null;}MainActivity.this.cloudStatus();}).show();});
        }
        @JavascriptInterface public void cloudBegin(String id){
            synchronized(lock){if(closed||!CloudSync.connected(MainActivity.this)||id==null||!id.matches("[a-zA-Z0-9-]{1,100}")){cloudQueueResult(id==null?"":id,false);return;}cloudStageId=id;cloudStageSession=CloudSync.session(MainActivity.this);cloudStage=new StringBuilder();}
        }
        @JavascriptInterface public void cloudAppend(String id,String chunk){
            synchronized(lock){
                if(cloudStage==null||!Objects.equals(id,cloudStageId)||chunk==null)return;
                if(chunk.length()>32768||cloudStage.length()+chunk.length()>CloudRules.MAX_BYTES){cloudStage=null;cloudStageId=null;cloudQueueResult(id,false);return;}
                cloudStage.append(chunk);
            }
        }
        @JavascriptInterface public void cloudCommit(String id){
            final String data,session;
            synchronized(lock){if(cloudStage==null||!Objects.equals(id,cloudStageId)){cloudQueueResult(id==null?"":id,false);return;}data=cloudStage.toString();cloudStage=null;cloudStageId=null;session=cloudStageSession;cloudStageSession=null;}
            io.execute(()->{boolean ok=false;try{synchronized(CloudSync.class){if(CloudSync.current(MainActivity.this,session))ok=CloudSync.enqueue(MainActivity.this,data);}}catch(Exception ignored){}cloudQueueResult(id,ok);});
        }
        @JavascriptInterface public void cloudKeepLocal(String signature){
            runOnUiThread(()->{if(!validPage())return;new AlertDialog.Builder(MainActivity.this).setTitle("Manter os dados deste aparelho?")
                .setMessage("O progresso local será enviado como uma nova versão. Nenhuma cópia existente será apagada.")
                .setNegativeButton("Cancelar",null).setPositiveButton("Manter",(d,w)->{if(!CloudSync.acceptLocal(MainActivity.this,signature))cloudMessage("A lista mudou. Confira as cópias novamente.");MainActivity.this.cloudStatus();}).show();});
        }
        @JavascriptInterface public void cloudDownload(String request,String file,String signature){runOnUiThread(()->MainActivity.this.cloudDownload(request,file,signature));}
        @JavascriptInterface public boolean cloudAdopt(String signature,String id){
            // Return the actual acknowledgement before WebView reloads.
            if(closed)return false;
            try{boolean ok=CloudSync.adoptRestored(MainActivity.this,signature,id);runOnUiThread(MainActivity.this::cloudStatus);return ok;}
            catch(Exception e){return false;}
        }
        @JavascriptInterface public void syncReminders(String times){
            runOnUiThread(()->{if(validPage())reminderStatus(ReminderReceiver.sync(MainActivity.this,times));});
        }
        @JavascriptInterface public void requestReminderPermission(){
            runOnUiThread(()->{
                if(!validPage())return;
                if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED){
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},NOTIFICATION_PERMISSION);
                }else if(!ReminderReceiver.allowed(MainActivity.this)){
                    try{startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));}catch(Exception ignored){reminderStatus(false);}
                }else refreshReminders(true);
            });
        }
        @JavascriptInterface public void beginExport(String id,String filename){
            synchronized(lock){
                if(closed||pickerBusy||exportText!=null||id==null||!id.matches("[a-zA-Z0-9-]{1,100}")||filename==null||!filename.matches("impulso-[a-zA-Z0-9-]{1,140}\\.json")){callback(id==null?"":id,false,"Exportação indisponível.");return;}
                exportText=new StringBuilder();exportName=filename;exportId=id;
            }
        }
        @JavascriptInterface public void appendExport(String id,String chunk){
            synchronized(lock){
                if(pickerBusy||exportText==null||!Objects.equals(id,exportId)||chunk==null)return;
                if(chunk.length()>65536||exportText.length()+chunk.length()>MAX_EXPORT){clearExport();callback(id,false,"Arquivo muito grande.");return;}
                exportText.append(chunk);
            }
        }
        @JavascriptInterface public void finishExport(String id){
            runOnUiThread(()->{
                synchronized(lock){
                    if(!validPage()||exportText==null||!Objects.equals(id,exportId)||pickerBusy){callback(id,false,"Exportação indisponível.");return;}
                    pickerBusy=true;
                    Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,exportName);
                    try{startActivityForResult(intent,EXPORT);}catch(Exception e){pickerBusy=false;clearExport();callback(id,false,"Não foi possível abrir o seletor de arquivos.");}
                }
            });
        }
        @JavascriptInterface public void requestImport(String id){
            runOnUiThread(()->{
                if(!validPage()||id==null||!id.matches("[a-zA-Z0-9-]{1,100}")||pickerBusy||exportText!=null){callback(id==null?"":id,false,"Seletor indisponível.");return;}
                synchronized(lock){pickerBusy=true;importToken=id;importBytes=null;}
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"),IMPORT);}
                catch(Exception e){synchronized(lock){pickerBusy=false;importToken=null;}callback(id,false,"Não foi possível abrir o seletor.");}
            });
        }
    }
    private void clearExport(){exportText=null;exportName=null;exportId=null;}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==CLOUD_ACCOUNT){
            if(cloudConnecting&&result==RESULT_OK&&data!=null)cloudAuthorize(data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME));else {cloudConnecting=false;cloudMessage("Conexão cancelada. Nenhum novo acesso foi autorizado.");}
            return;
        }
        if(request==CLOUD_AUTH){
            if(cloudConnecting&&result==RESULT_OK&&data!=null){try{cloudAuthorized(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data));}catch(Exception e){cloudConnecting=false;cloudMessage("Autorização não concluída.");}}
            else {cloudConnecting=false;cloudMessage("Autorização cancelada. Nenhum novo acesso foi autorizado.");}
            return;
        }
        if(request!=IMPORT&&request!=EXPORT)return;
        final Uri selected=result==RESULT_OK&&data!=null?data.getData():null;
        final Uri uri=selected!=null&&"content".equals(selected.getScheme())?selected:null;
        if(request==EXPORT){
            final String id,text;
            synchronized(lock){id=exportId;text=exportText==null?null:exportText.toString();clearExport();}
            if(id==null){synchronized(lock){pickerBusy=false;}return;}
            if(uri==null||text==null){synchronized(lock){pickerBusy=false;}callback(id,false,"Exportação cancelada.");return;}
            io.execute(()->{
                boolean ok=false;String msg;
                try{
                    byte[] bytes=text.getBytes(StandardCharsets.UTF_8);
                    if(bytes.length>MAX_EXPORT)throw new IOException("Arquivo muito grande");
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new IOException();out.write(bytes);out.flush();}
                    try(InputStream check=getContentResolver().openInputStream(uri)){FileVerification.verify(check,bytes);}
                    ok=true;msg="Arquivo salvo e conferido no local escolhido.";
                }catch(Exception e){msg="Não foi possível confirmar o arquivo salvo. Confira o destino e tente novamente.";}
                synchronized(lock){pickerBusy=false;}callback(id,ok,msg);
            });
        }else{
            final String id;
            synchronized(lock){id=importToken;}
            if(id==null){synchronized(lock){pickerBusy=false;}return;}
            if(uri==null){synchronized(lock){pickerBusy=false;importToken=null;}callback(id,false,"Importação cancelada.");return;}
            io.execute(()->{
                byte[] bytes=null;
                try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){
                    if(in==null)throw new IOException();byte[] buf=new byte[8192];int n,total=0;
                    while((n=in.read(buf))!=-1){total+=n;if(total>MAX_IMPORT)throw new IOException();out.write(buf,0,n);}
                    bytes=out.toByteArray();
                }catch(Exception ignored){}
                synchronized(lock){pickerBusy=false;if(closed)return;importBytes=bytes;if(bytes==null)importToken=null;}
                callback(id,bytes!=null,bytes==null?"Arquivo inválido ou maior que 7 MB.":"/import/"+id);
            });
        }
    }
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();refreshReminders(true);if(CloudSync.connected(this))CloudSync.schedule(this,false);cloudStatus();}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override public void onBackPressed(){
        if(web==null){super.onBackPressed();return;}
        web.evaluateJavascript("(function(){const d=document.querySelector('dialog[open]');if(d){d.close();return true;}return false;})()",r->{
            if("true".equals(r))return;
            if(web!=null&&web.canGoBack())web.goBack();
            else if(web!=null)web.evaluateJavascript("window.impulsoStorage?.hasPending()===true",pending->{
                if("true".equals(pending))new AlertDialog.Builder(this).setTitle("Alterações não salvas").setMessage("Tente salvar ou exportar antes de sair.").setPositiveButton("Voltar",null).show();else finish();
            });
        });
    }
    @Override protected void onDestroy(){
        CloudSync.prefs(this).unregisterOnSharedPreferenceChangeListener(cloudListener);
        synchronized(lock){closed=true;clearExport();importBytes=null;importToken=null;cloudBytes=null;cloudToken=null;cloudStage=null;cloudStageId=null;cloudStageSession=null;}
        closeVaultBridge();
        io.shutdown();
        if(web!=null){web.removeJavascriptInterface("ImpulsoAndroid");web.stopLoading();web.destroy();web=null;}
        super.onDestroy();
    }
}
