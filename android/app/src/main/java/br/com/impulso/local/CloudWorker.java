package br.com.impulso.local;

import android.content.*;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.*;
import java.util.*;

public final class CloudWorker extends Worker {
    private static final java.util.concurrent.locks.ReentrantLock RUN=new java.util.concurrent.locks.ReentrantLock();
    public CloudWorker(@NonNull Context c,@NonNull WorkerParameters p){super(c,p);}
    @NonNull @Override public Result doWork(){if(!RUN.tryLock())return Result.retry();try{return runSync();}finally{RUN.unlock();}}
    private Result runSync(){
        Context c=getApplicationContext();if(!CloudSync.connected(c))return Result.success();String session=CloudSync.session(c);if(session.isEmpty())return Result.success();
        try{
            android.content.SharedPreferences p=CloudSync.prefs(c);
            if(isStopped()||!CloudSync.current(c,session))return Result.success();
            CloudDrive drive=CloudSync.authorized(c,p.getString("email",""),p.getString("accountId",""));
            CloudDrive.Listing list=drive.list();CloudSync.rememberListing(c,session,list);
            String base=p.getString("base","");
            if(!base.equals(list.signature)){
                CloudSync.setStatus(c,session,"conflict","Há cópias novas ou alteradas no Drive. Confira antes de continuar.");return Result.success();
            }
            byte[] bytes;
            synchronized(CloudSync.class){
                if(!CloudSync.current(c,session)||isStopped())return Result.success();
                if(!CloudSync.queueFile(c).getBaseFile().exists()){
                    CloudSync.setStatus(c,session,p.getLong("last",0)>0?"synced":"ready","Nenhuma alteração aguardando envio.");return Result.success();
                }
                if(System.currentTimeMillis()-p.getLong("last",0)<CloudSync.MIN_UPLOAD_MS)return Result.retry();
                bytes=CloudSync.queueFile(c).readFully();
            }
            String hash=CloudRules.sha(bytes);
            if(!CloudSync.current(c,session)||isStopped())return Result.success();
            CloudSync.setStatus(c,session,"syncing","Enviando cópia ao Google Drive…");
            // Immutable generation: a competing upload can never overwrite this version.
            String id=drive.upload(bytes,hash);
            List<String> expectedIds=new ArrayList<>();for(CloudDrive.Entry e:list.entries)expectedIds.add(e.id);expectedIds.add(id);
            String expected=CloudRules.signature(expectedIds);
            CloudDrive.Listing after=drive.list();
            synchronized(CloudSync.class){
                if(!CloudSync.current(c,session))return Result.success();
                CloudSync.rememberListing(c,session,after);
                if(!expected.equals(after.signature)){CloudSync.setStatus(c,session,"conflict","Envio realizado, mas o Drive mudou durante a sincronização. As versões foram preservadas.");return Result.success();}
                if(!p.edit().putString("base",expected).putString("lastHash",hash).putLong("last",System.currentTimeMillis()).commit())return Result.retry();
                if(CloudSync.queueFile(c).getBaseFile().exists()&&hash.equals(CloudRules.sha(CloudSync.queueFile(c).readFully())))CloudSync.queueFile(c).delete();
                boolean pending=CloudSync.queueFile(c).getBaseFile().exists();
                CloudSync.setStatus(c,session,pending?"waiting":"synced",pending?"Cópia confirmada. Há alterações mais recentes na fila.":"Cópia confirmada no Google Drive.");
            }
            return Result.success();
        }catch(CloudSync.NeedsAuthorization e){CloudSync.setStatus(c,session,"auth","Autorize novamente o acesso ao Google Drive.");return Result.success();}
        catch(CloudDrive.HttpError e){
            if(e.status==401||e.status==403){CloudSync.setStatus(c,session,"auth","Google recusou o acesso. Confira a autorização e a configuração do aplicativo.");return Result.success();}
            CloudSync.setStatus(c,session,"waiting","Drive temporariamente indisponível. Nova tentativa automática.");return Result.retry();
        }catch(Exception e){CloudSync.setStatus(c,session,"waiting","Sincronização não confirmada. Seus dados continuam neste aparelho.");return Result.retry();}
    }
}