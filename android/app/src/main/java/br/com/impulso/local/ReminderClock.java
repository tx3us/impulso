package br.com.impulso.local;

import java.time.*;
import java.util.*;

/** Calendar logic independent of Android. All minutes are local wall-clock minutes. */
public final class ReminderClock {
    private ReminderClock() {}
    public static final class Block {
        public final LocalDate startDate; public final String repeat; public final int start,end;
        public Block(LocalDate date,String repeat,int start,int end){this.startDate=date;this.repeat=repeat;this.start=start;this.end=end;}
        boolean applies(LocalDate day){return !day.isBefore(startDate)&&(repeat.equals("daily")||repeat.equals("once")&&day.equals(startDate)||repeat.equals("weekdays")&&day.getDayOfWeek().getValue()<=5);}
    }
    public static final class Policy {
        public final List<Block> blocks; public final int quietStart,quietEnd;
        public Policy(List<Block> blocks,int quietStart,int quietEnd){this.blocks=blocks;this.quietStart=quietStart;this.quietEnd=quietEnd;}
        private final Map<LocalDate,List<int[]>> cache=new HashMap<>();
        private List<int[]> intervals(LocalDate date){
            List<int[]> saved=cache.get(date);if(saved!=null)return saved;
            List<int[]> all=new ArrayList<>();
            if(quietStart>=0){
                if(quietStart<quietEnd)all.add(new int[]{quietStart,quietEnd});
                else {all.add(new int[]{quietStart,1440});if(quietEnd>0)all.add(new int[]{0,quietEnd});}
            }
            for(Block b:blocks)if(b.applies(date))all.add(new int[]{b.start,b.end});
            all.sort(Comparator.comparingInt(x->x[0]));
            List<int[]> merged=new ArrayList<>();
            for(int[] x:all){
                int n=merged.size();
                if(n>0&&x[0]<=merged.get(n-1)[1])merged.get(n-1)[1]=Math.max(merged.get(n-1)[1],x[1]);
                else merged.add(x);
            }
            if(cache.size()>=10)cache.clear();cache.put(date,merged);return merged;
        }
        boolean busy(LocalDate day,int minute){return free(day,minute)!=minute;}
        public int free(LocalDate date,int minute){
            for(int[] x:intervals(date)){
                if(minute<x[0])break;
                if(minute<x[1])minute=x[1];
            }
            return minute<1440?minute:-1;
        }
    }
    static long at(LocalDate date,int minute,ZoneId zone){return date.atTime(minute/60,minute%60).atZone(zone).toInstant().toEpochMilli();}
    static int minute(ZonedDateTime time){return time.getHour()*60+time.getMinute();}
    public static long next(long now,ZoneId zone,Collection<Integer> times,Map<Integer,String> delivered,Policy p){
        ZonedDateTime z=Instant.ofEpochMilli(now).atZone(zone);LocalDate today=z.toLocalDate();
        long best=Long.MAX_VALUE;
        for(int offset=0;offset<=7;offset++){
            LocalDate date=today.plusDays(offset);
            for(int preferred:times){
                if(date.toString().equals(delivered.get(preferred)))continue;
                int planned=p.free(date,preferred);if(planned<0)continue;
                long target=at(date,planned,zone);
                if(offset==0&&target<=now){
                    if(now-target>7200000L)continue;
                    int free=p.free(date,minute(z)+1);if(free<0)continue;
                    target=at(date,free,zone);
                    if(target<=now||target-at(date,planned,zone)>7200000L)continue;
                }
                if(target>now)best=Math.min(best,target);
            }
            if(best!=Long.MAX_VALUE)return best;
        }
        return times.isEmpty()?0:at(today.plusDays(1),5,zone); // silent recheck if all windows blocked
    }
    public static List<Integer> due(long scheduled,long now,ZoneId zone,Collection<Integer> times,Map<Integer,String> delivered,Policy p){
        List<Integer> result=new ArrayList<>();
        if(scheduled<=0||now<scheduled||now-scheduled>7200000L)return result;
        ZonedDateTime z=Instant.ofEpochMilli(now).atZone(zone);LocalDate date=z.toLocalDate();
        if(!date.equals(Instant.ofEpochMilli(scheduled).atZone(zone).toLocalDate())||p.busy(date,minute(z)))return result;
        for(int preferred:times){
            int planned=p.free(date,preferred);if(planned<0)continue;
            long target=at(date,planned,zone);
            if(target<=now&&now-target<=7200000L&&!date.toString().equals(delivered.get(preferred)))result.add(preferred);
        }
        return result;
    }
}