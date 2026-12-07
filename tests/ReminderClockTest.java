package br.com.impulso.local;
import java.time.*;
import java.util.*;
public final class ReminderClockTest {
 static final ZoneId Z=ZoneId.of("America/Sao_Paulo");
 static final LocalDate D=LocalDate.of(2026,12,7);
 static long at(LocalDate d,int m){return ReminderClock.at(d,m,Z);}
 static void check(boolean ok,String name){if(!ok)throw new AssertionError(name);}
 public static void main(String[] args){
  var p=new ReminderClock.Policy(Arrays.asList(new ReminderClock.Block(D,"weekdays",420,1020),new ReminderClock.Block(D,"daily",1020,1140),new ReminderClock.Block(D,"once",1140,1200)),1320,360);
  check(p.free(D,480)==1200,"overlap");check(p.free(D,180)==360,"quiet");check(p.free(D,1380)==-1,"skip");check(p.free(D.plusDays(5),480)==480,"weekend");
  var times=Arrays.asList(480,1080);
  check(ReminderClock.next(at(D,360),Z,times,Collections.emptyMap(),p)==at(D,1200),"schedule");
  check(ReminderClock.due(at(D,1200),at(D,1205),Z,times,Collections.emptyMap(),p).size()==2,"group");
  check(ReminderClock.due(at(D,1200),at(D,1330),Z,times,Collections.emptyMap(),p).isEmpty(),"quiet delivery");
  check(ReminderClock.due(at(D,1200),at(D,1205),Z,times,Map.of(480,D.toString()),p).equals(List.of(1080)),"dedup");
  check(ReminderClock.next(at(D,1380),Z,times,Collections.emptyMap(),p)==at(D.plusDays(1),1140),"next day");
  System.out.println("PASS: agenda, recurrence, quiet, grouping, dedup and next day.");
 }
}