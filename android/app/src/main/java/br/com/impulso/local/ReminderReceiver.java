package br.com.impulso.local;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import java.time.*;
import java.util.*;

public final class ReminderReceiver extends BroadcastReceiver {
    private static final String CHANNEL="impulso_daily", ACTION="br.com.impulso.local.REMINDER";
    private static final String STORE="impulso_native_reminders_v1";
    private static final int REQUEST=803, NOTIFICATION=804;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences(STORE,Context.MODE_PRIVATE);}
    private static NotificationManager manager(Context c){return c.getSystemService(NotificationManager.class);}
    static void channel(Context c){
        NotificationChannel n=new NotificationChannel(CHANNEL,"Lembretes pessoais",NotificationManager.IMPORTANCE_DEFAULT);
        n.setDescription("Avisos de compromissos diários configurados no Impulso.");
        n.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        manager(c).createNotificationChannel(n);
    }
    static boolean allowed(Context c){
        channel(c);
        return (Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED)
            &&manager(c).areNotificationsEnabled()
            &&manager(c).getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    private static final class Config {
        final SortedSet<Integer> times;final ReminderClock.Policy policy;
        Config(SortedSet<Integer> t,ReminderClock.Policy p){times=t;policy=p;}
    }
    private static int number(JSONArray a,int i,int min,int max)throws Exception{
        Object v=a.get(i);if(!(v instanceof Integer))throw new IllegalArgumentException();
        int n=(Integer)v;if(n<min||n>max)throw new IllegalArgumentException();return n;
    }
    private static Config parse(String json)throws Exception{
        if(json==null||json.length()>256000)throw new IllegalArgumentException();
        JSONObject o=new JSONObject(json);JSONArray a=o.getJSONArray("times"),b=o.getJSONArray("blocks"),q=o.getJSONArray("quiet");
        if(a.length()>30||b.length()>5000||q.length()!=2)throw new IllegalArgumentException();
        SortedSet<Integer> times=new TreeSet<>();
        for(int i=0;i<a.length();i++)times.add(number(a,i,0,1439));
        int qs=number(q,0,-1,1439),qe=number(q,1,-1,1439);
        if((qs<0)!=(qe<0)||qs>=0&&qs==qe)throw new IllegalArgumentException();
        List<ReminderClock.Block> blocks=new ArrayList<>();
        for(int i=0;i<b.length();i++){
            JSONArray row=b.getJSONArray(i);if(row.length()!=4)throw new IllegalArgumentException();
            LocalDate date=LocalDate.parse(row.getString(0));String repeat=row.getString(1);
            int start=number(row,2,0,1439),end=number(row,3,1,1440);
            if(end<=start||!Arrays.asList("once","daily","weekdays").contains(repeat))throw new IllegalArgumentException();
            blocks.add(new ReminderClock.Block(date,repeat,start,end));
        }
        return new Config(times,new ReminderClock.Policy(blocks,qs,qe));
    }
    private static Config config(SharedPreferences p){
        try{return parse(p.getString("policy","{\"times\":[],\"blocks\":[],\"quiet\":[-1,-1]}"));}catch(Exception e){return new Config(new TreeSet<>(),new ReminderClock.Policy(Collections.emptyList(),-1,-1));}
    }
    private static Map<Integer,String> delivered(SharedPreferences p,Collection<Integer> times){
        Map<Integer,String> result=new HashMap<>();
        for(int m:times)result.put(m,p.getString("day_"+m,""));
        return result;
    }
    private static PendingIntent alarm(Context c,long at){
        Intent i=new Intent(c,ReminderReceiver.class).setAction(ACTION).putExtra("at",at);
        return PendingIntent.getBroadcast(c,REQUEST,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static synchronized boolean sync(Context c,String json){
        try{
            Config next=parse(json);SharedPreferences p=prefs(c);
            if(!json.equals(p.getString("policy",""))){
                SharedPreferences.Editor e=p.edit().putString("policy",json);
                for(int m:config(p).times)if(!next.times.contains(m))e.remove("day_"+m);
                if(!e.commit())return false;
                schedule(c,true);
            }else schedule(c,false);
            return true;
        }catch(Exception e){return false;}
    }
    static synchronized void schedule(Context c,boolean replace){
        SharedPreferences p=prefs(c);AlarmManager a=c.getSystemService(AlarmManager.class);
        Config cfg=config(p);SortedSet<Integer> times=cfg.times;long now=System.currentTimeMillis(),old=p.getLong("at",0);
        if(!allowed(c)||times.isEmpty()){
            a.cancel(alarm(c,0));if(!p.edit().remove("at").commit())throw new IllegalStateException("Não foi possível gravar o cancelamento.");return;
        }
        if(!replace&&old>0&&old<=now&&now-old<=7200000L)return; // let a queued delivery finish
        long at=ReminderClock.next(now,ZoneId.systemDefault(),times,delivered(p,times),cfg.policy);
        // Re-arm even if the recorded timestamp matches, because the OS may have canceled the old PendingIntent.
        if(!p.edit().putLong("at",at).commit())throw new IllegalStateException("Não foi possível gravar o agendamento.");
        if(at==0){a.cancel(alarm(c,0));return;}
        try{a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,alarm(c,at));}catch(RuntimeException ex){if(!p.edit().remove("at").commit())ex.addSuppressed(new IllegalStateException("Não foi possível limpar o agendamento."));throw ex;}
    }
    static boolean hasScheduled(Context c){return prefs(c).getLong("at",0)>0;}
    @Override public void onReceive(Context c,Intent i){
        if(i==null)return;
        String action=i.getAction();
        if(!ACTION.equals(action)){
            if(Intent.ACTION_BOOT_COMPLETED.equals(action)||Intent.ACTION_TIME_CHANGED.equals(action)||Intent.ACTION_TIMEZONE_CHANGED.equals(action)||Intent.ACTION_MY_PACKAGE_REPLACED.equals(action))try{schedule(c,true);}catch(RuntimeException ex){android.util.Log.w("ImpulsoReminder","Falha ao reagendar lembretes.");}
            return;
        }
        synchronized(ReminderReceiver.class){
            SharedPreferences p=prefs(c);long at=i.getLongExtra("at",0),now=System.currentTimeMillis();
            if(at<=0||at!=p.getLong("at",0))return;
            Config cfg=config(p);SortedSet<Integer> times=cfg.times;ZoneId zone=ZoneId.systemDefault();
            List<Integer> due=ReminderClock.due(at,now,zone,times,delivered(p,times),cfg.policy);
            SharedPreferences.Editor e=p.edit().remove("at");
            if(allowed(c)&&!due.isEmpty()){
                String today=Instant.ofEpochMilli(now).atZone(zone).toLocalDate().toString();
                for(int m:due)e.putString("day_"+m,today);
                if(e.commit()){
                    Intent open=new Intent(c,MainActivity.class).setAction("br.com.impulso.local.OPEN_REMINDERS").addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
                    PendingIntent tap=PendingIntent.getActivity(c,805,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                    try{manager(c).notify(NOTIFICATION,new Notification.Builder(c,CHANNEL)
                        .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(c.getApplicationInfo().loadLabel(c.getPackageManager()))
                        .setContentText("Você tem um lembrete pessoal. Abra o app para conferir.")
                        .setVisibility(Notification.VISIBILITY_PRIVATE).setOnlyAlertOnce(true).setContentIntent(tap).setAutoCancel(true).build());}catch(SecurityException ignored){}
                }
            }else e.commit();
            try{schedule(c,true);}catch(RuntimeException ex){android.util.Log.w("ImpulsoReminder","Falha ao reagendar lembretes.");}
        }
    }
}