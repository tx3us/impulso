package br.com.impulso.local;

import android.accounts.Account;
import android.content.*;
import android.util.AtomicFile;
import androidx.work.*;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Tasks;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.TimeUnit;

final class CloudSync {
    static final String PREFS="impulso_cloud_v1", PERIODIC="impulso-cloud-periodic", ONE="impulso-cloud-pending";
    static final long MIN_UPLOAD_MS=15*60*1000L;
    static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    static boolean sandbox(Context c){return c.getPackageName().endsWith(".sandbox")||c.getPackageName().endsWith(".releasecheck");}
    static boolean available(Context c){return BuildConfig.DEBUG&&!sandbox(c);}
    static boolean connected(Context c){return available(c)&&!prefs(c).getString("session","").isEmpty();}
    static String session(Context c){return prefs(c).getString("session","");}
    static AtomicFile queueFile(Context c){return new AtomicFile(new File(c.getFilesDir(),"impulso-cloud-queue.json"));}
    static AuthorizationRequest request(String email){return AuthorizationRequest.builder().setAccount(new Account(email,"com.google")).setRequestedScopes(Collections.singletonList(new Scope(CloudDrive.SCOPE))).setOptOutIncludingGrantedScopes(true).build();}
    static String access(AuthorizationResult r)throws Exception{
        if(r.hasResolution()||r.getAccessToken()==null||!r.getGrantedScopes().contains(CloudDrive.SCOPE))throw new NeedsAuthorization();
        return r.getAccessToken();
    }
    static final class NeedsAuthorization extends IOException{}
    static CloudDrive authorized(Context c,String email,String accountId)throws Exception{
        if(!available(c))throw new NeedsAuthorization();
        AuthorizationResult result=Tasks.await(Identity.getAuthorizationClient(c).authorize(request(email)),30,TimeUnit.SECONDS);
        CloudDrive drive=new CloudDrive(access(result));JSONObject account=drive.account();
        if(!accountId.equals(account.getString("permissionId"))||!email.equalsIgnoreCase(account.getString("emailAddress")))throw new NeedsAuthorization();
        return drive;
    }
    static synchronized JSONObject status(Context c)throws JSONException{
        SharedPreferences p=prefs(c);boolean connected=connected(c);
        return new JSONObject().put("connected",connected).put("email",connected?p.getString("email",""):"")
            .put("state",connected?p.getString("status","ready"):"disconnected")
            .put("message",connected?p.getString("message","Conectado."):"Conecte sua conta para fazer backup automático no Google Drive.")
            .put("last",connected?p.getLong("last",0):0).put("pending",connected&&queueFile(c).getBaseFile().exists())
            .put("signature",connected?p.getString("seen",""):"")
            .put("copies",new JSONArray(connected?p.getString("copies","[]"):"[]"))
            .put("count",connected?p.getInt("count",0):0);
    }
    static synchronized void setStatus(Context c,String session,String state,String message){
        if(session.equals(session(c)))prefs(c).edit().putString("status",state).putString("message",message).apply();
    }
    static synchronized boolean current(Context c,String session){return available(c)&&!session.isEmpty()&&session.equals(session(c));}
    static synchronized void rememberListing(Context c,String session,CloudDrive.Listing list)throws Exception{
        if(!current(c,session))throw new IOException("Conta desconectada.");
        if(!prefs(c).edit().putString("seen",list.signature).putString("copies",list.preview().toString()).putInt("count",list.entries.size()).commit())throw new IOException("Não foi possível gravar a lista de cópias.");
    }
    static void connect(Context c,String email,String token,String expectedSession,java.util.function.BooleanSupplier active)throws Exception{
        if(!available(c))throw new IOException("Sincronização indisponível nesta edição.");
        CloudDrive drive=new CloudDrive(token);JSONObject account=drive.account();
        if(!email.equalsIgnoreCase(account.getString("emailAddress")))throw new IOException("A conta selecionada não corresponde ao Drive autorizado.");
        CloudDrive.Listing list=drive.list();
        synchronized(CloudSync.class){
            if(!active.getAsBoolean()||!expectedSession.equals(session(c)))throw new IOException("Conexão alterada.");SharedPreferences p=prefs(c);boolean existing=connected(c);
            if(existing&&!account.getString("permissionId").equals(p.getString("accountId","")))throw new IOException("Desconecte a conta anterior antes de mudar.");
            String s=existing?session(c):UUID.randomUUID().toString();
            SharedPreferences.Editor e=p.edit().putString("session",s).putString("email",email).putString("accountId",account.getString("permissionId"))
                .putString("seen",list.signature).putString("copies",list.preview().toString()).putInt("count",list.entries.size());
            if(!existing){queueFile(c).delete();e.putString("base",list.entries.isEmpty()?list.signature:"").remove("last").remove("lastHash");}
            String base=existing?p.getString("base",""):list.entries.isEmpty()?list.signature:"";
            boolean conflict=!base.equals(list.signature);
            if(!e.putString("status",conflict?"conflict":"ready").putString("message",conflict?"Já existem cópias no Drive. Confira e escolha qual progresso manter.":"Conta conectada. As próximas alterações serão sincronizadas.").commit())throw new IOException("Não foi possível salvar a conexão.");
        }
        schedule(c,true);
    }
    static synchronized boolean enqueue(Context c,String text)throws Exception{
        if(!connected(c))return false;
        byte[] bytes=text.getBytes(StandardCharsets.UTF_8);
        if(bytes.length<1||bytes.length>CloudRules.MAX_BYTES)throw new IOException("Cópia excede 5 MiB.");
        JSONObject data=new JSONObject(text);
        if(!"impulso-backup".equals(data.optString("format"))||data.optInt("version")!=1||!data.has("missions")||!data.has("goals"))throw new IOException("Formato de cópia inválido.");
        String hash=CloudRules.sha(bytes);
        if(hash.equals(prefs(c).getString("lastHash",""))&&!queueFile(c).getBaseFile().exists())return true;
        AtomicFile f=queueFile(c);FileOutputStream out=null;
        try{out=f.startWrite();out.write(bytes);f.finishWrite(out);}catch(IOException ex){if(out!=null)f.failWrite(out);throw ex;}
        if(!"conflict".equals(prefs(c).getString("status",""))&&!"auth".equals(prefs(c).getString("status","")))
            prefs(c).edit().putString("status","waiting").putString("message","Alterações salvas. Aguardando sincronização com internet.").apply();
        schedule(c,false);return true;
    }
    static void schedule(Context c,boolean now){
        if(!connected(c))return;
        Constraints constraint=new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        WorkManager wm=WorkManager.getInstance(c);
        wm.enqueueUniquePeriodicWork(PERIODIC,ExistingPeriodicWorkPolicy.KEEP,new PeriodicWorkRequest.Builder(CloudWorker.class,30,TimeUnit.MINUTES).setConstraints(constraint).build());
        wm.enqueueUniqueWork(ONE,ExistingWorkPolicy.KEEP,new OneTimeWorkRequest.Builder(CloudWorker.class).setConstraints(constraint)
            .setInitialDelay(now?0:45,TimeUnit.SECONDS).setBackoffCriteria(BackoffPolicy.EXPONENTIAL,2,TimeUnit.MINUTES).build());
    }
    static synchronized boolean disconnect(Context c){
        WorkManager.getInstance(c).cancelUniqueWork(ONE);WorkManager.getInstance(c).cancelUniqueWork(PERIODIC);
        if(!prefs(c).edit().clear().commit())return false;
        queueFile(c).delete();return true;
    }
    static synchronized boolean acceptLocal(Context c,String seen){
        SharedPreferences p=prefs(c);
        if(!connected(c)||seen==null||seen.isEmpty()||!seen.equals(p.getString("seen","")))return false;
        boolean ok=p.edit().putString("base",seen).putString("status","waiting").putString("message","Você escolheu manter os dados deste aparelho. As outras cópias continuam no Drive.").commit();
        if(ok)schedule(c,true);return ok;
    }
    static synchronized boolean adoptRestored(Context c,String seen,String id){
        SharedPreferences p=prefs(c);
        if(!connected(c)||!CloudRules.validId(id)||seen==null||seen.isEmpty()||!seen.equals(p.getString("seen","")))return false;
        // Rotate the session so a previously queued worker cannot publish a stale local snapshot.
        boolean ok=p.edit().putString("session",UUID.randomUUID().toString()).putString("base",seen).remove("lastHash")
            .putLong("last",System.currentTimeMillis()).putString("status","synced").putString("message","Cópia do Google restaurada neste aparelho.").commit();
        if(ok){queueFile(c).delete();schedule(c,true);}return ok;
    }
    static byte[] download(Context c,String id,String expected)throws Exception{
        if(!CloudRules.validId(id)||!connected(c))throw new IOException("Conta indisponível.");
        SharedPreferences p=prefs(c);String s=session(c);
        CloudDrive drive=authorized(c,p.getString("email",""),p.getString("accountId",""));
        CloudDrive.Listing list=drive.list();rememberListing(c,s,list);
        if(!expected.equals(list.signature)){setStatus(c,s,"conflict","As cópias do Drive mudaram. Confira a lista atualizada.");throw new IOException("Lista de cópias alterada. Tente novamente.");}
        CloudDrive.Entry e=list.find(id);if(e==null)throw new IOException("Cópia não encontrada.");
        byte[] result=drive.download(e);if(!current(c,s))throw new IOException("Conta desconectada.");return result;
    }
}